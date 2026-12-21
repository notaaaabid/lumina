// ============================================================================
// LUMINA LESSON BUILDER HELPERS
// Structured, ASD-friendly curriculum builders for 120 leveled lessons
// ============================================================================

import {
  Activity,
  LearningLevel,
  LearningPathNode,
  Lesson,
  SubjectId,
} from '../../../types';

export interface StructuredLessonSeed {
  id: string;
  nodeId: string;
  subjectId: SubjectId;
  level: LearningLevel;
  unit: number;
  order: number;
  title: string;
  topic: string;
  description: string;
  estimatedMinutes: number;
  mc: {
    question: string;
    options: [string, string, string];
    correctIndex: 0 | 1 | 2;
    explanation: string;
    hint: string;
  };
  tf: {
    question: string;
    isTrue: boolean;
    trueLabel?: string;
    falseLabel?: string;
    explanation: string;
    hint: string;
  };
  fill: {
    question: string;
    sentenceWithBlank: string;
    correctWord: string;
    options: [string, string, string];
    explanation: string;
    hint: string;
  };
}

export function buildStructuredModule(
  subjectId: SubjectId,
  seeds: StructuredLessonSeed[]
): { nodes: LearningPathNode[]; lessons: Record<string, Lesson> } {
  const nodes: LearningPathNode[] = [];
  const lessons: Record<string, Lesson> = {};

  for (const s of seeds) {
    const difficulty =
      s.level === 'BEGINNER' ? 'EASY' : s.level === 'INTERMEDIATE' ? 'MEDIUM' : 'CHALLENGING';
    const actXp = s.level === 'BEGINNER' ? 10 : s.level === 'INTERMEDIATE' ? 15 : 20;

    nodes.push({
      id: s.nodeId,
      subjectId,
      level: s.level,
      title: s.title,
      description: s.description,
      unit: s.unit,
      order: s.order,
      status: s.order === 1 ? 'CURRENT' : 'LOCKED',
      starsEarned: 0,
      estimatedMinutes: s.estimatedMinutes,
      difficulty,
      lessonId: s.id,
    });

    const activities: Activity[] = [
      {
        id: `${s.id}_a1`,
        type: 'MULTIPLE_CHOICE',
        question: s.mc.question,
        promptAudioText: s.mc.question,
        explanation: s.mc.explanation,
        options: s.mc.options.map((text, idx) => ({ id: `opt_${idx}`, text })),
        correctOptionId: `opt_${s.mc.correctIndex}`,
        hint: s.mc.hint,
        xpValue: actXp,
      },
      {
        id: `${s.id}_a2`,
        type: 'TRUE_FALSE',
        question: s.tf.question,
        promptAudioText: s.tf.question,
        explanation: s.tf.explanation,
        options: [
          { id: 'tf_true', text: s.tf.trueLabel || 'Yes, that is true' },
          { id: 'tf_false', text: s.tf.falseLabel || 'No, that is false' },
        ],
        correctOptionId: s.tf.isTrue ? 'tf_true' : 'tf_false',
        hint: s.tf.hint,
        xpValue: actXp,
      },
      {
        id: `${s.id}_a3`,
        type: 'FILL_IN',
        question: s.fill.question,
        promptAudioText: s.fill.question,
        explanation: s.fill.explanation,
        fillInBlank: {
          sentenceWithBlank: s.fill.sentenceWithBlank,
          correctWord: s.fill.correctWord,
          options: s.fill.options,
        },
        hint: s.fill.hint,
        xpValue: actXp,
      },
    ];

    lessons[s.id] = {
      id: s.id,
      nodeId: s.nodeId,
      subjectId,
      level: s.level,
      title: s.title,
      topic: s.topic,
      description: s.description,
      instructionsAudioText: s.description,
      difficulty,
      estimatedMinutes: s.estimatedMinutes,
      xpReward: actXp * 3 + 10,
      activities,
    };
  }

  return { nodes, lessons };
}
