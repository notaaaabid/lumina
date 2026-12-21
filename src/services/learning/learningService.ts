// ============================================================================
// LUMINA LEARNING SERVICE
// Subject hierarchies, Learning paths, Interactive activities, and Adaptive gamification
// ============================================================================

import {
  Subject,
  SubjectId,
  LearningLevel,
  LearningPathNode,
  Lesson,
  DailyRoutineItem,
  Achievement,
  AIRecommendation,
  ActiveLessonProgress,
} from '../../types';
import { Colors } from '../../constants/theme';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { request } from '../../lib/apiClient';
import { authService } from '../auth/authService';
import {
  xpService,
  XP_REWARD_RULES,
  DEFAULT_TIMEZONE,
  getLocalDateKey,
  diffCalendarDays,
  computeEffectiveStreak,
} from '../rewards/xpService';
import { achievementService } from '../achievements/achievementService';
import { notificationService } from '../notifications/notificationService';
import { LEVELED_PATH_NODES, CURRICULUM_LESSONS, LESSONS_PER_SUBJECT_PER_LEVEL } from './curriculumCatalog';

export const LEVEL_SEQUENCE: LearningLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
export const ALL_SUBJECT_IDS: SubjectId[] = ['math', 'english', 'general', 'lifeskills'];

const LEVEL_RANK: Record<LearningLevel, number> = {
  BEGINNER: 0,
  INTERMEDIATE: 1,
  ADVANCED: 2,
};

export interface LevelProgressionState {
  currentLevel: LearningLevel;
  unlockedLevels: LearningLevel[];
  completedLevels: LearningLevel[];
  journeyCompleted: boolean;
  subjectCompletion: Record<SubjectId, { completed: number; total: number }>;
}

export interface PersistedUnlockState {
  unlockedLessonIds: string[];
  clearedSubjectLevels: string[]; // e.g. "math:BEGINNER"
}

interface PersistedRecentState {
  recentSubjectOrder: SubjectId[];
  recentLessonBySubject: Partial<Record<SubjectId, ActiveLessonProgress>>;
  lastOpenedLesson?: ActiveLessonProgress | null;
}

export interface LessonAccessCheck {
  allowed: boolean;
  reason?: 'LEVEL_LOCKED' | 'LESSON_LOCKED';
  requiredLevel: LearningLevel;
  currentLevel: LearningLevel;
  prerequisiteLessonTitle?: string;
}

export const INITIAL_SUBJECTS: Subject[] = [
  {
    id: 'math',
    name: 'Mathematics',
    tagline: 'Visual patterns, counting & step-by-step logic',
    color: Colors.blue,
    darkColor: Colors.blueDark,
    icon: 'calculator',
    progressPercent: 0,
    currentLevel: 1,
    completedLessons: 0,
    totalLessons: LEVELED_PATH_NODES.math.length,
    recommendedTopic: 'Counting by 2s and 5s',
  },
  {
    id: 'english',
    name: 'English & Literacy',
    tagline: 'Sight words, calm reading & expressive communication',
    color: Colors.purple,
    darkColor: Colors.purpleDark,
    icon: 'book-open',
    progressPercent: 0,
    currentLevel: 1,
    completedLessons: 0,
    totalLessons: LEVELED_PATH_NODES.english.length,
    recommendedTopic: 'Sight Words Harmony',
  },
  {
    id: 'general',
    name: 'General Knowledge',
    tagline: 'Nature, science wonders & our colorful world',
    color: Colors.yellow,
    darkColor: Colors.yellowDark,
    icon: 'compass',
    progressPercent: 0,
    currentLevel: 1,
    completedLessons: 0,
    totalLessons: LEVELED_PATH_NODES.general.length,
    recommendedTopic: 'Four Seasons Wonder',
  },
  {
    id: 'lifeskills',
    name: 'Life Skills',
    tagline: 'Calm routines, self-advocacy & daily independence',
    color: Colors.orange,
    darkColor: Colors.orangeDark,
    icon: 'heart',
    progressPercent: 0,
    currentLevel: 1,
    completedLessons: 0,
    totalLessons: LEVELED_PATH_NODES.lifeskills.length,
    recommendedTopic: 'Morning Routine Steps',
  },
];

export const INITIAL_PATH_NODES: Record<SubjectId, LearningPathNode[]> = LEVELED_PATH_NODES;

export const MOCK_LESSONS: Record<string, Lesson> = {
  ...CURRICULUM_LESSONS,
  lesson_math_1: CURRICULUM_LESSONS.lesson_math_beg_1,
  lesson_math_2: CURRICULUM_LESSONS.lesson_math_beg_2,
  lesson_math_3: CURRICULUM_LESSONS.lesson_math_int_1,
  lesson_math_4: CURRICULUM_LESSONS.lesson_math_int_2,
  lesson_math_5: CURRICULUM_LESSONS.lesson_math_adv_1,
  lesson_eng_1: CURRICULUM_LESSONS.lesson_eng_beg_1,
  lesson_eng_2: CURRICULUM_LESSONS.lesson_eng_beg_2,
  lesson_eng_3: CURRICULUM_LESSONS.lesson_eng_int_1,
  lesson_gen_1: CURRICULUM_LESSONS.lesson_gen_beg_1,
  lesson_gen_2: CURRICULUM_LESSONS.lesson_gen_beg_2,
  lesson_life_1: CURRICULUM_LESSONS.lesson_life_beg_1,
  lesson_life_2: CURRICULUM_LESSONS.lesson_life_beg_2,
};

// Replaced by LEVELED_PATH_NODES & CURRICULUM_LESSONS from ./curriculumCatalog

export const INITIAL_DAILY_ROUTINE: DailyRoutineItem[] = [
  {
    id: 'routine_1',
    title: 'Visual Addition Practice',
    subtitle: '7 minutes • Mathematics',
    subjectId: 'math',
    type: 'LESSON',
    estimatedMinutes: 7,
    status: 'IN_PROGRESS',
    targetRoute: '/(student)/lesson/lesson_math_2',
  },
  {
    id: 'routine_2',
    title: 'Feelings & Descriptive Words',
    subtitle: '8 minutes • English',
    subjectId: 'english',
    type: 'LESSON',
    estimatedMinutes: 8,
    status: 'PENDING',
    targetRoute: '/(student)/lesson/lesson_eng_2',
  },
  {
    id: 'routine_3',
    title: 'Peaceful Sensory Routine',
    subtitle: '5 minutes • Life Skills',
    subjectId: 'lifeskills',
    type: 'PRACTICE',
    estimatedMinutes: 5,
    status: 'PENDING',
  },
  {
    id: 'routine_4',
    title: 'Teacher Session with Sarah',
    subtitle: 'Today at 3:00 PM • Video Consultation',
    type: 'TEACHER_SESSION',
    estimatedMinutes: 45,
    status: 'PENDING',
    targetRoute: '/(student)/sessions/call/sess_today_01',
  },
];

export const INITIAL_ACHIEVEMENTS: Achievement[] = [];

export const INITIAL_AI_RECOMMENDATIONS: AIRecommendation[] = [
  {
    id: 'rec_1',
    subjectId: 'math',
    activityTitle: 'Visual Addition Patterns',
    lessonId: 'lesson_math_2',
    difficulty: 'EASY',
    reason: 'Builds steady confidence based on your recent 100% score on counting groups.',
    adaptiveFactor: 'STRENGTH_PRACTICE',
  },
  {
    id: 'rec_2',
    subjectId: 'english',
    activityTitle: 'Feelings & Descriptive Words',
    lessonId: 'lesson_eng_2',
    difficulty: 'EASY',
    reason: 'Teacher Sarah recommended practicing emotion words before your 3:00 PM session.',
    adaptiveFactor: 'DAILY_MOMENTUM',
  },
];

export { getLocalDateKey, diffCalendarDays, DEFAULT_TIMEZONE };

/**
 * Computes the student's active streak without mutating state on display.
 * Uses calendar dates in the student's configured timezone (defaulting to Asia/Kolkata).
 * If a full calendar day has been missed (dayDiff >= 2), active streak is 0.
 */
export function getEffectiveStreakCount(
  streakCount: number,
  lastActivityDate?: string,
  timezone: string = DEFAULT_TIMEZONE,
  now: Date = new Date()
): number {
  return computeEffectiveStreak(streakCount, lastActivityDate, timezone, now);
}

class LearningService {
  private subjects: Subject[] = INITIAL_SUBJECTS;
  private pathNodes: Record<SubjectId, LearningPathNode[]> = INITIAL_PATH_NODES;
  private routine: DailyRoutineItem[] = INITIAL_DAILY_ROUTINE;
  private achievements: Achievement[] = INITIAL_ACHIEVEMENTS;

  private async readProgressStore(): Promise<Record<string, ActiveLessonProgress[]>> {
    const raw = await getItem<Record<string, ActiveLessonProgress[]> | null>(
      StorageKeys.COMPLETED_LESSONS,
      null
    );
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async readUnlockStore(): Promise<Record<string, PersistedUnlockState>> {
    const raw = await getItem<Record<string, PersistedUnlockState> | null>(
      StorageKeys.UNLOCKED_LESSONS,
      null
    );
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async getUserUnlockState(userId?: string): Promise<PersistedUnlockState> {
    if (!userId) return { unlockedLessonIds: [], clearedSubjectLevels: [] };
    const token = authService.getCurrentSession()?.token;

    const apiRes = await request<PersistedUnlockState>(
      `/learning/unlocks?userId=${encodeURIComponent(userId)}`,
      { method: 'GET', token, timeoutMs: 2500 }
    );
    if (!apiRes.error && apiRes.data) {
      return {
        unlockedLessonIds: Array.isArray(apiRes.data.unlockedLessonIds)
          ? apiRes.data.unlockedLessonIds
          : [],
        clearedSubjectLevels: Array.isArray(apiRes.data.clearedSubjectLevels)
          ? apiRes.data.clearedSubjectLevels
          : [],
      };
    }

    const store = await this.readUnlockStore();
    return store[userId] || { unlockedLessonIds: [], clearedSubjectLevels: [] };
  }

  private async saveUserUnlockState(
    userId: string,
    nextState: PersistedUnlockState
  ): Promise<void> {
    const store = await this.readUnlockStore();
    store[userId] = nextState;
    await setItem(StorageKeys.UNLOCKED_LESSONS, store);

    const token = authService.getCurrentSession()?.token;
    await request('/learning/unlocks', {
      method: 'PUT',
      body: { userId, ...nextState },
      token,
      timeoutMs: 2500,
    });
  }

  resolveCanonicalLessonId(lessonId: string): string {
    return MOCK_LESSONS[lessonId]?.id || lessonId;
  }

  private async readUserRecentState(userId: string): Promise<PersistedRecentState> {
    const rawStore = await getItem<Record<string, PersistedRecentState | ActiveLessonProgress> | null>(
      StorageKeys.RECENT_LESSONS,
      null
    );
    const entry = rawStore && typeof rawStore === 'object' ? rawStore[userId] : undefined;
    if (!entry || typeof entry !== 'object') {
      return { recentSubjectOrder: [], recentLessonBySubject: {}, lastOpenedLesson: null };
    }

    // Backwards-compatible migration from single ActiveLessonProgress object
    if ('lessonId' in entry) {
      const legacy = entry as ActiveLessonProgress;
      return {
        recentSubjectOrder: legacy.subjectId ? [legacy.subjectId] : [],
        recentLessonBySubject: legacy.subjectId ? { [legacy.subjectId]: legacy } : {},
        lastOpenedLesson: legacy,
      };
    }

    const typed = entry as PersistedRecentState;
    const validSubjects = Array.isArray(typed.recentSubjectOrder)
      ? typed.recentSubjectOrder.filter((s): s is SubjectId => ALL_SUBJECT_IDS.includes(s))
      : [];
    return {
      recentSubjectOrder: Array.from(new Set(validSubjects)),
      recentLessonBySubject:
        typed.recentLessonBySubject && typeof typed.recentLessonBySubject === 'object'
          ? typed.recentLessonBySubject
          : {},
      lastOpenedLesson: typed.lastOpenedLesson || null,
    };
  }

  private async writeUserRecentState(
    userId: string,
    nextState: PersistedRecentState
  ): Promise<void> {
    const rawStore = await getItem<Record<string, any> | null>(
      StorageKeys.RECENT_LESSONS,
      null
    );
    await setItem(StorageKeys.RECENT_LESSONS, {
      ...(rawStore && typeof rawStore === 'object' && !Array.isArray(rawStore) ? rawStore : {}),
      [userId]: nextState,
    });
  }

  /**
   * Records that a student opened a subject (without inflating progress or awarding XP).
   */
  async recordSubjectOpened(
    userId: string | undefined,
    subjectId: SubjectId
  ): Promise<void> {
    if (!userId || !ALL_SUBJECT_IDS.includes(subjectId)) return;
    const current = await this.readUserRecentState(userId);
    const nextOrder: SubjectId[] = [
      subjectId,
      ...current.recentSubjectOrder.filter((s) => s !== subjectId),
    ];
    await this.writeUserRecentState(userId, {
      ...current,
      recentSubjectOrder: nextOrder,
    });
  }

  /**
   * Resolves the first incomplete, currently unlocked lesson for a subject at the student's
   * active learning level. Returns null if every lesson in that subject's level is completed.
   */
  async getNextEligibleLessonForSubject(
    userId: string | undefined,
    subjectId: SubjectId
  ): Promise<ActiveLessonProgress | null> {
    if (!userId) return null;
    const progression = await this.getLevelProgression(userId);
    const activeLevel = progression.currentLevel;
    const levelNodes = (
      await this.getPathNodesForSubject(subjectId, userId, activeLevel)
    )
      .slice()
      .sort((a, b) => a.order - b.order);

    const store = await this.readProgressStore();
    const userProgress = store[userId] || [];

    const firstEligibleNode = levelNodes.find(
      (n) => n.status !== 'COMPLETED' && n.status !== 'LOCKED'
    );
    if (!firstEligibleNode) {
      // Subject's required lessons at the current unlocked level are all completed
      return null;
    }

    const canonicalLessonId = this.resolveCanonicalLessonId(firstEligibleNode.lessonId);
    const lessonMeta = MOCK_LESSONS[canonicalLessonId];
    const existingProg = userProgress.find(
      (item) =>
        this.resolveCanonicalLessonId(item.lessonId) === canonicalLessonId &&
        item.status === 'IN_PROGRESS'
    );

    if (existingProg) {
      return {
        ...existingProg,
        lessonId: canonicalLessonId,
        level: existingProg.level || activeLevel,
      };
    }

    const nowIso = new Date().toISOString();
    return {
      lessonId: canonicalLessonId,
      subjectId,
      nodeId: firstEligibleNode.id,
      level: lessonMeta?.level || activeLevel,
      title: lessonMeta?.title || firstEligibleNode.title,
      description: lessonMeta?.description || `Start lesson ${firstEligibleNode.order}`,
      currentActivityIndex: 0,
      totalActivities: lessonMeta?.activities.length || 1,
      progressPercent: 0,
      status: 'IN_PROGRESS',
      startedAt: nowIso,
      updatedAt: nowIso,
      openedAt: nowIso,
    };
  }

  /**
   * Returns Continue Learning items for Home scoped to subjects the student has actually opened
   * or started, pointing strictly to each subject's next incomplete unlocked lesson and hiding
   * subjects whose current required content is fully completed.
   */
  async getActiveLessonProgress(userId?: string): Promise<ActiveLessonProgress[]> {
    if (!userId) return [];
    const token = authService.getCurrentSession()?.token;
    const apiRes = await request<ActiveLessonProgress[]>(
      `/learning/progress?userId=${encodeURIComponent(userId)}`,
      { method: 'GET', token, timeoutMs: 2500 }
    );

    const [recentState, store] = await Promise.all([
      this.readUserRecentState(userId),
      this.readProgressStore(),
    ]);
    const userList = store[userId] || [];
    const remoteInProgress =
      !apiRes.error && Array.isArray(apiRes.data)
        ? apiRes.data.filter((item) => item.status === 'IN_PROGRESS')
        : [];

    const orderedSubjectSet = new Set<SubjectId>();
    for (const s of recentState.recentSubjectOrder) {
      orderedSubjectSet.add(s);
    }

    const mergedInProgress = [...remoteInProgress, ...userList]
      .filter((item) => item.status === 'IN_PROGRESS')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    for (const item of mergedInProgress) {
      if (ALL_SUBJECT_IDS.includes(item.subjectId)) {
        orderedSubjectSet.add(item.subjectId);
      }
    }

    if (orderedSubjectSet.size === 0) return [];

    const results: ActiveLessonProgress[] = [];
    for (const subjectId of orderedSubjectSet) {
      const nextLesson = await this.getNextEligibleLessonForSubject(userId, subjectId);
      if (nextLesson) {
        results.push(nextLesson);
      }
    }

    return results;
  }

  async getLessonProgressById(
    userId: string | undefined,
    lessonId: string
  ): Promise<ActiveLessonProgress | null> {
    if (!userId) return null;
    const store = await this.readProgressStore();
    const list = store[userId] || [];
    return list.find((item) => item.lessonId === lessonId) || null;
  }

  /**
   * Records or updates an in-progress lesson when a student opens/interacts with a lesson.
   */
  async startOrUpdateLessonProgress(
    userId: string | undefined,
    payload: {
      lessonId: string;
      subjectId: SubjectId;
      nodeId?: string;
      level?: LearningLevel;
      title: string;
      description?: string;
      currentActivityIndex: number;
      completedActivitiesCount?: number;
      totalActivities: number;
    }
  ): Promise<ActiveLessonProgress | null> {
    if (!userId) return null;
    const canonicalId = this.resolveCanonicalLessonId(payload.lessonId);
    const access = await this.canAccessLesson(canonicalId, userId);
    if (!access.allowed) return null;

    const total = Math.max(1, payload.totalActivities);
    const clampedIdx = Math.min(total - 1, Math.max(0, payload.currentActivityIndex));
    const completedCount =
      typeof payload.completedActivitiesCount === 'number'
        ? Math.min(total, Math.max(0, payload.completedActivitiesCount))
        : clampedIdx;
    const progressPercent = Math.min(99, Math.round((completedCount / total) * 100));
    const nowIso = new Date().toISOString();

    const store = await this.readProgressStore();
    const userList = store[userId] || [];
    const existing = userList.find(
      (item) => this.resolveCanonicalLessonId(item.lessonId) === canonicalId
    );

    // Preserve completed status when a student revisits previously completed content
    if (existing && existing.status === 'COMPLETED') {
      return existing;
    }

    const updatedRecord: ActiveLessonProgress = {
      lessonId: canonicalId,
      subjectId: payload.subjectId,
      nodeId: payload.nodeId,
      level: payload.level || MOCK_LESSONS[canonicalId]?.level || 'BEGINNER',
      title: payload.title,
      description: payload.description || "Let's continue where you stopped.",
      currentActivityIndex: clampedIdx,
      totalActivities: total,
      progressPercent,
      status: 'IN_PROGRESS',
      startedAt: existing?.startedAt || nowIso,
      updatedAt: nowIso,
      openedAt: existing?.openedAt || nowIso,
    };

    store[userId] = [
      updatedRecord,
      ...userList.filter((item) => item.lessonId !== payload.lessonId),
    ];
    await setItem(StorageKeys.COMPLETED_LESSONS, store);

    const token = authService.getCurrentSession()?.token;
    await request('/learning/progress', {
      method: 'PUT',
      body: { userId, ...updatedRecord },
      token,
      timeoutMs: 2500,
    });

    return updatedRecord;
  }

  /**
   * Records that the student opened a lesson (and marks its subject as recently opened)
   * without inflating subject/home progress or awarding XP.
   */
  async recordLessonOpened(
    userId: string | undefined,
    lesson: Lesson
  ): Promise<ActiveLessonProgress | null> {
    if (!userId) return null;
    const canonicalId = this.resolveCanonicalLessonId(lesson.id);
    const access = await this.canAccessLesson(canonicalId, userId);
    if (!access.allowed) return null;

    const nowIso = new Date().toISOString();

    const [progressStore, currentRecent] = await Promise.all([
      this.readProgressStore(),
      this.readUserRecentState(userId),
    ]);
    const existingProgress = (progressStore[userId] || []).find(
      (item) => this.resolveCanonicalLessonId(item.lessonId) === canonicalId
    );

    const recentRecord: ActiveLessonProgress = existingProgress
      ? {
          ...existingProgress,
          lessonId: canonicalId,
          level: existingProgress.level || lesson.level,
          openedAt: nowIso,
        }
      : {
          lessonId: canonicalId,
          subjectId: lesson.subjectId,
          nodeId: lesson.nodeId,
          level: lesson.level,
          title: lesson.title,
          description: lesson.description,
          currentActivityIndex: 0,
          totalActivities: lesson.activities.length,
          progressPercent: 0,
          status: 'IN_PROGRESS',
          startedAt: nowIso,
          updatedAt: nowIso,
          openedAt: nowIso,
        };

    const nextSubjectOrder: SubjectId[] = [
      lesson.subjectId,
      ...currentRecent.recentSubjectOrder.filter((s) => s !== lesson.subjectId),
    ];

    await this.writeUserRecentState(userId, {
      recentSubjectOrder: nextSubjectOrder,
      recentLessonBySubject: {
        ...currentRecent.recentLessonBySubject,
        [lesson.subjectId]: recentRecord,
      },
      lastOpenedLesson: recentRecord,
    });

    const token = authService.getCurrentSession()?.token;
    void request('/learning/recent-lesson', {
      method: 'PUT',
      body: { userId, ...recentRecord },
      token,
      timeoutMs: 2500,
    }).catch(() => {});

    return recentRecord;
  }

  /**
   * Returns the next eligible incomplete unlocked lesson for the student's most recently
   * opened subject/activity so Continue Learning never re-opens a completed lesson when
   * another unlocked lesson remains.
   */
  async getMostRecentLesson(userId?: string): Promise<ActiveLessonProgress | null> {
    if (!userId) return null;

    const [recentState, progressStore] = await Promise.all([
      this.readUserRecentState(userId),
      this.readProgressStore(),
    ]);

    for (const subjectId of recentState.recentSubjectOrder) {
      const nextForSub = await this.getNextEligibleLessonForSubject(userId, subjectId);
      if (nextForSub) {
        return nextForSub;
      }
    }

    if (recentState.lastOpenedLesson) {
      const nextForLastSub = await this.getNextEligibleLessonForSubject(
        userId,
        recentState.lastOpenedLesson.subjectId
      );
      if (nextForLastSub) {
        return nextForLastSub;
      }
    }

    const userList = progressStore[userId] || [];
    const latestActive = userList
      .filter((item) => item.status === 'IN_PROGRESS')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

    if (latestActive) {
      return this.getNextEligibleLessonForSubject(userId, latestActive.subjectId);
    }

    return null;
  }

  /**
   * Fetches the authenticated student's persisted XP and Streak totals from the backend (or canonical session store).
   */
  async getStudentRewardsSummary(userId?: string): Promise<{
    totalXP: number;
    streakCount: number;
    lastActivityDate?: string;
    completedActivitiesCount: number;
  }> {
    const session = authService.getCurrentSession();
    const token = session?.token;

    if (userId) {
      const apiRes = await request<{
        totalXP: number;
        streakCount: number;
        lastActivityDate?: string;
        timezone?: string;
        completedActivitiesCount: number;
        awardedActivityIds?: string[];
      }>(`/students/${encodeURIComponent(userId)}/rewards`, {
        method: 'GET',
        token,
        timeoutMs: 2500,
      });
      if (!apiRes.error && apiRes.data) {
        const resolvedTz = apiRes.data.timezone || session?.studentProfile?.timezone || DEFAULT_TIMEZONE;
        await authService.updateStudentProfile({
          totalXP: apiRes.data.totalXP,
          streakCount: apiRes.data.streakCount,
          lastActivityDate: apiRes.data.lastActivityDate,
          timezone: resolvedTz,
          completedActivitiesCount: apiRes.data.completedActivitiesCount,
          awardedActivityIds: apiRes.data.awardedActivityIds,
        });
        return {
          totalXP: apiRes.data.totalXP,
          streakCount: getEffectiveStreakCount(
            apiRes.data.streakCount,
            apiRes.data.lastActivityDate,
            resolvedTz
          ),
          lastActivityDate: apiRes.data.lastActivityDate,
          completedActivitiesCount: apiRes.data.completedActivitiesCount,
        };
      }
    }

    const profile = session?.studentProfile;
    const rawStreak = profile?.streakCount ?? 0;
    const lastDate = profile?.lastActivityDate;
    const tz = profile?.timezone || DEFAULT_TIMEZONE;
    return {
      totalXP: profile?.totalXP ?? 0,
      streakCount: getEffectiveStreakCount(rawStreak, lastDate, tz),
      lastActivityDate: lastDate,
      completedActivitiesCount: profile?.completedActivitiesCount ?? 0,
    };
  }

  /**
   * Records a qualifying authenticated student app opening once per calendar day
   * in the student's configured local timezone and unlocks any newly reached streak achievements.
   */
  async recordQualifyingAppOpen(userId?: string, now?: Date) {
    const profile = authService.getCurrentSession()?.studentProfile;
    const res = await xpService.recordQualifyingAppOpen({
      userId,
      timezone: profile?.timezone,
      now,
    });

    if (res.updated) {
      await this.syncAndEvaluateAchievements(userId);
    }

    return res;
  }

  /**
   * Delegates qualifying learning rewards to centralized xpService rules.
   */
  async recordQualifyingActivity(params: {
    userId?: string;
    activityKey: string;
    xpAmount?: number;
    completedActivitiesDelta?: number;
    now?: Date;
  }): Promise<{
    xpAwarded: number;
    duplicateAwardPrevented: boolean;
    totalXP: number;
    streakCount: number;
    streakResetOccurred: boolean;
    lastActivityDate: string;
  }> {
    const profile = authService.getCurrentSession()?.studentProfile;
    const res = await xpService.awardReward({
      userId: params.userId,
      type: 'LESSON_COMPLETION',
      referenceKey: params.activityKey,
      amountOverride: params.xpAmount,
      description: `Qualifying activity (${params.activityKey})`,
      countsForStreak: true,
      incrementCompletedActivities: params.completedActivitiesDelta ?? 1,
      incrementEligibleActivities: 1,
      timezone: profile?.timezone,
      now: params.now,
    });

    await this.syncAndEvaluateAchievements(params.userId);

    return {
      xpAwarded: res.xpAwarded,
      duplicateAwardPrevented: res.duplicatePrevented,
      totalXP: res.totalXP,
      streakCount: res.streakCount,
      streakResetOccurred: res.streakResetOccurred,
      lastActivityDate: getLocalDateKey(params.now, profile?.timezone),
    };
  }

  async getSubjects(userId?: string): Promise<Subject[]> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    const token = authService.getCurrentSession()?.token;

    if (activeUserId) {
      const apiRes = await request<Subject[]>(
        `/learning/subjects?userId=${encodeURIComponent(activeUserId)}`,
        { method: 'GET', token, timeoutMs: 2500 }
      );
      if (!apiRes.error && Array.isArray(apiRes.data) && apiRes.data.length > 0) {
        return apiRes.data;
      }
    }

    const progression = await this.getLevelProgression(activeUserId);
    const activeIdx = Math.max(0, LEVEL_SEQUENCE.indexOf(progression.currentLevel));
    // Required lessons depend on student's current level journey:
    // Beginner -> 30 (Beg+Int+Adv), Intermediate -> 20 (Int+Adv), Advanced -> 10 (Adv)
    const requiredLevels = new Set<LearningLevel>(LEVEL_SEQUENCE.slice(activeIdx));
    const currentLevelRank = activeIdx + 1;

    const store = await this.readProgressStore();
    const records = activeUserId ? store[activeUserId] || [] : [];

    return this.subjects.map((sub) => {
      const requiredNodes = (this.pathNodes[sub.id] || []).filter((n) =>
        requiredLevels.has(n.level)
      );
      const requiredLessonIds = new Set(requiredNodes.map((n) => n.lessonId));
      const totalRequired = requiredNodes.length || LESSONS_PER_SUBJECT_PER_LEVEL * requiredLevels.size;

      // Count ONLY genuinely COMPLETED required lessons (never opened/in-progress lessons)
      const completedLessons = records.filter(
        (r) =>
          r.status === 'COMPLETED' &&
          r.subjectId === sub.id &&
          requiredLessonIds.has(r.lessonId)
      ).length;

      const progressPercent = Math.min(
        100,
        Math.round((completedLessons / Math.max(1, totalRequired)) * 100)
      );

      return {
        ...sub,
        completedLessons,
        totalLessons: totalRequired,
        progressPercent,
        currentLevel: currentLevelRank,
      };
    });
  }

  async getSubjectById(subjectId: SubjectId, userId?: string): Promise<Subject | undefined> {
    const all = await this.getSubjects(userId);
    return all.find((s) => s.id === subjectId);
  }

  async getPathNodesForSubject(
    subjectId: SubjectId,
    userId?: string,
    levelFilter?: LearningLevel
  ): Promise<LearningPathNode[]> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    const allNodes = this.pathNodes[subjectId] || [];
    const targetNodes = (levelFilter
      ? allNodes.filter((n) => n.level === levelFilter)
      : allNodes
    )
      .slice()
      .sort((a, b) => a.order - b.order);

    const store = await this.readProgressStore();
    const records = activeUserId ? store[activeUserId] || [] : [];
    const completedIds = new Set(
      records
        .filter((r) => r.status === 'COMPLETED')
        .map((r) => this.resolveCanonicalLessonId(r.lessonId))
    );
    const inProgressIds = new Set(
      records
        .filter((r) => r.status === 'IN_PROGRESS')
        .map((r) => this.resolveCanonicalLessonId(r.lessonId))
    );

    const unlockState = activeUserId
      ? await this.getUserUnlockState(activeUserId)
      : { unlockedLessonIds: [], clearedSubjectLevels: [] };
    const sessionCompletedLevels = new Set(
      authService.getCurrentSession()?.studentProfile?.completedLevels || []
    );

    // Group by level so each level in every subject unlocks sequentially 1 -> 10
    const nodesByLevel = new Map<LearningLevel, LearningPathNode[]>();
    for (const node of targetNodes) {
      const list = nodesByLevel.get(node.level) || [];
      list.push(node);
      nodesByLevel.set(node.level, list);
    }

    const resultMap = new Map<string, LearningPathNode>();

    for (const [lvl, levelNodes] of nodesByLevel.entries()) {
      const sorted = levelNodes.slice().sort((a, b) => a.order - b.order);
      const isLevelCleared =
        sessionCompletedLevels.has(lvl) ||
        unlockState.clearedSubjectLevels.includes(`${subjectId}:${lvl}`) ||
        (sorted.length > 0 && sorted.every((n) => completedIds.has(n.lessonId)));

      let activeAssigned = false;
      for (let i = 0; i < sorted.length; i++) {
        const node = sorted[i];
        const isCompleted = completedIds.has(node.lessonId);
        const prevCompleted = i === 0 ? true : completedIds.has(sorted[i - 1].lessonId);
        const isUnlocked =
          isLevelCleared ||
          i === 0 ||
          isCompleted ||
          prevCompleted;

        if (isCompleted) {
          resultMap.set(node.id, {
            ...node,
            status: 'COMPLETED',
            starsEarned: 3,
          });
        } else if (isUnlocked) {
          if (!activeAssigned && (!isLevelCleared || inProgressIds.has(node.lessonId))) {
            activeAssigned = true;
            resultMap.set(node.id, {
              ...node,
              status: 'CURRENT',
              starsEarned: 0,
            });
          } else {
            resultMap.set(node.id, {
              ...node,
              status: isLevelCleared ? 'AVAILABLE' : 'CURRENT',
              starsEarned: 0,
            });
            activeAssigned = true;
          }
        } else {
          resultMap.set(node.id, {
            ...node,
            status: 'LOCKED',
            starsEarned: 0,
          });
        }
      }
    }

    return targetNodes.map((n) => resultMap.get(n.id) || n);
  }

  async getLesson(lessonId: string): Promise<Lesson | null> {
    if (MOCK_LESSONS[lessonId]) {
      return MOCK_LESSONS[lessonId];
    }
    return null;
  }

  async completeLesson(
    lessonId: string,
    scorePercent: number,
    userId?: string
  ): Promise<{
    xpEarned: number;
    newStreak: number;
    totalXP: number;
    duplicateAwardPrevented: boolean;
    nodeUpdated: boolean;
    blocked?: boolean;
    unlockedNextLevel?: LearningLevel;
    unlockedNextLessonId?: string;
    journeyCompleted?: boolean;
  }> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    const canonicalId = this.resolveCanonicalLessonId(lessonId);
    const nowIso = new Date().toISOString();
    const lessonMeta = MOCK_LESSONS[canonicalId];

    // Enforce backend/access unlock check before saving completion or awarding XP
    const access = await this.canAccessLesson(canonicalId, activeUserId);
    if (!access.allowed) {
      const profile = authService.getCurrentSession()?.studentProfile;
      return {
        xpEarned: 0,
        newStreak: profile?.streakCount ?? 0,
        totalXP: profile?.totalXP ?? 0,
        duplicateAwardPrevented: false,
        nodeUpdated: false,
        blocked: true,
      };
    }

    // Mark lesson COMPLETED in persisted learning progress store
    if (activeUserId) {
      const store = await this.readProgressStore();
      const userList = store[activeUserId] || [];
      const existing = userList.find(
        (item) => this.resolveCanonicalLessonId(item.lessonId) === canonicalId
      );
      if (existing) {
        store[activeUserId] = userList.map((item) =>
          this.resolveCanonicalLessonId(item.lessonId) === canonicalId
            ? {
                ...item,
                lessonId: canonicalId,
                progressPercent: 100,
                status: 'COMPLETED',
                updatedAt: nowIso,
                completedAt: nowIso,
              }
            : item
        );
      } else {
        const created: ActiveLessonProgress = {
          lessonId: canonicalId,
          subjectId: lessonMeta?.subjectId || 'math',
          nodeId: lessonMeta?.nodeId,
          level: lessonMeta?.level || 'BEGINNER',
          title: lessonMeta?.title || 'Lesson',
          description: lessonMeta?.description || '',
          currentActivityIndex: Math.max(0, (lessonMeta?.activities.length || 1) - 1),
          totalActivities: lessonMeta?.activities.length || 1,
          progressPercent: 100,
          status: 'COMPLETED',
          startedAt: nowIso,
          updatedAt: nowIso,
          openedAt: nowIso,
          completedAt: nowIso,
        };
        store[activeUserId] = [created, ...userList];
      }
      await setItem(StorageKeys.COMPLETED_LESSONS, store);

      // Sync completion & immediately persist next sequential unlock to backend/storage
      const token = authService.getCurrentSession()?.token;
      await request(`/learning/lessons/${encodeURIComponent(canonicalId)}/complete`, {
        method: 'POST',
        body: { userId: activeUserId, scorePercent, completedAt: nowIso },
        token,
        timeoutMs: 2500,
      });
    }

    // Persist sequential next-lesson unlock and subject-level clearance
    let unlockedNextLessonId: string | undefined;
    let subjectLevelBonusXP = 0;
    if (activeUserId && lessonMeta) {
      const store = await this.readProgressStore();
      const records = store[activeUserId] || [];
      const completedIds = new Set(
        records
          .filter((r) => r.status === 'COMPLETED')
          .map((r) => this.resolveCanonicalLessonId(r.lessonId))
      );
      const levelNodesForSubject = (this.pathNodes[lessonMeta.subjectId] || [])
        .filter((n) => n.level === lessonMeta.level)
        .slice()
        .sort((a, b) => a.order - b.order);

      const currentIdx = levelNodesForSubject.findIndex((n) => n.lessonId === canonicalId);
      const currentUnlock = await this.getUserUnlockState(activeUserId);
      const unlockSet = new Set(currentUnlock.unlockedLessonIds);
      const clearedSet = new Set(currentUnlock.clearedSubjectLevels);
      unlockSet.add(canonicalId);

      if (currentIdx >= 0 && currentIdx + 1 < levelNodesForSubject.length) {
        unlockedNextLessonId = levelNodesForSubject[currentIdx + 1].lessonId;
        unlockSet.add(unlockedNextLessonId);
      }

      const subjectLevelCleared =
        levelNodesForSubject.length > 0 &&
        levelNodesForSubject.every((n) => completedIds.has(n.lessonId));

      if (subjectLevelCleared) {
        clearedSet.add(`${lessonMeta.subjectId}:${lessonMeta.level}`);
        for (const n of levelNodesForSubject) {
          unlockSet.add(n.lessonId);
        }
      }

      await this.saveUserUnlockState(activeUserId, {
        unlockedLessonIds: Array.from(unlockSet),
        clearedSubjectLevels: Array.from(clearedSet),
      });

      if (subjectLevelCleared) {
        const subLvlBonus = await xpService.awardReward({
          userId: activeUserId,
          type: 'SUBJECT_LEVEL_COMPLETION',
          referenceKey: `subject_level:${lessonMeta.subjectId}:${lessonMeta.level}`,
          description: `Cleared all ${lessonMeta.subjectId} lessons at ${lessonMeta.level} level`,
        });
        subjectLevelBonusXP = subLvlBonus.xpAwarded;
        await notificationService.notifyLearningMilestone({
          userId: activeUserId,
          milestoneType: 'SUBJECT_LEVEL_CLEARED',
          subjectId: lessonMeta.subjectId,
          level: lessonMeta.level,
        });
      }
    }

    // Centralized Lesson XP: 20 XP first valid completion only
    const lessonReward = await xpService.awardReward({
      userId: activeUserId,
      type: 'LESSON_COMPLETION',
      referenceKey: `lesson:${canonicalId}`,
      description: `Completed lesson: ${lessonMeta?.title || canonicalId}`,
      countsForStreak: true,
      incrementCompletedActivities: 1,
      incrementEligibleActivities: 1,
    });

    const previousLevel =
      authService.getCurrentSession()?.studentProfile?.learningLevel || 'BEGINNER';
    const progression = await this.getLevelProgression(activeUserId);

    const unlockedNextLevel =
      progression.currentLevel !== previousLevel ? progression.currentLevel : undefined;

    if (activeUserId) {
      if (unlockedNextLevel) {
        await notificationService.notifyLearningMilestone({
          userId: activeUserId,
          milestoneType: 'LEVEL_UNLOCKED',
          level: unlockedNextLevel,
        });
      }
      if (progression.journeyCompleted) {
        await notificationService.notifyLearningMilestone({
          userId: activeUserId,
          milestoneType: 'JOURNEY_COMPLETED',
          level: 'ADVANCED',
        });
      }
    }

    // Immediately advance Continue Learning / recent-subject pointer so completed
    // subjects hide cleanly and remaining subjects target their next unlocked lesson.
    if (activeUserId && lessonMeta) {
      const recentState = await this.readUserRecentState(activeUserId);
      const nextEligible = await this.getNextEligibleLessonForSubject(
        activeUserId,
        lessonMeta.subjectId
      );
      if (!nextEligible) {
        const filteredOrder = recentState.recentSubjectOrder.filter(
          (s) => s !== lessonMeta.subjectId
        );
        const nextBySubject = { ...recentState.recentLessonBySubject };
        delete nextBySubject[lessonMeta.subjectId];
        await this.writeUserRecentState(activeUserId, {
          recentSubjectOrder: filteredOrder,
          recentLessonBySubject: nextBySubject,
          lastOpenedLesson:
            recentState.lastOpenedLesson?.subjectId === lessonMeta.subjectId
              ? null
              : recentState.lastOpenedLesson,
        });
      } else {
        await this.writeUserRecentState(activeUserId, {
          recentSubjectOrder: [
            lessonMeta.subjectId,
            ...recentState.recentSubjectOrder.filter((s) => s !== lessonMeta.subjectId),
          ],
          recentLessonBySubject: {
            ...recentState.recentLessonBySubject,
            [lessonMeta.subjectId]: nextEligible,
          },
          lastOpenedLesson: nextEligible,
        });
      }
    }

    await this.syncAndEvaluateAchievements(activeUserId);

    // Mark corresponding routine item completed if exists
    this.routine = this.routine.map((item) => {
      if (item.targetRoute?.includes(canonicalId) || item.targetRoute?.includes(lessonId)) {
        return { ...item, status: 'COMPLETED' };
      }
      return item;
    });
    await setItem(StorageKeys.DAILY_ROUTINE, this.routine);

    const latestTotalXP =
      authService.getCurrentSession()?.studentProfile?.totalXP ??
      lessonReward.totalXP + subjectLevelBonusXP;

    return {
      xpEarned: lessonReward.xpAwarded + subjectLevelBonusXP,
      newStreak: lessonReward.streakCount,
      totalXP: latestTotalXP,
      duplicateAwardPrevented: lessonReward.duplicatePrevented,
      nodeUpdated: true,
      unlockedNextLevel,
      unlockedNextLessonId,
      journeyCompleted: progression.journeyCompleted,
    };
  }

  async syncAndEvaluateAchievements(userId?: string): Promise<Achievement[]> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    if (!activeUserId) return [];

    const session = authService.getCurrentSession();
    const profile = session?.studentProfile;
    const store = await this.readProgressStore();
    const completedRecords = (store[activeUserId] || []).filter(
      (r) => r.status === 'COMPLETED'
    );

    const subjectCompletedCounts: Record<SubjectId, number> = {
      math: 0,
      english: 0,
      general: 0,
      lifeskills: 0,
    };
    for (const r of completedRecords) {
      subjectCompletedCounts[r.subjectId] = (subjectCompletedCounts[r.subjectId] || 0) + 1;
    }

    const effectiveStreak = computeEffectiveStreak(
      profile?.streakCount ?? 0,
      profile?.lastActivityDate,
      profile?.timezone
    );

    return achievementService.evaluateAndUnlockAchievements(activeUserId, {
      completedLessonsTotal: completedRecords.length,
      subjectCompletedCounts,
      activeDaysCount: profile?.activeLearningDays?.length ?? (profile?.lastActivityDate ? 1 : 0),
      streakCount: effectiveStreak,
      maxStreakCount: profile?.maxStreakCount ?? effectiveStreak,
      perfectScoreCount: profile?.perfectScoreCount ?? 0,
      completedEligibleActivitiesCount:
        profile?.completedEligibleActivitiesCount ?? completedRecords.length,
      completedLevelsCount:
        (profile?.completedLevels?.length ?? 0) +
        (profile?.learningJourneyCompleted ? 1 : 0),
      totalXP: profile?.totalXP ?? 0,
    });
  }

  /**
   * Computes current single learning level from saved onboarding assessment & progressive completions.
   * Unlocks the next level only after ALL 10 lessons at the current level are COMPLETED across all 4 subjects.
   */
  async getLevelProgression(userId?: string): Promise<LevelProgressionState> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    const session = authService.getCurrentSession();
    const profile = session?.studentProfile;

    let savedAssessmentLevel: LearningLevel | undefined =
      profile?.onboardingAssessmentResult?.recommendedLevel;

    if (activeUserId && !savedAssessmentLevel) {
      const token = session?.token;
      const assessApi = await request<{ result?: { recommendedLevel?: LearningLevel } }>(
        `/assessments/onboarding?userId=${encodeURIComponent(activeUserId)}`,
        { method: 'GET', token, timeoutMs: 2500 }
      );
      if (!assessApi.error && assessApi.data?.result?.recommendedLevel) {
        savedAssessmentLevel = assessApi.data.result.recommendedLevel;
      } else {
        const storedAssess = await getItem<Record<string, { result?: { recommendedLevel?: LearningLevel } }>>(
          StorageKeys.ONBOARDING_ASSESSMENT,
          {}
        );
        savedAssessmentLevel = storedAssess?.[activeUserId]?.result?.recommendedLevel;
      }
    }

    // Check remote backend level progression first
    if (activeUserId) {
      const apiRes = await request<LevelProgressionState>(
        `/learning/level-progression?userId=${encodeURIComponent(activeUserId)}`,
        { method: 'GET', token: session?.token, timeoutMs: 2500 }
      );
      if (!apiRes.error && apiRes.data && apiRes.data.currentLevel) {
        return apiRes.data;
      }
    }

    let currentLevel: LearningLevel =
      profile?.learningLevel || savedAssessmentLevel || 'BEGINNER';
    if (savedAssessmentLevel && LEVEL_RANK[savedAssessmentLevel] > LEVEL_RANK[currentLevel]) {
      currentLevel = savedAssessmentLevel;
    }
    const unlockedSet = new Set<LearningLevel>(
      profile?.unlockedLevels?.length ? profile.unlockedLevels : [currentLevel]
    );
    unlockedSet.add(currentLevel);
    const completedSet = new Set<LearningLevel>(profile?.completedLevels || []);
    let journeyCompleted = Boolean(profile?.learningJourneyCompleted);

    const store = await this.readProgressStore();
    const records = activeUserId ? store[activeUserId] || [] : [];
    const completedLessonIds = new Set(
      records.filter((r) => r.status === 'COMPLETED').map((r) => r.lessonId)
    );

    const countCompletedForSubjectLevel = (subId: SubjectId, lvl: LearningLevel) => {
      const levelNodes = (this.pathNodes[subId] || []).filter((n) => n.level === lvl);
      const done = levelNodes.filter((n) => completedLessonIds.has(n.lessonId)).length;
      return { completed: done, total: levelNodes.length || LESSONS_PER_SUBJECT_PER_LEVEL };
    };

    let progressed = false;

    // Advance iteratively if all 4 subjects cleared 10/10 at the active level
    while (!journeyCompleted) {
      const allCleared = ALL_SUBJECT_IDS.every((subId) => {
        const { completed, total } = countCompletedForSubjectLevel(subId, currentLevel);
        return total > 0 && completed >= total;
      });

      if (!allCleared) break;

      completedSet.add(currentLevel);
      progressed = true;

      const idx = LEVEL_SEQUENCE.indexOf(currentLevel);
      if (idx >= 0 && idx < LEVEL_SEQUENCE.length - 1) {
        const nextLevel = LEVEL_SEQUENCE[idx + 1];
        currentLevel = nextLevel;
        unlockedSet.add(nextLevel);
      } else {
        journeyCompleted = true;
        break;
      }
    }

    const subjectCompletion: Record<SubjectId, { completed: number; total: number }> = {
      math: countCompletedForSubjectLevel('math', currentLevel),
      english: countCompletedForSubjectLevel('english', currentLevel),
      general: countCompletedForSubjectLevel('general', currentLevel),
      lifeskills: countCompletedForSubjectLevel('lifeskills', currentLevel),
    };

    const nextUnlocked = Array.from(unlockedSet);
    const nextCompleted = Array.from(completedSet);

    if (progressed && activeUserId) {
      await authService.updateStudentProfile({
        learningLevel: currentLevel,
        unlockedLevels: nextUnlocked,
        completedLevels: nextCompleted,
        learningJourneyCompleted: journeyCompleted,
      });

      await request('/learning/level-progression', {
        method: 'PUT',
        body: {
          userId: activeUserId,
          currentLevel,
          unlockedLevels: nextUnlocked,
          completedLevels: nextCompleted,
          journeyCompleted,
        },
        token: session?.token,
        timeoutMs: 2500,
      });
    }

    return {
      currentLevel,
      unlockedLevels: nextUnlocked,
      completedLevels: nextCompleted,
      journeyCompleted,
      subjectCompletion,
    };
  }

  /**
   * Prevents students from skipping ahead into locked levels OR locked sequential lessons.
   * Respects backend unlock authorization first when reachable.
   */
  async canAccessLesson(
    lessonId: string,
    userId?: string
  ): Promise<LessonAccessCheck> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    const lesson = await this.getLesson(lessonId);
    const progression = await this.getLevelProgression(activeUserId);

    if (!lesson) {
      return {
        allowed: false,
        reason: 'LESSON_LOCKED',
        requiredLevel: progression.currentLevel,
        currentLevel: progression.currentLevel,
      };
    }

    const canonicalId = lesson.id;
    const requiredLevel = lesson.level;

    // 1. Check authoritative backend access endpoint first
    if (activeUserId) {
      const token = authService.getCurrentSession()?.token;
      const apiRes = await request<LessonAccessCheck>(
        `/learning/lessons/${encodeURIComponent(canonicalId)}/access?userId=${encodeURIComponent(activeUserId)}`,
        { method: 'GET', token, timeoutMs: 2500 }
      );
      if (!apiRes.error && apiRes.data && typeof apiRes.data.allowed === 'boolean') {
        return apiRes.data;
      }
    }

    // 2. Enforce level access
    const levelAllowed =
      progression.unlockedLevels.includes(requiredLevel) ||
      LEVEL_RANK[requiredLevel] <= LEVEL_RANK[progression.currentLevel];

    if (!levelAllowed) {
      return {
        allowed: false,
        reason: 'LEVEL_LOCKED',
        requiredLevel,
        currentLevel: progression.currentLevel,
      };
    }

    // 3. Enforce sequential unlocking inside the subject & level
    const nodes = await this.getPathNodesForSubject(
      lesson.subjectId,
      activeUserId,
      lesson.level
    );
    const idx = nodes.findIndex((n) => n.lessonId === canonicalId);
    const targetNode = idx >= 0 ? nodes[idx] : undefined;

    if (!targetNode || targetNode.status === 'LOCKED') {
      const prerequisiteNode = idx > 0 ? nodes[idx - 1] : undefined;
      return {
        allowed: false,
        reason: 'LESSON_LOCKED',
        requiredLevel,
        currentLevel: progression.currentLevel,
        prerequisiteLessonTitle: prerequisiteNode?.title,
      };
    }

    return {
      allowed: true,
      requiredLevel,
      currentLevel: progression.currentLevel,
    };
  }

  async getDailyRoutine(): Promise<DailyRoutineItem[]> {
    const saved = await getItem<DailyRoutineItem[] | null>(StorageKeys.DAILY_ROUTINE, null);
    if (saved) {
      this.routine = saved;
    }
    return this.routine;
  }

  async updateRoutineItemStatus(
    id: string,
    status: DailyRoutineItem['status']
  ): Promise<DailyRoutineItem[]> {
    this.routine = this.routine.map((item) => (item.id === id ? { ...item, status } : item));
    await setItem(StorageKeys.DAILY_ROUTINE, this.routine);
    return this.routine;
  }

  async getAchievements(userId?: string): Promise<Achievement[]> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    await this.syncAndEvaluateAchievements(activeUserId);
    return achievementService.getUnlockedAchievements(activeUserId);
  }

  async getRecommendations(): Promise<AIRecommendation[]> {
    return INITIAL_AI_RECOMMENDATIONS;
  }
}

export const learningService = new LearningService();
