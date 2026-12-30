// ============================================================================
// LUMINA OFFLINE-FIRST SYNC ENGINE
// Mutex-guarded push (POST /sync/batch with OpenAPI domain fallback) +
// idempotent pull & merge across learning, XP, sessions, notifications, profile.
// ============================================================================

import { AppState, AppStateStatus } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { getClerkInstance } from '@clerk/expo';
import { ApiResponse, isDeviceOnline, request } from '../../lib/apiClient';
import { LearningLevel } from '../../types';
import { syncQueue, SyncQueueEntry, normalizeXpAwardPayload } from './syncQueue';
import {
  normalizeSubjectToBackend,
  resolveCanonicalLessonId,
} from '../../utils/learningMappings';
import {
  DEFAULT_APP_TIMEZONE,
  formatIsoWithOffset,
  getLocalDateKey,
  toIsoWithOffsetFromDayTime,
} from '../../utils/dateTime';

const SYNC_BATCH_CHUNK_SIZE = 10;
const DEBOUNCE_PUSH_MS = 3000;
const SYNC_BATCH_TIMEOUT_MS = 45000;
const SYNC_REQUEST_TIMEOUT_MS = 25000;

export interface SyncStatusSnapshot {
  isOffline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  failedPermanentCount: number;
  lastSyncedAt: string | null;
}

export interface PullPayloads {
  userId: string;
  learningProgress: unknown[] | null;
  xpTransactions: unknown[] | null;
  xpTotalFromServer: number | null;
  xpSummary: {
    totalXp: number;
    byReason: { reason: string; totalAmount: number; count: number }[];
  } | null;
  notifications: unknown[] | null;
  sessionSummaryDays: { day: string; totalActiveSeconds: number; sessionCount: number }[] | null;
  studentProfile: {
    learningLevel?: LearningLevel;
    dailyGoalMinutes?: number;
    timezone?: string;
    onboardingAssessmentCompleted?: boolean;
  } | null;
  pendingOutbox: SyncQueueEntry[];
}

export type PullMergeAdapter = (payload: PullPayloads) => Promise<void>;

interface SyncBatchServerResult {
  opId: string;
  status: 'ok' | 'duplicate' | 'rejected' | 'error';
  error?: string;
  code?: number;
}

interface SyncBatchResponse {
  results: SyncBatchServerResult[];
}

function shiftCalendarDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function computeSummaryWindow(timezone?: string): { from: string; to: string } {
  const todayDateKey = getLocalDateKey(new Date(), timezone || DEFAULT_APP_TIMEZONE);
  const [y, m, d] = todayDateKey.split('-').map(Number);
  const todayUtcMidday = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dayOfWeek = todayUtcMidday.getUTCDay();
  const sundayDateKey = shiftCalendarDateKey(todayDateKey, -dayOfWeek);
  const saturdayDateKey = shiftCalendarDateKey(sundayDateKey, 6);
  const sevenDaysAgo = shiftCalendarDateKey(todayDateKey, -6);

  return {
    from: sevenDaysAgo < sundayDateKey ? sevenDaysAgo : sundayDateKey,
    to: saturdayDateKey > todayDateKey ? saturdayDateKey : todayDateKey,
  };
}

const SYNC_OP_TO_WIRE_TYPE: Partial<Record<SyncQueueEntry['type'], string>> = {
  LESSON_COMPLETE: 'lesson_complete',
  LESSON_PROGRESS_UPSERT: 'lesson_progress',
  ATTEMPTS_BULK: 'attempts_bulk',
  XP_AWARD: 'xp_award',
  NOTIFICATION_CREATE: 'notification_create',
  NOTIFICATION_MARK_READ: 'notification_read',
  LEARNING_SESSION_UPSERT: 'session_upsert',
  ASSESSMENT_ONBOARDING: 'assessment_submit',
  STUDENT_PROFILE_UPDATE: 'profile_update',
  ASSIGNMENT_SUBMIT: 'assignment_submit',
};

function isWhitelistRejection(status: number, error?: string | null): boolean {
  return status === 400 && typeof error === 'string' && error.includes('should not exist');
}

function normalizeOpForReplay(op: SyncQueueEntry): SyncQueueEntry {
  const p: Record<string, unknown> = { ...op.payload };

  if (typeof p.subject === 'string' && p.subject.trim()) {
    p.subject = normalizeSubjectToBackend(p.subject);
  } else if (p.subject === null && op.type === 'LEARNING_SESSION_UPSERT') {
    delete p.subject;
  }

  if (typeof p.lessonId === 'string' && p.lessonId.trim()) {
    p.lessonId = resolveCanonicalLessonId(p.lessonId);
  } else if (p.lessonId === null) {
    delete p.lessonId;
  }

  if (p.lessonTitle === null) {
    delete p.lessonTitle;
  }

  if (Array.isArray(p.attempts)) {
    p.attempts = p.attempts.map((rawAtt) => {
      if (!rawAtt || typeof rawAtt !== 'object') return rawAtt;
      const att = { ...(rawAtt as Record<string, unknown>) };
      if (typeof att.subject === 'string' && att.subject.trim()) {
        att.subject = normalizeSubjectToBackend(att.subject);
      }
      if (typeof att.responseTimeMs === 'number') {
        att.responseTimeMs = Math.max(0, Math.round(att.responseTimeMs));
      }
      if (typeof att.attemptsCount === 'number') {
        att.attemptsCount = Math.max(1, Math.round(att.attemptsCount));
      }
      if (op.type === 'ATTEMPTS_BULK') {
        if (typeof att.lessonId === 'string' && att.lessonId.trim()) {
          att.lessonId = resolveCanonicalLessonId(att.lessonId);
        }
      } else {
        // ActivityAttemptInputDto inside CompleteLessonDto does not accept day or lessonId
        delete att.lessonId;
      }
      delete att.day;
      return att;
    });
  }

  if (op.type === 'NOTIFICATION_CREATE') {
    if (typeof p.body !== 'string' && typeof p.message === 'string') {
      p.body = p.message.slice(0, 2000);
      delete p.message;
    }
    if (typeof p.title === 'string') p.title = p.title.slice(0, 200);
    if (typeof p.eventKey === 'string') p.eventKey = p.eventKey.slice(0, 160);
    if (
      typeof p.type !== 'string' ||
      !['SYSTEM', 'ASSIGNMENT', 'SESSION', 'ACHIEVEMENT', 'XP', 'MESSAGE'].includes(p.type)
    ) {
      p.type = 'SYSTEM';
    }
  }

  // Never send time-only fields to the server; the server derives them
  delete p.time;
  delete p.startTime;
  delete p.endTime;
  delete p.readDay;
  delete p.readTime;

  const clientTime = toIsoWithOffsetFromDayTime(
    typeof p.day === 'string' ? p.day : undefined,
    typeof op.payload?.time === 'string' ? op.payload.time : undefined,
    op.clientTime
  );

  if (op.type === 'LESSON_COMPLETE') {
    delete p.status;
  }

  if (op.type === 'XP_AWARD') {
    Object.assign(p, normalizeXpAwardPayload(p, op.idempotencyKey).payload);
  }

  if (op.type === 'LEARNING_SESSION_UPSERT') {
    if (p.activeSeconds === undefined && typeof p.durationSeconds === 'number') {
      p.activeSeconds = p.durationSeconds;
      delete p.durationSeconds;
    }
    if (typeof p.activeSeconds === 'number') {
      p.activeSeconds = Math.min(86400, Math.max(0, Math.round(p.activeSeconds)));
    }
    if (p.endedAt === null || p.endedAt === '') {
      delete p.endedAt;
    }
    if (typeof p.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.day)) {
      const dt = new Date(clientTime);
      p.day = Number.isNaN(dt.getTime()) ? getLocalDateKey(new Date()) : getLocalDateKey(dt);
    }
  } else {
    delete p.day;
  }

  return {
    ...op,
    payload: p,
    clientTime,
  };
}

function classifyHttpStatus(
  status: number,
  code?: string
): 'remove' | 'failed_permanent' | 'retryable' | 'pause_auth' | 'account_disabled' {
  if (status >= 200 && status < 300) return 'remove';
  if (status === 403 && code === 'ACCOUNT_DISABLED') return 'account_disabled';
  if (status === 401) return 'pause_auth';
  if (status === 400 || status === 403 || status === 404 || status === 422) {
    return 'failed_permanent';
  }
  return 'retryable';
}

class SyncEngine {
  private activeUserId: string | null = null;
  private isSyncing = false;
  private isOffline = false;
  private lastSyncedAt: string | null = null;
  private syncInFlight: Promise<boolean> | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private devStartupTimer: ReturnType<typeof setTimeout> | null = null;
  private initializedListeners = false;
  private netInfoUnsubscribe: (() => void) | null = null;
  private appStateSub: { remove: () => void } | null = null;
  private lastAppState: AppStateStatus = AppState.currentState;
  private signInPulledUsers = new Set<string>();
  private disabledUsers = new Set<string>();
  private syncBatchUnavailable = false;
  private listeners = new Set<(snapshot: SyncStatusSnapshot) => void>();
  private mergeAdapters = new Map<string, PullMergeAdapter>();
  private resolvedNotificationIdsByEventKey = new Map<string, string>();
  private postSyncHooks = new Set<(userId: string) => Promise<void>>();
  private lastBatchResult: {
    timestamp: string;
    totalOps: number;
    removed: number;
    failedPermanent: number;
    retryable: number;
    results: SyncBatchServerResult[];
  } | null = null;

  constructor() {
    syncQueue.subscribe(() => {
      void this.emitStatus();
    });
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      this.devStartupTimer = setTimeout(() => {
        this.devStartupTimer = null;
        if (!this.activeUserId) {
          const clerkUid = this.resolveActiveClerkUserId();
          if (clerkUid && !this.disabledUsers.has(clerkUid)) {
            void this.startForUser(clerkUid);
          }
        }
      }, 500);
    }
  }

  private resolveActiveClerkUserId(): string | null {
    try {
      const clerk = getClerkInstance();
      if (clerk?.session && clerk?.user?.id) {
        return clerk.user.id;
      }
    } catch {
      // Clerk not initialized yet
    }
    return null;
  }

  registerMergeAdapter(name: string, adapter: PullMergeAdapter): void {
    this.mergeAdapters.set(name, adapter);
  }

  registerPostSyncHook(hook: (userId: string) => Promise<void>): () => void {
    this.postSyncHooks.add(hook);
    return () => {
      this.postSyncHooks.delete(hook);
    };
  }

  subscribe(listener: (snapshot: SyncStatusSnapshot) => void): () => void {
    this.listeners.add(listener);
    void this.getStatusSnapshot().then((snap) => {
      try {
        listener(snap);
      } catch {
        // Ignore subscriber errors
      }
    });
    return () => {
      this.listeners.delete(listener);
    };
  }

  async getStatusSnapshot(): Promise<SyncStatusSnapshot> {
    const uid = this.activeUserId || this.resolveActiveClerkUserId();
    if (!this.activeUserId && uid && !this.disabledUsers.has(uid)) {
      this.activeUserId = uid;
    }
    const counts = uid
      ? await syncQueue.getCounts(uid)
      : { pendingCount: 0, failedPermanentCount: 0 };

    return {
      isOffline: this.isOffline,
      isSyncing: this.isSyncing,
      pendingCount: counts.pendingCount,
      failedPermanentCount: counts.failedPermanentCount,
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  private async emitStatus(): Promise<void> {
    const snapshot = await this.getStatusSnapshot();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private ensureGlobalListeners(): void {
    if (this.initializedListeners) return;
    this.initializedListeners = true;

    this.netInfoUnsubscribe = NetInfo.addEventListener((state) => {
      const offlineNow = state.isConnected === false || state.isInternetReachable === false;
      const wasOffline = this.isOffline;
      this.isOffline = offlineNow;
      void this.emitStatus();

      if (wasOffline && !offlineNow && this.activeUserId && !this.disabledUsers.has(this.activeUserId)) {
        void this.syncNow({ pull: true, trigger: 'reconnect' });
      }
    });

    this.appStateSub = AppState.addEventListener('change', (nextState) => {
      const prevState = this.lastAppState;
      this.lastAppState = nextState;
      if (
        prevState !== 'active' &&
        nextState === 'active' &&
        this.activeUserId &&
        !this.disabledUsers.has(this.activeUserId)
      ) {
        const uid = this.activeUserId;
        void syncQueue.repairFailedLessonIdsOnce(uid).then(() => {
          if (this.activeUserId === uid && !this.disabledUsers.has(uid)) {
            void this.syncNow({ pull: true, trigger: 'foreground' });
          }
        });
      }
    });
  }

  async startForUser(userId: string): Promise<void> {
    if (!userId || this.disabledUsers.has(userId)) return;
    this.ensureGlobalListeners();
    this.activeUserId = userId;
    await syncQueue.repairFailedLessonIdsOnce(userId);
    if (this.disabledUsers.has(userId) || this.activeUserId !== userId) return;
    const online = await isDeviceOnline();
    this.isOffline = !online;
    await this.emitStatus();

    const shouldPull = !this.signInPulledUsers.has(userId);
    if (online && !this.disabledUsers.has(userId)) {
      await this.syncNow({ pull: shouldPull, trigger: 'sign_in' });
    }
  }

  stopSessionOnly(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.devStartupTimer) {
      clearTimeout(this.devStartupTimer);
      this.devStartupTimer = null;
    }
    this.activeUserId = null;
    this.isSyncing = false;
    this.signInPulledUsers.clear();
    this.resolvedNotificationIdsByEventKey.clear();
    void this.emitStatus();
  }

  /**
   * Halts sync permanently for a disabled/revoked user in this session while keeping
   * their unsynced outbox queue untouched on the device (and other users' data intact).
   */
  stopForAccountDisabled(userId?: string | null): void {
    if (userId) {
      this.disabledUsers.add(userId);
    } else if (this.activeUserId) {
      this.disabledUsers.add(this.activeUserId);
    }
    this.stopSessionOnly();
  }

  async enqueueAndSchedule(
    userId: string,
    params: {
      type: SyncQueueEntry['type'];
      idempotencyKey?: string;
      payload: Record<string, unknown>;
      clientTime?: string;
    }
  ): Promise<void> {
    if (!userId) return;
    await syncQueue.enqueue(userId, params);

    if (this.disabledUsers.has(userId)) {
      await this.emitStatus();
      return;
    }

    if (this.activeUserId !== userId) {
      this.activeUserId = userId;
    }
    this.ensureGlobalListeners();

    const online = await isDeviceOnline();
    this.isOffline = !online;
    await this.emitStatus();

    if (!online) return;

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      if (this.activeUserId === userId && !this.disabledUsers.has(userId)) {
        void this.syncNow({ pull: false, trigger: 'debounced_enqueue' });
      }
    }, DEBOUNCE_PUSH_MS);
  }

  async retryFailedOps(userId?: string): Promise<void> {
    const targetUserId = userId || this.activeUserId || this.resolveActiveClerkUserId();
    if (!targetUserId || this.disabledUsers.has(targetUserId)) return;
    if (!this.activeUserId) {
      this.activeUserId = targetUserId;
    }
    await syncQueue.resetFailedPermanentToPending(targetUserId);
    await this.syncNow({ pull: true, trigger: 'manual_retry' });
  }

  async syncNow(options: { pull?: boolean; trigger?: string } = {}): Promise<boolean> {
    const userId = this.activeUserId || this.resolveActiveClerkUserId();
    if (!userId || this.disabledUsers.has(userId)) return false;
    if (!this.activeUserId) {
      this.activeUserId = userId;
    }

    if (this.syncInFlight) {
      return this.syncInFlight;
    }

    const run = (async (): Promise<boolean> => {
      this.isSyncing = true;
      await this.emitStatus();

      try {
        if (this.disabledUsers.has(userId)) {
          return false;
        }
        const online = await isDeviceOnline();
        this.isOffline = !online;
        if (!online) {
          return false;
        }

        const { ok: pushOk, pushedAny } = await this.pushPendingQueue(userId);
        if (!pushOk || this.disabledUsers.has(userId)) {
          return false;
        }

        const shouldPull =
          Boolean(options.pull) || !this.signInPulledUsers.has(userId) || pushedAny;
        if (shouldPull) {
          const pullOk = await this.pullAndMerge(userId);
          if (pullOk) {
            this.signInPulledUsers.add(userId);
          }
        }

        if (this.disabledUsers.has(userId)) {
          return false;
        }

        for (const hook of this.postSyncHooks) {
          await hook(userId).catch(() => {});
        }

        this.lastSyncedAt = formatIsoWithOffset(new Date());
        return true;
      } finally {
        this.isSyncing = false;
        await this.emitStatus();
        this.syncInFlight = null;
      }
    })();

    this.syncInFlight = run;
    return run;
  }

  private async dispatchSingleOpToDomainEndpoint(
    userId: string,
    op: SyncQueueEntry
  ): Promise<{
    outcome: 'remove' | 'failed_permanent' | 'retryable' | 'pause_auth' | 'account_disabled';
    error?: string;
  }> {
    const p = op.payload;

    switch (op.type) {
      case 'LESSON_PROGRESS_UPSERT': {
        const lessonId = resolveCanonicalLessonId(String(p.lessonId || ''));
        const subject = normalizeSubjectToBackend(p.subject);
        const body: Record<string, unknown> = {
          subject,
          level: p.level,
          status: p.status || 'IN_PROGRESS',
          ...(p.scorePercent !== undefined ? { scorePercent: p.scorePercent } : {}),
          ...(p.completedAt ? { completedAt: p.completedAt } : {}),
          ...(p.lessonTitle !== undefined ? { lessonTitle: p.lessonTitle } : {}),
        };
        const path = `/learning/lessons/${encodeURIComponent(lessonId)}`;
        const res = await request(path, {
          method: 'PUT',
          body,
          timeoutMs: SYNC_REQUEST_TIMEOUT_MS,
        });
        this.logDevHttpResult('PUT', path, res.status, res.error, { opId: op.opId, lessonId });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'LESSON_COMPLETE': {
        const lessonId = resolveCanonicalLessonId(String(p.lessonId || ''));
        const subject = normalizeSubjectToBackend(p.subject);
        const rawAttempts = Array.isArray(p.attempts) ? p.attempts : [];
        const attempts = rawAttempts.map((a: Record<string, unknown>) => ({
          ...(a.id !== undefined ? { id: a.id } : {}),
          activityId: a.activityId,
          topic: a.topic,
          ...(a.subject !== undefined ? { subject: normalizeSubjectToBackend(a.subject) } : {}),
          ...(a.lessonTitle !== undefined ? { lessonTitle: a.lessonTitle } : {}),
          isCorrect: Boolean(a.isCorrect),
          ...(a.attemptsCount !== undefined
            ? { attemptsCount: Math.max(1, Math.round(Number(a.attemptsCount) || 1)) }
            : {}),
          ...(a.hintUsed !== undefined ? { hintUsed: Boolean(a.hintUsed) } : {}),
          responseTimeMs: Math.max(0, Math.round(Number(a.responseTimeMs) || 0)),
          ...(a.createdAt !== undefined ? { createdAt: a.createdAt } : {}),
        }));
        const body: Record<string, unknown> = {
          subject,
          level: p.level,
          ...(p.lessonTitle !== undefined ? { lessonTitle: p.lessonTitle } : {}),
          ...(p.scorePercent !== undefined ? { scorePercent: p.scorePercent } : {}),
          ...(p.completedAt ? { completedAt: p.completedAt } : {}),
          ...(attempts.length > 0 ? { attempts } : {}),
        };
        const path = `/learning/lessons/${encodeURIComponent(lessonId)}/complete`;
        const res = await request(path, {
          method: 'POST',
          body,
          timeoutMs: SYNC_REQUEST_TIMEOUT_MS,
        });
        this.logDevHttpResult('POST', path, res.status, res.error, { opId: op.opId, lessonId });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'ATTEMPTS_BULK': {
        const rawAttempts = Array.isArray(p.attempts) ? p.attempts : [];
        const attempts = rawAttempts.map((a: Record<string, unknown>) => ({
          ...(a.id !== undefined ? { id: a.id } : {}),
          lessonId: resolveCanonicalLessonId(String(a.lessonId || p.lessonId || '')),
          activityId: a.activityId,
          topic: a.topic,
          ...(a.subject !== undefined ? { subject: normalizeSubjectToBackend(a.subject) } : {}),
          ...(a.lessonTitle !== undefined ? { lessonTitle: a.lessonTitle } : {}),
          isCorrect: Boolean(a.isCorrect),
          ...(a.attemptsCount !== undefined
            ? { attemptsCount: Math.max(1, Math.round(Number(a.attemptsCount) || 1)) }
            : {}),
          ...(a.hintUsed !== undefined ? { hintUsed: Boolean(a.hintUsed) } : {}),
          responseTimeMs: Math.max(0, Math.round(Number(a.responseTimeMs) || 0)),
          ...(a.createdAt !== undefined ? { createdAt: a.createdAt } : {}),
        }));
        const res = await request('/learning/attempts', {
          method: 'POST',
          body: { attempts },
          timeoutMs: SYNC_REQUEST_TIMEOUT_MS,
        });
        this.logDevHttpResult('POST', '/learning/attempts', res.status, res.error, {
          opId: op.opId,
          attemptCount: attempts.length,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'XP_AWARD': {
        const { payload: xpPayload } = normalizeXpAwardPayload(p, op.idempotencyKey);
        const res = await request('/xp/award', {
          method: 'POST',
          body: {
            reason: xpPayload.reason,
            ...(xpPayload.amount !== undefined ? { amount: xpPayload.amount } : {}),
            eventKey: xpPayload.eventKey,
            ...(typeof xpPayload.description === 'string' && xpPayload.description
              ? { description: xpPayload.description }
              : {}),
            ...(typeof xpPayload.sourceId === 'string' && xpPayload.sourceId
              ? { sourceId: xpPayload.sourceId }
              : {}),
            ...(op.clientTime ? { createdAt: op.clientTime } : {}),
          },
          timeoutMs: 10000,
        });
        this.logDevHttpResult('POST', '/xp/award', res.status, res.error, {
          opId: op.opId,
          eventKey: xpPayload.eventKey,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'ASSESSMENT_ONBOARDING': {
        const res = await request('/assessments/onboarding', {
          method: 'POST',
          body: {
            recommendedLevel: p.recommendedLevel,
            ...(p.scorePercent !== undefined ? { scorePercent: p.scorePercent } : {}),
            answers: p.answers,
            ...(op.clientTime ? { completedAt: op.clientTime } : {}),
          },
          timeoutMs: 10000,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'STUDENT_PROFILE_UPDATE': {
        const res = await request(`/students/${encodeURIComponent(userId)}/profile`, {
          method: 'PUT',
          body: p,
          timeoutMs: 10000,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'ACCESSIBILITY_UPDATE': {
        const res = await request(`/students/${encodeURIComponent(userId)}/accessibility`, {
          method: 'PATCH',
          body: p,
          timeoutMs: 10000,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'USER_PROFILE_UPDATE': {
        const res = await request(`/users/${encodeURIComponent(userId)}`, {
          method: 'PATCH',
          body: p,
          timeoutMs: 10000,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'LEARNING_SESSION_UPSERT': {
        const sessionId = String(p.id || '');
        const normalizedSubject =
          typeof p.subject === 'string' && p.subject.trim()
            ? normalizeSubjectToBackend(p.subject)
            : null;
        const body: Record<string, unknown> = {
          startedAt: p.startedAt,
          ...(typeof p.endedAt === 'string' && p.endedAt ? { endedAt: p.endedAt } : {}),
          activeSeconds: Math.min(
            86400,
            Math.max(0, Math.round(Number(p.activeSeconds ?? p.durationSeconds ?? 0)))
          ),
          ...(typeof p.day === 'string' ? { day: p.day } : {}),
          ...(normalizedSubject !== null ? { subject: normalizedSubject } : {}),
          ...(typeof p.lessonId === 'string' && p.lessonId ? { lessonId: p.lessonId } : {}),
          ...(typeof p.lessonTitle === 'string' && p.lessonTitle
            ? { lessonTitle: p.lessonTitle }
            : {}),
        };
        const res = await request(`/learning/sessions/${encodeURIComponent(sessionId)}`, {
          method: 'PUT',
          body,
          timeoutMs: 10000,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'NOTIFICATION_CREATE': {
        const res = await request<{ id?: string; eventKey?: string | null }>('/notifications', {
          method: 'POST',
          body: {
            type: p.type,
            title: p.title,
            body: p.body,
            eventKey: p.eventKey,
            ...(p.data ? { data: p.data } : {}),
            ...(op.clientTime ? { createdAt: op.clientTime } : {}),
          },
          timeoutMs: 10000,
        });
        if (!res.error && res.data?.id && typeof p.eventKey === 'string') {
          this.resolvedNotificationIdsByEventKey.set(p.eventKey, res.data.id);
        }
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'NOTIFICATION_MARK_READ': {
        const rawId = String(p.id || '');
        const evKey = typeof p.eventKey === 'string' ? p.eventKey : undefined;
        const resolvedId = await this.resolveServerNotificationId(rawId, evKey);
        if (!resolvedId || resolvedId.startsWith('notif_')) {
          return evKey
            ? { outcome: 'retryable', error: 'Waiting for notification server ID before marking read' }
            : { outcome: 'remove' };
        }
        const res = await request(`/notifications/${encodeURIComponent(resolvedId)}/read`, {
          method: 'PATCH',
          body: {
            ...(typeof p.readAt === 'string' || op.clientTime
              ? { readAt: typeof p.readAt === 'string' ? p.readAt : op.clientTime }
              : {}),
          },
          timeoutMs: 10000,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'NOTIFICATION_MARK_ALL_READ': {
        const res = await request('/notifications/mark-all-read', {
          method: 'POST',
          timeoutMs: 10000,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'NOTIFICATION_DELETE': {
        const rawId = String(p.id || '');
        const evKey = typeof p.eventKey === 'string' ? p.eventKey : undefined;
        const resolvedId = await this.resolveServerNotificationId(rawId, evKey);
        if (!resolvedId || resolvedId.startsWith('notif_')) {
          return { outcome: 'remove' };
        }
        const res = await request(`/notifications/${encodeURIComponent(resolvedId)}`, {
          method: 'DELETE',
          timeoutMs: 10000,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      case 'ASSIGNMENT_SUBMIT': {
        const assignmentId = String(p.assignmentId || '');
        if (!assignmentId) {
          return { outcome: 'failed_permanent', error: 'Missing assignmentId' };
        }
        const res = await request(`/assignments/${encodeURIComponent(assignmentId)}/submit`, {
          method: 'POST',
          body: {
            ...(typeof p.submissionText === 'string' && p.submissionText
              ? { submissionText: p.submissionText }
              : {}),
            ...(typeof p.submissionUrl === 'string' && p.submissionUrl
              ? { submissionUrl: p.submissionUrl }
              : {}),
            ...(typeof p.submittedAt === 'string' && p.submittedAt
              ? { submittedAt: p.submittedAt }
              : {}),
          },
          timeoutMs: 10000,
        });
        return { outcome: classifyHttpStatus(res.status, res.code), error: res.error || undefined };
      }

      default:
        return { outcome: 'failed_permanent', error: `Unsupported sync op type: ${String(op.type)}` };
    }
  }

  private async resolveServerNotificationId(rawId: string, evKey?: string): Promise<string> {
    if (rawId && !rawId.startsWith('notif_')) return rawId;
    if (evKey) {
      const cached = this.resolvedNotificationIdsByEventKey.get(evKey);
      if (cached) return cached;

      const listRes = await request<{ items?: { id?: string; eventKey?: string | null }[] }>(
        '/notifications?limit=100',
        { method: 'GET', timeoutMs: 10000 }
      );
      if (!listRes.error && Array.isArray(listRes.data?.items)) {
        for (const item of listRes.data.items) {
          if (item?.id && typeof item.eventKey === 'string' && item.eventKey) {
            this.resolvedNotificationIdsByEventKey.set(item.eventKey, item.id);
          }
        }
      }
      const afterFetch = this.resolvedNotificationIdsByEventKey.get(evKey);
      if (afterFetch) return afterFetch;
    }
    return rawId;
  }

  private logDevHttpResult(
    method: string,
    path: string,
    status: number,
    error: string | null,
    extra?: Record<string, unknown>
  ): void {
    if (typeof __DEV__ === 'undefined' || !__DEV__) return;
    console.warn(`[syncEngine] HTTP ${method} ${path} -> status=${status}`, {
      method,
      path,
      status,
      ...(error ? { error } : {}),
      ...(extra || {}),
    });
  }

  private async logDevQueueDiagnostics(userId: string, stage: string): Promise<void> {
    if (typeof __DEV__ === 'undefined' || !__DEV__) return;
    const [allOps, repairFlags] = await Promise.all([
      syncQueue.getQueue(userId),
      syncQueue.getRepairFlags(userId),
    ]);
    const nowMs = Date.now();
    const pendingItems = allOps
      .filter((o) => o.status === 'pending')
      .map((o) => ({
        opId: o.opId,
        type: o.type,
        idempotencyKey: o.idempotencyKey,
        lessonId: o.payload?.lessonId,
        attempts: o.attempts,
        nextRetryAt: o.nextRetryAt,
        nextRetryAtIso: o.nextRetryAt > 0 ? new Date(o.nextRetryAt).toISOString() : 'immediate',
        readyNow: o.nextRetryAt <= nowMs,
        lastError: o.lastError || null,
        clientTime: o.clientTime,
      }));
    const failedPermanentRaw = allOps.filter((o) => o.status === 'failed_permanent');
    const groupedMap = new Map<
      string,
      {
        reason: string;
        count: number;
        items: {
          opId: string;
          type: string;
          idempotencyKey?: string;
          nextRetryAt: number;
          clientTime: string;
        }[];
      }
    >();
    for (const o of failedPermanentRaw) {
      const reason = o.lastError || 'Unknown rejection reason';
      const entry = groupedMap.get(reason) || { reason, count: 0, items: [] };
      entry.count += 1;
      entry.items.push({
        opId: o.opId,
        type: o.type,
        idempotencyKey: o.idempotencyKey,
        nextRetryAt: o.nextRetryAt,
        clientTime: o.clientTime,
      });
      groupedMap.set(reason, entry);
    }
    const failedPermanentByReason = Array.from(groupedMap.values());
    console.warn(`[syncEngine] ${stage} queue state`, {
      repairFlags,
      pendingCount: pendingItems.length,
      pendingItems,
      failedPermanentCount: failedPermanentRaw.length,
      failedPermanentByReason,
      lastBatchResult: this.lastBatchResult,
    });
  }

  private async pushPendingQueue(userId: string): Promise<{ ok: boolean; pushedAny: boolean }> {
    await syncQueue.repairLegacyOutboxOnce(userId);
    const readyOps = (await syncQueue.getPendingOps(userId)).map(normalizeOpForReplay);
    await this.logDevQueueDiagnostics(userId, 'beforePush');
    if (readyOps.length === 0) return { ok: true, pushedAny: false };

    let pushedAny = false;

    for (let i = 0; i < readyOps.length; i += SYNC_BATCH_CHUNK_SIZE) {
      const chunk = readyOps.slice(i, i + SYNC_BATCH_CHUNK_SIZE);
      const outcomes: {
        opId: string;
        outcome: 'remove' | 'failed_permanent' | 'retryable';
        error?: string;
      }[] = [];

      let pausedOnAuth = false;
      const batchOps = this.syncBatchUnavailable
        ? []
        : chunk.filter((op) => Boolean(SYNC_OP_TO_WIRE_TYPE[op.type]));
      const fallbackOps: SyncQueueEntry[] = this.syncBatchUnavailable
        ? [...chunk]
        : chunk.filter((op) => !SYNC_OP_TO_WIRE_TYPE[op.type]);

      if (!this.syncBatchUnavailable && batchOps.length > 0) {
        const batchRes = await request<SyncBatchResponse>('/sync/batch', {
          method: 'POST',
          body: {
            operations: batchOps.map((op) => ({
              opId: op.opId,
              type: SYNC_OP_TO_WIRE_TYPE[op.type],
              payload: op.payload,
              clientTime: op.clientTime,
            })),
          },
          timeoutMs: SYNC_BATCH_TIMEOUT_MS,
        });
        this.logDevHttpResult('POST', '/sync/batch', batchRes.status, batchRes.error, {
          opCount: batchOps.length,
          perOpResults: batchRes.data?.results || null,
        });

        if (batchRes.status === 403 && batchRes.code === 'ACCOUNT_DISABLED') {
          this.stopForAccountDisabled(userId);
          return { ok: false, pushedAny };
        }

        if (batchRes.status === 401) {
          return { ok: false, pushedAny };
        }

        if (
          batchRes.status === 404 ||
          batchRes.status === 400 ||
          batchRes.status === 422 ||
          isWhitelistRejection(batchRes.status, batchRes.error)
        ) {
          if (batchRes.status === 404) {
            this.syncBatchUnavailable = true;
          }
          fallbackOps.push(...batchOps);
        } else if (!batchRes.error && batchRes.data && Array.isArray(batchRes.data.results)) {
          const byId = new Map(batchRes.data.results.map((r) => [r.opId, r]));
          for (const op of batchOps) {
            const r = byId.get(op.opId);
            if (!r) {
              outcomes.push({ opId: op.opId, outcome: 'retryable', error: 'Missing batch result' });
            } else if (r.status === 'ok' || r.status === 'duplicate') {
              pushedAny = true;
              outcomes.push({ opId: op.opId, outcome: 'remove' });
            } else if (isWhitelistRejection(r.code ?? 400, r.error)) {
              fallbackOps.push(op);
            } else if (
              r.status === 'rejected' ||
              r.code === 400 ||
              r.code === 403 ||
              r.code === 404 ||
              r.code === 422
            ) {
              const errMsg = r.error || 'Rejected by server';
              if (
                /unknown.*lesson\s*id|invalid.*lesson\s*id/i.test(errMsg) &&
                typeof __DEV__ !== 'undefined' &&
                __DEV__
              ) {
                console.error(
                  '[syncEngine] BUG: Batch rejected operation for unknown/invalid lessonId — preserving in failed_permanent',
                  {
                    opId: op.opId,
                    type: op.type,
                    lessonId: op.payload?.lessonId,
                    idempotencyKey: op.idempotencyKey,
                    rejectionReason: errMsg,
                  }
                );
              }
              outcomes.push({
                opId: op.opId,
                outcome: 'failed_permanent',
                error: errMsg,
              });
            } else {
              outcomes.push({
                opId: op.opId,
                outcome: 'retryable',
                error: r.error || 'Temporary server error',
              });
            }
          }
        } else {
          for (const op of batchOps) {
            outcomes.push({
              opId: op.opId,
              outcome: 'retryable',
              error: batchRes.error || 'Network or server error',
            });
          }
        }
      }

      if (fallbackOps.length > 0) {
        for (const op of fallbackOps) {
          const single = await this.dispatchSingleOpToDomainEndpoint(userId, op);
          if (single.outcome === 'account_disabled') {
            this.stopForAccountDisabled(userId);
            return { ok: false, pushedAny };
          }
          if (single.outcome === 'pause_auth') {
            pausedOnAuth = true;
            break;
          }
          if (single.outcome === 'remove') {
            pushedAny = true;
          } else if (
            single.outcome === 'failed_permanent' &&
            typeof single.error === 'string' &&
            /unknown.*lesson\s*id|invalid.*lesson\s*id/i.test(single.error) &&
            typeof __DEV__ !== 'undefined' &&
            __DEV__
          ) {
            console.error(
              '[syncEngine] BUG: Rejected operation for unknown/invalid lessonId — preserving in failed_permanent',
              {
                opId: op.opId,
                type: op.type,
                lessonId: op.payload?.lessonId,
                idempotencyKey: op.idempotencyKey,
                rejectionReason: single.error,
              }
            );
          }
          outcomes.push({
            opId: op.opId,
            outcome: single.outcome,
            error: single.error,
          });
        }
      }

      const { backoffMsUsed } = await syncQueue.applyOutcomes(userId, outcomes);

      this.lastBatchResult = {
        timestamp: formatIsoWithOffset(new Date()),
        totalOps: chunk.length,
        removed: outcomes.filter((o) => o.outcome === 'remove').length,
        failedPermanent: outcomes.filter((o) => o.outcome === 'failed_permanent').length,
        retryable: outcomes.filter((o) => o.outcome === 'retryable').length,
        results: outcomes.map((o) => ({
          opId: o.opId,
          status:
            o.outcome === 'remove'
              ? 'ok'
              : o.outcome === 'failed_permanent'
                ? 'rejected'
                : 'error',
          ...(o.error ? { error: o.error } : {}),
        })),
      };

      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('[syncEngine] batch result', {
          ...this.lastBatchResult,
          backoffMs: backoffMsUsed,
          pausedOnAuth,
        });
      }

      if (pausedOnAuth) {
        return { ok: false, pushedAny };
      }
    }

    await this.logDevQueueDiagnostics(userId, 'afterPush');
    const postCounts = await syncQueue.getCounts(userId);
    return { ok: postCounts.pendingCount === 0, pushedAny };
  }

  private async pullAndMerge(userId: string): Promise<boolean> {
    const [pendingOutbox, userRes, progressRes, xpSummaryRes, xpRes, notifRes, profileRes] =
      await Promise.all([
        syncQueue.getQueue(userId),
        request(`/users/${encodeURIComponent(userId)}`, { method: 'GET', timeoutMs: 10000 }),
        request<{ items?: unknown[] }>('/learning/progress', { method: 'GET', timeoutMs: 10000 }),
        request<{
          totalXp?: number;
          byReason?: { reason: string; totalAmount: number; count: number }[];
        }>('/xp/summary', { method: 'GET', timeoutMs: 10000 }),
        request<{
          totalXp?: number;
          items?: unknown[];
          transactions?: unknown[];
          nextCursor?: string | null;
          hasMore?: boolean;
        }>('/xp/transactions?limit=100', {
          method: 'GET',
          timeoutMs: 10000,
        }),
        request<{ items?: unknown[] }>('/notifications?limit=100', {
          method: 'GET',
          timeoutMs: 10000,
        }),
        request<{
          learningLevel?: LearningLevel;
          dailyGoalMinutes?: number;
          timezone?: string;
          onboardingAssessmentCompleted?: boolean;
        }>(`/students/${encodeURIComponent(userId)}/profile`, {
          method: 'GET',
          timeoutMs: 10000,
        }),
      ]);

    if (
      (userRes.status === 403 && userRes.code === 'ACCOUNT_DISABLED') ||
      (progressRes.status === 403 && progressRes.code === 'ACCOUNT_DISABLED') ||
      (xpSummaryRes.status === 403 && xpSummaryRes.code === 'ACCOUNT_DISABLED') ||
      (xpRes.status === 403 && xpRes.code === 'ACCOUNT_DISABLED') ||
      (notifRes.status === 403 && notifRes.code === 'ACCOUNT_DISABLED') ||
      (profileRes.status === 403 && profileRes.code === 'ACCOUNT_DISABLED')
    ) {
      this.stopForAccountDisabled(userId);
      return false;
    }

    if (
      userRes.status === 401 ||
      progressRes.status === 401 ||
      xpSummaryRes.status === 401 ||
      xpRes.status === 401 ||
      notifRes.status === 401 ||
      profileRes.status === 401
    ) {
      return false;
    }

    this.logDevHttpResult('GET', '/learning/progress', progressRes.status, progressRes.error, {
      itemCount: Array.isArray(progressRes.data?.items) ? progressRes.data.items.length : null,
    });
    this.logDevHttpResult('GET', '/xp/summary', xpSummaryRes.status, xpSummaryRes.error, {
      totalXp: xpSummaryRes.data?.totalXp ?? null,
    });
    const xpListFromPage = Array.isArray(xpRes.data?.items)
      ? xpRes.data.items
      : Array.isArray(xpRes.data?.transactions)
        ? xpRes.data.transactions
        : null;
    this.logDevHttpResult('GET', '/xp/transactions?limit=100', xpRes.status, xpRes.error, {
      itemCount: xpListFromPage ? xpListFromPage.length : null,
    });

    let collectedXpItems: unknown[] | null =
      !xpRes.error && xpRes.data
        ? Array.isArray(xpRes.data.items)
          ? [...xpRes.data.items]
          : Array.isArray(xpRes.data.transactions)
            ? [...xpRes.data.transactions]
            : null
        : null;

    if (collectedXpItems && xpRes.data?.hasMore && xpRes.data?.nextCursor) {
      let cursor: string | null = xpRes.data.nextCursor;
      for (let page = 1; page < 20 && cursor; page += 1) {
        const nextPage: ApiResponse<{
          items?: unknown[];
          nextCursor?: string | null;
          hasMore?: boolean;
        }> = await request(
          `/xp/transactions?limit=100&cursor=${encodeURIComponent(cursor)}`,
          {
            method: 'GET',
            timeoutMs: 10000,
          }
        );
        if (nextPage.status === 403 && nextPage.code === 'ACCOUNT_DISABLED') {
          this.stopForAccountDisabled(userId);
          return false;
        }
        if (nextPage.status === 401) return false;
        if (nextPage.error || !nextPage.data || !Array.isArray(nextPage.data.items)) {
          break;
        }
        collectedXpItems.push(...nextPage.data.items);
        cursor = nextPage.data.hasMore ? nextPage.data.nextCursor || null : null;
      }
    }

    const tz = profileRes.data?.timezone;
    const { from, to } = computeSummaryWindow(tz);
    const summaryRes = await request<{
      days?: { day: string; totalActiveSeconds: number; sessionCount: number }[];
    }>(`/learning/sessions/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {
      method: 'GET',
      timeoutMs: 10000,
    });
    if (summaryRes.status === 403 && summaryRes.code === 'ACCOUNT_DISABLED') {
      this.stopForAccountDisabled(userId);
      return false;
    }

    const serverNotifs =
      !notifRes.error && notifRes.data && Array.isArray(notifRes.data.items)
        ? notifRes.data.items
        : null;
    if (serverNotifs) {
      for (const rawItem of serverNotifs) {
        const rec = rawItem as { id?: unknown; eventKey?: unknown } | null;
        if (rec && typeof rec.id === 'string' && typeof rec.eventKey === 'string' && rec.eventKey) {
          this.resolvedNotificationIdsByEventKey.set(rec.eventKey, rec.id);
        }
      }
    }

    const pullPayload: PullPayloads = {
      userId,
      learningProgress:
        !progressRes.error && progressRes.data && Array.isArray(progressRes.data.items)
          ? progressRes.data.items
          : null,
      xpTransactions: collectedXpItems,
      xpTotalFromServer:
        !xpSummaryRes.error && typeof xpSummaryRes.data?.totalXp === 'number'
          ? xpSummaryRes.data.totalXp
          : !xpRes.error && typeof xpRes.data?.totalXp === 'number'
            ? xpRes.data.totalXp
            : null,
      xpSummary:
        !xpSummaryRes.error &&
        xpSummaryRes.data &&
        typeof xpSummaryRes.data.totalXp === 'number'
          ? {
              totalXp: xpSummaryRes.data.totalXp,
              byReason: Array.isArray(xpSummaryRes.data.byReason) ? xpSummaryRes.data.byReason : [],
            }
          : null,
      notifications: serverNotifs,
      sessionSummaryDays:
        !summaryRes.error && summaryRes.data && Array.isArray(summaryRes.data.days)
          ? summaryRes.data.days
          : null,
      studentProfile: !profileRes.error && profileRes.data ? profileRes.data : null,
      pendingOutbox,
    };

    for (const adapter of this.mergeAdapters.values()) {
      await adapter(pullPayload);
    }

    return true;
  }
}

export const syncEngine = new SyncEngine();
