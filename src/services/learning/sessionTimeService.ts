// ============================================================================
// LUMINA ACTIVE LEARNING DURATION & WEEKLY ANALYTICS SERVICE
// Serialized start/pause/resume/end session tracker + Sun-Sat local-date aggregation
// + offline-first outbox enqueue (60s active throttle, background, end) & summary merge.
// ============================================================================

import { LearningActivitySession, SubjectId, XPTransaction } from '../../types';
import { getItem, removeItem, setItem, StorageKeys } from '../../lib/storage';
import { authService } from '../auth/authService';
import { DEFAULT_TIMEZONE, getLocalDateKey, resolveTimezone } from '../rewards/xpService';
import {
  extractDayAndTime,
  formatIsoWithOffset,
  getLocalTimeKey,
} from '../../utils/dateTime';
import { syncEngine } from '../sync/syncEngine';
import { contentService } from './contentService';
import {
  BackendSubject,
  resolveCanonicalLessonId,
  toBackendSubject,
} from '../../utils/learningMappings';

const IDLE_TIMEOUT_MS = 120 * 1000; // Pause if no interaction for 2 minutes
const HEARTBEAT_INTERVAL_MS = 15 * 1000; // Bounded recovery window for crash/force-quit
const ACTIVE_UPLOAD_THROTTLE_MS = 60 * 1000; // Throttle active session outbox enqueue
const MAX_SINGLE_SEGMENT_SECONDS = 4 * 60 * 60; // Sanity cap against system clock jumps
const SESSION_SYNC_STORAGE_KEY = '@lumina_learning_sessions_sync_v1';
const SESSION_CONTEXT_REPAIR_FLAG_KEY = '@lumina_learning_session_context_repaired_v1';

export interface ActiveSessionCheckpoint {
  sessionId: string;
  userId: string;
  activityType: LearningActivitySession['activityType'];
  referenceId: string;
  subjectId?: SubjectId;
  subject: BackendSubject | null;
  lessonId: string | null;
  lessonTitle: string | null;
  startedAtMs: number;
  lastHeartbeatMs: number;
  lastInteractionMs: number;
  timezone: string;
}

function resolveLessonSessionContext(params: {
  activityType: LearningActivitySession['activityType'];
  referenceId: string;
  subjectId?: SubjectId;
  lessonId?: string | null;
}): {
  subject: BackendSubject | null;
  lessonId: string | null;
  lessonTitle: string | null;
} {
  if (params.activityType !== 'LESSON') {
    return { subject: null, lessonId: null, lessonTitle: null };
  }

  const rawId = params.lessonId || params.referenceId;
  const canonicalId = rawId ? resolveCanonicalLessonId(rawId) : '';
  if (!canonicalId) {
    return {
      subject: params.subjectId ? toBackendSubject(params.subjectId) : null,
      lessonId: null,
      lessonTitle: null,
    };
  }

  const catalogLesson = contentService.getLessonSync(canonicalId);
  const resolvedSubjectId = catalogLesson?.subjectId || params.subjectId;
  return {
    subject: resolvedSubjectId ? toBackendSubject(resolvedSubjectId) : null,
    lessonId: canonicalId,
    lessonTitle: catalogLesson?.title ?? null,
  };
}

export interface DailyLearningStat {
  dateKey: string; // YYYY-MM-DD in student's configured local timezone
  day: string; // Sun..Sat
  fullDateLabel: string; // e.g. 'Thu, Dec 10'
  xp: number;
  activeSeconds: number;
  durationSeconds: number;
  minutes: number;
  isToday: boolean;
}

interface UserSessionSyncMeta {
  unsyncedIds: string[];
  serverSummaryByDay: Record<string, number>;
}

type SessionStore = Record<string, LearningActivitySession[]>;
type SessionSyncStore = Record<string, UserSessionSyncMeta>;

function shiftCalendarDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatWeekdayShort(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

function formatReadableDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function getMsUntilNextLocalMidnight(
  now: Date = new Date(),
  timezone: string = DEFAULT_TIMEZONE
): number {
  const tz = resolveTimezone(timezone);
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(now);
    const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
    const hour = rawHour % 24;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const second = Number(parts.find((p) => p.type === 'second')?.value ?? '0');
    const elapsedTodayMs = ((hour * 60 + minute) * 60 + second) * 1000 + now.getMilliseconds();
    return Math.max(1000, 86400 * 1000 - elapsedTodayMs + 500);
  } catch {
    return 60 * 1000;
  }
}

class SessionTimeService {
  private activeCheckpoint: ActiveSessionCheckpoint | null = null;
  private hasRecoveredOrphan = false;
  private opQueue: Promise<any> = Promise.resolve();
  private listeners = new Set<() => void>();
  private lastThrottledUploadMs = 0;
  private uploadedInFlightIds = new Set<string>();
  private repairedContextUsers = new Set<string>();

  private runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.opQueue.then(fn, fn);
    this.opQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private async readSessionsStore(): Promise<SessionStore> {
    const raw = await getItem<SessionStore | null>(StorageKeys.LEARNING_SESSIONS, null);
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async readSyncStore(): Promise<SessionSyncStore> {
    const raw = await getItem<SessionSyncStore | null>(SESSION_SYNC_STORAGE_KEY, null);
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async readUserSyncMeta(userId: string): Promise<UserSessionSyncMeta> {
    const all = await this.readSyncStore();
    const entry = all[userId];
    if (!entry || typeof entry !== 'object') {
      return { unsyncedIds: [], serverSummaryByDay: {} };
    }
    return {
      unsyncedIds: Array.isArray(entry.unsyncedIds) ? entry.unsyncedIds : [],
      serverSummaryByDay:
        entry.serverSummaryByDay && typeof entry.serverSummaryByDay === 'object'
          ? entry.serverSummaryByDay
          : {},
    };
  }

  private async writeUserSyncMeta(userId: string, meta: UserSessionSyncMeta): Promise<void> {
    const all = await this.readSyncStore();
    await setItem(SESSION_SYNC_STORAGE_KEY, {
      ...all,
      [userId]: {
        unsyncedIds: Array.from(new Set(meta.unsyncedIds)).slice(0, 500),
        serverSummaryByDay: meta.serverSummaryByDay || {},
      },
    });
  }

  private enqueueSessionOp(record: {
    id: string;
    userId: string;
    startedAt: string;
    endedAt: string | null;
    activeSeconds: number;
    day: string;
    subject: BackendSubject | null;
    lessonId: string | null;
    lessonTitle: string | null;
  }): void {
    void syncEngine.enqueueAndSchedule(record.userId, {
      type: 'LEARNING_SESSION_UPSERT',
      idempotencyKey: record.id,
      payload: {
        id: record.id,
        startedAt: record.startedAt,
        ...(record.endedAt ? { endedAt: record.endedAt } : {}),
        activeSeconds: Math.min(86400, Math.max(0, Math.round(record.activeSeconds))),
        day: record.day,
        ...(record.subject ? { subject: record.subject } : {}),
        ...(record.lessonId ? { lessonId: record.lessonId } : {}),
        ...(record.lessonTitle ? { lessonTitle: record.lessonTitle } : {}),
      },
      clientTime: record.endedAt || formatIsoWithOffset(new Date()),
    });
  }

  private async persistSessionRecord(record: LearningActivitySession): Promise<void> {
    const activeSec = record.activeSeconds ?? record.durationSeconds ?? 0;
    if (activeSec <= 0) return;

    const store = await this.readSessionsStore();
    const existing = store[record.userId] || [];
    if (existing.some((s) => s.id === record.id)) return;

    const ctx = resolveLessonSessionContext({
      activityType: record.activityType,
      referenceId: record.referenceId,
      subjectId: record.subjectId,
      lessonId: record.lessonId,
    });
    const normalizedRecord: LearningActivitySession = {
      ...record,
      activeSeconds: activeSec,
      durationSeconds: activeSec,
      day: record.day || record.dateKey,
      subject: ctx.subject,
      lessonId: ctx.lessonId,
      lessonTitle: ctx.lessonTitle,
    };

    store[record.userId] = [normalizedRecord, ...existing].slice(0, 500);
    await setItem(StorageKeys.LEARNING_SESSIONS, store);
    this.notifyListeners();

    this.enqueueSessionOp({
      id: normalizedRecord.id,
      userId: normalizedRecord.userId,
      startedAt: normalizedRecord.startedAt,
      endedAt: normalizedRecord.endedAt,
      activeSeconds: activeSec,
      day: normalizedRecord.day || normalizedRecord.dateKey,
      subject: ctx.subject,
      lessonId: ctx.lessonId,
      lessonTitle: ctx.lessonTitle,
    });
  }

  private async splitAndSaveSpan(params: {
    baseId: string;
    userId: string;
    activityType: LearningActivitySession['activityType'];
    referenceId: string;
    subjectId?: SubjectId;
    subject?: BackendSubject | null;
    lessonId?: string | null;
    lessonTitle?: string | null;
    startMs: number;
    endMs: number;
    timezone: string;
  }): Promise<void> {
    const {
      baseId,
      userId,
      activityType,
      referenceId,
      subjectId,
      startMs,
      endMs,
      timezone,
    } = params;
    const elapsedMs = endMs - startMs;
    if (elapsedMs < 500) return;

    const ctx = resolveLessonSessionContext({
      activityType,
      referenceId,
      subjectId,
      lessonId: params.lessonId,
    });

    const rawSeconds = Math.max(1, Math.round(elapsedMs / 1000));
    const cappedEndMs =
      rawSeconds > MAX_SINGLE_SEGMENT_SECONDS
        ? startMs + MAX_SINGLE_SEGMENT_SECONDS * 1000
        : endMs;

    const tz = resolveTimezone(timezone);
    const startKey = getLocalDateKey(new Date(startMs), tz);
    const endKey = getLocalDateKey(new Date(cappedEndMs), tz);

    if (startKey === endKey) {
      const startDt = new Date(startMs);
      const endDt = new Date(cappedEndMs);
      const activeSec = Math.max(1, Math.round((cappedEndMs - startMs) / 1000));
      await this.persistSessionRecord({
        id: baseId,
        userId,
        activityType,
        referenceId,
        subjectId,
        subject: ctx.subject,
        lessonId: ctx.lessonId,
        lessonTitle: ctx.lessonTitle,
        startedAt: formatIsoWithOffset(startDt, tz),
        endedAt: formatIsoWithOffset(endDt, tz),
        startTime: getLocalTimeKey(startDt, tz),
        endTime: getLocalTimeKey(endDt, tz),
        activeSeconds: activeSec,
        durationSeconds: activeSec,
        dateKey: startKey,
        day: startKey,
        timezone: tz,
      });
      return;
    }

    // Crossed local midnight: step cleanly into the first second of endKey
    let boundaryMs = startMs;
    const stepMs = 60 * 1000;
    while (boundaryMs + stepMs < cappedEndMs) {
      if (getLocalDateKey(new Date(boundaryMs + stepMs), tz) !== startKey) {
        break;
      }
      boundaryMs += stepMs;
    }
    while (boundaryMs < cappedEndMs && getLocalDateKey(new Date(boundaryMs), tz) === startKey) {
      boundaryMs += 1000;
    }
    if (boundaryMs > cappedEndMs) {
      boundaryMs = cappedEndMs;
    }

    const firstPartSec = Math.max(1, Math.round((boundaryMs - startMs) / 1000));
    const secondPartSec = Math.max(1, Math.round((cappedEndMs - boundaryMs) / 1000));
    const firstId = this.uploadedInFlightIds.has(baseId) ? baseId : `${baseId}_d1`;
    const secondId = `${baseId}_d2`;
    const startDt = new Date(startMs);
    const boundaryDt = new Date(boundaryMs);
    const endDt = new Date(cappedEndMs);

    await this.persistSessionRecord({
      id: firstId,
      userId,
      activityType,
      referenceId,
      subjectId,
      subject: ctx.subject,
      lessonId: ctx.lessonId,
      lessonTitle: ctx.lessonTitle,
      startedAt: formatIsoWithOffset(startDt, tz),
      endedAt: formatIsoWithOffset(boundaryDt, tz),
      startTime: getLocalTimeKey(startDt, tz),
      endTime: getLocalTimeKey(boundaryDt, tz),
      activeSeconds: firstPartSec,
      durationSeconds: firstPartSec,
      dateKey: startKey,
      day: startKey,
      timezone: tz,
    });

    await this.persistSessionRecord({
      id: secondId,
      userId,
      activityType,
      referenceId,
      subjectId,
      subject: ctx.subject,
      lessonId: ctx.lessonId,
      lessonTitle: ctx.lessonTitle,
      startedAt: formatIsoWithOffset(boundaryDt, tz),
      endedAt: formatIsoWithOffset(endDt, tz),
      startTime: getLocalTimeKey(boundaryDt, tz),
      endTime: getLocalTimeKey(endDt, tz),
      activeSeconds: secondPartSec,
      durationSeconds: secondPartSec,
      dateKey: endKey,
      day: endKey,
      timezone: tz,
    });
  }

  private async recoverOrphanedSessionUnlocked(): Promise<void> {
    if (this.hasRecoveredOrphan) return;
    this.hasRecoveredOrphan = true;

    const saved = await getItem<ActiveSessionCheckpoint | null>(
      StorageKeys.ACTIVE_LEARNING_CHECKPOINT,
      null
    );
    if (!saved || !saved.userId || !saved.startedAtMs) return;
    if (this.activeCheckpoint?.sessionId === saved.sessionId) return;

    const maxValidEndMs = Math.min(
      saved.lastHeartbeatMs + HEARTBEAT_INTERVAL_MS,
      saved.lastInteractionMs + IDLE_TIMEOUT_MS
    );

    if (maxValidEndMs - saved.startedAtMs >= 500) {
      await this.splitAndSaveSpan({
        baseId: saved.sessionId,
        userId: saved.userId,
        activityType: saved.activityType,
        referenceId: saved.referenceId,
        subjectId: saved.subjectId,
        subject: saved.subject,
        lessonId: saved.lessonId,
        lessonTitle: saved.lessonTitle,
        startMs: saved.startedAtMs,
        endMs: maxValidEndMs,
        timezone: saved.timezone,
      });
    }

    await removeItem(StorageKeys.ACTIVE_LEARNING_CHECKPOINT);
  }

  private async pauseUnlocked(explicitEndMs?: number): Promise<void> {
    const active = this.activeCheckpoint;
    if (!active) return;

    this.activeCheckpoint = null;
    await removeItem(StorageKeys.ACTIVE_LEARNING_CHECKPOINT);

    const nowMs = Date.now();
    const boundedEnd = Math.min(
      explicitEndMs ?? nowMs,
      active.lastInteractionMs + IDLE_TIMEOUT_MS,
      nowMs
    );

    if (boundedEnd - active.startedAtMs >= 500) {
      await this.splitAndSaveSpan({
        baseId: active.sessionId,
        userId: active.userId,
        activityType: active.activityType,
        referenceId: active.referenceId,
        subjectId: active.subjectId,
        subject: active.subject,
        lessonId: active.lessonId,
        lessonTitle: active.lessonTitle,
        startMs: active.startedAtMs,
        endMs: boundedEnd,
        timezone: active.timezone,
      });
    }

    this.uploadedInFlightIds.delete(active.sessionId);
  }

  async startActiveSession(params: {
    userId?: string;
    activityType: LearningActivitySession['activityType'];
    referenceId: string;
    subjectId?: SubjectId;
    lessonId?: string;
    lessonTitle?: string;
    timezone?: string;
  }): Promise<void> {
    return this.runExclusive(async () => {
      await this.recoverOrphanedSessionUnlocked();

      const session = authService.getCurrentSession();
      const userId = params.userId || session?.user?.id;
      if (!userId || session?.user?.role !== 'STUDENT') return;

      const ctx = resolveLessonSessionContext({
        activityType: params.activityType,
        referenceId: params.referenceId,
        subjectId: params.subjectId,
        lessonId: params.lessonId,
      });

      if (this.activeCheckpoint) {
        const sameTarget =
          this.activeCheckpoint.userId === userId &&
          this.activeCheckpoint.referenceId === (ctx.lessonId || params.referenceId) &&
          this.activeCheckpoint.activityType === params.activityType;

        if (sameTarget) {
          this.activeCheckpoint = {
            ...this.activeCheckpoint,
            subjectId: params.subjectId ?? this.activeCheckpoint.subjectId,
            subject: ctx.subject,
            lessonId: ctx.lessonId,
            lessonTitle: ctx.lessonTitle,
          };
          await this.recordInteractionUnlocked();
          return;
        }
        await this.pauseUnlocked(Date.now());
      }

      const nowMs = Date.now();
      const tz = resolveTimezone(params.timezone || session?.studentProfile?.timezone);
      const checkpoint: ActiveSessionCheckpoint = {
        sessionId: `lsess_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
        userId,
        activityType: params.activityType,
        referenceId: ctx.lessonId || params.referenceId,
        subjectId: params.subjectId,
        subject: ctx.subject,
        lessonId: ctx.lessonId,
        lessonTitle: ctx.lessonTitle,
        startedAtMs: nowMs,
        lastHeartbeatMs: nowMs,
        lastInteractionMs: nowMs,
        timezone: tz,
      };

      this.activeCheckpoint = checkpoint;
      this.lastThrottledUploadMs = nowMs;
      await setItem(StorageKeys.ACTIVE_LEARNING_CHECKPOINT, checkpoint);
    });
  }

  /**
   * Updates the current lesson context (subject enum, canonical lessonId, and catalog lessonTitle)
   * on an active learning session when the student opens a lesson or switches to another lesson.
   */
  async setCurrentLessonContext(params: {
    userId?: string;
    lessonId?: string | null;
    subjectId?: SubjectId;
  } | null): Promise<void> {
    return this.runExclusive(async () => {
      if (!this.activeCheckpoint) return;
      if (params?.userId && this.activeCheckpoint.userId !== params.userId) return;

      if (!params || !params.lessonId) {
        this.activeCheckpoint = {
          ...this.activeCheckpoint,
          subject: null,
          lessonId: null,
          lessonTitle: null,
        };
      } else {
        const ctx = resolveLessonSessionContext({
          activityType: 'LESSON',
          referenceId: params.lessonId,
          subjectId: params.subjectId,
          lessonId: params.lessonId,
        });
        this.activeCheckpoint = {
          ...this.activeCheckpoint,
          referenceId: ctx.lessonId || this.activeCheckpoint.referenceId,
          subjectId: params.subjectId ?? this.activeCheckpoint.subjectId,
          subject: ctx.subject,
          lessonId: ctx.lessonId,
          lessonTitle: ctx.lessonTitle,
        };
      }
      await setItem(StorageKeys.ACTIVE_LEARNING_CHECKPOINT, this.activeCheckpoint);
    });
  }

  private async recordInteractionUnlocked(): Promise<void> {
    if (!this.activeCheckpoint) return;
    const nowMs = Date.now();

    if (nowMs - this.activeCheckpoint.lastInteractionMs > IDLE_TIMEOUT_MS) {
      const stale = this.activeCheckpoint;
      const idleCutoffMs = Math.min(
        stale.lastInteractionMs + IDLE_TIMEOUT_MS,
        stale.lastHeartbeatMs + HEARTBEAT_INTERVAL_MS
      );
      this.activeCheckpoint = null;
      await removeItem(StorageKeys.ACTIVE_LEARNING_CHECKPOINT);

      if (idleCutoffMs - stale.startedAtMs >= 500) {
        await this.splitAndSaveSpan({
          baseId: stale.sessionId,
          userId: stale.userId,
          activityType: stale.activityType,
          referenceId: stale.referenceId,
          subjectId: stale.subjectId,
          startMs: stale.startedAtMs,
          endMs: idleCutoffMs,
          timezone: stale.timezone,
        });
      }

      this.uploadedInFlightIds.delete(stale.sessionId);

      const resumed: ActiveSessionCheckpoint = {
        ...stale,
        sessionId: `lsess_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
        startedAtMs: nowMs,
        lastHeartbeatMs: nowMs,
        lastInteractionMs: nowMs,
      };
      this.activeCheckpoint = resumed;
      this.lastThrottledUploadMs = nowMs;
      await setItem(StorageKeys.ACTIVE_LEARNING_CHECKPOINT, resumed);
      return;
    }

    this.activeCheckpoint = {
      ...this.activeCheckpoint,
      lastInteractionMs: nowMs,
      lastHeartbeatMs: nowMs,
    };
    await setItem(StorageKeys.ACTIVE_LEARNING_CHECKPOINT, this.activeCheckpoint);
  }

  async recordInteraction(): Promise<void> {
    return this.runExclusive(async () => {
      await this.recordInteractionUnlocked();
    });
  }

  async heartbeat(): Promise<void> {
    return this.runExclusive(async () => {
      if (!this.activeCheckpoint) return;
      const nowMs = Date.now();

      if (nowMs - this.activeCheckpoint.lastInteractionMs >= IDLE_TIMEOUT_MS) {
        await this.pauseUnlocked(this.activeCheckpoint.lastInteractionMs + IDLE_TIMEOUT_MS);
        return;
      }

      this.activeCheckpoint = {
        ...this.activeCheckpoint,
        lastHeartbeatMs: nowMs,
      };
      await setItem(StorageKeys.ACTIVE_LEARNING_CHECKPOINT, this.activeCheckpoint);

      // Throttled enqueue while active: at most once every 60s
      if (nowMs - this.lastThrottledUploadMs >= ACTIVE_UPLOAD_THROTTLE_MS) {
        this.lastThrottledUploadMs = nowMs;
        const cp = this.activeCheckpoint;
        const tz = resolveTimezone(cp.timezone);
        const day = getLocalDateKey(new Date(cp.startedAtMs), tz);
        const activeSeconds = Math.max(1, Math.round((nowMs - cp.startedAtMs) / 1000));
        const ctx = resolveLessonSessionContext({
          activityType: cp.activityType,
          referenceId: cp.referenceId,
          subjectId: cp.subjectId,
          lessonId: cp.lessonId,
        });
        this.uploadedInFlightIds.add(cp.sessionId);
        const startDt = new Date(cp.startedAtMs);
        this.enqueueSessionOp({
          id: cp.sessionId,
          userId: cp.userId,
          startedAt: formatIsoWithOffset(startDt, tz),
          endedAt: null,
          activeSeconds,
          day,
          subject: ctx.subject,
          lessonId: ctx.lessonId,
          lessonTitle: ctx.lessonTitle,
        });
      }
    });
  }

  async runOneTimeSessionContextRepair(userId: string): Promise<void> {
    if (!userId || this.repairedContextUsers.has(userId)) return;

    const flagStore = await getItem<Record<string, boolean>>(
      SESSION_CONTEXT_REPAIR_FLAG_KEY,
      {}
    );
    if (flagStore?.[userId]) {
      this.repairedContextUsers.add(userId);
      return;
    }

    // Set guards before enqueueing so retries/re-renders never loop
    this.repairedContextUsers.add(userId);
    await setItem(SESSION_CONTEXT_REPAIR_FLAG_KEY, {
      ...(flagStore && typeof flagStore === 'object' ? flagStore : {}),
      [userId]: true,
    });

    await this.runExclusive(async () => {
      const store = await this.readSessionsStore();
      const list = store[userId] || [];
      if (list.length === 0) return;

      let changed = false;
      const updatedList = list.map((sess) => {
        const needsRepair =
          sess.activityType === 'LESSON' &&
          (sess.subject === undefined || !sess.lessonId || !sess.lessonTitle);
        if (!needsRepair && sess.subject !== undefined && sess.lessonId !== undefined) {
          return sess;
        }

        const ctx = resolveLessonSessionContext({
          activityType: sess.activityType,
          referenceId: sess.referenceId,
          subjectId: sess.subjectId,
          lessonId: sess.lessonId,
        });

        changed = true;
        this.enqueueSessionOp({
          id: sess.id,
          userId: sess.userId,
          startedAt: sess.startedAt,
          endedAt: sess.endedAt,
          activeSeconds: sess.activeSeconds ?? sess.durationSeconds,
          day: sess.day || sess.dateKey,
          subject: ctx.subject,
          lessonId: ctx.lessonId,
          lessonTitle: ctx.lessonTitle,
        });

        return {
          ...sess,
          subject: ctx.subject,
          lessonId: ctx.lessonId,
          lessonTitle: ctx.lessonTitle,
        };
      });

      if (changed) {
        store[userId] = updatedList;
        await setItem(StorageKeys.LEARNING_SESSIONS, store);
      }
    });
  }

  async pauseActiveSession(explicitEndMs?: number): Promise<void> {
    return this.runExclusive(async () => {
      await this.pauseUnlocked(explicitEndMs);
    });
  }

  async endActiveSession(): Promise<void> {
    return this.runExclusive(async () => {
      await this.pauseUnlocked(Date.now());
    });
  }

  isSessionActive(): boolean {
    return this.activeCheckpoint !== null;
  }

  async mergeServerSummary(
    userId: string,
    days: { day: string; totalActiveSeconds: number; sessionCount: number }[]
  ): Promise<void> {
    if (!userId || !Array.isArray(days)) return;
    const nextMap: Record<string, number> = {};
    for (const item of days) {
      if (item?.day && typeof item.totalActiveSeconds === 'number') {
        nextMap[item.day] = Math.max(0, Math.round(item.totalActiveSeconds));
      }
    }

    await this.runExclusive(async () => {
      const meta = await this.readUserSyncMeta(userId);
      await this.writeUserSyncMeta(userId, {
        ...meta,
        serverSummaryByDay: {
          ...meta.serverSummaryByDay,
          ...nextMap,
        },
      });
      this.notifyListeners();
    });
  }

  async getServerSummaryByDay(userId?: string): Promise<Record<string, number>> {
    if (!userId) return {};
    const meta = await this.readUserSyncMeta(userId);
    return meta.serverSummaryByDay;
  }

  async getRecordedSessions(userId?: string, _timezone?: string): Promise<LearningActivitySession[]> {
    return this.runExclusive(async () => {
      await this.recoverOrphanedSessionUnlocked();
      if (!userId) return [];
      const store = await this.readSessionsStore();
      return store[userId] || [];
    });
  }

  async syncOnSignIn(_userId?: string, _timezone?: string): Promise<void> {
    // Handled centrally by syncEngine pull/merge
  }

  async retryUnsyncedOnceForAppStart(_userId?: string): Promise<void> {
    // Handled centrally by syncEngine outbox push
  }

  /**
   * Builds the fixed Sunday-to-Saturday 7-day dataset for the student's current
   * calendar week in their configured local timezone using strictly recorded XP
   * transactions and active learning sessions merged with server daily summaries.
   */
  buildWeeklySevenDayStats(params: {
    transactions: XPTransaction[];
    sessions: LearningActivitySession[];
    serverSummaryByDay?: Record<string, number>;
    timezone?: string;
    now?: Date;
  }): {
    todayDateKey: string;
    days: DailyLearningStat[];
    totalWeekSeconds: number;
  } {
    const tz = resolveTimezone(params.timezone);
    const now = params.now || new Date();
    const todayDateKey = getLocalDateKey(now, tz);

    const [y, m, d] = todayDateKey.split('-').map(Number);
    const todayUtcMidday = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const dayOfWeek = todayUtcMidday.getUTCDay(); // 0 = Sun ... 6 = Sat
    const sundayDateKey = shiftCalendarDateKey(todayDateKey, -dayOfWeek);

    const dateKeys: string[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
      dateKeys.push(shiftCalendarDateKey(sundayDateKey, offset));
    }

    const xpByDay: Record<string, number> = {};
    const seenIds = new Set<string>();
    const seenRefs = new Set<string>();

    for (const tx of params.transactions) {
      if (!tx || tx.amount <= 0) continue;
      if (seenIds.has(tx.id)) continue;
      seenIds.add(tx.id);

      const refKey = tx.referenceKey?.trim();
      if (refKey) {
        if (seenRefs.has(refKey)) continue;
        seenRefs.add(refKey);
      }

      const { day: txDayKey } = extractDayAndTime(
        { day: tx.day, time: tx.time, iso: tx.createdAt },
        tz
      );
      if (!txDayKey) continue;
      xpByDay[txDayKey] = (xpByDay[txDayKey] || 0) + tx.amount;
    }

    const localSecondsByDay: Record<string, number> = {};
    const seenSessionIds = new Set<string>();

    for (const sess of params.sessions) {
      const secs = sess?.activeSeconds ?? sess?.durationSeconds ?? 0;
      if (!sess || secs <= 0) continue;
      if (seenSessionIds.has(sess.id)) continue;
      seenSessionIds.add(sess.id);

      const { day: sessDayKey } = extractDayAndTime(
        {
          day: sess.day || sess.dateKey,
          time: sess.startTime,
          iso: sess.startedAt,
        },
        tz
      );
      if (!sessDayKey) continue;
      localSecondsByDay[sessDayKey] = (localSecondsByDay[sessDayKey] || 0) + secs;
    }

    let totalWeekSeconds = 0;
    const days: DailyLearningStat[] = dateKeys.map((dateKey) => {
      const localDaySeconds = localSecondsByDay[dateKey] || 0;
      const serverDaySeconds = params.serverSummaryByDay?.[dateKey] || 0;
      const activeSeconds = Math.max(localDaySeconds, serverDaySeconds);
      totalWeekSeconds += activeSeconds;

      return {
        dateKey,
        day: formatWeekdayShort(dateKey),
        fullDateLabel: formatReadableDate(dateKey),
        xp: xpByDay[dateKey] || 0,
        activeSeconds,
        durationSeconds: activeSeconds,
        minutes: activeSeconds > 0 ? Math.round(activeSeconds / 60) : 0,
        isToday: dateKey === todayDateKey,
      };
    });

    return {
      todayDateKey,
      days,
      totalWeekSeconds,
    };
  }
}

export const sessionTimeService = new SessionTimeService();

syncEngine.registerMergeAdapter('sessions', async (pull) => {
  if (pull.sessionSummaryDays) {
    await sessionTimeService.mergeServerSummary(pull.userId, pull.sessionSummaryDays);
  }
  await sessionTimeService.runOneTimeSessionContextRepair(pull.userId);
});
