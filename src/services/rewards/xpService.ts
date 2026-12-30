// ============================================================================
// LUMINA CENTRALIZED XP REWARD & STREAK SYSTEM
// Single source of truth for XP values, transactions, idempotency, and calendar-day streaks
// ============================================================================

import { BackendXpReason, StudentProfile, XPRewardType, XPTransaction } from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { ApiResponse, request } from '../../lib/apiClient';
import { authService, DEFAULT_STUDENT_TIMEZONE } from '../auth/authService';
import { feedbackService } from '../feedback/feedbackService';
import { syncEngine } from '../sync/syncEngine';
import { syncQueue, type SyncQueueEntry } from '../sync/syncQueue';
import { notificationService } from '../notifications/notificationService';
import { resolveCanonicalLessonId } from '../../utils/learningMappings';
import { contentService } from '../learning/contentService';
import {
  compareDayAndTime,
  extractDayAndTime,
  formatIsoWithOffset,
  getLocalTimeKey,
  toIsoWithOffsetFromDayTime,
} from '../../utils/dateTime';

export const DEFAULT_TIMEZONE = DEFAULT_STUDENT_TIMEZONE; // 'Asia/Kolkata'

/**
 * Matches backend XP_REASON_AMOUNTS in lumina-backend/src/xp/xp.constants.ts.
 * ENROLLMENT (50 XP) is created only by the backend on first sign-in and pulled via sync.
 */
export const XP_REWARD_RULES = {
  ENROLLMENT: 50,
  LESSON_COMPLETION: 50,
  ASSESSMENT_COMPLETION: 100,
  PERFECT_TEST_BONUS: 50,
  ASSIGNMENT_VERIFIED: 50,
  SUBJECT_LEVEL_COMPLETION: 150,
  ACHIEVEMENT_UNLOCK: 25,
  STREAK_7_DAY: 100,
  STREAK_30_DAY: 300,
} as const;

export const XP_REASON_AMOUNTS: Partial<Record<BackendXpReason, number>> = {
  ENROLLMENT: XP_REWARD_RULES.ENROLLMENT,
  LESSON_COMPLETE: XP_REWARD_RULES.LESSON_COMPLETION,
  ONBOARDING_ASSESSMENT: XP_REWARD_RULES.ASSESSMENT_COMPLETION,
  PERFECT_ASSESSMENT: XP_REWARD_RULES.PERFECT_TEST_BONUS,
  ASSIGNMENT_VERIFIED: XP_REWARD_RULES.ASSIGNMENT_VERIFIED,
  LEVEL_CLEAR: XP_REWARD_RULES.SUBJECT_LEVEL_COMPLETION,
  ACHIEVEMENT: XP_REWARD_RULES.ACHIEVEMENT_UNLOCK,
  STREAK_7: XP_REWARD_RULES.STREAK_7_DAY,
  STREAK_30: XP_REWARD_RULES.STREAK_30_DAY,
};

export const XP_TYPE_TO_BACKEND_REASON: Record<XPRewardType, BackendXpReason> = {
  ENROLLMENT: 'ENROLLMENT',
  LESSON_COMPLETION: 'LESSON_COMPLETE',
  ASSESSMENT_COMPLETION: 'ONBOARDING_ASSESSMENT',
  PERFECT_TEST_BONUS: 'PERFECT_ASSESSMENT',
  ASSIGNMENT_VERIFIED: 'ASSIGNMENT_VERIFIED',
  SUBJECT_LEVEL_COMPLETION: 'LEVEL_CLEAR',
  ACHIEVEMENT_UNLOCK: 'ACHIEVEMENT',
  STREAK_MILESTONE: 'STREAK_7',
  OTHER: 'OTHER',
};

export const XP_REASON_LABELS: Record<BackendXpReason, string> = {
  ENROLLMENT: 'Welcome Bonus',
  LESSON_COMPLETE: 'Lesson Completed',
  ONBOARDING_ASSESSMENT: 'Onboarding Assessment',
  PERFECT_ASSESSMENT: 'Perfect Assessment',
  ASSIGNMENT_VERIFIED: 'Assignment Verified',
  LEVEL_CLEAR: 'Level Cleared',
  ACHIEVEMENT: 'Achievement Unlocked',
  STREAK_7: '7-Day Streak',
  STREAK_30: '30-Day Streak',
  OTHER: 'Bonus XP',
};

export function mapXpToBackendReason(
  type: XPRewardType,
  referenceKey?: string,
  amount?: number
): BackendXpReason {
  if (type === 'STREAK_MILESTONE') {
    const resolved: BackendXpReason =
      referenceKey && /30/.test(referenceKey) ? 'STREAK_30' : 'STREAK_7';
    if (amount !== undefined && XP_REASON_AMOUNTS[resolved] !== amount) {
      return 'OTHER';
    }
    return resolved;
  }

  const mapped = XP_TYPE_TO_BACKEND_REASON[type] || 'OTHER';
  const expectedAmount = XP_REASON_AMOUNTS[mapped];
  if (expectedAmount !== undefined && amount !== undefined && amount !== expectedAmount) {
    return 'OTHER';
  }
  return mapped;
}

export function deriveSourceIdFromReferenceKey(referenceKey?: string): string | undefined {
  if (!referenceKey) return undefined;
  const idx = referenceKey.indexOf(':');
  if (idx < 0) return undefined;
  const after = referenceKey.slice(idx + 1).trim();
  return after ? after.slice(0, 200) : undefined;
}

export function getXpTransactionBackendReason(
  tx: Pick<XPTransaction, 'reason' | 'type' | 'referenceKey'>
): BackendXpReason {
  if (tx.reason) return tx.reason;
  if (tx.type === 'STREAK_MILESTONE') {
    return /30/.test(tx.referenceKey || '') ? 'STREAK_30' : 'STREAK_7';
  }
  return XP_TYPE_TO_BACKEND_REASON[tx.type] || 'OTHER';
}

export function getXpTransactionReasonLabel(
  tx: Pick<XPTransaction, 'reason' | 'type' | 'referenceKey'>
): string {
  return XP_REASON_LABELS[getXpTransactionBackendReason(tx)] || 'Bonus XP';
}

export interface RemoteXpTransactionDto {
  id: string;
  userId?: string;
  amount: number;
  reason: BackendXpReason | string;
  description?: string | null;
  sourceId?: string | null;
  eventKey: string;
  day?: string;
  time?: string;
  createdAt?: string;
}

export function resolveTimezone(timezone?: string): string {
  const candidate = timezone?.trim();
  if (!candidate) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/**
 * Returns the YYYY-MM-DD calendar date in the student's configured timezone
 * (defaults to 'Asia/Kolkata'). Never uses UTC boundaries for day checks.
 */
export function getLocalDateKey(
  date: Date = new Date(),
  timezone: string = DEFAULT_TIMEZONE
): string {
  const tz = resolveTimezone(timezone);
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback below if Intl timeZone support is unavailable
  }

  if (tz === 'Asia/Kolkata') {
    const istDate = new Date(date.getTime() + 330 * 60 * 1000);
    const y = istDate.getUTCFullYear();
    const m = String(istDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(istDate.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffCalendarDays(fromDateKey: string, toDateKey: string): number {
  const [y1, m1, d1] = fromDateKey.split('-').map(Number);
  const [y2, m2, d2] = toDateKey.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((utc2 - utc1) / 86400000);
}

/**
 * Computes the effective active streak for UI display without mutating storage.
 * If 1 or more full calendar days have been missed (dayDiff >= 2), active streak is 0
 * until the next qualifying activity starts Day 1.
 */
export function computeEffectiveStreak(
  streakCount: number,
  lastActivityDate?: string,
  timezone: string = DEFAULT_TIMEZONE,
  now: Date = new Date()
): number {
  if (!lastActivityDate || streakCount <= 0) return 0;
  const todayKey = getLocalDateKey(now, timezone);
  const dayDiff = diffCalendarDays(lastActivityDate, todayKey);
  if (dayDiff >= 2) return 0;
  return streakCount;
}

function computeNextStreakTransition(
  profile: Pick<StudentProfile, 'streakCount' | 'maxStreakCount' | 'lastActivityDate'> | undefined,
  todayKey: string
): {
  nextStreak: number;
  maxStreak: number;
  streakResetOccurred: boolean;
  changed: boolean;
} {
  const currentStreak = profile?.streakCount ?? 0;
  const currentMax = profile?.maxStreakCount ?? currentStreak;
  const lastDate = profile?.lastActivityDate;

  if (!lastDate || currentStreak <= 0) {
    return {
      nextStreak: 1,
      maxStreak: Math.max(currentMax, 1),
      streakResetOccurred: false,
      changed: true,
    };
  }

  const diff = diffCalendarDays(lastDate, todayKey);
  if (diff <= 0) {
    // Same calendar day (or negative clock drift): preserve streak without double-incrementing
    const kept = Math.max(1, currentStreak);
    return {
      nextStreak: kept,
      maxStreak: Math.max(currentMax, kept),
      streakResetOccurred: false,
      changed: false,
    };
  }

  if (diff === 1) {
    const incremented = currentStreak + 1;
    return {
      nextStreak: incremented,
      maxStreak: Math.max(currentMax, incremented),
      streakResetOccurred: false,
      changed: true,
    };
  }

  // diff >= 2: missed at least one complete calendar day -> reset to Day 1
  return {
    nextStreak: 1,
    maxStreak: Math.max(currentMax, 1),
    streakResetOccurred: currentStreak > 0,
    changed: true,
  };
}

class XPService {
  private listeners = new Set<() => void>();
  private openingLocks = new Map<string, Promise<{
    streakCount: number;
    streakResetOccurred: boolean;
    lastActivityDate: string;
    timezone: string;
    xpAwarded: number;
    totalXP: number;
    updated: boolean;
  }>>();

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

  private async readTransactionsStore(): Promise<Record<string, XPTransaction[]>> {
    const raw = await getItem<Record<string, XPTransaction[]> | null>(
      StorageKeys.XP_TRANSACTIONS,
      null
    );
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  async getTransactionHistory(userId?: string): Promise<XPTransaction[]> {
    if (!userId) return [];
    const store = await this.readTransactionsStore();
    return store[userId] || [];
  }

  async getLedgerTotal(userId?: string): Promise<number> {
    if (!userId) return 0;
    const list = await this.getTransactionHistory(userId);
    return list.reduce((sum, tx) => sum + (tx.amount > 0 ? tx.amount : 0), 0);
  }

  private async applyStreakMilestoneBonuses(params: {
    userId: string;
    nextStreak: number;
    awardedSet: Set<string>;
    nowIso: string;
    dayKey: string;
    timeKey: string;
    txStore: Record<string, XPTransaction[]>;
  }): Promise<number> {
    const { userId, nextStreak, awardedSet, nowIso, dayKey, timeKey, txStore } = params;
    const existingTxs = txStore[userId] || [];
    let milestoneBonusXP = 0;

    if (
      nextStreak >= 7 &&
      !awardedSet.has('streak_milestone:7') &&
      !existingTxs.some((t) => t.referenceKey === 'streak_milestone:7')
    ) {
      awardedSet.add('streak_milestone:7');
      milestoneBonusXP += XP_REWARD_RULES.STREAK_7_DAY;
      const m7: XPTransaction = {
        id: 'xp_s7_' + Date.now(),
        userId,
        type: 'STREAK_MILESTONE',
        reason: 'STREAK_7',
        sourceId: '7',
        referenceKey: 'streak_milestone:7',
        amount: XP_REWARD_RULES.STREAK_7_DAY,
        description: '7-day learning streak milestone bonus',
        createdAt: nowIso,
        day: dayKey,
        time: timeKey,
      };
      txStore[userId] = [m7, ...(txStore[userId] || [])];
      await setItem(StorageKeys.XP_TRANSACTIONS, txStore);
      this.notifyListeners();
      void syncEngine.enqueueAndSchedule(userId, {
        type: 'XP_AWARD',
        idempotencyKey: 'streak_milestone:7',
        payload: {
          reason: 'STREAK_7',
          amount: m7.amount,
          eventKey: 'streak_milestone:7',
          description: m7.description.slice(0, 160),
          sourceId: '7',
          createdAt: nowIso,
        },
        clientTime: nowIso,
      });
      void notificationService.notifyStreakNotice({
        userId,
        days: 7,
        xpAwarded: m7.amount,
      });
    }

    if (
      nextStreak >= 30 &&
      !awardedSet.has('streak_milestone:30') &&
      !existingTxs.some((t) => t.referenceKey === 'streak_milestone:30')
    ) {
      awardedSet.add('streak_milestone:30');
      milestoneBonusXP += XP_REWARD_RULES.STREAK_30_DAY;
      const m30: XPTransaction = {
        id: 'xp_s30_' + Date.now(),
        userId,
        type: 'STREAK_MILESTONE',
        reason: 'STREAK_30',
        sourceId: '30',
        referenceKey: 'streak_milestone:30',
        amount: XP_REWARD_RULES.STREAK_30_DAY,
        description: '30-day learning streak milestone bonus',
        createdAt: nowIso,
        day: dayKey,
        time: timeKey,
      };
      txStore[userId] = [m30, ...(txStore[userId] || [])];
      await setItem(StorageKeys.XP_TRANSACTIONS, txStore);
      this.notifyListeners();
      void syncEngine.enqueueAndSchedule(userId, {
        type: 'XP_AWARD',
        idempotencyKey: 'streak_milestone:30',
        payload: {
          reason: 'STREAK_30',
          amount: m30.amount,
          eventKey: 'streak_milestone:30',
          description: m30.description.slice(0, 160),
          sourceId: '30',
          createdAt: nowIso,
        },
        clientTime: nowIso,
      });
      void notificationService.notifyStreakNotice({
        userId,
        days: 30,
        xpAwarded: m30.amount,
      });
    }

    if (milestoneBonusXP > 0) {
      void feedbackService.trigger('MILESTONE_REACHED');
    }

    return milestoneBonusXP;
  }

  /**
   * Processes a qualifying authenticated student app opening once per calendar day
   * in the student's configured local timezone (defaulting to Asia/Kolkata).
   */
  async recordQualifyingAppOpen(params?: {
    userId?: string;
    timezone?: string;
    now?: Date;
  }): Promise<{
    streakCount: number;
    streakResetOccurred: boolean;
    lastActivityDate?: string;
    timezone: string;
    xpAwarded: number;
    totalXP: number;
    updated: boolean;
  }> {
    const session = authService.getCurrentSession();
    const user = session?.user;
    const profile = session?.studentProfile;
    const activeUserId = params?.userId || user?.id;

    // Never count unauthenticated sessions, login screens, or non-student roles
    if (!activeUserId || !user || user.role !== 'STUDENT' || !profile) {
      return {
        streakCount: 0,
        streakResetOccurred: false,
        lastActivityDate: undefined,
        timezone: resolveTimezone(params?.timezone),
        xpAwarded: 0,
        totalXP: 0,
        updated: false,
      };
    }

    const existingLock = this.openingLocks.get(activeUserId);
    if (existingLock) {
      return existingLock;
    }

    const task = (async () => {
      const latestSession = authService.getCurrentSession();
      const latestProfile = latestSession?.studentProfile || profile;
      const resolvedTimezone = resolveTimezone(params?.timezone || latestProfile?.timezone);
      const now = params?.now || new Date();
      const todayKey = getLocalDateKey(now, resolvedTimezone);

      // Idempotent guard: once today's qualifying open has already been recorded, do not re-process
      if (
        latestProfile.lastActivityDate === todayKey &&
        (latestProfile.streakCount ?? 0) >= 1 &&
        resolveTimezone(latestProfile.timezone) === resolvedTimezone
      ) {
        return {
          streakCount: latestProfile.streakCount,
          streakResetOccurred: false,
          lastActivityDate: todayKey,
          timezone: resolvedTimezone,
          xpAwarded: 0,
          totalXP: latestProfile.totalXP ?? 0,
          updated: false,
        };
      }

      const transition = computeNextStreakTransition(latestProfile, todayKey);
      const txStore = await this.readTransactionsStore();
      const awardedSet = new Set(latestProfile.awardedActivityIds || []);
      const nowIso = formatIsoWithOffset(now, resolvedTimezone);
      const timeKey = getLocalTimeKey(now, resolvedTimezone);

      const milestoneBonusXP = await this.applyStreakMilestoneBonuses({
        userId: activeUserId,
        nextStreak: transition.nextStreak,
        awardedSet,
        nowIso,
        dayKey: todayKey,
        timeKey,
        txStore,
      });

      const activeDaysSet = new Set(latestProfile.activeLearningDays || []);
      activeDaysSet.add(todayKey);

      const nextTotalXP = (latestProfile.totalXP ?? 0) + milestoneBonusXP;
      const tzChanged = resolveTimezone(latestProfile.timezone) !== resolvedTimezone;

      await authService.updateStudentProfile(
        {
          streakCount: transition.nextStreak,
          maxStreakCount: transition.maxStreak,
          lastActivityDate: todayKey,
          timezone: resolvedTimezone,
          activeLearningDays: Array.from(activeDaysSet),
          totalXP: nextTotalXP,
          awardedActivityIds: Array.from(awardedSet),
        },
        { skipSyncEnqueue: !tzChanged }
      );

      return {
        streakCount: transition.nextStreak,
        streakResetOccurred: transition.streakResetOccurred,
        lastActivityDate: todayKey,
        timezone: resolvedTimezone,
        xpAwarded: milestoneBonusXP,
        totalXP: nextTotalXP,
        updated: transition.changed || milestoneBonusXP > 0 || tzChanged,
      };
    })();

    this.openingLocks.set(activeUserId, task);
    try {
      return await task;
    } finally {
      this.openingLocks.delete(activeUserId);
    }
  }

  /**
   * Awards XP idempotently using a unique referenceKey and records a transaction record.
   * Updates streak safely using calendar dates in the student's configured local timezone.
   * Always persists locally immediately and enqueues to the outbox (unless skipQueue is true).
   */
  async awardReward(params: {
    userId?: string;
    type: XPRewardType;
    referenceKey: string;
    sourceId?: string;
    amountOverride?: number;
    description: string;
    countsForStreak?: boolean;
    incrementCompletedActivities?: number;
    incrementEligibleActivities?: number;
    incrementAssessments?: number;
    incrementPerfectScores?: number;
    timezone?: string;
    now?: Date;
    skipQueue?: boolean;
  }): Promise<{
    xpAwarded: number;
    duplicatePrevented: boolean;
    totalXP: number;
    streakCount: number;
    streakResetOccurred: boolean;
    transaction: XPTransaction | null;
  }> {
    const activeUserId = params.userId || authService.getCurrentUser()?.id;
    const session = authService.getCurrentSession();
    const profile = session?.studentProfile;
    const resolvedTimezone = resolveTimezone(params.timezone || profile?.timezone);
    const now = params.now || new Date();
    const todayKey = getLocalDateKey(now, resolvedTimezone);

    const configuredAmount =
      params.amountOverride !== undefined
        ? params.amountOverride
        : params.type === 'ENROLLMENT'
        ? XP_REWARD_RULES.ENROLLMENT
        : params.type === 'LESSON_COMPLETION'
        ? XP_REWARD_RULES.LESSON_COMPLETION
        : params.type === 'ASSESSMENT_COMPLETION'
        ? XP_REWARD_RULES.ASSESSMENT_COMPLETION
        : params.type === 'PERFECT_TEST_BONUS'
        ? XP_REWARD_RULES.PERFECT_TEST_BONUS
        : params.type === 'ASSIGNMENT_VERIFIED'
        ? XP_REWARD_RULES.ASSIGNMENT_VERIFIED
        : params.type === 'SUBJECT_LEVEL_COMPLETION'
        ? XP_REWARD_RULES.SUBJECT_LEVEL_COMPLETION
        : params.type === 'ACHIEVEMENT_UNLOCK'
        ? XP_REWARD_RULES.ACHIEVEMENT_UNLOCK
        : 0;

    const txStore = await this.readTransactionsStore();
    const userTxs = activeUserId ? txStore[activeUserId] || [] : [];
    const awardedSet = new Set(profile?.awardedActivityIds || []);
    const alreadyAwarded =
      awardedSet.has(params.referenceKey) ||
      userTxs.some((t) => t.referenceKey === params.referenceKey);

    const xpAwarded = alreadyAwarded ? 0 : Math.max(0, Math.round(configuredAmount));
    const nowIso = formatIsoWithOffset(now, resolvedTimezone);
    const timeKey = getLocalTimeKey(now, resolvedTimezone);
    const backendReason = mapXpToBackendReason(params.type, params.referenceKey, xpAwarded);
    const resolvedSourceId = (
      params.sourceId ||
      deriveSourceIdFromReferenceKey(params.referenceKey) ||
      ''
    ).trim();
    const cleanDescription = params.description.trim().slice(0, 160);

    let createdTx: XPTransaction | null = null;
    if (!alreadyAwarded && xpAwarded > 0 && activeUserId) {
      createdTx = {
        id: 'xp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        userId: activeUserId,
        type: params.type,
        reason: backendReason,
        ...(resolvedSourceId ? { sourceId: resolvedSourceId } : {}),
        referenceKey: params.referenceKey,
        amount: xpAwarded,
        description: cleanDescription,
        createdAt: nowIso,
        day: todayKey,
        time: timeKey,
      };
      txStore[activeUserId] = [createdTx, ...userTxs];
      await setItem(StorageKeys.XP_TRANSACTIONS, txStore);
      awardedSet.add(params.referenceKey);
      this.notifyListeners();

      if (!params.skipQueue) {
        void syncEngine.enqueueAndSchedule(activeUserId, {
          type: 'XP_AWARD',
          idempotencyKey: params.referenceKey,
          payload: {
            reason: backendReason,
            amount: xpAwarded,
            eventKey: params.referenceKey.slice(0, 200),
            description: cleanDescription,
            ...(resolvedSourceId ? { sourceId: resolvedSourceId.slice(0, 200) } : {}),
            createdAt: nowIso,
          },
          clientTime: nowIso,
        });
      }
    }

    let nextStreak = profile?.streakCount ?? 0;
    let maxStreak = profile?.maxStreakCount ?? nextStreak;
    let streakResetOccurred = false;
    let nextLastDate = profile?.lastActivityDate;
    const activeDaysSet = new Set(profile?.activeLearningDays || []);

    if (params.countsForStreak) {
      activeDaysSet.add(todayKey);
      const transition = computeNextStreakTransition(profile, todayKey);
      nextStreak = transition.nextStreak;
      maxStreak = transition.maxStreak;
      streakResetOccurred = transition.streakResetOccurred;
      nextLastDate = todayKey;
    }

    let milestoneBonusXP = 0;
    if (params.countsForStreak && activeUserId) {
      milestoneBonusXP = await this.applyStreakMilestoneBonuses({
        userId: activeUserId,
        nextStreak,
        awardedSet,
        nowIso,
        dayKey: todayKey,
        timeKey,
        txStore,
      });
    }

    const latestList = activeUserId ? txStore[activeUserId] || [] : [];
    const ledgerTotal = latestList.reduce(
      (sum, tx) => sum + (tx.amount > 0 ? tx.amount : 0),
      0
    );
    const nextTotalXP = activeUserId
      ? ledgerTotal
      : (profile?.totalXP ?? 0) + xpAwarded + milestoneBonusXP;
    const nextCompletedActivities =
      (profile?.completedActivitiesCount ?? 0) +
      (alreadyAwarded ? 0 : params.incrementCompletedActivities ?? 0);
    const nextEligibleActivities =
      (profile?.completedEligibleActivitiesCount ?? 0) +
      (alreadyAwarded ? 0 : params.incrementEligibleActivities ?? 0);
    const nextAssessments =
      (profile?.completedAssessmentsCount ?? 0) +
      (alreadyAwarded ? 0 : params.incrementAssessments ?? 0);
    const nextPerfectScores =
      (profile?.perfectScoreCount ?? 0) +
      (alreadyAwarded ? 0 : params.incrementPerfectScores ?? 0);

    await authService.updateStudentProfile(
      {
        totalXP: nextTotalXP,
        streakCount: nextStreak,
        maxStreakCount: maxStreak,
        lastActivityDate: nextLastDate,
        timezone: resolvedTimezone,
        activeLearningDays: Array.from(activeDaysSet),
        completedActivitiesCount: nextCompletedActivities,
        completedEligibleActivitiesCount: nextEligibleActivities,
        completedAssessmentsCount: nextAssessments,
        perfectScoreCount: nextPerfectScores,
        awardedActivityIds: Array.from(awardedSet),
      },
      { skipSyncEnqueue: true }
    );

    return {
      xpAwarded: xpAwarded + milestoneBonusXP,
      duplicatePrevented: alreadyAwarded,
      totalXP: nextTotalXP,
      streakCount: nextStreak,
      streakResetOccurred,
      transaction: createdTx,
    };
  }

  private async fetchAllServerTransactions(): Promise<RemoteXpTransactionDto[] | null> {
    const collected: RemoteXpTransactionDto[] = [];
    let cursor: string | null = null;

    for (let page = 0; page < 20; page += 1) {
      const qs: string = cursor
        ? `/xp/transactions?limit=100&cursor=${encodeURIComponent(cursor)}`
        : '/xp/transactions?limit=100';
      const res: ApiResponse<{
        items?: RemoteXpTransactionDto[];
        nextCursor?: string | null;
        hasMore?: boolean;
      }> = await request(qs, { method: 'GET', timeoutMs: 10000 });

      if (res.error || !res.data || !Array.isArray(res.data.items)) {
        return page === 0 ? null : collected;
      }

      collected.push(...res.data.items);
      if (!res.data.hasMore || !res.data.nextCursor) {
        break;
      }
      cursor = res.data.nextCursor;
    }

    return collected;
  }

  async mergeFromBackend(
    userId: string,
    remoteTransactions: RemoteXpTransactionDto[] | null,
    serverTotalXp?: number | null,
    pendingOutbox: SyncQueueEntry[] = []
  ): Promise<void> {
    if (!userId) return;

    let remoteList = Array.isArray(remoteTransactions) ? remoteTransactions : null;
    if (remoteList === null && typeof serverTotalXp === 'number') {
      const localCurrent = await this.getLedgerTotal(userId);
      if (serverTotalXp > localCurrent) {
        remoteList = await this.fetchAllServerTransactions();
      }
    }
    if (!remoteList) return;

    const tz = resolveTimezone(authService.getCurrentSession()?.studentProfile?.timezone);

    const canonicalizeEventKey = (rawKey: string): string => {
      if (rawKey.startsWith('lesson_complete:')) {
        const lid = resolveCanonicalLessonId(rawKey.slice('lesson_complete:'.length));
        return `lesson:${lid}`;
      }
      if (rawKey.startsWith('lesson:')) {
        const lid = resolveCanonicalLessonId(rawKey.slice('lesson:'.length));
        return `lesson:${lid}`;
      }
      if (rawKey === 'onboarding_assessment') {
        return 'assessment:onboarding';
      }
      return rawKey;
    };

    const resolveTypes = (
      canonicalKey: string,
      remoteReason?: string,
      existingType?: XPRewardType
    ): { type: XPRewardType; reason: BackendXpReason } => {
      const upper = typeof remoteReason === 'string' ? remoteReason.trim().toUpperCase() : '';
      const validReasons: BackendXpReason[] = [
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
      ];
      if (validReasons.includes(upper as BackendXpReason)) {
        const r = upper as BackendXpReason;
        const mapBack: Record<BackendXpReason, XPRewardType> = {
          ENROLLMENT: 'ENROLLMENT',
          LESSON_COMPLETE: 'LESSON_COMPLETION',
          ONBOARDING_ASSESSMENT: 'ASSESSMENT_COMPLETION',
          PERFECT_ASSESSMENT: 'PERFECT_TEST_BONUS',
          ASSIGNMENT_VERIFIED: 'ASSIGNMENT_VERIFIED',
          LEVEL_CLEAR: 'SUBJECT_LEVEL_COMPLETION',
          ACHIEVEMENT: 'ACHIEVEMENT_UNLOCK',
          STREAK_7: 'STREAK_MILESTONE',
          STREAK_30: 'STREAK_MILESTONE',
          OTHER: existingType || 'OTHER',
        };
        return { type: mapBack[r], reason: r };
      }

      const inferredType: XPRewardType =
        canonicalKey.startsWith('enroll:')
          ? 'ENROLLMENT'
          : canonicalKey.startsWith('lesson:')
            ? 'LESSON_COMPLETION'
            : canonicalKey === 'assessment:onboarding'
              ? 'ASSESSMENT_COMPLETION'
              : canonicalKey.startsWith('assessment_perfect:') ||
                  canonicalKey.startsWith('perfect_assessment:')
                ? 'PERFECT_TEST_BONUS'
                : canonicalKey.startsWith('assignment_verified:')
                  ? 'ASSIGNMENT_VERIFIED'
                  : canonicalKey.startsWith('subject_level:') || canonicalKey.startsWith('level_clear:')
                    ? 'SUBJECT_LEVEL_COMPLETION'
                    : canonicalKey.startsWith('streak_milestone:') ||
                        canonicalKey.startsWith('streak_7') ||
                        canonicalKey.startsWith('streak_30')
                      ? 'STREAK_MILESTONE'
                      : existingType || 'ACHIEVEMENT_UNLOCK';

      return {
        type: inferredType,
        reason: mapXpToBackendReason(inferredType, canonicalKey),
      };
    };

    const txStore = await this.readTransactionsStore();
    const localList = txStore[userId] || [];
    const byCanonicalKey = new Map<string, XPTransaction>();

    for (const localTx of localList) {
      const key = canonicalizeEventKey(localTx.referenceKey || localTx.id);
      if (!byCanonicalKey.has(key)) {
        const dtParts = extractDayAndTime(
          { day: localTx.day, time: localTx.time, iso: localTx.createdAt },
          tz
        );
        const resolved = resolveTypes(key, localTx.reason, localTx.type);
        byCanonicalKey.set(key, {
          ...localTx,
          type: resolved.type,
          reason: resolved.reason,
          referenceKey: key,
          day: dtParts.day || localTx.day,
          time: dtParts.time || localTx.time,
        });
      }
    }

    const applyRemoteRows = (rows: RemoteXpTransactionDto[]) => {
      for (const remote of rows) {
        if (!remote || typeof remote.amount !== 'number') continue;
        const canonicalKey = canonicalizeEventKey(remote.eventKey || remote.id);
        const existing = byCanonicalKey.get(canonicalKey);
        const resolvedTypes = resolveTypes(canonicalKey, remote.reason, existing?.type);

        // Backend returns `day` (YYYY-MM-DD) and `createdAt` ("HH:mm:ss" time-only string)
        const remoteTimeCandidate =
          remote.time ||
          (typeof remote.createdAt === 'string' && !/[Tt]/.test(remote.createdAt)
            ? remote.createdAt
            : undefined);
        const dtParts = extractDayAndTime(
          {
            day: remote.day,
            time: remoteTimeCandidate,
            iso:
              typeof remote.createdAt === 'string' && /[Tt]/.test(remote.createdAt)
                ? remote.createdAt
                : existing?.createdAt,
          },
          tz
        );
        const resolvedDay = dtParts.day || existing?.day || getLocalDateKey(new Date(), tz);
        const resolvedTime = dtParts.time || existing?.time || getLocalTimeKey(new Date(), tz);
        const resolvedIso = toIsoWithOffsetFromDayTime(
          resolvedDay,
          resolvedTime,
          typeof remote.createdAt === 'string' && /[Tt]/.test(remote.createdAt)
            ? remote.createdAt
            : existing?.createdAt,
          tz
        );

        const resolvedSourceId =
          remote.sourceId ??
          existing?.sourceId ??
          deriveSourceIdFromReferenceKey(canonicalKey) ??
          null;
        const liveLessonTitle =
          resolvedTypes.reason === 'LESSON_COMPLETE' && resolvedSourceId
            ? contentService.getLessonSync(resolveCanonicalLessonId(resolvedSourceId))?.title
            : undefined;
        const desc =
          (liveLessonTitle ? `Completed lesson: ${liveLessonTitle}` : undefined) ||
          (typeof remote.description === 'string' && remote.description.trim()) ||
          existing?.description ||
          XP_REASON_LABELS[resolvedTypes.reason] ||
          'XP Reward';

        // Merge by eventKey — never double count; keep server record authoritative for synced events
        byCanonicalKey.set(canonicalKey, {
          id: remote.id,
          userId,
          type: existing?.type || resolvedTypes.type,
          reason: resolvedTypes.reason,
          sourceId: resolvedSourceId,
          referenceKey: canonicalKey,
          amount: remote.amount,
          description: desc,
          createdAt: resolvedIso,
          day: resolvedDay,
          time: resolvedTime,
        });
      }
    };

    applyRemoteRows(remoteList);

    let mergedList = Array.from(byCanonicalKey.values()).sort((a, b) =>
      compareDayAndTime(
        { day: b.day, time: b.time, iso: b.createdAt },
        { day: a.day, time: a.time, iso: a.createdAt },
        tz
      )
    );
    let mergedTotal = mergedList.reduce((sum, tx) => sum + (tx.amount > 0 ? tx.amount : 0), 0);

    // If server totalXp is higher due to unseen transactions, pull full ledger before computing total
    if (typeof serverTotalXp === 'number' && serverTotalXp > mergedTotal) {
      const fullRows = await this.fetchAllServerTransactions();
      if (fullRows && fullRows.length > 0) {
        applyRemoteRows(fullRows);
        mergedList = Array.from(byCanonicalKey.values()).sort((a, b) =>
          compareDayAndTime(
            { day: b.day, time: b.time, iso: b.createdAt },
            { day: a.day, time: a.time, iso: a.createdAt },
            tz
          )
        );
        mergedTotal = mergedList.reduce((sum, tx) => sum + (tx.amount > 0 ? tx.amount : 0), 0);
      }
    }

    txStore[userId] = mergedList;
    await setItem(StorageKeys.XP_TRANSACTIONS, txStore);
    this.notifyListeners();

    // Safety net: compare local XP ledger with GET /xp/transactions and re-queue
    // any locally earned events missing on server (including lesson_complete:<lessonId> & achievements)
    if (Array.isArray(remoteList)) {
      const serverRawKeys = new Set(
        remoteList.map((r) => String(r.eventKey || r.id || '').trim()).filter(Boolean)
      );
      const serverCanonicalKeys = new Set(
        Array.from(serverRawKeys).map((k) => canonicalizeEventKey(k))
      );

      const outboxXpKeys = new Set<string>();
      const outboxLessonCompleteIds = new Set<string>();
      const liveOutbox = await syncQueue.getQueue(userId);
      const combinedOutbox = liveOutbox.length > 0 ? liveOutbox : pendingOutbox;
      for (const op of combinedOutbox) {
        if (op.type === 'XP_AWARD') {
          const evKey =
            (typeof op.payload?.eventKey === 'string' && op.payload.eventKey.trim()) ||
            op.idempotencyKey;
          if (evKey) {
            outboxXpKeys.add(evKey);
            outboxXpKeys.add(canonicalizeEventKey(evKey));
          }
        } else if (op.type === 'LESSON_COMPLETE') {
          const lid = op.payload?.lessonId;
          if (typeof lid === 'string' && lid.trim()) {
            outboxLessonCompleteIds.add(resolveCanonicalLessonId(lid));
          }
        }
      }

      for (const localTx of localList) {
        const rawKey = (localTx.referenceKey || localTx.id || '').trim();
        const cKey = canonicalizeEventKey(rawKey);
        if (!cKey || cKey.startsWith('enroll:') || cKey === 'assessment:onboarding') {
          continue;
        }
        if (serverCanonicalKeys.has(cKey) || serverRawKeys.has(rawKey)) {
          continue;
        }

        let wireEventKey = rawKey;
        if (cKey.startsWith('lesson:')) {
          const cid = resolveCanonicalLessonId(cKey.slice('lesson:'.length));
          wireEventKey = `lesson_complete:${cid}`;
          if (outboxLessonCompleteIds.has(cid)) {
            continue;
          }
        }

        if (outboxXpKeys.has(wireEventKey) || outboxXpKeys.has(cKey)) {
          continue;
        }

        const resolvedTypes = resolveTypes(cKey, localTx.reason, localTx.type);
        const fixedAmount = XP_REASON_AMOUNTS[resolvedTypes.reason] ?? localTx.amount;
        if (!fixedAmount || fixedAmount <= 0) continue;

        const sourceId =
          localTx.sourceId || deriveSourceIdFromReferenceKey(wireEventKey) || undefined;
        const description = (localTx.description || XP_REASON_LABELS[resolvedTypes.reason] || 'XP Reward')
          .trim()
          .slice(0, 160);

        await syncEngine.enqueueAndSchedule(userId, {
          type: 'XP_AWARD',
          idempotencyKey: wireEventKey,
          payload: {
            reason: resolvedTypes.reason,
            amount: fixedAmount,
            eventKey: wireEventKey.slice(0, 200),
            description,
            ...(sourceId ? { sourceId: sourceId.slice(0, 200) } : {}),
            ...(localTx.createdAt ? { createdAt: localTx.createdAt } : {}),
          },
          clientTime: localTx.createdAt || formatIsoWithOffset(new Date(), tz),
        });
      }
    }

    const session = authService.getCurrentSession();
    if (session?.user?.id === userId && session.studentProfile) {
      const awardedIds = Array.from(
        new Set([
          ...(session.studentProfile.awardedActivityIds || []),
          ...mergedList.map((tx) => tx.referenceKey),
        ])
      );
      await authService.updateStudentProfile(
        {
          totalXP: mergedTotal,
          awardedActivityIds: awardedIds,
        },
        { skipSyncEnqueue: true }
      );
    }
  }
}

export const xpService = new XPService();

syncEngine.registerMergeAdapter('xp', async (pull) => {
  const serverTotalXp = pull.xpSummary?.totalXp ?? pull.xpTotalFromServer ?? null;
  await xpService.mergeFromBackend(
    pull.userId,
    (pull.xpTransactions as RemoteXpTransactionDto[] | null) ?? null,
    serverTotalXp,
    pull.pendingOutbox
  );
});
