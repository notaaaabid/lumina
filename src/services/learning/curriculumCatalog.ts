// ============================================================================
// LUMINA LEVELED CURRICULUM CATALOG
// Exact 10 lessons per subject × 3 levels × 4 subjects = 120 lessons total
// ============================================================================

import { Lesson, LearningPathNode, SubjectId } from '../../types';
import { MATH_MODULE } from './lessons/mathLessons';
import { ENGLISH_MODULE } from './lessons/englishLessons';
import { GENERAL_MODULE } from './lessons/generalLessons';
import { LIFESKILLS_MODULE } from './lessons/lifeSkillsLessons';

export const LESSONS_PER_SUBJECT_PER_LEVEL = 10;

export const LEVELED_PATH_NODES: Record<SubjectId, LearningPathNode[]> = {
  math: MATH_MODULE.nodes,
  english: ENGLISH_MODULE.nodes,
  general: GENERAL_MODULE.nodes,
  lifeskills: LIFESKILLS_MODULE.nodes,
};

export const CURRICULUM_LESSONS: Record<string, Lesson> = {
  ...MATH_MODULE.lessons,
  ...ENGLISH_MODULE.lessons,
  ...GENERAL_MODULE.lessons,
  ...LIFESKILLS_MODULE.lessons,
};
