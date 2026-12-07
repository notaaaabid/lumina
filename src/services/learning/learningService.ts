// ============================================================================
// LUMINA LEARNING SERVICE
// Subject hierarchies, Learning paths, Interactive activities, and Adaptive gamification
// ============================================================================

import {
  Subject,
  SubjectId,
  LearningPathNode,
  Lesson,
  DailyRoutineItem,
  Achievement,
  AIRecommendation,
} from '../../types';
import { Colors } from '../../constants/theme';
import { getItem, setItem, StorageKeys } from '../../lib/storage';

export const INITIAL_SUBJECTS: Subject[] = [
  {
    id: 'math',
    name: 'Mathematics',
    tagline: 'Visual patterns, counting & step-by-step logic',
    color: Colors.blue,
    darkColor: Colors.blueDark,
    icon: 'calculator',
    progressPercent: 45,
    currentLevel: 2,
    completedLessons: 6,
    totalLessons: 14,
    recommendedTopic: 'Visual Addition Patterns',
  },
  {
    id: 'english',
    name: 'English & Literacy',
    tagline: 'Sight words, calm reading & expressive communication',
    color: Colors.purple,
    darkColor: Colors.purpleDark,
    icon: 'book-open',
    progressPercent: 60,
    currentLevel: 3,
    completedLessons: 9,
    totalLessons: 15,
    recommendedTopic: 'Feelings & Descriptive Words',
  },
  {
    id: 'general',
    name: 'General Knowledge',
    tagline: 'Nature, science wonders & our colorful world',
    color: Colors.yellow,
    darkColor: Colors.yellowDark,
    icon: 'compass',
    progressPercent: 30,
    currentLevel: 1,
    completedLessons: 4,
    totalLessons: 12,
    recommendedTopic: 'Solar System Neighbors',
  },
  {
    id: 'lifeskills',
    name: 'Life Skills',
    tagline: 'Calm routines, self-advocacy & daily independence',
    color: Colors.orange,
    darkColor: Colors.orangeDark,
    icon: 'heart',
    progressPercent: 75,
    currentLevel: 4,
    completedLessons: 11,
    totalLessons: 15,
    recommendedTopic: 'Creating My Peaceful Sensory Corner',
  },
];

export const INITIAL_PATH_NODES: Record<SubjectId, LearningPathNode[]> = {
  math: [
    {
      id: 'math_node_1',
      subjectId: 'math',
      title: 'Counting by Groups',
      description: 'Find visual patterns in groups of 2s and 5s',
      unit: 1,
      order: 1,
      status: 'COMPLETED',
      starsEarned: 3,
      estimatedMinutes: 5,
      difficulty: 'EASY',
      lessonId: 'lesson_math_1',
    },
    {
      id: 'math_node_2',
      subjectId: 'math',
      title: 'Visual Addition',
      description: 'Combine colorful blocks and count totals',
      unit: 1,
      order: 2,
      status: 'CURRENT', // Active node
      starsEarned: 2,
      estimatedMinutes: 7,
      difficulty: 'EASY',
      lessonId: 'lesson_math_2',
    },
    {
      id: 'math_node_3',
      subjectId: 'math',
      title: 'Number Balancing',
      description: 'See how both sides make the equal sign happy',
      unit: 1,
      order: 3,
      status: 'AVAILABLE',
      starsEarned: 0,
      estimatedMinutes: 8,
      difficulty: 'MEDIUM',
      lessonId: 'lesson_math_3',
    },
    {
      id: 'math_node_4',
      subjectId: 'math',
      title: 'Patterns & Sequences',
      description: 'What comes next in the colorful train?',
      unit: 2,
      order: 4,
      status: 'LOCKED',
      starsEarned: 0,
      estimatedMinutes: 10,
      difficulty: 'MEDIUM',
      lessonId: 'lesson_math_4',
    },
    {
      id: 'math_node_5',
      subjectId: 'math',
      title: 'Gentle Word Problems',
      description: 'Friendly real-world stories with pictures',
      unit: 2,
      order: 5,
      status: 'LOCKED',
      starsEarned: 0,
      estimatedMinutes: 12,
      difficulty: 'CHALLENGING',
      lessonId: 'lesson_math_5',
    },
  ],
  english: [
    {
      id: 'eng_node_1',
      subjectId: 'english',
      title: 'Sight Words Harmony',
      description: 'Match familiar words with pictures',
      unit: 1,
      order: 1,
      status: 'COMPLETED',
      starsEarned: 3,
      estimatedMinutes: 6,
      difficulty: 'EASY',
      lessonId: 'lesson_eng_1',
    },
    {
      id: 'eng_node_2',
      subjectId: 'english',
      title: 'Feelings & Words',
      description: 'Connect emotions to words and visual expressions',
      unit: 1,
      order: 2,
      status: 'CURRENT',
      starsEarned: 1,
      estimatedMinutes: 8,
      difficulty: 'EASY',
      lessonId: 'lesson_eng_2',
    },
    {
      id: 'eng_node_3',
      subjectId: 'english',
      title: 'Story Sequences',
      description: 'Put 3 illustrated story cards in order',
      unit: 1,
      order: 3,
      status: 'AVAILABLE',
      starsEarned: 0,
      estimatedMinutes: 10,
      difficulty: 'MEDIUM',
      lessonId: 'lesson_eng_3',
    },
  ],
  general: [
    {
      id: 'gen_node_1',
      subjectId: 'general',
      title: 'Four Seasons Wonder',
      description: 'Explore winter, spring, summer, and autumn',
      unit: 1,
      order: 1,
      status: 'COMPLETED',
      starsEarned: 3,
      estimatedMinutes: 6,
      difficulty: 'EASY',
      lessonId: 'lesson_gen_1',
    },
    {
      id: 'gen_node_2',
      subjectId: 'general',
      title: 'Animal Habitats',
      description: 'Where do our animal friends sleep and play?',
      unit: 1,
      order: 2,
      status: 'CURRENT',
      starsEarned: 0,
      estimatedMinutes: 8,
      difficulty: 'EASY',
      lessonId: 'lesson_gen_2',
    },
  ],
  lifeskills: [
    {
      id: 'life_node_1',
      subjectId: 'lifeskills',
      title: 'Morning Routine Steps',
      description: 'Brush, dress, breakfast, and prepare backpack',
      unit: 1,
      order: 1,
      status: 'COMPLETED',
      starsEarned: 3,
      estimatedMinutes: 5,
      difficulty: 'EASY',
      lessonId: 'lesson_life_1',
    },
    {
      id: 'life_node_2',
      subjectId: 'lifeskills',
      title: 'Asking for a Break',
      description: 'Helpful words and gestures when feeling overwhelmed',
      unit: 1,
      order: 2,
      status: 'CURRENT',
      starsEarned: 2,
      estimatedMinutes: 7,
      difficulty: 'EASY',
      lessonId: 'lesson_life_2',
    },
  ],
};

export const MOCK_LESSONS: Record<string, Lesson> = {
  lesson_math_2: {
    id: 'lesson_math_2',
    nodeId: 'math_node_2',
    subjectId: 'math',
    title: 'Visual Addition Patterns',
    topic: 'Adding 2 + 3 with friendly blocks',
    description: 'Learn how putting groups of colorful blocks together makes addition clear and calm.',
    instructionsAudioText: 'Welcome to visual addition. Count the blue blocks on the left, then the green blocks on the right. Put them together to find the total.',
    difficulty: 'EASY',
    estimatedMinutes: 7,
    xpReward: 30,
    activities: [
      {
        id: 'act_math_2_1',
        type: 'MULTIPLE_CHOICE',
        question: 'Count the items: 3 blue circles + 2 green circles = ?',
        promptAudioText: 'What is 3 blue circles plus 2 green circles?',
        explanation: '3 + 2 = 5! You can count: 1, 2, 3... 4, 5 circles in total.',
        options: [
          { id: 'opt_1', text: '4 circles', iconName: 'ellipse-outline' },
          { id: 'opt_2', text: '5 circles', iconName: 'checkmark-circle' },
          { id: 'opt_3', text: '6 circles', iconName: 'ellipse-outline' },
        ],
        correctOptionId: 'opt_2',
        hint: 'Start from 3, then count 2 more fingers: 4, 5!',
        xpValue: 10,
      },
      {
        id: 'act_math_2_2',
        type: 'TRUE_FALSE',
        question: 'Is 4 + 1 the same amount as 3 + 2?',
        promptAudioText: 'Is 4 plus 1 the exact same amount as 3 plus 2?',
        explanation: 'Both 4 + 1 and 3 + 2 equal 5! They are balanced partners.',
        options: [
          { id: 'opt_true', text: 'Yes, both equal 5!', iconName: 'happy-outline' },
          { id: 'opt_false', text: 'No, they are different', iconName: 'close-outline' },
        ],
        correctOptionId: 'opt_true',
        hint: '4 plus 1 is 5. What does 3 plus 2 equal?',
        xpValue: 10,
      },
      {
        id: 'act_math_2_3',
        type: 'MATCH',
        question: 'Match the math problem with its total answer:',
        promptAudioText: 'Connect each addition problem to its matching answer.',
        explanation: 'Great job matching pairs! 2+2=4, 3+3=6, and 1+4=5.',
        matchingPairs: [
          { id: 'p1', left: '2 + 2', right: '4' },
          { id: 'p2', left: '3 + 3', right: '6' },
          { id: 'p3', left: '1 + 4', right: '5' },
        ],
        hint: 'Tap a problem on the left, then tap its matching number on the right.',
        xpValue: 10,
      },
    ],
  },
  lesson_eng_2: {
    id: 'lesson_eng_2',
    nodeId: 'eng_node_2',
    subjectId: 'english',
    title: 'Feelings & Descriptive Words',
    topic: 'Calm, Happy, and Focused',
    description: 'Learn to identify how words express peaceful feelings and energy levels.',
    instructionsAudioText: 'Explore how different words describe our feelings throughout the day.',
    difficulty: 'EASY',
    estimatedMinutes: 8,
    xpReward: 30,
    activities: [
      {
        id: 'act_eng_2_1',
        type: 'IMAGE_CHOICE',
        question: 'Which word best describes feeling quiet, relaxed, and safe?',
        promptAudioText: 'Which word describes feeling quiet, relaxed, and safe?',
        explanation: '"Calm" means your body feels still, peaceful, and breathing easily.',
        options: [
          { id: 'opt_calm', text: 'Calm 🌿', iconName: 'leaf' },
          { id: 'opt_loud', text: 'Noisy 📢', iconName: 'volume-high' },
          { id: 'opt_rushed', text: 'Rushed ⏰', iconName: 'time' },
        ],
        correctOptionId: 'opt_calm',
        hint: 'Think of a quiet tree or gentle river breeze.',
        xpValue: 10,
      },
      {
        id: 'act_eng_2_2',
        type: 'FILL_IN',
        question: 'Complete the sentence: "When I finish my lesson, I feel ____."',
        promptAudioText: 'Fill in the blank with the positive word.',
        explanation: '"Proud" celebrates your dedicated effort and steady learning!',
        fillInBlank: {
          sentenceWithBlank: 'When I finish my lesson, I feel [BLANK].',
          correctWord: 'Proud',
          options: ['Proud', 'Confused', 'Lost'],
        },
        hint: 'How does it feel to achieve your goal?',
        xpValue: 10,
      },
    ],
  },
};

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

export const INITIAL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach_first_lesson',
    title: 'First Step',
    description: 'Completed your very first Lumina lesson',
    category: 'LEARNING',
    icon: 'star',
    color: Colors.yellow,
    unlocked: true,
    unlockedAt: '2026-01-16',
    progress: 100,
    totalNeeded: 1,
    currentCount: 1,
  },
  {
    id: 'ach_streak_5',
    title: 'Steady Flame',
    description: 'Maintained a 5-day calm learning streak',
    category: 'STREAK',
    icon: 'flame',
    color: Colors.orange,
    unlocked: true,
    unlockedAt: '2026-01-20',
    progress: 100,
    totalNeeded: 5,
    currentCount: 5,
  },
  {
    id: 'ach_math_explorer',
    title: 'Math Explorer',
    description: 'Completed 5 visual mathematics activities',
    category: 'MASTERY',
    icon: 'calculator',
    color: Colors.blue,
    unlocked: false,
    progress: 60,
    totalNeeded: 5,
    currentCount: 3,
  },
  {
    id: 'ach_streak_7',
    title: 'Week of Light',
    description: 'Achieve a 7-day peaceful streak',
    category: 'STREAK',
    icon: 'sunny',
    color: Colors.primary,
    unlocked: false,
    progress: 71,
    totalNeeded: 7,
    currentCount: 5,
  },
  {
    id: 'ach_curious_mind',
    title: 'Curious Mind',
    description: 'Ask the Lumina AI Assistant for 3 gentle explanations',
    category: 'EXPLORER',
    icon: 'sparkles',
    color: Colors.purple,
    unlocked: false,
    progress: 33,
    totalNeeded: 3,
    currentCount: 1,
  },
];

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

class LearningService {
  private subjects: Subject[] = INITIAL_SUBJECTS;
  private pathNodes: Record<SubjectId, LearningPathNode[]> = INITIAL_PATH_NODES;
  private routine: DailyRoutineItem[] = INITIAL_DAILY_ROUTINE;
  private achievements: Achievement[] = INITIAL_ACHIEVEMENTS;

  async getSubjects(): Promise<Subject[]> {
    return this.subjects;
  }

  async getSubjectById(subjectId: SubjectId): Promise<Subject | undefined> {
    return this.subjects.find((s) => s.id === subjectId);
  }

  async getPathNodesForSubject(subjectId: SubjectId): Promise<LearningPathNode[]> {
    return this.pathNodes[subjectId] || [];
  }

  async getLesson(lessonId: string): Promise<Lesson | null> {
    if (MOCK_LESSONS[lessonId]) {
      return MOCK_LESSONS[lessonId];
    }
    // Fallback template lesson if any random id clicked
    return {
      id: lessonId,
      nodeId: 'node_' + lessonId,
      subjectId: 'math',
      title: 'Interactive Practice Session',
      topic: 'Exploring new concepts step-by-step',
      description: 'Take your time and enjoy this gentle practice session.',
      instructionsAudioText: 'Select the best answer. There is no rush, learn at your own pace.',
      difficulty: 'EASY',
      estimatedMinutes: 5,
      xpReward: 20,
      activities: MOCK_LESSONS.lesson_math_2.activities,
    };
  }

  async completeLesson(
    lessonId: string,
    scorePercent: number
  ): Promise<{
    xpEarned: number;
    newStreak: number;
    nodeUpdated: boolean;
  }> {
    const xpEarned = 25 + Math.round((scorePercent / 100) * 15);

    // Mark corresponding routine item completed if exists
    this.routine = this.routine.map((item) => {
      if (item.targetRoute?.includes(lessonId)) {
        return { ...item, status: 'COMPLETED' };
      }
      return item;
    });

    // Save routine
    await setItem(StorageKeys.DAILY_ROUTINE, this.routine);

    return {
      xpEarned,
      newStreak: 6,
      nodeUpdated: true,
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

  async getAchievements(): Promise<Achievement[]> {
    return this.achievements;
  }

  async getRecommendations(): Promise<AIRecommendation[]> {
    return INITIAL_AI_RECOMMENDATIONS;
  }
}

export const learningService = new LearningService();
