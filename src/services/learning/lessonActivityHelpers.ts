// ============================================================================
// LUMINA LESSON PLAYER HELPERS
// Pure validation, deterministic shuffling, real MATCH & ORDER grading,
// first-try accuracy scoring, next-step recommendations, and active timing.
// ============================================================================

import { Activity, LearningLevel, Lesson, SubjectId } from '../../types';
import { contentService } from './contentService';

const SUBJECT_LABELS: Record<SubjectId, string> = {
  math: 'Mathematics',
  english: 'English',
  general: 'General Knowledge',
  lifeskills: 'Life Skills',
};

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(items: T[], seed: string): T[] {
  const arr = items.slice();
  if (arr.length <= 1) return arr;
  let state = hashSeed(seed) || 1;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

// ----------------------------------------------------------------------------
// MATCH VALIDATION, SHUFFLING & REAL GRADING
// ----------------------------------------------------------------------------

export interface MatchPairItem {
  id: string;
  left: string;
  right: string;
}

export function isValidMatchActivity(activity: Activity): boolean {
  if (activity.type !== 'MATCH' || !Array.isArray(activity.matchingPairs)) {
    return false;
  }
  if (activity.matchingPairs.length === 0) return false;
  const ids = new Set<string>();
  for (const p of activity.matchingPairs) {
    if (
      !p ||
      typeof p.id !== 'string' ||
      !p.id.trim() ||
      typeof p.left !== 'string' ||
      !p.left.trim() ||
      typeof p.right !== 'string' ||
      !p.right.trim() ||
      ids.has(p.id)
    ) {
      return false;
    }
    ids.add(p.id);
  }
  return true;
}

export function getShuffledMatchRightItems(
  seedKey: string,
  pairs: MatchPairItem[],
  optionOrder: 'FIXED' | 'RANDOM' = 'RANDOM'
): MatchPairItem[] {
  if (optionOrder === 'FIXED') {
    return pairs.slice();
  }
  if (pairs.length <= 1) return pairs.slice();
  const shuffled = deterministicShuffle(pairs, `match:${seedKey}`);
  const identical = shuffled.every((item, idx) => item.id === pairs[idx].id);
  if (identical) {
    return [...shuffled.slice(1), shuffled[0]];
  }
  return shuffled;
}

/**
 * Takes a deep snapshot of the lesson at open time and applies optionOrder once per lesson open:
 * - FIXED: keeps the admin/server option order for MULTIPLE_CHOICE, FILL_IN, and MATCH right side.
 * - RANDOM: shuffles MULTIPLE_CHOICE options, FILL_IN option chips, and MATCH right items once per open.
 */
export function prepareLessonSnapshot(lesson: Lesson, openSeed: string): Lesson {
  return {
    ...lesson,
    activities: (lesson.activities || []).map((act) => {
      const orderMode: 'FIXED' | 'RANDOM' = act.optionOrder === 'RANDOM' ? 'RANDOM' : 'FIXED';
      const cloned: Activity = {
        ...act,
        optionOrder: orderMode,
        options: act.options ? act.options.map((o) => ({ ...o })) : undefined,
        matchingPairs: act.matchingPairs ? act.matchingPairs.map((p) => ({ ...p })) : undefined,
        orderItems: act.orderItems ? act.orderItems.map((i) => ({ ...i })) : undefined,
        fillInBlank: act.fillInBlank
          ? {
              ...act.fillInBlank,
              options: [...act.fillInBlank.options],
              optionItems: act.fillInBlank.optionItems
                ? act.fillInBlank.optionItems.map((o) => ({ ...o }))
                : undefined,
              acceptedAnswers: act.fillInBlank.acceptedAnswers
                ? [...act.fillInBlank.acceptedAnswers]
                : undefined,
            }
          : undefined,
      };

      if (orderMode === 'RANDOM') {
        if (cloned.type === 'MULTIPLE_CHOICE' && cloned.options && cloned.options.length > 1) {
          cloned.options = deterministicShuffle(cloned.options, `${openSeed}:${cloned.id}:mc`);
        }
        if (cloned.type === 'FILL_IN' && cloned.fillInBlank) {
          if (cloned.fillInBlank.optionItems && cloned.fillInBlank.optionItems.length > 1) {
            const shuffledFill = deterministicShuffle(
              cloned.fillInBlank.optionItems,
              `${openSeed}:${cloned.id}:fill`
            );
            cloned.fillInBlank.optionItems = shuffledFill;
            cloned.fillInBlank.options = shuffledFill.map((o) => o.text);
          } else if (cloned.fillInBlank.options.length > 1) {
            cloned.fillInBlank.options = deterministicShuffle(
              cloned.fillInBlank.options,
              `${openSeed}:${cloned.id}:fill`
            );
          }
        }
      }

      return cloned;
    }),
  };
}

export function normalizeFillAnswerText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function gradeFillInAnswer(
  fillInBlank: NonNullable<Activity['fillInBlank']>,
  selectedOptionId: string | null,
  fallbackSelectedText: string | null
): boolean {
  let chosenText = fallbackSelectedText;
  if (selectedOptionId && Array.isArray(fillInBlank.optionItems)) {
    const found = fillInBlank.optionItems.find((opt) => opt.id === selectedOptionId);
    if (found) {
      chosenText = found.text;
    }
  }
  if (!chosenText) return false;
  const normalizedChosen = normalizeFillAnswerText(chosenText);
  const accepted =
    Array.isArray(fillInBlank.acceptedAnswers) && fillInBlank.acceptedAnswers.length > 0
      ? fillInBlank.acceptedAnswers
      : [fillInBlank.correctWord];
  return accepted.some((ans) => normalizeFillAnswerText(ans) === normalizedChosen);
}

/**
 * Grades MATCH pairs strictly by pair ID (never by array position or display text).
 * `matchedRightIdByLeftId` maps left pair `id` -> chosen right pair `id`.
 */
export function gradeMatchPairs(
  pairs: MatchPairItem[],
  matchedRightIdByLeftId: Record<string, string>
): {
  allPaired: boolean;
  isCorrect: boolean;
  wrongLeftIds: string[];
  wrongRightIds: string[];
} {
  const allPaired = pairs.length > 0 && pairs.every((p) => Boolean(matchedRightIdByLeftId[p.id]));
  if (!allPaired) {
    return {
      allPaired: false,
      isCorrect: false,
      wrongLeftIds: [],
      wrongRightIds: [],
    };
  }

  const wrongLeftIds: string[] = [];
  const wrongRightIds: string[] = [];
  for (const p of pairs) {
    const chosenRightId = matchedRightIdByLeftId[p.id];
    if (chosenRightId !== p.id) {
      wrongLeftIds.push(p.id);
      if (chosenRightId) {
        wrongRightIds.push(chosenRightId);
      }
    }
  }

  return {
    allPaired: true,
    isCorrect: wrongLeftIds.length === 0,
    wrongLeftIds,
    wrongRightIds,
  };
}

// ----------------------------------------------------------------------------
// ORDER VALIDATION, SHUFFLING & REAL GRADING
// ----------------------------------------------------------------------------

export interface OrderCardItem {
  id: string;
  text: string;
  correctOrder: number;
}

export function parseValidOrderActivity(
  activity: Activity,
  shuffleSeed?: string
): {
  valid: boolean;
  sortedItems: OrderCardItem[];
  shuffledItems: OrderCardItem[];
} {
  if (activity.type !== 'ORDER' || !Array.isArray(activity.orderItems)) {
    return { valid: false, sortedItems: [], shuffledItems: [] };
  }
  if (activity.orderItems.length === 0) {
    return { valid: false, sortedItems: [], shuffledItems: [] };
  }

  const seenIds = new Set<string>();
  const seenOrders = new Set<number>();

  for (const item of activity.orderItems) {
    if (
      !item ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.text !== 'string' ||
      !item.text.trim() ||
      typeof item.correctOrder !== 'number' ||
      !Number.isFinite(item.correctOrder) ||
      seenIds.has(item.id) ||
      seenOrders.has(item.correctOrder)
    ) {
      return { valid: false, sortedItems: [], shuffledItems: [] };
    }
    seenIds.add(item.id);
    seenOrders.add(item.correctOrder);
  }

  const sortedItems = activity.orderItems
    .slice()
    .sort((a, b) => a.correctOrder - b.correctOrder);

  const seed = shuffleSeed ? `order:${shuffleSeed}:${activity.id}` : `order:${activity.id}`;
  const shuffled = deterministicShuffle(sortedItems, seed);
  const identical =
    sortedItems.length > 1 && shuffled.every((item, idx) => item.id === sortedItems[idx].id);
  const shuffledItems = identical ? [...shuffled.slice(1), shuffled[0]] : shuffled;

  return { valid: true, sortedItems, shuffledItems };
}

export function gradeOrderSequence(
  sortedItems: OrderCardItem[],
  selectedOrderIds: string[]
): {
  isComplete: boolean;
  isCorrect: boolean;
} {
  if (sortedItems.length === 0 || selectedOrderIds.length !== sortedItems.length) {
    return { isComplete: false, isCorrect: false };
  }
  const isCorrect = sortedItems.every((item, idx) => selectedOrderIds[idx] === item.id);
  return { isComplete: true, isCorrect };
}

// ----------------------------------------------------------------------------
// FIRST-TRY ACCURACY SCORE & ENCOURAGING SUMMARY COPY
// ----------------------------------------------------------------------------

export function computeFirstTryScore(
  activities: Pick<Activity, 'id'>[],
  firstTryCorrectByActivityId: Record<string, boolean>
): {
  total: number;
  firstTryCount: number;
  scorePercent: number;
} {
  const total = activities.length;
  if (total === 0) {
    return { total: 0, firstTryCount: 0, scorePercent: 100 };
  }
  const firstTryCount = activities.filter(
    (act) => firstTryCorrectByActivityId[act.id] === true
  ).length;
  const scorePercent = Math.max(
    0,
    Math.min(100, Math.round((100 * firstTryCount) / total))
  );
  return { total, firstTryCount, scorePercent };
}

export function buildSummarySubtitle(total: number, firstTryCount: number): string {
  if (total <= 0) {
    return 'Wonderful focus and calm steady learning today.';
  }
  const verb = firstTryCount === 1 ? 'was' : 'were';
  return `You finished all ${total}! ${firstTryCount} ${verb} right on the first try.`;
}

export function computeRecommendedNextStep(params: {
  lesson: Pick<Lesson, 'id' | 'subjectId' | 'level'>;
  unlockedNextLessonId?: string;
  unlockedNextLesson?: Lesson | null;
  sameLevelLessons?: Lesson[];
  unlockedNextLevel?: LearningLevel;
  journeyCompleted?: boolean;
}): string {
  const subjectName = SUBJECT_LABELS[params.lesson.subjectId] || 'your current subject';

  if (params.journeyCompleted) {
    return 'Amazing milestone! You completed every lesson across all three levels and four subjects.';
  }

  if (params.unlockedNextLevel) {
    const nextLevelLabel =
      params.unlockedNextLevel.charAt(0) + params.unlockedNextLevel.slice(1).toLowerCase();
    return `${nextLevelLabel} Level unlocked! Explore the first ${subjectName} lesson at your new level.`;
  }

  if (params.unlockedNextLesson) {
    return `Up next in ${SUBJECT_LABELS[params.unlockedNextLesson.subjectId] || subjectName}: ${params.unlockedNextLesson.title}.`;
  }

  if (params.unlockedNextLessonId) {
    const nextLesson = contentService.getLessonSync(params.unlockedNextLessonId);
    if (nextLesson) {
      return `Up next in ${SUBJECT_LABELS[nextLesson.subjectId] || subjectName}: ${nextLesson.title}.`;
    }
  }

  if (params.sameLevelLessons && params.sameLevelLessons.length > 0) {
    const currentIdx = params.sameLevelLessons.findIndex((l) => l.id === params.lesson.id);
    if (currentIdx >= 0 && currentIdx + 1 < params.sameLevelLessons.length) {
      const nextLesson = params.sameLevelLessons[currentIdx + 1];
      return `Up next in ${subjectName}: ${nextLesson.title}.`;
    }
  }

  const levelLabel =
    params.lesson.level.charAt(0) + params.lesson.level.slice(1).toLowerCase();
  return `You finished every ${levelLabel} lesson in ${subjectName}! Complete your other subjects to unlock the next level.`;
}

// ----------------------------------------------------------------------------
// ACTIVE FOREGROUND-ONLY RESPONSE TIMER (pauses while app is in background)
// ----------------------------------------------------------------------------

export interface ActiveQuestionTimer {
  accumulatedMs: number;
  segmentStartedAtMs: number | null;
}

export function createActiveQuestionTimer(isAppActive: boolean, nowMs: number = Date.now()): ActiveQuestionTimer {
  return {
    accumulatedMs: 0,
    segmentStartedAtMs: isAppActive ? nowMs : null,
  };
}

export function pauseQuestionTimer(timer: ActiveQuestionTimer, nowMs: number = Date.now()): ActiveQuestionTimer {
  if (timer.segmentStartedAtMs === null) return timer;
  return {
    accumulatedMs: timer.accumulatedMs + Math.max(0, nowMs - timer.segmentStartedAtMs),
    segmentStartedAtMs: null,
  };
}

export function resumeQuestionTimer(timer: ActiveQuestionTimer, nowMs: number = Date.now()): ActiveQuestionTimer {
  if (timer.segmentStartedAtMs !== null) return timer;
  return {
    ...timer,
    segmentStartedAtMs: nowMs,
  };
}

export function getQuestionTimerElapsedMs(
  timer: ActiveQuestionTimer,
  nowMs: number = Date.now()
): number {
  const activeDelta =
    timer.segmentStartedAtMs !== null ? Math.max(0, nowMs - timer.segmentStartedAtMs) : 0;
  return Math.max(0, Math.round(timer.accumulatedMs + activeDelta));
}
