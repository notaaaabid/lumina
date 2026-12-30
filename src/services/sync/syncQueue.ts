// ============================================================================
// LUMINA OFFLINE-FIRST OUTBOX QUEUE
// Persists pending mutations in AsyncStorage namespaced per Clerk user id.
// ============================================================================

import { getItem, setItem } from '../../lib/storage';
import {
  formatIsoWithOffset,
  getLocalDateKey,
  toIsoWithOffsetFromDayTime,
} from '../../utils/dateTime';
import {
  normalizeSubjectToBackend,
  resolveCanonicalLessonId,
} from '../../utils/learningMappings';

const SYNC_OUTBOX_STORAGE_KEY = '@lumina_sync_outbox_v1';
const LEGACY_ENUM_REPAIR_FLAG_KEY = '@lumina_outbox_schema_repaired_v3';
const XP_SCHEMA_REPAIR_FLAG_KEY = '@lumina_outbox_xp_reason_repaired_v1';
const SYNC_REPAIR_LESSON_IDS_V1_FLAG_KEY = 'sync_repair_lesson_ids_v1';
const SYNC_REPAIR_LESSON_IDS_FLAG_KEY = 'sync_repair_lesson_ids_v2';

const VALID_XP_REASONS = new Set([
  'ENROLLMENT',
  'LESSON_COMPLETE',
  'ONBOARDING_ASSESSMENT',
  'PERFECT_ASSESSMENT',
  'ASSIGNMENT_VERIFIED',
  'LEVEL_CLEAR',
  'ACHIEVEMENT',
  'STREAK_7',
  'STREAK_30',
  'OTHER',
]);

const XP_FIXED_AMOUNTS: Record<string, number> = {
  ENROLLMENT: 50,
  LESSON_COMPLETE: 50,
  ONBOARDING_ASSESSMENT: 100,
  PERFECT_ASSESSMENT: 50,
  ASSIGNMENT_VERIFIED: 50,
  LEVEL_CLEAR: 150,
  ACHIEVEMENT: 25,
  STREAK_7: 100,
  STREAK_30: 300,
};

export function normalizeXpAwardPayload(
  rawPayload: Record<string, unknown>,
  fallbackEventKey?: string
): { payload: Record<string, unknown>; changed: boolean } {
  const next: Record<string, unknown> = { ...rawPayload };
  let changed = false;

  const eventKey = (
    (typeof next.eventKey === 'string' && next.eventKey.trim()) ||
    fallbackEventKey ||
    ''
  ).slice(0, 200);
  if (eventKey && next.eventKey !== eventKey) {
    next.eventKey = eventKey;
    changed = true;
  }

  const rawReason = typeof next.reason === 'string' ? next.reason.trim() : '';
  const upperReason = rawReason.toUpperCase();
  let mappedReason: string = VALID_XP_REASONS.has(upperReason) ? upperReason : '';

  if (!mappedReason) {
    if (eventKey.startsWith('enroll:')) mappedReason = 'ENROLLMENT';
    else if (eventKey.startsWith('lesson:') || eventKey.startsWith('lesson_complete:'))
      mappedReason = 'LESSON_COMPLETE';
    else if (eventKey === 'assessment:onboarding' || eventKey.startsWith('onboarding_assessment'))
      mappedReason = 'ONBOARDING_ASSESSMENT';
    else if (
      eventKey.startsWith('assessment_perfect:') ||
      eventKey.startsWith('perfect_assessment:')
    )
      mappedReason = 'PERFECT_ASSESSMENT';
    else if (eventKey.startsWith('assignment_verified:')) mappedReason = 'ASSIGNMENT_VERIFIED';
    else if (eventKey.startsWith('subject_level:') || eventKey.startsWith('level_clear:'))
      mappedReason = 'LEVEL_CLEAR';
    else if (eventKey.startsWith('achievement:')) mappedReason = 'ACHIEVEMENT';
    else if (eventKey.startsWith('streak_milestone:7') || eventKey.startsWith('streak_7'))
      mappedReason = 'STREAK_7';
    else if (eventKey.startsWith('streak_milestone:30') || eventKey.startsWith('streak_30'))
      mappedReason = 'STREAK_30';
    else mappedReason = 'OTHER';

    if (!next.description && rawReason) {
      next.description = rawReason.slice(0, 160);
    }
    next.reason = mappedReason;
    changed = true;
  } else if (next.reason !== mappedReason) {
    next.reason = mappedReason;
    changed = true;
  }

  if (typeof next.description === 'string') {
    const trimmed = next.description.trim().slice(0, 160);
    if (trimmed !== next.description) {
      if (trimmed) next.description = trimmed;
      else delete next.description;
      changed = true;
    }
  }

  const fixedAmount = XP_FIXED_AMOUNTS[mappedReason];
  if (fixedAmount !== undefined && next.amount !== fixedAmount) {
    next.amount = fixedAmount;
    changed = true;
  }

  if (!next.sourceId && eventKey.includes(':')) {
    const afterColon = eventKey.slice(eventKey.indexOf(':') + 1).trim();
    if (afterColon) {
      next.sourceId = afterColon.slice(0, 200);
      changed = true;
    }
  }

  return { payload: next, changed };
}

export const BACKOFF_DELAYS_MS = [
  30 * 1000, // 30s
  60 * 1000, // 1m
  5 * 60 * 1000, // 5m
  15 * 60 * 1000, // 15m
  60 * 60 * 1000, // 1h cap
] as const;

export type SyncOpType =
  | 'LESSON_PROGRESS_UPSERT'
  | 'LESSON_COMPLETE'
  | 'ATTEMPTS_BULK'
  | 'XP_AWARD'
  | 'ASSESSMENT_ONBOARDING'
  | 'STUDENT_PROFILE_UPDATE'
  | 'ACCESSIBILITY_UPDATE'
  | 'USER_PROFILE_UPDATE'
  | 'LEARNING_SESSION_UPSERT'
  | 'NOTIFICATION_CREATE'
  | 'NOTIFICATION_MARK_READ'
  | 'NOTIFICATION_MARK_ALL_READ'
  | 'NOTIFICATION_DELETE'
  | 'ASSIGNMENT_SUBMIT';

export type SyncOpStatus = 'pending' | 'failed_permanent';

export interface SyncQueueEntry {
  opId: string;
  userId: string;
  type: SyncOpType;
  idempotencyKey?: string;
  payload: Record<string, unknown>;
  clientTime: string;
  attempts: number;
  nextRetryAt: number;
  status: SyncOpStatus;
  lastError?: string;
}

export interface SyncQueueCounts {
  pendingCount: number;
  failedPermanentCount: number;
}

type OutboxByUserMap = Record<string, SyncQueueEntry[]>;

function generateUuidV4(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (typeof g?.crypto?.randomUUID === 'function') {
    return g.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const COALESCING_MERGE_TYPES = new Set<SyncOpType>([
  'STUDENT_PROFILE_UPDATE',
  'ACCESSIBILITY_UPDATE',
  'USER_PROFILE_UPDATE',
]);

const COALESCING_REPLACE_TYPES = new Set<SyncOpType>([
  'LEARNING_SESSION_UPSERT',
  'LESSON_PROGRESS_UPSERT',
  'ATTEMPTS_BULK',
  'NOTIFICATION_MARK_ALL_READ',
]);

const DEDUP_KEEP_FIRST_TYPES = new Set<SyncOpType>([
  'LESSON_COMPLETE',
  'XP_AWARD',
  'ASSESSMENT_ONBOARDING',
  'NOTIFICATION_CREATE',
  'NOTIFICATION_MARK_READ',
  'NOTIFICATION_DELETE',
  'ASSIGNMENT_SUBMIT',
]);

class SyncQueueStore {
  private opQueue: Promise<unknown> = Promise.resolve();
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

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private async readAll(): Promise<OutboxByUserMap> {
    const raw = await getItem<OutboxByUserMap | null>(SYNC_OUTBOX_STORAGE_KEY, null);
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async writeUserQueue(userId: string, entries: SyncQueueEntry[]): Promise<void> {
    const all = await this.readAll();
    await setItem(SYNC_OUTBOX_STORAGE_KEY, {
      ...all,
      [userId]: entries,
    });
  }

  async getQueue(userId: string): Promise<SyncQueueEntry[]> {
    if (!userId) return [];
    const all = await this.readAll();
    return Array.isArray(all[userId]) ? all[userId] : [];
  }

  async getPendingOps(userId: string, nowMs: number = Date.now()): Promise<SyncQueueEntry[]> {
    const list = await this.getQueue(userId);
    return list.filter((e) => e.status === 'pending' && e.nextRetryAt <= nowMs);
  }

  async getCounts(userId: string): Promise<SyncQueueCounts> {
    const list = await this.getQueue(userId);
    let pendingCount = 0;
    let failedPermanentCount = 0;
    for (const entry of list) {
      if (entry.status === 'pending') pendingCount += 1;
      else if (entry.status === 'failed_permanent') failedPermanentCount += 1;
    }
    return { pendingCount, failedPermanentCount };
  }

  async getRepairFlags(userId: string): Promise<{
    sync_repair_lesson_ids_v1: boolean;
    sync_repair_lesson_ids_v2: boolean;
  }> {
    if (!userId) {
      return { sync_repair_lesson_ids_v1: false, sync_repair_lesson_ids_v2: false };
    }
    const [v1Store, v2Store] = await Promise.all([
      getItem<Record<string, boolean>>(SYNC_REPAIR_LESSON_IDS_V1_FLAG_KEY, {}),
      getItem<Record<string, boolean>>(SYNC_REPAIR_LESSON_IDS_FLAG_KEY, {}),
    ]);
    return {
      sync_repair_lesson_ids_v1: Boolean(v1Store?.[userId]),
      sync_repair_lesson_ids_v2: Boolean(v2Store?.[userId]),
    };
  }

  async enqueue(
    userId: string,
    params: {
      type: SyncOpType;
      idempotencyKey?: string;
      payload: Record<string, unknown>;
      clientTime?: string;
    }
  ): Promise<SyncQueueEntry | null> {
    if (!userId) return null;

    const normalizedInputPayload: Record<string, unknown> = { ...params.payload };
    if (
      typeof normalizedInputPayload.lessonId === 'string' &&
      normalizedInputPayload.lessonId.trim()
    ) {
      normalizedInputPayload.lessonId = resolveCanonicalLessonId(normalizedInputPayload.lessonId);
    }
    if (
      typeof normalizedInputPayload.subject === 'string' &&
      normalizedInputPayload.subject.trim()
    ) {
      normalizedInputPayload.subject = normalizeSubjectToBackend(normalizedInputPayload.subject);
    }
    if (params.type === 'LESSON_COMPLETE') {
      delete normalizedInputPayload.status;
    }

    const entry = await this.runExclusive(async () => {
      const list = await this.getQueue(userId);
      const clientTime = params.clientTime
        ? toIsoWithOffsetFromDayTime(
            typeof normalizedInputPayload.day === 'string'
              ? normalizedInputPayload.day
              : undefined,
            typeof normalizedInputPayload.time === 'string'
              ? normalizedInputPayload.time
              : undefined,
            params.clientTime
          )
        : formatIsoWithOffset(new Date());
      const key = params.idempotencyKey;

      const existingIdx = list.findIndex(
        (item) =>
          item.status === 'pending' &&
          item.type === params.type &&
          (key !== undefined ? item.idempotencyKey === key : item.type === 'NOTIFICATION_MARK_ALL_READ')
      );

      if (existingIdx >= 0) {
        const existing = list[existingIdx];
        if (COALESCING_MERGE_TYPES.has(params.type)) {
          const updated: SyncQueueEntry = {
            ...existing,
            payload: { ...existing.payload, ...normalizedInputPayload },
            clientTime,
            nextRetryAt: 0,
          };
          const next = [...list];
          next[existingIdx] = updated;
          await this.writeUserQueue(userId, next);
          return updated;
        }
        if (COALESCING_REPLACE_TYPES.has(params.type)) {
          const updated: SyncQueueEntry = {
            ...existing,
            payload: normalizedInputPayload,
            clientTime,
            nextRetryAt: 0,
          };
          const next = [...list];
          next[existingIdx] = updated;
          await this.writeUserQueue(userId, next);
          return updated;
        }
        if (DEDUP_KEEP_FIRST_TYPES.has(params.type)) {
          return existing;
        }
      }

      const created: SyncQueueEntry = {
        opId: generateUuidV4(),
        userId,
        type: params.type,
        idempotencyKey: key,
        payload: normalizedInputPayload,
        clientTime,
        attempts: 0,
        nextRetryAt: 0,
        status: 'pending',
      };

      await this.writeUserQueue(userId, [...list, created]);
      return created;
    });

    this.notify();
    return entry;
  }

  async applyOutcomes(
    userId: string,
    outcomes: {
      opId: string;
      outcome: 'remove' | 'failed_permanent' | 'retryable';
      error?: string;
    }[]
  ): Promise<{ backoffMsUsed: number[] }> {
    const backoffMsUsed: number[] = [];
    if (!userId || outcomes.length === 0) return { backoffMsUsed };

    const outcomeMap = new Map(outcomes.map((o) => [o.opId, o]));
    const nowMs = Date.now();

    await this.runExclusive(async () => {
      const list = await this.getQueue(userId);
      const next: SyncQueueEntry[] = [];

      for (const item of list) {
        const res = outcomeMap.get(item.opId);
        if (!res) {
          next.push(item);
          continue;
        }
        if (res.outcome === 'remove') {
          continue;
        }
        if (res.outcome === 'failed_permanent') {
          next.push({
            ...item,
            status: 'failed_permanent',
            lastError: res.error,
          });
          continue;
        }
        // retryable with exponential backoff
        const nextAttempts = item.attempts + 1;
        const delayMs =
          BACKOFF_DELAYS_MS[Math.min(nextAttempts - 1, BACKOFF_DELAYS_MS.length - 1)];
        backoffMsUsed.push(delayMs);
        next.push({
          ...item,
          attempts: nextAttempts,
          nextRetryAt: nowMs + delayMs,
          status: 'pending',
          lastError: res.error,
        });
      }

      await this.writeUserQueue(userId, next);
    });

    this.notify();
    return { backoffMsUsed };
  }

  async resetFailedPermanentToPending(userId: string): Promise<number> {
    if (!userId) return 0;
    let resetCount = 0;

    await this.runExclusive(async () => {
      const list = await this.getQueue(userId);
      const next = list.map((item) => {
        if (item.status !== 'failed_permanent') return item;
        resetCount += 1;
        return this.requeueFailedItemPreservingIdentity(item);
      });
      if (resetCount > 0) {
        await this.writeUserQueue(userId, next);
      }
    });

    if (resetCount > 0) {
      this.notify();
    }
    return resetCount;
  }

  private requeueFailedItemPreservingIdentity(item: SyncQueueEntry): SyncQueueEntry {
    let nextPayload: Record<string, unknown> = { ...item.payload };

    if (typeof nextPayload.lessonId === 'string' && nextPayload.lessonId.trim()) {
      nextPayload.lessonId = resolveCanonicalLessonId(nextPayload.lessonId);
    }
    if (typeof nextPayload.subject === 'string' && nextPayload.subject.trim()) {
      nextPayload.subject = normalizeSubjectToBackend(nextPayload.subject);
    }
    if (item.type === 'LESSON_COMPLETE') {
      // SyncLessonCompletePayloadDto does not whitelist `status`
      delete nextPayload.status;
    }
    if (nextPayload.lessonTitle === null) {
      delete nextPayload.lessonTitle;
    }
    if (Array.isArray(nextPayload.attempts)) {
      nextPayload.attempts = nextPayload.attempts.map((rawAtt) => {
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
        delete att.lessonId;
        delete att.day;
        return att;
      });
    }
    if (item.type === 'XP_AWARD') {
      nextPayload = normalizeXpAwardPayload(nextPayload, item.idempotencyKey).payload;
    }

    // Preserve original opId, idempotencyKey, payload.eventKey, and clientTime for idempotent replay
    return {
      ...item,
      payload: nextPayload,
      status: 'pending' as const,
      attempts: 0,
      nextRetryAt: 0,
      lastError: undefined,
    };
  }

  async repairFailedLessonIdsOnce(userId: string): Promise<number> {
    if (!userId) return 0;

    let repairedCount = 0;

    await this.runExclusive(async () => {
      const flagStore = await getItem<Record<string, boolean>>(SYNC_REPAIR_LESSON_IDS_FLAG_KEY, {});
      if (flagStore?.[userId]) {
        return;
      }

      const list = await this.getQueue(userId);
      if (list.length > 0) {
        const next = list.map((item) => {
          const needsRepair =
            item.status === 'failed_permanent' ||
            (item.status === 'pending' &&
              (item.nextRetryAt > 0 || item.attempts > 0 || Boolean(item.lastError)));
          if (!needsRepair) return item;
          repairedCount += 1;
          return this.requeueFailedItemPreservingIdentity(item);
        });

        if (repairedCount > 0) {
          await this.writeUserQueue(userId, next);
        }
      }

      await setItem(SYNC_REPAIR_LESSON_IDS_FLAG_KEY, {
        ...(flagStore && typeof flagStore === 'object' ? flagStore : {}),
        [userId]: true,
      });
    });

    if (repairedCount > 0) {
      this.notify();
    }
    return repairedCount;
  }

  async repairLegacyXpOutboxOnce(userId: string): Promise<number> {
    if (!userId) return 0;

    const flagStore = await getItem<Record<string, boolean>>(XP_SCHEMA_REPAIR_FLAG_KEY, {});
    if (flagStore?.[userId]) {
      return 0;
    }

    await setItem(XP_SCHEMA_REPAIR_FLAG_KEY, {
      ...(flagStore && typeof flagStore === 'object' ? flagStore : {}),
      [userId]: true,
    });

    let repairedCount = 0;

    await this.runExclusive(async () => {
      const list = await this.getQueue(userId);
      if (list.length === 0) return;

      const next = list.map((item) => {
        if (item.type !== 'XP_AWARD') return item;

        const { payload: nextPayload, changed } = normalizeXpAwardPayload(
          item.payload,
          item.idempotencyKey
        );
        const shouldRequeue =
          item.status === 'failed_permanent' ||
          changed ||
          item.nextRetryAt > 0 ||
          item.attempts > 0;

        if (!shouldRequeue) return item;
        repairedCount += 1;
        return {
          ...item,
          payload: nextPayload,
          status: 'pending' as const,
          attempts: 0,
          nextRetryAt: 0,
          lastError: undefined,
        };
      });

      if (repairedCount > 0) {
        await this.writeUserQueue(userId, next);
      }
    });

    if (repairedCount > 0) {
      this.notify();
    }
    return repairedCount;
  }

  async repairLegacyOutboxOnce(userId: string): Promise<number> {
    await this.repairFailedLessonIdsOnce(userId);
    await this.repairLegacyXpOutboxOnce(userId);
    if (!userId) return 0;

    const flagStore = await getItem<Record<string, boolean>>(LEGACY_ENUM_REPAIR_FLAG_KEY, {});
    if (flagStore?.[userId]) {
      return 0;
    }

    await setItem(LEGACY_ENUM_REPAIR_FLAG_KEY, {
      ...(flagStore && typeof flagStore === 'object' ? flagStore : {}),
      [userId]: true,
    });

    let repairedCount = 0;

    await this.runExclusive(async () => {
      const list = await this.getQueue(userId);
      if (list.length === 0) return;

      const next = list.map((item) => {
        const nextPayload: Record<string, unknown> = { ...item.payload };
        let payloadChanged = false;

        // Translate old subject enum values through mapping module
        if (typeof nextPayload.subject === 'string' && nextPayload.subject.trim()) {
          const translated = normalizeSubjectToBackend(nextPayload.subject);
          if (translated !== nextPayload.subject) {
            nextPayload.subject = translated;
            payloadChanged = true;
          }
        } else if (nextPayload.subject === null && item.type === 'LEARNING_SESSION_UPSERT') {
          delete nextPayload.subject;
          payloadChanged = true;
        }

        if (typeof nextPayload.lessonId === 'string' && nextPayload.lessonId.trim()) {
          const cid = resolveCanonicalLessonId(nextPayload.lessonId);
          if (cid !== nextPayload.lessonId) {
            nextPayload.lessonId = cid;
            payloadChanged = true;
          }
        } else if (nextPayload.lessonId === null) {
          delete nextPayload.lessonId;
          payloadChanged = true;
        }

        if (nextPayload.lessonTitle === null) {
          delete nextPayload.lessonTitle;
          payloadChanged = true;
        }

        // Clean up attempts inside LESSON_COMPLETE to match ActivityAttemptInputDto strictly
        if (Array.isArray(nextPayload.attempts)) {
          nextPayload.attempts = nextPayload.attempts.map((rawAtt) => {
            if (!rawAtt || typeof rawAtt !== 'object') return rawAtt;
            const att = { ...(rawAtt as Record<string, unknown>) };
            if (typeof att.subject === 'string' && att.subject.trim()) {
              const translated = normalizeSubjectToBackend(att.subject);
              if (translated !== att.subject) {
                att.subject = translated;
                payloadChanged = true;
              }
            }
            if (typeof att.responseTimeMs === 'number') {
              const rounded = Math.max(0, Math.round(att.responseTimeMs));
              if (rounded !== att.responseTimeMs) {
                att.responseTimeMs = rounded;
                payloadChanged = true;
              }
            }
            if (typeof att.attemptsCount === 'number') {
              const clamped = Math.max(1, Math.round(att.attemptsCount));
              if (clamped !== att.attemptsCount) {
                att.attemptsCount = clamped;
                payloadChanged = true;
              }
            }
            if (item.type === 'ATTEMPTS_BULK') {
              if (typeof att.lessonId === 'string' && att.lessonId.trim()) {
                const cid = resolveCanonicalLessonId(att.lessonId);
                if (cid !== att.lessonId) {
                  att.lessonId = cid;
                  payloadChanged = true;
                }
              }
            } else if ('lessonId' in att) {
              delete att.lessonId;
              payloadChanged = true;
            }
            if ('day' in att) {
              delete att.day;
              payloadChanged = true;
            }
            return att;
          });
        }

        // Normalize NOTIFICATION_CREATE shape (body/type/eventKey/title)
        if (item.type === 'NOTIFICATION_CREATE') {
          if (typeof nextPayload.body !== 'string' && typeof nextPayload.message === 'string') {
            nextPayload.body = nextPayload.message.slice(0, 2000);
            delete nextPayload.message;
            payloadChanged = true;
          }
          if (typeof nextPayload.title === 'string' && nextPayload.title.length > 200) {
            nextPayload.title = nextPayload.title.slice(0, 200);
            payloadChanged = true;
          }
          if (typeof nextPayload.eventKey === 'string' && nextPayload.eventKey.length > 160) {
            nextPayload.eventKey = nextPayload.eventKey.slice(0, 160);
            payloadChanged = true;
          }
          if (
            typeof nextPayload.type !== 'string' ||
            !['SYSTEM', 'ASSIGNMENT', 'SESSION', 'ACHIEVEMENT', 'XP', 'MESSAGE'].includes(
              nextPayload.type
            )
          ) {
            nextPayload.type = 'SYSTEM';
            payloadChanged = true;
          }
        }

        // Strip disallowed time-only / non-whitelisted fields from DTO payloads
        for (const extraKey of ['time', 'startTime', 'endTime', 'readDay', 'readTime']) {
          if (extraKey in nextPayload) {
            delete nextPayload[extraKey];
            payloadChanged = true;
          }
        }

        if (item.type === 'LEARNING_SESSION_UPSERT') {
          if (
            nextPayload.activeSeconds === undefined &&
            typeof nextPayload.durationSeconds === 'number'
          ) {
            nextPayload.activeSeconds = Math.min(
              86400,
              Math.max(0, Math.round(nextPayload.durationSeconds))
            );
            delete nextPayload.durationSeconds;
            payloadChanged = true;
          }
          if (nextPayload.endedAt === null || nextPayload.endedAt === '') {
            delete nextPayload.endedAt;
            payloadChanged = true;
          }
          if (typeof nextPayload.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(nextPayload.day)) {
            const parsedClient = new Date(item.clientTime);
            nextPayload.day = Number.isNaN(parsedClient.getTime())
              ? getLocalDateKey(new Date())
              : getLocalDateKey(parsedClient);
            payloadChanged = true;
          }
        } else if ('day' in nextPayload) {
          delete nextPayload.day;
          payloadChanged = true;
        }

        const nextClientTime = toIsoWithOffsetFromDayTime(
          typeof item.payload?.day === 'string' ? item.payload.day : undefined,
          typeof item.payload?.time === 'string' ? item.payload.time : undefined,
          item.clientTime
        );

        const isLegacyEnumOrShapeFailure =
          item.status === 'failed_permanent' &&
          (payloadChanged ||
            (typeof item.lastError === 'string' &&
              /subject|enum|should not exist|reading|writing|science|social_emotional|must be|endedAt|body/i.test(
                item.lastError
              )));

        // Also clear stale backoff on pending items stuck from earlier batch rejections
        const isStuckPending = item.status === 'pending' && (item.nextRetryAt > 0 || item.attempts > 0);

        if (isLegacyEnumOrShapeFailure || isStuckPending) {
          repairedCount += 1;
          return {
            ...item,
            payload: nextPayload,
            clientTime: nextClientTime,
            status: 'pending' as const,
            attempts: 0,
            nextRetryAt: 0,
            lastError: undefined,
          };
        }

        if (payloadChanged || nextClientTime !== item.clientTime) {
          return {
            ...item,
            payload: nextPayload,
            clientTime: nextClientTime,
          };
        }

        return item;
      });

      await this.writeUserQueue(userId, next);
    });

    if (repairedCount > 0) {
      this.notify();
    }
    return repairedCount;
  }

  async clearUserQueue(userId: string): Promise<void> {
    if (!userId) return;
    await this.runExclusive(async () => {
      const all = await this.readAll();
      if (userId in all) {
        const next = { ...all };
        delete next[userId];
        await setItem(SYNC_OUTBOX_STORAGE_KEY, next);
      }
    });
    this.notify();
  }
}

export const syncQueue = new SyncQueueStore();
