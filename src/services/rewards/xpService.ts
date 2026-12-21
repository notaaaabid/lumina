// ============================================================================
// LUMINA CENTRALIZED XP REWARD & STREAK SYSTEM
// Single source of truth for XP values, transactions, idempotency, and calendar-day streaks
// ============================================================================

import { StudentProfile, XPRewardType, XPTransaction } from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { request } from '../../lib/apiClient';
import { authService, DEFAULT_STUDENT_TIMEZONE } from '../auth/authService';
import { feedbackService } from '../feedback/feedbackService';

export const DEFAULT_TIMEZONE = DEFAULT_STUDENT_TIMEZONE; // 'Asia/Kolkata'

export const XP_REWARD_RULES = {
  LESSON_COMPLETION: 20,
  ASSESSMENT_COMPLETION: 50,
  ASSIGNMENT_VERIFIED: 30,
  PERFECT_TEST_BONUS: 20,
  SUBJECT_LEVEL_COMPLETION: 100,
  ACHIEVEMENT_UNLOCK: 25,
  STREAK_7_DAY: 50,
  STREAK_30_DAY: 150,
} as const;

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
  private openingLocks = new Map<string, Promise<{
    streakCount: number;
    streakResetOccurred: boolean;
    lastActivityDate: string;
    timezone: string;
    xpAwarded: number;
    totalXP: number;
    updated: boolean;
  }>>();

  private async readTransactionsStore(): Promise<Record<string, XPTransaction[]>> {
    const raw = await getItem<Record<string, XPTransaction[]> | null>(
      StorageKeys.XP_TRANSACTIONS,
      null
    );
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  async getTransactionHistory(userId?: string): Promise<XPTransaction[]> {
    if (!userId) return [];
    const token = authService.getCurrentSession()?.token;
    const apiRes = await request<XPTransaction[]>(
      `/xp/transactions?userId=${encodeURIComponent(userId)}`,
      { method: 'GET', token, timeoutMs: 2500 }
    );
    if (!apiRes.error && Array.isArray(apiRes.data)) {
      return apiRes.data;
    }

    const store = await this.readTransactionsStore();
    return store[userId] || [];
  }

  private async applyStreakMilestoneBonuses(params: {
    userId: string;
    nextStreak: number;
    awardedSet: Set<string>;
    nowIso: string;
    txStore: Record<string, XPTransaction[]>;
  }): Promise<number> {
    const { userId, nextStreak, awardedSet, nowIso, txStore } = params;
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
        referenceKey: 'streak_milestone:7',
        amount: XP_REWARD_RULES.STREAK_7_DAY,
        description: '7-day learning streak milestone bonus',
        createdAt: nowIso,
      };
      txStore[userId] = [m7, ...(txStore[userId] || [])];
      await setItem(StorageKeys.XP_TRANSACTIONS, txStore);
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
        referenceKey: 'streak_milestone:30',
        amount: XP_REWARD_RULES.STREAK_30_DAY,
        description: '30-day learning streak milestone bonus',
        createdAt: nowIso,
      };
      txStore[userId] = [m30, ...(txStore[userId] || [])];
      await setItem(StorageKeys.XP_TRANSACTIONS, txStore);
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

      const apiRes = await request<{
        streakCount: number;
        maxStreakCount?: number;
        streakResetOccurred: boolean;
        lastActivityDate?: string;
        timezone?: string;
        xpAwarded?: number;
        totalXP?: number;
        awardedActivityIds?: string[];
        updated?: boolean;
      }>('/xp/streak-open', {
        method: 'POST',
        body: {
          userId: activeUserId,
          activityDate: todayKey,
          timezone: resolvedTimezone,
        },
        token: latestSession?.token,
        timeoutMs: 2500,
      });

      if (!apiRes.error && apiRes.data) {
        const syncedDays = Array.from(
          new Set([
            ...(latestProfile.activeLearningDays || []),
            apiRes.data.lastActivityDate || todayKey,
          ])
        );
        await authService.updateStudentProfile({
          streakCount: apiRes.data.streakCount,
          maxStreakCount:
            apiRes.data.maxStreakCount ??
            Math.max(latestProfile.maxStreakCount ?? 0, apiRes.data.streakCount),
          lastActivityDate: apiRes.data.lastActivityDate || todayKey,
          timezone: resolveTimezone(apiRes.data.timezone || resolvedTimezone),
          activeLearningDays: syncedDays,
          totalXP: apiRes.data.totalXP ?? latestProfile.totalXP ?? 0,
          awardedActivityIds:
            apiRes.data.awardedActivityIds ?? latestProfile.awardedActivityIds,
        });
        return {
          streakCount: apiRes.data.streakCount,
          streakResetOccurred: Boolean(apiRes.data.streakResetOccurred),
          lastActivityDate: apiRes.data.lastActivityDate || todayKey,
          timezone: resolveTimezone(apiRes.data.timezone || resolvedTimezone),
          xpAwarded: apiRes.data.xpAwarded ?? 0,
          totalXP: apiRes.data.totalXP ?? latestProfile.totalXP ?? 0,
          updated: apiRes.data.updated ?? true,
        };
      }

      const transition = computeNextStreakTransition(latestProfile, todayKey);
      const txStore = await this.readTransactionsStore();
      const awardedSet = new Set(latestProfile.awardedActivityIds || []);
      const nowIso = now.toISOString();

      const milestoneBonusXP = await this.applyStreakMilestoneBonuses({
        userId: activeUserId,
        nextStreak: transition.nextStreak,
        awardedSet,
        nowIso,
        txStore,
      });

      const activeDaysSet = new Set(latestProfile.activeLearningDays || []);
      activeDaysSet.add(todayKey);

      const nextTotalXP = (latestProfile.totalXP ?? 0) + milestoneBonusXP;
      const tzChanged = resolveTimezone(latestProfile.timezone) !== resolvedTimezone;

      await authService.updateStudentProfile({
        streakCount: transition.nextStreak,
        maxStreakCount: transition.maxStreak,
        lastActivityDate: todayKey,
        timezone: resolvedTimezone,
        activeLearningDays: Array.from(activeDaysSet),
        totalXP: nextTotalXP,
        awardedActivityIds: Array.from(awardedSet),
      });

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
   */
  async awardReward(params: {
    userId?: string;
    type: XPRewardType;
    referenceKey: string;
    amountOverride?: number;
    description: string;
    countsForStreak?: boolean;
    incrementCompletedActivities?: number;
    incrementEligibleActivities?: number;
    incrementAssessments?: number;
    incrementPerfectScores?: number;
    timezone?: string;
    now?: Date;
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

    if (activeUserId) {
      const apiRes = await request<{
        xpAwarded: number;
        duplicatePrevented: boolean;
        totalXP: number;
        streakCount: number;
        streakResetOccurred: boolean;
        lastActivityDate?: string;
        timezone?: string;
        completedActivitiesCount?: number;
        awardedActivityIds?: string[];
        transaction?: XPTransaction | null;
      }>('/xp/award', {
        method: 'POST',
        body: {
          userId: activeUserId,
          type: params.type,
          referenceKey: params.referenceKey,
          amount: configuredAmount,
          description: params.description,
          activityDate: todayKey,
          timezone: resolvedTimezone,
          countsForStreak: Boolean(params.countsForStreak),
        },
        token: session?.token,
        timeoutMs: 2500,
      });

      if (!apiRes.error && apiRes.data) {
        await authService.updateStudentProfile({
          totalXP: apiRes.data.totalXP,
          streakCount: apiRes.data.streakCount,
          lastActivityDate: apiRes.data.lastActivityDate || todayKey,
          timezone: resolveTimezone(apiRes.data.timezone || resolvedTimezone),
          completedActivitiesCount:
            apiRes.data.completedActivitiesCount ?? profile?.completedActivitiesCount ?? 0,
          awardedActivityIds: apiRes.data.awardedActivityIds ?? profile?.awardedActivityIds,
        });
        return {
          xpAwarded: apiRes.data.xpAwarded,
          duplicatePrevented: apiRes.data.duplicatePrevented,
          totalXP: apiRes.data.totalXP,
          streakCount: apiRes.data.streakCount,
          streakResetOccurred: apiRes.data.streakResetOccurred,
          transaction: apiRes.data.transaction || null,
        };
      }
    }

    const txStore = await this.readTransactionsStore();
    const userTxs = activeUserId ? txStore[activeUserId] || [] : [];
    const awardedSet = new Set(profile?.awardedActivityIds || []);
    const alreadyAwarded =
      awardedSet.has(params.referenceKey) ||
      userTxs.some((t) => t.referenceKey === params.referenceKey);

    const xpAwarded = alreadyAwarded ? 0 : Math.max(0, Math.round(configuredAmount));
    const nowIso = now.toISOString();

    let createdTx: XPTransaction | null = null;
    if (!alreadyAwarded && xpAwarded > 0 && activeUserId) {
      createdTx = {
        id: 'xp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        userId: activeUserId,
        type: params.type,
        referenceKey: params.referenceKey,
        amount: xpAwarded,
        description: params.description,
        createdAt: nowIso,
      };
      txStore[activeUserId] = [createdTx, ...userTxs];
      await setItem(StorageKeys.XP_TRANSACTIONS, txStore);
      awardedSet.add(params.referenceKey);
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
        txStore,
      });
    }

    const nextTotalXP = (profile?.totalXP ?? 0) + xpAwarded + milestoneBonusXP;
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

    await authService.updateStudentProfile({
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
    });

    return {
      xpAwarded: xpAwarded + milestoneBonusXP,
      duplicatePrevented: alreadyAwarded,
      totalXP: nextTotalXP,
      streakCount: nextStreak,
      streakResetOccurred,
      transaction: createdTx,
    };
  }
}

export const xpService = new XPService();
