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
import { PullPayloads, syncEngine } from '../sync/syncEngine';
import { SyncQueueEntry } from '../sync/syncQueue';
import { authService } from '../auth/authService';
import {
  xpService,
  DEFAULT_TIMEZONE,
  getLocalDateKey,
  diffCalendarDays,
  computeEffectiveStreak,
} from '../rewards/xpService';
import { achievementService } from '../achievements/achievementService';
import { notificationService } from '../notifications/notificationService';
import { contentService, type ContentChangeEvent } from './contentService';
import {
  BackendLearningLevel,
  BackendLessonStatus,
  BackendSubject,
  fromBackendLearningLevel,
  fromBackendLessonStatus,
  fromBackendSubject,
  resolveCanonicalLessonId as resolveLessonAlias,
  toBackendLearningLevel,
  toBackendSubject,
} from '../../utils/learningMappings';
import {
  compareDayAndTime,
  extractDayAndTime,
  formatIsoWithOffset,
  getLocalTimeKey,
  toIsoWithOffsetFromDayTime,
} from '../../utils/dateTime';

export interface LessonAttemptPayload {
  id?: string;
  lessonId?: string;
  activityId: string;
  topic: string;
  subject?: BackendSubject;
  lessonTitle?: string;
  isCorrect: boolean;
  attemptsCount?: number;
  hintUsed?: boolean;
  responseTimeMs: number;
  createdAt?: string;
}

interface BackendLessonProgressDto {
  id: string;
  userId: string;
  lessonId: string;
  lessonTitle?: string | null;
  subject: BackendSubject;
  level: BackendLearningLevel;
  status: BackendLessonStatus;
  completedAt?: string | null;
  completedDay?: string | null;
  completedTime?: string | null;
  scorePercent?: number | null;
  day?: string | null;
  time?: string | null;
  updatedDay?: string | null;
  updatedTime?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface PendingLessonProgressItem {
  lessonId: string;
  subject: BackendSubject;
  level: BackendLearningLevel;
  status: BackendLessonStatus;
  scorePercent?: number;
  attempts?: LessonAttemptPayload[];
  completedAt?: string;
  updatedAt: string;
}

const PENDING_PROGRESS_STORAGE_KEY = '@lumina_learning_progress_pending_v1';
const PROGRESS_REPAIR_FLAG_KEY = '@lumina_learning_progress_repaired_v1';
const PROGRESS_TITLE_REPAIR_FLAG_KEY = '@lumina_learning_progress_titles_repaired_v1';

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
    totalLessons: 0,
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
    totalLessons: 0,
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
    totalLessons: 0,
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
    totalLessons: 0,
    recommendedTopic: 'Morning Routine Steps',
  },
];

// Dynamic curriculum content is loaded via contentService (cached server content -> bundled fallback)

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
    subtitle: 'Scheduled Consultation',
    type: 'TEACHER_SESSION',
    estimatedMinutes: 45,
    status: 'PENDING',
    targetRoute: '/(student)/teachers?tab=sessions',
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
  private routine: DailyRoutineItem[] = INITIAL_DAILY_ROUTINE;
  private achievements: Achievement[] = INITIAL_ACHIEVEMENTS;
  private repairedUsers = new Set<string>();
  private titleRepairedUsers = new Set<string>();

  private lessonToPathNode(
    lesson: Lesson,
    orderInSection: number,
    overrides?: Partial<LearningPathNode>
  ): LearningPathNode {
    return {
      id: lesson.nodeId || `node_${lesson.id}`,
      subjectId: lesson.subjectId,
      level: lesson.level,
      title: lesson.title,
      description: lesson.description,
      unit: LEVEL_RANK[lesson.level] + 1,
      order: orderInSection,
      status: 'LOCKED',
      starsEarned: 0,
      estimatedMinutes: lesson.estimatedMinutes || 5,
      difficulty: lesson.difficulty || 'EASY',
      lessonId: lesson.id,
      ...(overrides || {}),
    };
  }

  private async readProgressStore(): Promise<Record<string, ActiveLessonProgress[]>> {
    const raw = await getItem<Record<string, ActiveLessonProgress[]> | null>(
      StorageKeys.COMPLETED_LESSONS,
      null
    );
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async readPendingProgressStore(): Promise<Record<string, PendingLessonProgressItem[]>> {
    const raw = await getItem<Record<string, PendingLessonProgressItem[]> | null>(
      PENDING_PROGRESS_STORAGE_KEY,
      null
    );
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async queuePendingProgress(
    userId: string,
    item: PendingLessonProgressItem
  ): Promise<void> {
    const canonicalId = this.resolveCanonicalLessonId(item.lessonId);
    const store = await this.readPendingProgressStore();
    const list = store[userId] || [];
    const existing = list.find((p) => this.resolveCanonicalLessonId(p.lessonId) === canonicalId);
    // Never downgrade a pending COMPLETED entry to IN_PROGRESS
    const nextItem: PendingLessonProgressItem =
      existing && existing.status === 'COMPLETED' && item.status !== 'COMPLETED'
        ? existing
        : { ...item, lessonId: canonicalId };

    store[userId] = [
      nextItem,
      ...list.filter((p) => this.resolveCanonicalLessonId(p.lessonId) !== canonicalId),
    ];
    await setItem(PENDING_PROGRESS_STORAGE_KEY, store);
  }

  private async removePendingProgressIds(
    userId: string,
    canonicalIds: string[]
  ): Promise<void> {
    if (canonicalIds.length === 0) return;
    const removeSet = new Set(canonicalIds.map((id) => this.resolveCanonicalLessonId(id)));
    const store = await this.readPendingProgressStore();
    const list = store[userId] || [];
    const filtered = list.filter(
      (p) => !removeSet.has(this.resolveCanonicalLessonId(p.lessonId))
    );
    if (filtered.length === list.length) return;
    store[userId] = filtered;
    await setItem(PENDING_PROGRESS_STORAGE_KEY, store);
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
  }

  resolveCanonicalLessonId(lessonId: string): string {
    return resolveLessonAlias(lessonId);
  }

  async recomputeUnlocksFromProgress(userId: string): Promise<PersistedUnlockState> {
    await contentService.ensureLoaded(userId);
    const [store, activeLessons] = await Promise.all([
      this.readProgressStore(),
      contentService.getActiveLessons(undefined, userId),
    ]);
    const records = store[userId] || [];
    const completedIds = new Set(
      records
        .filter((r) => r.status === 'COMPLETED')
        .map((r) => this.resolveCanonicalLessonId(r.lessonId))
    );

    const unlockedSet = new Set<string>();
    const clearedLevelsSet = new Set<string>();

    for (const subId of ALL_SUBJECT_IDS) {
      for (const lvl of LEVEL_SEQUENCE) {
        const levelLessons = activeLessons.filter(
          (l) => l.subjectId === subId && l.level === lvl
        );

        if (levelLessons.length === 0) continue;

        // First active lesson in each level is always unlocked sequentially
        unlockedSet.add(this.resolveCanonicalLessonId(levelLessons[0].id));

        for (let i = 0; i < levelLessons.length; i += 1) {
          const cid = this.resolveCanonicalLessonId(levelLessons[i].id);
          if (completedIds.has(cid)) {
            unlockedSet.add(cid);
            if (i + 1 < levelLessons.length) {
              unlockedSet.add(this.resolveCanonicalLessonId(levelLessons[i + 1].id));
            }
          }
        }

        const allCleared = levelLessons.every((l) =>
          completedIds.has(this.resolveCanonicalLessonId(l.id))
        );
        if (allCleared) {
          clearedLevelsSet.add(`${subId}:${lvl}`);
          for (const l of levelLessons) {
            unlockedSet.add(this.resolveCanonicalLessonId(l.id));
          }
        }
      }
    }

    const nextUnlock: PersistedUnlockState = {
      unlockedLessonIds: Array.from(unlockedSet),
      clearedSubjectLevels: Array.from(clearedLevelsSet),
    };
    await this.saveUserUnlockState(userId, nextUnlock);
    return nextUnlock;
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
    const lessonMeta = await contentService.getLesson(canonicalLessonId, userId);
    const existingProg = userProgress.find(
      (item) =>
        this.resolveCanonicalLessonId(item.lessonId) === canonicalLessonId &&
        item.status === 'IN_PROGRESS'
    );

    if (existingProg) {
      return {
        ...existingProg,
        lessonId: canonicalLessonId,
        level: lessonMeta?.level || existingProg.level || activeLevel,
        title: lessonMeta?.title || existingProg.title,
        description: lessonMeta?.description ?? existingProg.description,
        totalActivities: lessonMeta?.activities.length || existingProg.totalActivities,
      };
    }

    const tz = authService.getCurrentSession()?.studentProfile?.timezone || DEFAULT_TIMEZONE;
    const now = new Date();
    const nowIso = formatIsoWithOffset(now, tz);
    const nowDay = getLocalDateKey(now, tz);
    const nowTime = getLocalTimeKey(now, tz);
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
      day: nowDay,
      time: nowTime,
      updatedDay: nowDay,
      updatedTime: nowTime,
    };
  }

  /**
   * Returns Continue Learning items for Home scoped to subjects the student has actually opened
   * or started, pointing strictly to each subject's next incomplete unlocked lesson and hiding
   * subjects whose current required content is fully completed.
   */
  async getActiveLessonProgress(userId?: string): Promise<ActiveLessonProgress[]> {
    if (!userId) return [];

    const [recentState, store] = await Promise.all([
      this.readUserRecentState(userId),
      this.readProgressStore(),
    ]);
    const userList = store[userId] || [];

    const orderedSubjectSet = new Set<SubjectId>();
    for (const s of recentState.recentSubjectOrder) {
      orderedSubjectSet.add(s);
    }

    const tz = authService.getCurrentSession()?.studentProfile?.timezone || DEFAULT_TIMEZONE;
    const inProgress = userList
      .filter((item) => item.status === 'IN_PROGRESS')
      .sort((a, b) =>
        compareDayAndTime(
          { day: b.updatedDay || b.day, time: b.updatedTime || b.time, iso: b.updatedAt },
          { day: a.updatedDay || a.day, time: a.updatedTime || a.time, iso: a.updatedAt },
          tz
        )
      );

    for (const item of inProgress) {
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
    const canonicalId = this.resolveCanonicalLessonId(lessonId);
    const store = await this.readProgressStore();
    const list = store[userId] || [];
    return (
      list.find((item) => this.resolveCanonicalLessonId(item.lessonId) === canonicalId) || null
    );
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
    const tz = authService.getCurrentSession()?.studentProfile?.timezone || DEFAULT_TIMEZONE;
    const now = new Date();
    const nowIso = formatIsoWithOffset(now, tz);
    const nowDay = getLocalDateKey(now, tz);
    const nowTime = getLocalTimeKey(now, tz);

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
      level:
        payload.level ||
        contentService.getLessonSync(canonicalId)?.level ||
        'BEGINNER',
      title: payload.title,
      description: payload.description || "Let's continue where you stopped.",
      currentActivityIndex: clampedIdx,
      totalActivities: total,
      progressPercent,
      status: 'IN_PROGRESS',
      startedAt: existing?.startedAt || nowIso,
      updatedAt: nowIso,
      openedAt: existing?.openedAt || nowIso,
      day: existing?.day || nowDay,
      time: existing?.time || nowTime,
      updatedDay: nowDay,
      updatedTime: nowTime,
    };

    store[userId] = [
      updatedRecord,
      ...userList.filter(
        (item) => this.resolveCanonicalLessonId(item.lessonId) !== canonicalId
      ),
    ];
    await setItem(StorageKeys.COMPLETED_LESSONS, store);

    return updatedRecord;
  }

  /**
   * Records that the student opened a lesson (and marks its subject as recently opened)
   * without inflating subject/home progress or awarding XP.
   * When opened for the very first time, sends PUT /learning/lessons/:id with IN_PROGRESS.
   */
  async recordLessonOpened(
    userId: string | undefined,
    lesson: Lesson
  ): Promise<ActiveLessonProgress | null> {
    if (!userId) return null;
    const canonicalId = this.resolveCanonicalLessonId(lesson.id);
    const access = await this.canAccessLesson(canonicalId, userId);
    if (!access.allowed) return null;

    const tz = authService.getCurrentSession()?.studentProfile?.timezone || DEFAULT_TIMEZONE;
    const now = new Date();
    const nowIso = formatIsoWithOffset(now, tz);
    const nowDay = getLocalDateKey(now, tz);
    const nowTime = getLocalTimeKey(now, tz);

    const [progressStore, currentRecent] = await Promise.all([
      this.readProgressStore(),
      this.readUserRecentState(userId),
    ]);
    const userProgressList = progressStore[userId] || [];
    const existingProgress = userProgressList.find(
      (item) => this.resolveCanonicalLessonId(item.lessonId) === canonicalId
    );
    const isFirstOpen = !existingProgress;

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
          day: nowDay,
          time: nowTime,
          updatedDay: nowDay,
          updatedTime: nowTime,
        };

    if (isFirstOpen) {
      progressStore[userId] = [recentRecord, ...userProgressList];
      await setItem(StorageKeys.COMPLETED_LESSONS, progressStore);

      const backendSubject = toBackendSubject(lesson.subjectId);
      const backendLevel = toBackendLearningLevel(lesson.level);
      const lessonTitle =
        contentService.getLessonSync(canonicalId)?.title || lesson.title;
      await syncEngine.enqueueAndSchedule(userId, {
        type: 'LESSON_PROGRESS_UPSERT',
        idempotencyKey: `progress:${canonicalId}`,
        payload: {
          lessonId: canonicalId,
          lessonTitle,
          subject: backendSubject,
          level: backendLevel,
          status: 'IN_PROGRESS',
        },
        clientTime: nowIso,
      });
    }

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

    const tz = authService.getCurrentSession()?.studentProfile?.timezone || DEFAULT_TIMEZONE;
    const userList = progressStore[userId] || [];
    const latestActive = userList
      .filter((item) => item.status === 'IN_PROGRESS')
      .sort((a, b) =>
        compareDayAndTime(
          { day: b.updatedDay || b.day, time: b.updatedTime || b.time, iso: b.updatedAt },
          { day: a.updatedDay || a.day, time: a.updatedTime || a.time, iso: a.updatedAt },
          tz
        )
      )[0];

    if (latestActive) {
      return this.getNextEligibleLessonForSubject(userId, latestActive.subjectId);
    }

    return null;
  }

  /**
   * Returns the authenticated student's locally persisted XP and Streak totals immediately.
   */
  async getStudentRewardsSummary(userId?: string): Promise<{
    totalXP: number;
    streakCount: number;
    lastActivityDate?: string;
    completedActivitiesCount: number;
  }> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    const profile = authService.getCurrentSession()?.studentProfile;
    const rawStreak = profile?.streakCount ?? 0;
    const lastDate = profile?.lastActivityDate;
    const tz = profile?.timezone || DEFAULT_TIMEZONE;
    const ledgerTotal = activeUserId ? await xpService.getLedgerTotal(activeUserId) : 0;
    return {
      totalXP: activeUserId ? ledgerTotal : profile?.totalXP ?? 0,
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
    await contentService.ensureLoaded(activeUserId);

    const [progression, activeLessons, store] = await Promise.all([
      this.getLevelProgression(activeUserId),
      contentService.getActiveLessons(undefined, activeUserId),
      this.readProgressStore(),
    ]);

    const activeIdx = Math.max(0, LEVEL_SEQUENCE.indexOf(progression.currentLevel));
    const requiredLevels = new Set<LearningLevel>(LEVEL_SEQUENCE.slice(activeIdx));
    const currentLevelRank = activeIdx + 1;
    const records = activeUserId ? store[activeUserId] || [] : [];

    const completedRecordsBySubject = new Map<SubjectId, ActiveLessonProgress[]>();
    for (const r of records) {
      if (r.status !== 'COMPLETED') continue;
      const list = completedRecordsBySubject.get(r.subjectId) || [];
      list.push(r);
      completedRecordsBySubject.set(r.subjectId, list);
    }

    return this.subjects.map((sub) => {
      const requiredActive = activeLessons.filter(
        (l) => l.subjectId === sub.id && requiredLevels.has(l.level)
      );
      const requiredActiveIds = new Set(
        requiredActive.map((l) => this.resolveCanonicalLessonId(l.id))
      );

      const subjectCompleted = completedRecordsBySubject.get(sub.id) || [];
      let completedActiveCount = 0;
      let completedArchivedInRequired = 0;

      for (const rec of subjectCompleted) {
        const cid = this.resolveCanonicalLessonId(rec.lessonId);
        if (requiredActiveIds.has(cid)) {
          completedActiveCount += 1;
        } else {
          const meta = contentService.getLessonSync(cid);
          const recLvl = meta?.level || rec.level || 'BEGINNER';
          const isArchived = meta ? meta.isActive === false : true;
          if (isArchived && requiredLevels.has(recLvl)) {
            completedArchivedInRequired += 1;
          }
        }
      }

      // Completed lessons that were archived still count as completed while never inflating gates
      const completedLessons = completedActiveCount + completedArchivedInRequired;
      const totalRequired = requiredActive.length + completedArchivedInRequired;

      const progressPercent =
        totalRequired > 0
          ? Math.min(100, Math.round((completedLessons / totalRequired) * 100))
          : completedLessons > 0
            ? 100
            : 0;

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
    await contentService.ensureLoaded(activeUserId);

    const activeLessons = await contentService.getActiveLessons(
      { subjectId, ...(levelFilter ? { level: levelFilter } : {}) },
      activeUserId
    );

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

    const lessonsByLevel = new Map<LearningLevel, Lesson[]>();
    for (const lesson of activeLessons) {
      const list = lessonsByLevel.get(lesson.level) || [];
      list.push(lesson);
      lessonsByLevel.set(lesson.level, list);
    }

    const resultNodes: LearningPathNode[] = [];

    for (const lvl of LEVEL_SEQUENCE) {
      const levelLessons = lessonsByLevel.get(lvl) || [];
      if (levelLessons.length === 0) continue;

      const isLevelCleared =
        sessionCompletedLevels.has(lvl) ||
        unlockState.clearedSubjectLevels.includes(`${subjectId}:${lvl}`) ||
        levelLessons.every((l) => completedIds.has(this.resolveCanonicalLessonId(l.id)));

      let activeAssigned = false;
      for (let i = 0; i < levelLessons.length; i += 1) {
        const lesson = levelLessons[i];
        const cid = this.resolveCanonicalLessonId(lesson.id);
        const isCompleted = completedIds.has(cid);
        const prevCompleted =
          i === 0
            ? true
            : completedIds.has(this.resolveCanonicalLessonId(levelLessons[i - 1].id));
        const isUnlocked = isLevelCleared || i === 0 || isCompleted || prevCompleted;

        let status: LearningPathNode['status'] = 'LOCKED';
        let starsEarned = 0;
        if (isCompleted) {
          status = 'COMPLETED';
          starsEarned = 3;
        } else if (isUnlocked) {
          if (!activeAssigned && (!isLevelCleared || inProgressIds.has(cid))) {
            activeAssigned = true;
            status = 'CURRENT';
          } else {
            activeAssigned = true;
            status = isLevelCleared ? 'AVAILABLE' : 'CURRENT';
          }
        }

        resultNodes.push(
          this.lessonToPathNode(lesson, i + 1, {
            status,
            starsEarned,
          })
        );
      }
    }

    return resultNodes;
  }

  /**
   * Returns active incomplete lessons added to levels the student has already completed
   * so they appear as immediately unlocked optional bonus lessons without demoting the student.
   */
  async getBonusNodesForSubject(
    subjectId: SubjectId,
    userId?: string
  ): Promise<LearningPathNode[]> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    await contentService.ensureLoaded(activeUserId);

    const [progression, activeLessons, store] = await Promise.all([
      this.getLevelProgression(activeUserId),
      contentService.getActiveLessons({ subjectId }, activeUserId),
      this.readProgressStore(),
    ]);

    const completedLevelsSet = new Set<LearningLevel>(progression.completedLevels);
    if (progression.journeyCompleted) {
      completedLevelsSet.add('ADVANCED');
    }
    if (completedLevelsSet.size === 0) return [];

    const records = activeUserId ? store[activeUserId] || [] : [];
    const completedIds = new Set(
      records
        .filter((r) => r.status === 'COMPLETED')
        .map((r) => this.resolveCanonicalLessonId(r.lessonId))
    );

    const bonusLessons = activeLessons.filter(
      (l) =>
        completedLevelsSet.has(l.level) &&
        !completedIds.has(this.resolveCanonicalLessonId(l.id))
    );

    return bonusLessons.map((lesson, idx) =>
      this.lessonToPathNode(lesson, idx + 1, {
        status: 'AVAILABLE',
        starsEarned: 0,
        isOptionalBonus: true,
      })
    );
  }

  /**
   * Returns completed lessons that were later archived so they remain viewable in history.
   */
  async getArchivedCompletedNodesForSubject(
    subjectId: SubjectId,
    userId?: string
  ): Promise<LearningPathNode[]> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    if (!activeUserId) return [];
    await contentService.ensureLoaded(activeUserId);

    const store = await this.readProgressStore();
    const records = (store[activeUserId] || []).filter(
      (r) => r.status === 'COMPLETED' && r.subjectId === subjectId
    );

    const archivedNodes: LearningPathNode[] = [];
    for (let i = 0; i < records.length; i += 1) {
      const rec = records[i];
      const cid = this.resolveCanonicalLessonId(rec.lessonId);
      const isArchived = await contentService.isLessonArchived(cid, activeUserId);
      if (!isArchived) continue;
      const lesson = await contentService.getLesson(cid, activeUserId);
      if (lesson) {
        archivedNodes.push(
          this.lessonToPathNode(lesson, archivedNodes.length + 1, {
            status: 'COMPLETED',
            starsEarned: 3,
            isArchived: true,
          })
        );
      } else {
        archivedNodes.push({
          id: rec.nodeId || `node_${cid}`,
          subjectId: rec.subjectId,
          level: rec.level || 'BEGINNER',
          title: rec.title,
          description: rec.description || 'Completed lesson in history',
          unit: 1,
          order: archivedNodes.length + 1,
          status: 'COMPLETED',
          starsEarned: 3,
          estimatedMinutes: 5,
          difficulty: 'EASY',
          lessonId: cid,
          isArchived: true,
        });
      }
    }

    return archivedNodes;
  }

  async getLesson(lessonId: string): Promise<Lesson | null> {
    const activeUserId = authService.getCurrentUser()?.id;
    return contentService.getLesson(lessonId, activeUserId);
  }

  private async migrateLegacyPendingAndRepair(
    userId: string,
    remoteItems: BackendLessonProgressDto[] | null
  ): Promise<void> {
    if (this.repairedUsers.has(userId)) return;

    // Migrate any pre-outbox pending items into syncQueue
    const legacyPendingStore = await this.readPendingProgressStore();
    const legacyList = legacyPendingStore[userId] || [];
    if (legacyList.length > 0) {
      for (const p of legacyList) {
        const cid = this.resolveCanonicalLessonId(p.lessonId);
        await syncEngine.enqueueAndSchedule(userId, {
          type: p.status === 'COMPLETED' ? 'LESSON_COMPLETE' : 'LESSON_PROGRESS_UPSERT',
          idempotencyKey: p.status === 'COMPLETED' ? `complete:${cid}` : `progress:${cid}`,
          payload: {
            lessonId: cid,
            subject: p.subject,
            level: p.level,
            status: p.status,
            ...(p.scorePercent !== undefined ? { scorePercent: p.scorePercent } : {}),
            ...(p.completedAt ? { completedAt: p.completedAt } : {}),
            ...(Array.isArray(p.attempts) && p.attempts.length > 0
              ? { attempts: p.attempts }
              : {}),
          },
          clientTime: p.completedAt || p.updatedAt,
        });
      }
      await this.removePendingProgressIds(
        userId,
        legacyList.map((p) => p.lessonId)
      );
    }

    const repairStore = await getItem<Record<string, boolean>>(PROGRESS_REPAIR_FLAG_KEY, {});
    if (repairStore?.[userId]) {
      this.repairedUsers.add(userId);
      return;
    }

    const store = await this.readProgressStore();
    const completedRecords = (store[userId] || []).filter((r) => r.status === 'COMPLETED');
    const remoteCompletedIds = new Set(
      (remoteItems || [])
        .filter((r) => fromBackendLessonStatus(r.status) === 'COMPLETED')
        .map((r) => this.resolveCanonicalLessonId(r.lessonId))
    );

    const toRepair = completedRecords.filter(
      (r) => !remoteCompletedIds.has(this.resolveCanonicalLessonId(r.lessonId))
    );

    for (const r of toRepair) {
      const cid = this.resolveCanonicalLessonId(r.lessonId);
      const meta = contentService.getLessonSync(cid);
      await syncEngine.enqueueAndSchedule(userId, {
        type: 'LESSON_COMPLETE',
        idempotencyKey: `complete:${cid}`,
        payload: {
          lessonId: cid,
          lessonTitle: meta?.title || r.title || cid,
          subject: toBackendSubject(meta?.subjectId || r.subjectId || 'math'),
          level: toBackendLearningLevel(meta?.level || r.level || 'BEGINNER'),
          scorePercent: 100,
          completedAt: r.completedAt || r.updatedAt,
        },
        clientTime: r.completedAt || r.updatedAt,
      });
    }

    this.repairedUsers.add(userId);
    await setItem(PROGRESS_REPAIR_FLAG_KEY, {
      ...(repairStore && typeof repairStore === 'object' ? repairStore : {}),
      [userId]: true,
    });
  }

  private async runOneTimeProgressTitleRepair(
    userId: string,
    alreadyRepairedCompleteIds: Set<string>
  ): Promise<void> {
    if (!userId || this.titleRepairedUsers.has(userId)) return;
    const repairStore = await getItem<Record<string, boolean>>(
      PROGRESS_TITLE_REPAIR_FLAG_KEY,
      {}
    );
    if (repairStore?.[userId]) {
      this.titleRepairedUsers.add(userId);
      return;
    }

    this.titleRepairedUsers.add(userId);
    await setItem(PROGRESS_TITLE_REPAIR_FLAG_KEY, {
      ...(repairStore && typeof repairStore === 'object' ? repairStore : {}),
      [userId]: true,
    });

    const store = await this.readProgressStore();
    const userRecords = store[userId] || [];
    if (userRecords.length === 0) return;

    for (const rec of userRecords) {
      const cid = this.resolveCanonicalLessonId(rec.lessonId);
      if (alreadyRepairedCompleteIds.has(cid)) continue;

      const meta = contentService.getLessonSync(cid);
      const lessonTitle = meta?.title || rec.title || cid;
      const backendSubject = toBackendSubject(meta?.subjectId || rec.subjectId || 'math');
      const backendLevel = toBackendLearningLevel(meta?.level || rec.level || 'BEGINNER');
      const isDone = rec.status === 'COMPLETED';

      await syncEngine.enqueueAndSchedule(userId, {
        type: 'LESSON_PROGRESS_UPSERT',
        idempotencyKey: `progress-title-repair:${cid}`,
        payload: {
          lessonId: cid,
          lessonTitle,
          subject: backendSubject,
          level: backendLevel,
          status: isDone ? 'COMPLETED' : 'IN_PROGRESS',
          ...(isDone ? { scorePercent: 100, completedAt: rec.completedAt || rec.updatedAt } : {}),
        },
        clientTime: rec.completedAt || rec.updatedAt || new Date().toISOString(),
      });
    }
  }

  async mergeFromBackend(payload: PullPayloads): Promise<void> {
    const userId = payload.userId;
    if (!userId) return;

    const remoteItems = (payload.learningProgress || null) as BackendLessonProgressDto[] | null;
    await this.migrateLegacyPendingAndRepair(userId, remoteItems);

    const pendingCompletedIds = new Set<string>();
    for (const op of payload.pendingOutbox) {
      if (op.type === 'LESSON_COMPLETE' && typeof op.payload?.lessonId === 'string') {
        pendingCompletedIds.add(this.resolveCanonicalLessonId(op.payload.lessonId));
      }
    }
    await this.runOneTimeProgressTitleRepair(userId, pendingCompletedIds);

    if (!remoteItems && payload.pendingOutbox.length === 0) {
      return;
    }

    const pendingByLesson = new Map<string, SyncQueueEntry>();
    for (const op of payload.pendingOutbox) {
      if (op.type === 'LESSON_COMPLETE' || op.type === 'LESSON_PROGRESS_UPSERT') {
        const lid = op.payload?.lessonId;
        if (typeof lid === 'string' && lid) {
          const cid = this.resolveCanonicalLessonId(lid);
          const prev = pendingByLesson.get(cid);
          if (!prev || op.type === 'LESSON_COMPLETE') {
            pendingByLesson.set(cid, op);
          }
        }
      }
    }

    const store = await this.readProgressStore();
    const localList = store[userId] || [];
    const mergedById = new Map<string, ActiveLessonProgress>();

    for (const localItem of localList) {
      const cid = this.resolveCanonicalLessonId(localItem.lessonId);
      const existing = mergedById.get(cid);
      if (existing?.status === 'COMPLETED' && localItem.status !== 'COMPLETED') {
        continue;
      }
      mergedById.set(cid, {
        ...localItem,
        lessonId: cid,
      });
    }

    for (const remote of remoteItems || []) {
      const cid = this.resolveCanonicalLessonId(remote.lessonId);
      const remoteStatus = fromBackendLessonStatus(remote.status);
      const existing = mergedById.get(cid);
      const pendingOp = pendingByLesson.get(cid);
      const meta = contentService.getLessonSync(cid);
      const tz = authService.getCurrentSession()?.studentProfile?.timezone || DEFAULT_TIMEZONE;

      // Union of completed lessons wins: local COMPLETED, pending LESSON_COMPLETE, or server COMPLETED
      const mergedStatus: ActiveLessonProgress['status'] =
        existing?.status === 'COMPLETED' ||
        pendingOp?.type === 'LESSON_COMPLETE' ||
        remoteStatus === 'COMPLETED'
          ? 'COMPLETED'
          : 'IN_PROGRESS';

      const remoteUpdatedParts = extractDayAndTime(
        {
          day: remote.updatedDay || remote.day,
          time: remote.updatedTime || remote.time,
          iso: remote.updatedAt || remote.createdAt,
        },
        tz
      );
      const remoteUpdatedIso = toIsoWithOffsetFromDayTime(
        remoteUpdatedParts.day,
        remoteUpdatedParts.time,
        remote.updatedAt || remote.createdAt,
        tz
      );
      const remoteCompletedParts = extractDayAndTime(
        {
          day: remote.completedDay || remote.day,
          time: remote.completedTime || remote.time,
          iso: remote.completedAt,
        },
        tz
      );
      const remoteCompletedIso =
        remote.completedAt || remote.completedDay
          ? toIsoWithOffsetFromDayTime(
              remoteCompletedParts.day,
              remoteCompletedParts.time,
              remote.completedAt,
              tz
            )
          : undefined;

      const baseRecord: ActiveLessonProgress = existing || {
        lessonId: cid,
        subjectId: fromBackendSubject(remote.subject),
        nodeId: meta?.nodeId,
        level: fromBackendLearningLevel(remote.level),
        title: meta?.title || remote.lessonTitle || cid,
        description: meta?.description || '',
        currentActivityIndex:
          mergedStatus === 'COMPLETED' ? Math.max(0, (meta?.activities.length || 1) - 1) : 0,
        totalActivities: meta?.activities.length || 1,
        progressPercent: mergedStatus === 'COMPLETED' ? 100 : 0,
        status: mergedStatus,
        startedAt: remote.createdAt || remoteUpdatedIso,
        updatedAt: remoteUpdatedIso,
        openedAt: remoteUpdatedIso,
        completedAt: remoteCompletedIso,
        day: remoteUpdatedParts.day || undefined,
        time: remoteUpdatedParts.time || undefined,
        updatedDay: remoteUpdatedParts.day || undefined,
        updatedTime: remoteUpdatedParts.time || undefined,
        completedDay: remoteCompletedParts.day || undefined,
        completedTime: remoteCompletedParts.time || undefined,
      };

      const remoteIsNewer =
        compareDayAndTime(
          {
            day: remoteUpdatedParts.day,
            time: remoteUpdatedParts.time,
            iso: remoteUpdatedIso,
          },
          {
            day: baseRecord.updatedDay || baseRecord.day,
            time: baseRecord.updatedTime || baseRecord.time,
            iso: baseRecord.updatedAt,
          },
          tz
        ) > 0;

      const resolvedCompletedAt =
        mergedStatus === 'COMPLETED'
          ? baseRecord.completedAt || remoteCompletedIso || remoteUpdatedIso
          : undefined;
      const resolvedCompletedParts =
        mergedStatus === 'COMPLETED'
          ? extractDayAndTime(
              {
                day: baseRecord.completedDay || remoteCompletedParts.day || remoteUpdatedParts.day,
                time:
                  baseRecord.completedTime || remoteCompletedParts.time || remoteUpdatedParts.time,
                iso: resolvedCompletedAt,
              },
              tz
            )
          : { day: '', time: '' };

      mergedById.set(cid, {
        ...baseRecord,
        lessonId: cid,
        status: mergedStatus,
        progressPercent: mergedStatus === 'COMPLETED' ? 100 : baseRecord.progressPercent,
        completedAt: resolvedCompletedAt,
        completedDay: resolvedCompletedParts.day || undefined,
        completedTime: resolvedCompletedParts.time || undefined,
        updatedAt: remoteIsNewer ? remoteUpdatedIso : baseRecord.updatedAt,
        updatedDay: remoteIsNewer
          ? remoteUpdatedParts.day || baseRecord.updatedDay
          : baseRecord.updatedDay,
        updatedTime: remoteIsNewer
          ? remoteUpdatedParts.time || baseRecord.updatedTime
          : baseRecord.updatedTime,
      });
    }

    store[userId] = Array.from(mergedById.values());
    await setItem(StorageKeys.COMPLETED_LESSONS, store);

    // Recompute sequential unlocks and level progression from merged completions
    await this.recomputeUnlocksFromProgress(userId);
    await this.getLevelProgression(userId).catch(() => {});

    // Safety net: compare locally completed lessons against GET /learning/progress
    // and queue any completed lesson missing on server through normal outbox once
    if (remoteItems !== null) {
      const serverCompletedIds = new Set(
        remoteItems
          .filter((r) => fromBackendLessonStatus(r.status) === 'COMPLETED')
          .map((r) => this.resolveCanonicalLessonId(r.lessonId))
      );

      for (const rec of mergedById.values()) {
        if (rec.status !== 'COMPLETED') continue;
        const cid = this.resolveCanonicalLessonId(rec.lessonId);
        if (serverCompletedIds.has(cid) || pendingCompletedIds.has(cid)) {
          continue;
        }
        const meta = contentService.getLessonSync(cid);
        const lessonTitle = meta?.title || rec.title || cid;
        const backendSubject = toBackendSubject(meta?.subjectId || rec.subjectId || 'math');
        const backendLevel = toBackendLearningLevel(meta?.level || rec.level || 'BEGINNER');
        const completedAt = rec.completedAt || rec.updatedAt || new Date().toISOString();

        await syncEngine.enqueueAndSchedule(userId, {
          type: 'LESSON_COMPLETE',
          idempotencyKey: `complete:${cid}`,
          payload: {
            lessonId: cid,
            lessonTitle,
            subject: backendSubject,
            level: backendLevel,
            scorePercent: 100,
            completedAt,
          },
          clientTime: completedAt,
        });
      }
    }
  }

  async completeLesson(
    lessonId: string,
    scorePercent: number,
    userId?: string,
    attempts?: LessonAttemptPayload[]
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
    const currentProfile = authService.getCurrentSession()?.studentProfile;
    const tz = currentProfile?.timezone || DEFAULT_TIMEZONE;
    const now = new Date();
    const nowIso = formatIsoWithOffset(now, tz);
    const nowDay = getLocalDateKey(now, tz);
    const nowTime = getLocalTimeKey(now, tz);
    const lessonMeta = await this.getLesson(canonicalId);

    // Enforce sequential/level unlock check locally
    const access = await this.canAccessLesson(canonicalId, activeUserId);
    if (!access.allowed) {
      return {
        xpEarned: 0,
        newStreak: currentProfile?.streakCount ?? 0,
        totalXP: currentProfile?.totalXP ?? 0,
        duplicateAwardPrevented: false,
        nodeUpdated: false,
        blocked: true,
      };
    }

    const sanitizedScore = Math.min(100, Math.max(0, Math.round(scorePercent)));
    const backendSubject = toBackendSubject(lessonMeta?.subjectId || 'math');
    const backendLevel = toBackendLearningLevel(lessonMeta?.level || 'BEGINNER');

    // 1. Mark lesson COMPLETED immediately in local AsyncStorage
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
                updatedDay: nowDay,
                updatedTime: nowTime,
                completedAt: existing.completedAt || nowIso,
                completedDay: existing.completedDay || nowDay,
                completedTime: existing.completedTime || nowTime,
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
          day: nowDay,
          time: nowTime,
          updatedDay: nowDay,
          updatedTime: nowTime,
          completedDay: nowDay,
          completedTime: nowTime,
        };
        store[activeUserId] = [created, ...userList];
      }
      await setItem(StorageKeys.COMPLETED_LESSONS, store);
    }

    // 2. Recompute sequential next-lesson unlock and subject-level clearance
    let unlockedNextLessonId: string | undefined;
    let subjectLevelCleared = false;
    if (activeUserId && lessonMeta) {
      const [unlockState, activeLevelLessons] = await Promise.all([
        this.recomputeUnlocksFromProgress(activeUserId),
        contentService.getActiveLessons(
          { subjectId: lessonMeta.subjectId, level: lessonMeta.level },
          activeUserId
        ),
      ]);

      const currentIdx = activeLevelLessons.findIndex(
        (l) => this.resolveCanonicalLessonId(l.id) === canonicalId
      );
      if (currentIdx >= 0 && currentIdx + 1 < activeLevelLessons.length) {
        unlockedNextLessonId = activeLevelLessons[currentIdx + 1].id;
      }

      if (unlockState.clearedSubjectLevels.includes(`${lessonMeta.subjectId}:${lessonMeta.level}`)) {
        subjectLevelCleared = true;
        await notificationService.notifyLearningMilestone({
          userId: activeUserId,
          milestoneType: 'SUBJECT_LEVEL_CLEARED',
          subjectId: lessonMeta.subjectId,
          level: lessonMeta.level,
        });
      }
    }

    // 3. Award local lesson XP immediately with skipQueue (backend LESSON_COMPLETE awards server XP)
    const awardRes = await xpService.awardReward({
      userId: activeUserId,
      type: 'LESSON_COMPLETION',
      referenceKey: `lesson:${canonicalId}`,
      sourceId: canonicalId,
      description: `Completed lesson: ${lessonMeta?.title || canonicalId}`,
      countsForStreak: true,
      incrementCompletedActivities: 1,
      incrementEligibleActivities: 1,
      incrementPerfectScores: sanitizedScore === 100 ? 1 : 0,
      skipQueue: true,
      now: new Date(nowIso),
    });

    if (subjectLevelCleared && activeUserId && lessonMeta) {
      await xpService.awardReward({
        userId: activeUserId,
        type: 'SUBJECT_LEVEL_COMPLETION',
        referenceKey: `subject_level:${lessonMeta.subjectId}:${lessonMeta.level}`,
        sourceId: `${lessonMeta.subjectId}:${lessonMeta.level}`,
        description: `Cleared ${lessonMeta.subjectId} (${lessonMeta.level})`,
        countsForStreak: false,
        now: new Date(nowIso),
      });
    }

    // 4. Enqueue idempotent LESSON_COMPLETE op matching CompleteLessonDto & ActivityAttemptInputDto
    if (activeUserId) {
      const catalogTitle = lessonMeta?.title || canonicalId;
      const enrichedAttempts: LessonAttemptPayload[] | undefined =
        attempts && attempts.length > 0
          ? attempts.map((att) => ({
              ...(att.id ? { id: att.id } : {}),
              activityId: att.activityId,
              topic: att.topic,
              subject: att.subject || backendSubject,
              lessonTitle: att.lessonTitle || catalogTitle,
              isCorrect: att.isCorrect,
              ...(att.attemptsCount !== undefined ? { attemptsCount: att.attemptsCount } : {}),
              ...(att.hintUsed !== undefined ? { hintUsed: att.hintUsed } : {}),
              responseTimeMs: Math.max(0, Math.round(att.responseTimeMs)),
              createdAt: att.createdAt
                ? toIsoWithOffsetFromDayTime(nowDay, undefined, att.createdAt, tz)
                : nowIso,
            }))
          : undefined;

      await syncEngine.enqueueAndSchedule(activeUserId, {
        type: 'LESSON_COMPLETE',
        idempotencyKey: `complete:${canonicalId}`,
        payload: {
          lessonId: canonicalId,
          lessonTitle: catalogTitle,
          subject: backendSubject,
          level: backendLevel,
          scorePercent: sanitizedScore,
          completedAt: nowIso,
          ...(enrichedAttempts ? { attempts: enrichedAttempts } : {}),
        },
        clientTime: nowIso,
      });
    }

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

    // Immediately advance Continue Learning / recent-subject pointer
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

    return {
      xpEarned: awardRes.xpAwarded,
      newStreak: awardRes.streakCount,
      totalXP: awardRes.totalXP,
      duplicateAwardPrevented: awardRes.duplicatePrevented,
      nodeUpdated: true,
      unlockedNextLevel,
      unlockedNextLessonId,
      journeyCompleted: progression.journeyCompleted,
    };
  }

  /**
   * Queues activity attempt telemetry when a student leaves an active lesson midway
   * without marking the lesson completed. Uses stable client attempt IDs so backend
   * bulk insert (skipDuplicates) stays idempotent.
   */
  async recordMidwayAttempts(params: {
    userId?: string;
    lessonId: string;
    sessionRunKey: string;
    attempts: LessonAttemptPayload[];
  }): Promise<void> {
    const activeUserId = params.userId || authService.getCurrentUser()?.id;
    if (!activeUserId || !Array.isArray(params.attempts) || params.attempts.length === 0) {
      return;
    }

    const canonicalId = this.resolveCanonicalLessonId(params.lessonId);
    const lessonMeta = await this.getLesson(canonicalId);
    const catalogTitle = lessonMeta?.title || canonicalId;
    const backendSubject = toBackendSubject(lessonMeta?.subjectId || 'math');
    const tz = authService.getCurrentSession()?.studentProfile?.timezone || DEFAULT_TIMEZONE;
    const now = new Date();
    const nowDay = getLocalDateKey(now, tz);
    const nowIso = formatIsoWithOffset(now, tz);

    const payloadAttempts = params.attempts.slice(0, 200).map((att) => ({
      ...(att.id ? { id: att.id } : {}),
      lessonId: canonicalId,
      activityId: att.activityId,
      topic: att.topic,
      subject: att.subject || backendSubject,
      lessonTitle: att.lessonTitle || catalogTitle,
      isCorrect: att.isCorrect,
      ...(att.attemptsCount !== undefined ? { attemptsCount: att.attemptsCount } : {}),
      ...(att.hintUsed !== undefined ? { hintUsed: att.hintUsed } : {}),
      responseTimeMs: Math.max(0, Math.round(att.responseTimeMs)),
      createdAt: att.createdAt
        ? toIsoWithOffsetFromDayTime(nowDay, undefined, att.createdAt, tz)
        : nowIso,
    }));

    await syncEngine.enqueueAndSchedule(activeUserId, {
      type: 'ATTEMPTS_BULK',
      idempotencyKey: `attempts:${canonicalId}:${params.sessionRunKey}`,
      payload: {
        attempts: payloadAttempts,
      },
      clientTime: nowIso,
    });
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
   * Computes level gates dynamically from active lessons per subject & level (ignoring archived lessons).
   * Students who have already reached a level are never demoted when new lessons are added to completed levels.
   */
  async getLevelProgression(userId?: string): Promise<LevelProgressionState> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    await contentService.ensureLoaded(activeUserId);

    const session = authService.getCurrentSession();
    const profile = session?.studentProfile;

    let savedAssessmentLevel: LearningLevel | undefined =
      profile?.onboardingAssessmentResult?.recommendedLevel;

    if (activeUserId && !profile?.learningLevel && !savedAssessmentLevel) {
      if (profile?.onboardingAssessmentCompleted !== false) {
        const storedAssess = await getItem<Record<string, { result?: { recommendedLevel?: LearningLevel } }>>(
          StorageKeys.ONBOARDING_ASSESSMENT,
          {}
        );
        savedAssessmentLevel = storedAssess?.[activeUserId]?.result?.recommendedLevel;
      }
    }

    let currentLevel: LearningLevel =
      profile?.learningLevel || savedAssessmentLevel || 'BEGINNER';
    if (
      profile?.onboardingAssessmentCompleted !== false &&
      savedAssessmentLevel &&
      LEVEL_RANK[savedAssessmentLevel] > LEVEL_RANK[currentLevel]
    ) {
      currentLevel = savedAssessmentLevel;
    }

    const unlockedSet = new Set<LearningLevel>(
      profile?.unlockedLevels?.length ? profile.unlockedLevels : [currentLevel]
    );
    unlockedSet.add(currentLevel);

    // Never demote: currentLevel is at least the highest already-unlocked level
    for (const lvl of unlockedSet) {
      if (LEVEL_RANK[lvl] > LEVEL_RANK[currentLevel]) {
        currentLevel = lvl;
      }
    }

    const completedSet = new Set<LearningLevel>(profile?.completedLevels || []);
    let journeyCompleted = Boolean(profile?.learningJourneyCompleted);

    const [store, activeLessons] = await Promise.all([
      this.readProgressStore(),
      contentService.getActiveLessons(undefined, activeUserId),
    ]);
    const records = activeUserId ? store[activeUserId] || [] : [];
    const completedLessonIds = new Set(
      records
        .filter((r) => r.status === 'COMPLETED')
        .map((r) => this.resolveCanonicalLessonId(r.lessonId))
    );

    const countCompletedForSubjectLevel = (subId: SubjectId, lvl: LearningLevel) => {
      const levelLessons = activeLessons.filter(
        (l) => l.subjectId === subId && l.level === lvl
      );
      const done = levelLessons.filter((l) =>
        completedLessonIds.has(this.resolveCanonicalLessonId(l.id))
      ).length;
      return { completed: done, total: levelLessons.length };
    };

    let progressed = false;

    // Advance iteratively if all active lessons at the active level are completed across subjects
    while (!journeyCompleted) {
      const levelCounts = ALL_SUBJECT_IDS.map((subId) =>
        countCompletedForSubjectLevel(subId, currentLevel)
      );
      const totalActiveInLevel = levelCounts.reduce((acc, c) => acc + c.total, 0);
      if (totalActiveInLevel === 0) break;

      const allCleared = levelCounts.every(
        (c) => c.total === 0 || c.completed >= c.total
      );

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

    const nextCompleted = Array.from(completedSet);

    if (progressed && activeUserId) {
      await authService.updateStudentProfile({
        learningLevel: currentLevel,
        unlockedLevels: Array.from(unlockedSet),
        completedLevels: nextCompleted,
        learningJourneyCompleted: journeyCompleted,
      });
    }

    const subjectCompletion: Record<SubjectId, { completed: number; total: number }> = {
      math: countCompletedForSubjectLevel('math', currentLevel),
      english: countCompletedForSubjectLevel('english', currentLevel),
      general: countCompletedForSubjectLevel('general', currentLevel),
      lifeskills: countCompletedForSubjectLevel('lifeskills', currentLevel),
    };

    const nextUnlocked = Array.from(unlockedSet);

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
   * Completed (including archived) lessons stay viewable in history, and lessons added to
   * already-completed levels open immediately as optional bonus lessons.
   */
  async canAccessLesson(
    lessonId: string,
    userId?: string
  ): Promise<LessonAccessCheck> {
    const activeUserId = userId || authService.getCurrentUser()?.id;
    await contentService.ensureLoaded(activeUserId);

    const [lesson, progression, store] = await Promise.all([
      this.getLesson(lessonId),
      this.getLevelProgression(activeUserId),
      this.readProgressStore(),
    ]);

    if (!lesson) {
      return {
        allowed: false,
        reason: 'LESSON_LOCKED',
        requiredLevel: progression.currentLevel,
        currentLevel: progression.currentLevel,
      };
    }

    const canonicalId = this.resolveCanonicalLessonId(lesson.id);
    const records = activeUserId ? store[activeUserId] || [] : [];
    const isCompleted = records.some(
      (r) =>
        r.status === 'COMPLETED' &&
        this.resolveCanonicalLessonId(r.lessonId) === canonicalId
    );

    // Completed lessons stay viewable in history even if later archived
    if (isCompleted) {
      return {
        allowed: true,
        requiredLevel: lesson.level,
        currentLevel: progression.currentLevel,
      };
    }

    const isArchived = await contentService.isLessonArchived(canonicalId, activeUserId);
    if (isArchived) {
      return {
        allowed: false,
        reason: 'LESSON_LOCKED',
        requiredLevel: lesson.level,
        currentLevel: progression.currentLevel,
      };
    }

    const requiredLevel = lesson.level;

    // Optional bonus lessons added to an already-completed level are unlocked immediately
    if (progression.completedLevels.includes(requiredLevel)) {
      return {
        allowed: true,
        requiredLevel,
        currentLevel: progression.currentLevel,
      };
    }

    // 1. Enforce level access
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

    // 2. Enforce sequential unlocking inside the active subject & level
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

  /**
   * Runs after contentService merges updated/removed lessons:
   * - Drops removed IN_PROGRESS lessons from COMPLETED_LESSONS and RECENT_LESSONS (Continue Learning)
   *   while keeping all COMPLETED records intact for history and totals.
   * - Recomputes unlocks and level gates from the remaining active lessons without ever demoting.
   */
  async handleContentUpdated(event: ContentChangeEvent): Promise<void> {
    const activeUserId = event.userId || authService.getCurrentUser()?.id;
    if (!activeUserId) return;

    const removedSet = new Set(
      (event.removedIds || []).map((id) => this.resolveCanonicalLessonId(id))
    );
    const activeLessons = await contentService.getActiveLessons(undefined, activeUserId);
    const activeIdSet = new Set(
      activeLessons.map((l) => this.resolveCanonicalLessonId(l.id))
    );

    const store = await this.readProgressStore();
    const userList = store[activeUserId] || [];
    const remainingSubjectSet = new Set<SubjectId>();

    const nextProgressList = userList.filter((item) => {
      const cid = this.resolveCanonicalLessonId(item.lessonId);
      if (item.status === 'COMPLETED') {
        remainingSubjectSet.add(item.subjectId);
        return true;
      }
      const isRemoved = removedSet.has(cid) || !activeIdSet.has(cid);
      if (!isRemoved) {
        remainingSubjectSet.add(item.subjectId);
      }
      return !isRemoved;
    });

    if (nextProgressList.length !== userList.length) {
      store[activeUserId] = nextProgressList;
      await setItem(StorageKeys.COMPLETED_LESSONS, store);
    }

    const recentState = await this.readUserRecentState(activeUserId);
    let recentChanged = false;
    const nextBySubject = { ...recentState.recentLessonBySubject };

    for (const [subKey, entry] of Object.entries(nextBySubject) as [
      SubjectId,
      ActiveLessonProgress | undefined,
    ][]) {
      if (!entry) continue;
      const cid = this.resolveCanonicalLessonId(entry.lessonId);
      if (removedSet.has(cid) || !activeIdSet.has(cid)) {
        delete nextBySubject[subKey];
        recentChanged = true;
      }
    }

    let nextLastOpened = recentState.lastOpenedLesson || null;
    if (nextLastOpened) {
      const lastCid = this.resolveCanonicalLessonId(nextLastOpened.lessonId);
      if (
        nextLastOpened.status !== 'COMPLETED' &&
        (removedSet.has(lastCid) || !activeIdSet.has(lastCid))
      ) {
        nextLastOpened = null;
        recentChanged = true;
      }
    }

    const nextOrder = recentState.recentSubjectOrder.filter(
      (sub) => Boolean(nextBySubject[sub]) || remainingSubjectSet.has(sub)
    );
    if (nextOrder.length !== recentState.recentSubjectOrder.length) {
      recentChanged = true;
    }

    if (recentChanged) {
      await this.writeUserRecentState(activeUserId, {
        recentSubjectOrder: nextOrder,
        recentLessonBySubject: nextBySubject,
        lastOpenedLesson: nextLastOpened,
      });
    }

    await this.recomputeUnlocksFromProgress(activeUserId);
    await this.getLevelProgression(activeUserId);
  }
}

export const learningService = new LearningService();

syncEngine.registerMergeAdapter('learning', async (payload) => {
  await learningService.mergeFromBackend(payload);
});

contentService.registerPostMergeHook(async (event) => {
  await learningService.handleContentUpdated(event);
});
