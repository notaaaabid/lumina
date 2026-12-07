// ============================================================================
// LUMINA ASSESSMENT SERVICE
// Educational Diagnostic Assessment (strictly educational, never medical)
// ============================================================================

import { AssessmentQuestion, AssessmentResult, SubjectId } from '../../types';

export const INITIAL_ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'q1',
    subjectId: 'math',
    question: 'How many apples are in this group: 🍎 🍎 🍎 + 🍎 🍎 ?',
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
    id: 'q2',
    subjectId: 'english',
    question: 'Choose the word that means feeling peaceful and quiet inside:',
    audioPrompt: 'Choose the word that means feeling peaceful and quiet inside.',
    options: [
      { id: 'opt_a', text: 'Noisy', icon: 'volume-high-outline' },
      { id: 'opt_b', text: 'Calm', icon: 'leaf-outline' },
      { id: 'opt_c', text: 'Hurried', icon: 'time-outline' },
    ],
    correctOptionId: 'opt_b',
    skillEvaluated: 'Emotional Vocabulary',
    difficultyWeight: 1,
  },
  {
    id: 'q3',
    subjectId: 'general',
    question: 'Which season brings colorful falling leaves and cooling breezes?',
    audioPrompt: 'Which season brings colorful falling leaves and cooling breezes?',
    options: [
      { id: 'opt_a', text: 'Autumn / Fall', icon: 'leaf-outline' },
      { id: 'opt_b', text: 'Summer', icon: 'sunny-outline' },
      { id: 'opt_c', text: 'Winter', icon: 'snow-outline' },
    ],
    correctOptionId: 'opt_a',
    skillEvaluated: 'Natural Cycles & Seasons',
    difficultyWeight: 1,
  },
  {
    id: 'q4',
    subjectId: 'lifeskills',
    question: 'If a classroom or room feels too loud, what is a great self-advocacy step?',
    audioPrompt: 'If a room feels too loud, what is a great self-advocacy step?',
    options: [
      { id: 'opt_a', text: 'Use noise-cancelling headphones or ask for a calm break', icon: 'headset-outline' },
      { id: 'opt_b', text: 'Hold feelings inside and say nothing', icon: 'close-circle-outline' },
      { id: 'opt_c', text: 'Rush out without telling anyone', icon: 'alert-circle-outline' },
    ],
    correctOptionId: 'opt_a',
    skillEvaluated: 'Self-Advocacy & Sensory Regulation',
    difficultyWeight: 1,
  },
  {
    id: 'q5',
    subjectId: 'math',
    question: 'Complete the pattern: 2, 4, 6, [ ? ]',
    audioPrompt: 'What number comes next in the pattern: two, four, six?',
    options: [
      { id: 'opt_a', text: '7', icon: 'ellipse-outline' },
      { id: 'opt_b', text: '8', icon: 'checkmark-circle' },
      { id: 'opt_c', text: '10', icon: 'ellipse-outline' },
    ],
    correctOptionId: 'opt_b',
    skillEvaluated: 'Skip Counting Patterns',
    difficultyWeight: 2,
  },
];

class AssessmentService {
  async getQuestions(): Promise<AssessmentQuestion[]> {
    return INITIAL_ASSESSMENT_QUESTIONS;
  }

  async calculateResults(answers: Record<string, string>): Promise<AssessmentResult> {
    let correctCount = 0;
    const subjectScores: Record<SubjectId, { total: number; correct: number }> = {
      math: { total: 0, correct: 0 },
      english: { total: 0, correct: 0 },
      general: { total: 0, correct: 0 },
      lifeskills: { total: 0, correct: 0 },
    };

    for (const q of INITIAL_ASSESSMENT_QUESTIONS) {
      subjectScores[q.subjectId].total += 1;
      if (answers[q.id] === q.correctOptionId) {
        correctCount += 1;
        subjectScores[q.subjectId].correct += 1;
      }
    }

    const overallScore = Math.round((correctCount / INITIAL_ASSESSMENT_QUESTIONS.length) * 100);

    const breakdown: Record<SubjectId, number> = {
      math: Math.round((subjectScores.math.correct / Math.max(1, subjectScores.math.total)) * 100),
      english: Math.round((subjectScores.english.correct / Math.max(1, subjectScores.english.total)) * 100),
      general: Math.round((subjectScores.general.correct / Math.max(1, subjectScores.general.total)) * 100),
      lifeskills: Math.round((subjectScores.lifeskills.correct / Math.max(1, subjectScores.lifeskills.total)) * 100),
    };

    let level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' = 'INTERMEDIATE';
    if (overallScore < 50) level = 'BEGINNER';
    else if (overallScore >= 80) level = 'ADVANCED';

    return {
      completedAt: new Date().toISOString(),
      overallScore,
      subjectBreakdown: breakdown,
      recommendedLevel: level,
      recommendedStartingPath: 'Visual Mathematics & Structured Routines',
      personalizedStrengths: [
        'Visual pattern recognition',
        'Clear sensory self-awareness',
        'Strong focus in calm environments',
      ],
      areasToSupport: [
        'Multi-step math word sequences',
        'Abstract expressions practice',
      ],
      suggestedDailyPaceMinutes: 15,
    };
  }
}

export const assessmentService = new AssessmentService();
