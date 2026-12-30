// ============================================================================
// LUMINA LEARNING <-> BACKEND ENUM & CANONICAL ID MAPPINGS
// Maps strictly between the 4 Lumina subjects and backend enum values:
// MATH, ENGLISH, GENERAL_KNOWLEDGE, LIFE_SKILLS
// ============================================================================

import { LearningLevel, SubjectId } from '../types';

export type BackendSubject =
  | 'MATH'
  | 'ENGLISH'
  | 'GENERAL_KNOWLEDGE'
  | 'LIFE_SKILLS';

export type BackendLearningLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export type BackendLessonStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export type AppNodeOrProgressStatus =
  | 'LOCKED'
  | 'UNLOCKED'
  | 'AVAILABLE'
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED';

export const SUBJECT_TO_BACKEND: Record<SubjectId, BackendSubject> = {
  math: 'MATH',
  english: 'ENGLISH',
  general: 'GENERAL_KNOWLEDGE',
  lifeskills: 'LIFE_SKILLS',
};

export const BACKEND_TO_SUBJECT: Record<BackendSubject, SubjectId> = {
  MATH: 'math',
  ENGLISH: 'english',
  GENERAL_KNOWLEDGE: 'general',
  LIFE_SKILLS: 'lifeskills',
};

export const LEVEL_TO_BACKEND: Record<LearningLevel, BackendLearningLevel> = {
  BEGINNER: 'BEGINNER',
  INTERMEDIATE: 'INTERMEDIATE',
  ADVANCED: 'ADVANCED',
};

export const BACKEND_TO_LEVEL: Record<BackendLearningLevel, LearningLevel> = {
  BEGINNER: 'BEGINNER',
  INTERMEDIATE: 'INTERMEDIATE',
  ADVANCED: 'ADVANCED',
};

export const STATUS_TO_BACKEND: Record<AppNodeOrProgressStatus, BackendLessonStatus> = {
  LOCKED: 'NOT_STARTED',
  UNLOCKED: 'NOT_STARTED',
  AVAILABLE: 'NOT_STARTED',
  NOT_STARTED: 'NOT_STARTED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
};

export const BACKEND_TO_PROGRESS_STATUS: Record<
  BackendLessonStatus,
  'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED'
> = {
  NOT_STARTED: 'NOT_STARTED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
};

export const LEGACY_LESSON_ID_ALIASES: Record<string, string> = {
  lesson_math_1: 'lesson_math_beg_1',
  lesson_math_2: 'lesson_math_beg_2',
  lesson_math_3: 'lesson_math_int_1',
  lesson_math_4: 'lesson_math_int_2',
  lesson_math_5: 'lesson_math_adv_1',
  lesson_eng_1: 'lesson_eng_beg_1',
  lesson_eng_2: 'lesson_eng_beg_2',
  lesson_eng_3: 'lesson_eng_int_1',
  lesson_gen_1: 'lesson_gen_beg_1',
  lesson_gen_2: 'lesson_gen_beg_2',
  lesson_life_1: 'lesson_life_beg_1',
  lesson_life_2: 'lesson_life_beg_2',
};

let dynamicLessonIdResolver: ((id: string) => string | undefined) | null = null;

export function registerCanonicalLessonResolver(
  resolver: ((id: string) => string | undefined) | null
): void {
  dynamicLessonIdResolver = resolver;
}

export function resolveCanonicalLessonId(lessonId: string): string {
  const trimmed = (lessonId || '').trim();
  const aliasResolved = LEGACY_LESSON_ID_ALIASES[trimmed] || trimmed;
  const dynamicMatch = dynamicLessonIdResolver ? dynamicLessonIdResolver(aliasResolved) : undefined;
  return dynamicMatch || aliasResolved;
}

/**
 * Translates any app SubjectId, new BackendSubject enum, or legacy queued subject string
 * to one of the 4 canonical backend Subject enums.
 */
export function normalizeSubjectToBackend(subject: unknown): BackendSubject {
  if (typeof subject !== 'string') return 'MATH';
  const raw = subject.trim();
  if (!raw) return 'MATH';

  const upper = raw.toUpperCase();
  if (upper === 'MATH') return 'MATH';
  if (upper === 'ENGLISH') return 'ENGLISH';
  if (upper === 'GENERAL_KNOWLEDGE') return 'GENERAL_KNOWLEDGE';
  if (upper === 'LIFE_SKILLS') return 'LIFE_SKILLS';

  const lower = raw.toLowerCase();
  if (lower in SUBJECT_TO_BACKEND) {
    return SUBJECT_TO_BACKEND[lower as SubjectId];
  }
  if (lower === 'general knowledge' || lower === 'general_knowledge' || lower.startsWith('scien')) {
    return 'GENERAL_KNOWLEDGE';
  }
  if (lower === 'life skills' || lower === 'life_skills' || lower.startsWith('social')) {
    return 'LIFE_SKILLS';
  }
  if (lower.startsWith('read') || lower.startsWith('writ') || lower.startsWith('eng')) {
    return 'ENGLISH';
  }
  return 'MATH';
}

export function toBackendSubject(subjectId: SubjectId | string): BackendSubject {
  return normalizeSubjectToBackend(subjectId);
}

export function fromBackendSubject(subject: BackendSubject | string): SubjectId {
  const canonicalBackend = normalizeSubjectToBackend(subject);
  return BACKEND_TO_SUBJECT[canonicalBackend] || 'math';
}

export function toBackendLearningLevel(level: LearningLevel): BackendLearningLevel {
  return LEVEL_TO_BACKEND[level] || 'BEGINNER';
}

export function fromBackendLearningLevel(level: BackendLearningLevel | string): LearningLevel {
  if (level in BACKEND_TO_LEVEL) {
    return BACKEND_TO_LEVEL[level as BackendLearningLevel];
  }
  return 'BEGINNER';
}

export function toBackendLessonStatus(status: AppNodeOrProgressStatus): BackendLessonStatus {
  return STATUS_TO_BACKEND[status] || 'NOT_STARTED';
}

export function fromBackendLessonStatus(
  status: BackendLessonStatus | string
): 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' {
  if (status in BACKEND_TO_PROGRESS_STATUS) {
    return BACKEND_TO_PROGRESS_STATUS[status as BackendLessonStatus];
  }
  return 'NOT_STARTED';
}
