// ============================================================================
// LUMINA ASSESSMENT SERVICE
// Single Onboarding Diagnostic Assessment Across All Four Subjects
// ============================================================================

import {
  AssessmentQuestion,
  AssessmentResult,
  LearningLevel,
  SubjectId,
} from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { authService } from '../auth/authService';
import { xpService } from '../rewards/xpService';
import { learningService } from '../learning/learningService';
import { syncEngine } from '../sync/syncEngine';
import { formatIsoWithOffset } from '../../utils/dateTime';

// Mixed 12-question onboarding assessment (3 progressive items per subject: Math, English, General Knowledge, Life Skills)
export const INITIAL_ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [
  // Mathematics (3 questions: Beginner / Intermediate / Advanced)
  {
    id: 'q_math_1',
    subjectId: 'math',
    question: 'Count the apples together: 🍎🍎🍎 + 🍎🍎 = ?',
    audioPrompt: 'How many apples are in three apples plus two apples?',
    options: [
      { id: 'opt_a', text: '4 apples', icon: 'ellipse-outline' },
      { id: 'opt_b', text: '5 apples', icon: 'checkmark-circle' },
      { id: 'opt_c', text: '6 apples', icon: 'ellipse-outline' },
    ],
    correctOptionId: 'opt_b',
    skillEvaluated: 'Visual Addition',
    difficultyWeight: 1,
  },
  {
    id: 'q_eng_1',
    subjectId: 'english',
    question: 'Choose the word that means feeling peaceful and quiet inside:',
    audioPrompt: 'Choose the word that means feeling peaceful and quiet inside.',
    options: [
      { id: 'opt_a', text: 'Noisy', icon: 'volume-high-outline' },
      { id: 'opt_b', text: 'Calm', icon: 'leaf-outline' },
      { id: 'opt_c', text: 'Hurried', icon: 'time-outline' },
    ],
    correctOptionId: 'opt_b',
    skillEvaluated: 'Foundational Vocabulary',
    difficultyWeight: 1,
  },
  {
    id: 'q_gen_1',
    subjectId: 'general',
    question: 'Which season brings colorful falling leaves and cooler air?',
    audioPrompt: 'Which season brings colorful falling leaves and cooler air?',
    options: [
      { id: 'opt_a', text: 'Autumn / Fall', icon: 'leaf-outline' },
      { id: 'opt_b', text: 'Summer', icon: 'sunny-outline' },
      { id: 'opt_c', text: 'Winter', icon: 'snow-outline' },
    ],
    correctOptionId: 'opt_a',
    skillEvaluated: 'Natural Cycles',
    difficultyWeight: 1,
  },
  {
    id: 'q_life_1',
    subjectId: 'lifeskills',
    question: 'If a room feels too loud, what is a helpful self-advocacy step?',
    audioPrompt: 'If a room feels too loud, what is a helpful self-advocacy step?',
    options: [
      { id: 'opt_a', text: 'Ask for a quiet break or wear headphones', icon: 'headset-outline' },
      { id: 'opt_b', text: 'Say nothing and feel overwhelmed', icon: 'close-circle-outline' },
      { id: 'opt_c', text: 'Run out without letting anyone know', icon: 'alert-circle-outline' },
    ],
    correctOptionId: 'opt_a',
    skillEvaluated: 'Sensory Regulation',
    difficultyWeight: 1,
  },
  // Round 2 (Intermediate weight = 2)
  {
    id: 'q_math_2',
    subjectId: 'math',
    question: 'Complete the skip-counting pattern: 4, 8, 12, [ ? ]',
    audioPrompt: 'What number comes next in the pattern four, eight, twelve?',
    options: [
      { id: 'opt_a', text: '14', icon: 'ellipse-outline' },
      { id: 'opt_b', text: '16', icon: 'checkmark-circle' },
      { id: 'opt_c', text: '18', icon: 'ellipse-outline' },
    ],
    correctOptionId: 'opt_b',
    skillEvaluated: 'Skip Counting & Sequences',
    difficultyWeight: 2,
  },
  {
    id: 'q_eng_2',
    subjectId: 'english',
    question: 'Which sentence puts a clear polite request in the right order?',
    audioPrompt: 'Which sentence is a clear polite request?',
    options: [
      { id: 'opt_a', text: 'May I please take five minutes in the quiet corner?', icon: 'checkmark-circle' },
      { id: 'opt_b', text: 'Corner quiet five take minutes I.', icon: 'ellipse-outline' },
      { id: 'opt_c', text: 'Now quiet minutes please go.', icon: 'ellipse-outline' },
    ],
    correctOptionId: 'opt_a',
    skillEvaluated: 'Sentence Structure & Expression',
    difficultyWeight: 2,
  },
  {
    id: 'q_gen_2',
    subjectId: 'general',
    question: 'Why do green plants need sunlight every day?',
    audioPrompt: 'Why do green plants need sunlight every day?',
    options: [
      { id: 'opt_a', text: 'To make food through photosynthesis', icon: 'sunny-outline' },
      { id: 'opt_b', text: 'To change soil into rocks', icon: 'ellipse-outline' },
      { id: 'opt_c', text: 'To stop water from reaching roots', icon: 'ellipse-outline' },
    ],
    correctOptionId: 'opt_a',
    skillEvaluated: 'Plant Science Basics',
    difficultyWeight: 2,
  },
  {
    id: 'q_life_2',
    subjectId: 'lifeskills',
    question: 'What helps you remember morning steps like brushing teeth and packing your bag?',
    audioPrompt: 'What helps remember morning steps cleanly?',
    options: [
      { id: 'opt_a', text: 'Following a visual step-by-step checklist', icon: 'list-outline' },
      { id: 'opt_b', text: 'Doing random steps each hour', icon: 'shuffle-outline' },
      { id: 'opt_c', text: 'Skipping breakfast to go faster', icon: 'close-outline' },
    ],
    correctOptionId: 'opt_a',
    skillEvaluated: 'Routine Sequencing',
    difficultyWeight: 2,
  },
  // Round 3 (Advanced weight = 3)
  {
    id: 'q_math_3',
    subjectId: 'math',
    question: 'Sam has 24 stickers and shares them equally into 4 folders. How many per folder?',
    audioPrompt: 'Sam has 24 stickers and shares them equally into 4 folders. How many are in each folder?',
    options: [
      { id: 'opt_a', text: '5 stickers', icon: 'ellipse-outline' },
      { id: 'opt_b', text: '6 stickers', icon: 'checkmark-circle' },
      { id: 'opt_c', text: '8 stickers', icon: 'ellipse-outline' },
    ],
    correctOptionId: 'opt_b',
    skillEvaluated: 'Equal Grouping & Division',
    difficultyWeight: 3,
  },
  {
    id: 'q_eng_3',
    subjectId: 'english',
    question: 'Read: "Maya noticed her friend looked overwhelmed, so she offered a quiet seat." What is the main idea?',
    audioPrompt: 'Maya noticed her friend looked overwhelmed, so she offered a quiet seat. What is the main idea?',
    options: [
      { id: 'opt_a', text: 'Maya practiced empathy by helping her friend find comfort', icon: 'checkmark-circle' },
      { id: 'opt_b', text: 'Maya wanted to rearrange all classroom desks', icon: 'ellipse-outline' },
      { id: 'opt_c', text: 'The room was empty all morning', icon: 'ellipse-outline' },
    ],
    correctOptionId: 'opt_a',
    skillEvaluated: 'Reading Comprehension & Inference',
    difficultyWeight: 3,
  },
  {
    id: 'q_gen_3',
    subjectId: 'general',
    question: 'Which planet in our solar system is known as the Red Planet because of iron-rich dust?',
    audioPrompt: 'Which planet is known as the Red Planet?',
    options: [
      { id: 'opt_a', text: 'Venus', icon: 'ellipse-outline' },
      { id: 'opt_b', text: 'Mars', icon: 'checkmark-circle' },
      { id: 'opt_c', text: 'Neptune', icon: 'ellipse-outline' },
    ],
    correctOptionId: 'opt_b',
    skillEvaluated: 'Space & Earth Science',
    difficultyWeight: 3,
  },
  {
    id: 'q_life_3',
    subjectId: 'lifeskills',
    question: 'When a schedule changes unexpectedly, what balanced coping plan works best?',
    audioPrompt: 'When a schedule changes unexpectedly, what balanced coping plan works best?',
    options: [
      { id: 'opt_a', text: 'Take three slow breaths, review the updated plan, and ask a clarifying question', icon: 'checkmark-circle' },
      { id: 'opt_b', text: 'Refuse all activities for the rest of the week', icon: 'ellipse-outline' },
      { id: 'opt_c', text: 'Guess what happens next without checking', icon: 'ellipse-outline' },
    ],
    correctOptionId: 'opt_a',
    skillEvaluated: 'Flexible Transition Planning',
    difficultyWeight: 3,
  },
];

export interface OnboardingAssessmentRecord {
  userId: string;
  answers: Record<string, string>;
  result: AssessmentResult;
  subjectLevels: Record<SubjectId, LearningLevel>;
  onboardingAssessmentCompleted: boolean;
}

interface SubmitOnboardingAssessmentPayload {
  recommendedLevel: LearningLevel;
  scorePercent?: number;
  answers: {
    responses: Record<string, string>;
    subjectBreakdown: Record<SubjectId, number>;
    subjectLevels: Record<SubjectId, LearningLevel>;
  };
}

const SUBJECT_NAMES: Record<SubjectId, string> = {
  math: 'Mathematics',
  english: 'English',
  general: 'General Knowledge',
  lifeskills: 'Life Skills',
};

function scoreToLevel(percent: number): LearningLevel {
  if (percent >= 80) return 'ADVANCED';
  if (percent >= 45) return 'INTERMEDIATE';
  return 'BEGINNER';
}

class AssessmentService {
  async getQuestions(): Promise<AssessmentQuestion[]> {
    return INITIAL_ASSESSMENT_QUESTIONS;
  }

  async calculateResults(answers: Record<string, string>): Promise<AssessmentResult> {
    let earnedTotalWeight = 0;
    let maxTotalWeight = 0;

    const subjectWeights: Record<SubjectId, { earned: number; total: number }> = {
      math: { earned: 0, total: 0 },
      english: { earned: 0, total: 0 },
      general: { earned: 0, total: 0 },
      lifeskills: { earned: 0, total: 0 },
    };

    for (const q of INITIAL_ASSESSMENT_QUESTIONS) {
      const weight = q.difficultyWeight || 1;
      maxTotalWeight += weight;
      subjectWeights[q.subjectId].total += weight;

      if (answers[q.id] === q.correctOptionId) {
        earnedTotalWeight += weight;
        subjectWeights[q.subjectId].earned += weight;
      }
    }

    const overallScore = Math.round((earnedTotalWeight / Math.max(1, maxTotalWeight)) * 100);

    const breakdown: Record<SubjectId, number> = {
      math: Math.round((subjectWeights.math.earned / Math.max(1, subjectWeights.math.total)) * 100),
      english: Math.round((subjectWeights.english.earned / Math.max(1, subjectWeights.english.total)) * 100),
      general: Math.round((subjectWeights.general.earned / Math.max(1, subjectWeights.general.total)) * 100),
      lifeskills: Math.round((subjectWeights.lifeskills.earned / Math.max(1, subjectWeights.lifeskills.total)) * 100),
    };

    const subjectLevels: Record<SubjectId, LearningLevel> = {
      math: scoreToLevel(breakdown.math),
      english: scoreToLevel(breakdown.english),
      general: scoreToLevel(breakdown.general),
      lifeskills: scoreToLevel(breakdown.lifeskills),
    };

    const recommendedLevel = scoreToLevel(overallScore);

    const strengths = (Object.keys(subjectLevels) as SubjectId[])
      .filter((id) => subjectLevels[id] !== 'BEGINNER')
      .map((id) => `${SUBJECT_NAMES[id]} (${subjectLevels[id].charAt(0) + subjectLevels[id].slice(1).toLowerCase()})`);

    const supportAreas = (Object.keys(subjectLevels) as SubjectId[])
      .filter((id) => subjectLevels[id] === 'BEGINNER')
      .map((id) => `${SUBJECT_NAMES[id]} foundation practice`);

    return {
      completedAt: formatIsoWithOffset(new Date(), authService.getCurrentSession()?.studentProfile?.timezone),
      overallScore,
      subjectBreakdown: breakdown,
      subjectLevels,
      answers,
      recommendedLevel,
      recommendedStartingPath:
        supportAreas.length > 0
          ? `Foundations in ${supportAreas.join(', ')}`
          : 'Balanced Multi-Subject Growth Path',
      personalizedStrengths:
        strengths.length > 0 ? strengths : ['Steady curiosity across foundational topics'],
      areasToSupport:
        supportAreas.length > 0 ? supportAreas : ['Deeper challenge extensions across subjects'],
      suggestedDailyPaceMinutes: 15,
    };
  }

  async submitOnboardingAssessment(
    userId: string | undefined,
    answers: Record<string, string>
  ): Promise<AssessmentResult> {
    const calculated = await this.calculateResults(answers);
    const activeUserId = userId || authService.getCurrentUser()?.id;
    if (!activeUserId) {
      return calculated;
    }

    const record: OnboardingAssessmentRecord = {
      userId: activeUserId,
      answers,
      result: calculated,
      subjectLevels: calculated.subjectLevels,
      onboardingAssessmentCompleted: true,
    };

    const store = await getItem<Record<string, OnboardingAssessmentRecord>>(
      StorageKeys.ONBOARDING_ASSESSMENT,
      {}
    );
    await setItem(StorageKeys.ONBOARDING_ASSESSMENT, {
      ...(store && typeof store === 'object' ? store : {}),
      [activeUserId]: record,
    });

    await authService.updateStudentProfile(
      {
        learningLevel: calculated.recommendedLevel,
        unlockedLevels: [calculated.recommendedLevel],
        completedLevels: [],
        learningJourneyCompleted: false,
        subjectLevels: calculated.subjectLevels,
        onboardingAssessmentCompleted: true,
        onboardingAssessmentResult: calculated,
      },
      { skipSyncEnqueue: true }
    );

    // Local XP award without enqueueing duplicate /xp/award (POST /assessments/onboarding awards XP on backend)
    await xpService.awardReward({
      userId: activeUserId,
      type: 'ASSESSMENT_COMPLETION',
      referenceKey: 'assessment:onboarding',
      sourceId: 'onboarding',
      description: 'Completed onboarding learning level assessment',
      countsForStreak: true,
      incrementAssessments: 1,
      incrementEligibleActivities: 1,
      skipQueue: true,
    });

    if (calculated.overallScore === 100) {
      await xpService.awardReward({
        userId: activeUserId,
        type: 'PERFECT_TEST_BONUS',
        referenceKey: 'assessment_perfect:onboarding',
        sourceId: 'onboarding',
        description: 'Perfect score bonus on onboarding assessment',
        incrementPerfectScores: 1,
      });
    }

    await learningService.syncAndEvaluateAchievements(activeUserId);

    const payload: SubmitOnboardingAssessmentPayload = {
      recommendedLevel: calculated.recommendedLevel,
      scorePercent: calculated.overallScore,
      answers: {
        responses: answers,
        subjectBreakdown: calculated.subjectBreakdown,
        subjectLevels: calculated.subjectLevels,
      },
    };

    void syncEngine.enqueueAndSchedule(activeUserId, {
      type: 'ASSESSMENT_ONBOARDING',
      idempotencyKey: `assessment:onboarding:${activeUserId}`,
      payload: {
        ...(payload as unknown as Record<string, unknown>),
        completedAt: calculated.completedAt,
      },
      clientTime: calculated.completedAt,
    });

    return calculated;
  }

  async getSavedOnboardingAssessment(
    userId?: string
  ): Promise<OnboardingAssessmentRecord | null> {
    if (!userId) return null;

    const store = await getItem<Record<string, OnboardingAssessmentRecord>>(
      StorageKeys.ONBOARDING_ASSESSMENT,
      {}
    );
    return store && typeof store === 'object' ? store[userId] || null : null;
  }
}

export const assessmentService = new AssessmentService();
