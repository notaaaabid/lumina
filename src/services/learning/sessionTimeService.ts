// ============================================================================
// LUMINA ACTIVE LEARNING DURATION & WEEKLY ANALYTICS SERVICE
// Serialized start/pause/resume/end session tracker + Sun-Sat local-date aggregation
// ============================================================================

import { LearningActivitySession, SubjectId, XPTransaction } from '../../types';
import { getItem, removeItem, setItem, StorageKeys } from '../../lib/storage';
import { request } from '../../lib/apiClient';
import { authService } from '../auth/authService';
import { DEFAULT_TIMEZONE, getLocalDateKey, resolveTimezone } from '../rewards/xpService';

const IDLE_TIMEOUT_MS = 120 * 1000; // Pause if no interaction for 2 minutes
const HEARTBEAT_INTERVAL_MS = 15 * 1000; // Bounded recovery window for crash/force-quit
const MAX_SINGLE_SEGMENT_SECONDS = 4 * 60 * 60; // Sanity cap against system clock jumps

export interface ActiveSessionCheckpoint {
  sessionId: string;
  userId: string;
  activityType: LearningActivitySession['activityType'];
  referenceId: string;
  subjectId?: SubjectId;
  startedAtMs: number;
  lastHeartbeatMs: number;
  lastInteractionMs: number;
  timezone: string;
}

export interface DailyLearningStat {
  dateKey: string; // YYYY-MM-DD in student's configured local timezone
  day: string; // Sun..Sat
  fullDateLabel: string; // e.g. 'Thu, Dec 10'
  xp: number;
  durationSeconds: number;
  minutes: number;
  isToday: boolean;
}

type SessionStore = Record<string, LearningActivitySession[]>;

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

  private async persistSessionRecord(record: LearningActivitySession): Promise<void> {
    if (record.durationSeconds <= 0) return;

    const store = await this.readSessionsStore();
    const existing = store[record.userId] || [];
    if (existing.some((s) => s.id === record.id)) return;

    store[record.userId] = [record, ...existing].slice(0, 500);
    await setItem(StorageKeys.LEARNING_SESSIONS, store);
    this.notifyListeners();

    // Non-blocking backend sync prepared for future FastAPI/database integration
    const token = authService.getCurrentSession()?.token;
    void request('/learning/sessions', {
      method: 'POST',
      body: record,
      token,
      timeoutMs: 2500,
    }).catch(() => {});
  }

  private async splitAndSaveSpan(params: {
    baseId: string;
    userId: string;
    activityType: LearningActivitySession['activityType'];
    referenceId: string;
    subjectId?: SubjectId;
    startMs: number;
    endMs: number;
    timezone: string;
  }): Promise<void> {
    const { baseId, userId, activityType, referenceId, subjectId, startMs, endMs, timezone } =
      params;
    const elapsedMs = endMs - startMs;
    if (elapsedMs < 500) return;

    const rawSeconds = Math.max(1, Math.round(elapsedMs / 1000));
    const cappedEndMs =
      rawSeconds > MAX_SINGLE_SEGMENT_SECONDS
        ? startMs + MAX_SINGLE_SEGMENT_SECONDS * 1000
        : endMs;

    const tz = resolveTimezone(timezone);
    const startKey = getLocalDateKey(new Date(startMs), tz);
    const endKey = getLocalDateKey(new Date(cappedEndMs), tz);

    if (startKey === endKey) {
      await this.persistSessionRecord({
        id: baseId,
        userId,
        activityType,
        referenceId,
        subjectId,
        startedAt: new Date(startMs).toISOString(),
        endedAt: new Date(cappedEndMs).toISOString(),
        durationSeconds: Math.max(1, Math.round((cappedEndMs - startMs) / 1000)),
        dateKey: startKey,
        timezone: tz,
      });
      return;
    }

    // Crossed local midnight: split cleanly at the midnight boundary
    let boundaryMs = startMs;
    const stepMs = 60 * 1000;
    while (boundaryMs + stepMs < cappedEndMs) {
      if (getLocalDateKey(new Date(boundaryMs + stepMs), tz) !== startKey) {
        break;
      }
      boundaryMs += stepMs;
    }
    while (boundaryMs + 1000 < cappedEndMs) {
      if (getLocalDateKey(new Date(boundaryMs + 1000), tz) !== startKey) {
        break;
      }
      boundaryMs += 1000;
    }

    const firstPartSec = Math.max(1, Math.round((boundaryMs - startMs) / 1000));
    const secondPartSec = Math.max(1, Math.round((cappedEndMs - boundaryMs) / 1000));

    await this.persistSessionRecord({
      id: `${baseId}_d1`,
      userId,
      activityType,
      referenceId,
      subjectId,
      startedAt: new Date(startMs).toISOString(),
      endedAt: new Date(boundaryMs).toISOString(),
      durationSeconds: firstPartSec,
      dateKey: startKey,
      timezone: tz,
    });

    await this.persistSessionRecord({
      id: `${baseId}_d2`,
      userId,
      activityType,
      referenceId,
      subjectId,
      startedAt: new Date(boundaryMs).toISOString(),
      endedAt: new Date(cappedEndMs).toISOString(),
      durationSeconds: secondPartSec,
      dateKey: endKey,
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
        startMs: active.startedAtMs,
        endMs: boundedEnd,
        timezone: active.timezone,
      });
    }
  }

  async startActiveSession(params: {
    userId?: string;
    activityType: LearningActivitySession['activityType'];
    referenceId: string;
    subjectId?: SubjectId;
    timezone?: string;
  }): Promise<void> {
    return this.runExclusive(async () => {
      await this.recoverOrphanedSessionUnlocked();

      const session = authService.getCurrentSession();
      const userId = params.userId || session?.user?.id;
      if (!userId || session?.user?.role !== 'STUDENT') return;

      if (this.activeCheckpoint) {
        if (
          this.activeCheckpoint.userId === userId &&
          this.activeCheckpoint.referenceId === params.referenceId &&
          this.activeCheckpoint.activityType === params.activityType
        ) {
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
        referenceId: params.referenceId,
        subjectId: params.subjectId,
        startedAtMs: nowMs,
        lastHeartbeatMs: nowMs,
        lastInteractionMs: nowMs,
        timezone: tz,
      };

      this.activeCheckpoint = checkpoint;
      await setItem(StorageKeys.ACTIVE_LEARNING_CHECKPOINT, checkpoint);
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

      const resumed: ActiveSessionCheckpoint = {
        ...stale,
        sessionId: `lsess_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
        startedAtMs: nowMs,
        lastHeartbeatMs: nowMs,
        lastInteractionMs: nowMs,
      };
      this.activeCheckpoint = resumed;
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

  async getRecordedSessions(userId?: string): Promise<LearningActivitySession[]> {
    return this.runExclusive(async () => {
      await this.recoverOrphanedSessionUnlocked();
      if (!userId) return [];

      const store = await this.readSessionsStore();
      const localSessions = store[userId] || [];

      const token = authService.getCurrentSession()?.token;
      const apiRes = await request<LearningActivitySession[]>(
        `/learning/sessions?userId=${encodeURIComponent(userId)}`,
        { method: 'GET', token, timeoutMs: 2500 }
      );

      if (!apiRes.error && Array.isArray(apiRes.data) && apiRes.data.length > 0) {
        const mergedById = new Map<string, LearningActivitySession>();
        for (const s of localSessions) {
          if (s?.id) mergedById.set(s.id, s);
        }
        for (const s of apiRes.data) {
          if (s?.id) mergedById.set(s.id, s);
        }
        return Array.from(mergedById.values());
      }

      return localSessions;
    });
  }

  /**
   * Builds the fixed Sunday-to-Saturday 7-day dataset for the student's current
   * calendar week in their configured local timezone using strictly recorded XP
   * transactions and active learning sessions.
   */
  buildWeeklySevenDayStats(params: {
    transactions: XPTransaction[];
    sessions: LearningActivitySession[];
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

    // Deduplicate XP transactions by id and referenceKey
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

      const parsedDate = new Date(tx.createdAt);
      if (Number.isNaN(parsedDate.getTime())) continue;
      const txDayKey = getLocalDateKey(parsedDate, tz);
      xpByDay[txDayKey] = (xpByDay[txDayKey] || 0) + tx.amount;
    }

    // Sum active learning seconds per local calendar date
    const secondsByDay: Record<string, number> = {};
    const seenSessionIds = new Set<string>();

    for (const sess of params.sessions) {
      if (!sess || sess.durationSeconds <= 0) continue;
      if (seenSessionIds.has(sess.id)) continue;
      seenSessionIds.add(sess.id);

      const started = new Date(sess.startedAt);
      const sessDayKey = !Number.isNaN(started.getTime())
        ? getLocalDateKey(started, tz)
        : sess.dateKey;
      secondsByDay[sessDayKey] = (secondsByDay[sessDayKey] || 0) + sess.durationSeconds;
    }

    let totalWeekSeconds = 0;
    const dateKeySet = new Set(dateKeys);
    for (const key of dateKeySet) {
      totalWeekSeconds += secondsByDay[key] || 0;
    }

    const days: DailyLearningStat[] = dateKeys.map((dateKey) => {
      const durationSeconds = secondsByDay[dateKey] || 0;
      return {
        dateKey,
        day: formatWeekdayShort(dateKey),
        fullDateLabel: formatReadableDate(dateKey),
        xp: xpByDay[dateKey] || 0,
        durationSeconds,
        minutes: durationSeconds > 0 ? Math.round(durationSeconds / 60) : 0,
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
