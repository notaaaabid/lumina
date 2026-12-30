// ============================================================================
// LUMINA DATA MODELS & TYPES
// "Learn at your own pace."
// ============================================================================

export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

export type AccountStatus =
  | 'ACTIVE'
  | 'UNVERIFIED'
  | 'SUSPENDED'
  | 'DISABLED'
  | 'SESSION_EXPIRED'
  | 'DELETION_PENDING';

export type TeacherApplicationStatus =
  | 'NOT_APPLIED'
  | 'DRAFT'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED';

export interface User {
  id: string;
  email: string;
  name: string;
  avatar: string;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAt: string;
  lastLoginAt: string;
}

export type LearningLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export type BackendXpReason =
  | 'ENROLLMENT'
  | 'LESSON_COMPLETE'
  | 'ONBOARDING_ASSESSMENT'
  | 'PERFECT_ASSESSMENT'
  | 'ASSIGNMENT_VERIFIED'
  | 'LEVEL_CLEAR'
  | 'ACHIEVEMENT'
  | 'STREAK_7'
  | 'STREAK_30'
  | 'OTHER';

export type XPRewardType =
  | 'ENROLLMENT'
  | 'LESSON_COMPLETION'
  | 'ASSESSMENT_COMPLETION'
  | 'PERFECT_TEST_BONUS'
  | 'ASSIGNMENT_VERIFIED'
  | 'SUBJECT_LEVEL_COMPLETION'
  | 'ACHIEVEMENT_UNLOCK'
  | 'STREAK_MILESTONE'
  | 'OTHER';

export interface XPTransaction {
  id: string;
  userId: string;
  type: XPRewardType;
  reason?: BackendXpReason;
  sourceId?: string | null;
  referenceKey: string;
  amount: number;
  description: string;
  createdAt: string;
  day?: string;
  time?: string;
}

export interface LearningActivitySession {
  id: string;
  userId: string;
  activityType: 'LESSON' | 'ASSESSMENT' | 'ACTIVITY';
  referenceId: string;
  subjectId?: SubjectId;
  subject?: string | null;
  lessonId?: string | null;
  lessonTitle?: string | null;
  startedAt: string;
  endedAt: string;
  activeSeconds?: number;
  durationSeconds: number;
  dateKey: string; // YYYY-MM-DD in student's configured local timezone
  day?: string; // Separate YYYY-MM-DD calendar day field
  startTime?: string; // HH:mm:ss local time
  endTime?: string; // HH:mm:ss local time
  timezone: string;
}

export interface StudentProfile {
  userId: string;
  learningLevel: LearningLevel;
  unlockedLevels?: LearningLevel[];
  completedLevels?: LearningLevel[];
  learningJourneyCompleted?: boolean;
  subjectLevels?: Record<SubjectId, LearningLevel>;
  onboardingAssessmentCompleted?: boolean;
  onboardingAssessmentResult?: AssessmentResult;
  dailyGoalMinutes: number;
  streakCount: number;
  maxStreakCount?: number;
  lastActivityDate?: string; // YYYY-MM-DD in student's configured timezone of last qualifying activity
  timezone?: string; // IANA timezone, defaults to 'Asia/Kolkata'
  activeLearningDays?: string[]; // Distinct YYYY-MM-DD days active in student's timezone
  totalXP: number;
  completedActivitiesCount: number;
  completedEligibleActivitiesCount?: number;
  completedAssessmentsCount?: number;
  perfectScoreCount?: number;
  awardedActivityIds?: string[]; // Deduplication ledger for qualifying XP awards
  favoriteSubjects: SubjectId[];
  learningPreferences: {
    visualAids: boolean;
    audioAssistance: boolean;
    handsOnPractice: boolean;
    simplifiedInterface: boolean;
    pacePreference: 'RELAXED' | 'MODERATE' | 'STRUCTURED';
  };
  accessibilitySettings: AccessibilitySettings;
  teacherApplicationStatus: TeacherApplicationStatus;
  teacherApplicationReason?: string;
  assignedTeacherIds: string[];
}

export interface TeacherProfile {
  userId: string;
  title: string;
  bio: string;
  specialization: string; // e.g. "Special Education & ASD Learning Specialist"
  experienceYears: number;
  teachingStyle: string; // e.g. "Gentle, Visual, Patient, Step-by-Step"
  qualifications: string[];
  subjects: SubjectId[];
  rating: number;
  totalReviews: number;
  hourlyRate?: number;
  availability: TeacherAvailability[];
  sessionPreferences: {
    videoEnabled: boolean;
    preferredDurationMinutes: number;
    bufferMinutes: number;
    maxStudentsPerDay: number;
  };
  isAcceptingStudents: boolean;
}

export interface TeacherApplication {
  id: string;
  userId?: string;
  applicantId?: string;
  fullName: string;
  email: string;
  qualifications: string;
  experienceYears: number;
  subjects: SubjectId[];
  coverNote?: string | null;
  status: TeacherApplicationStatus;
  rejectionReason?: string | null;
  submittedAt: string;
  createdAt?: string;
  reviewedAt?: string | null;
  updatedAt?: string;
}

// ----------------------------------------------------------------------------
// LEARNING MODELS
// ----------------------------------------------------------------------------

export type SubjectId = 'math' | 'english' | 'general' | 'lifeskills';

export interface Subject {
  id: SubjectId;
  name: string;
  tagline: string;
  color: string;
  darkColor: string;
  icon: string;
  progressPercent: number;
  currentLevel: number;
  completedLessons: number;
  totalLessons: number;
  recommendedTopic: string;
}

export type PathNodeStatus =
  | 'LOCKED'
  | 'AVAILABLE'
  | 'CURRENT'
  | 'RECOMMENDED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'PRACTICE_AGAIN';

export interface LearningPathNode {
  id: string;
  subjectId: SubjectId;
  level: LearningLevel;
  title: string;
  description: string;
  unit: number;
  order: number;
  status: PathNodeStatus;
  starsEarned: number; // 0-3
  estimatedMinutes: number;
  difficulty: 'EASY' | 'MEDIUM' | 'CHALLENGING';
  lessonId: string;
  isOptionalBonus?: boolean;
  isArchived?: boolean;
}

export interface Lesson {
  id: string;
  nodeId: string;
  subjectId: SubjectId;
  level: LearningLevel;
  orderIndex?: number;
  title: string;
  topic: string;
  description: string;
  instructionsAudioText: string;
  difficulty: 'EASY' | 'MEDIUM' | 'CHALLENGING';
  estimatedMinutes: number;
  xpReward: number;
  isActive?: boolean;
  version?: number;
  activities: Activity[];
}

export interface ActiveLessonProgress {
  lessonId: string;
  subjectId: SubjectId;
  nodeId?: string;
  level?: LearningLevel;
  title: string;
  description: string;
  currentActivityIndex: number;
  totalActivities: number;
  progressPercent: number;
  status: 'IN_PROGRESS' | 'COMPLETED';
  startedAt: string;
  updatedAt: string;
  openedAt?: string;
  completedAt?: string;
  day?: string;
  time?: string;
  updatedDay?: string;
  updatedTime?: string;
  completedDay?: string;
  completedTime?: string;
}

export type ActivityType =
  | 'MULTIPLE_CHOICE'
  | 'IMAGE_CHOICE'
  | 'MATCH'
  | 'ORDER'
  | 'TRUE_FALSE'
  | 'FILL_IN'
  | 'AUDIO_QUESTION'
  | 'VISUAL_QUESTION';

export interface Activity {
  id: string;
  type: ActivityType;
  question: string;
  promptAudioText?: string;
  explanation: string;
  options?: ActivityOption[];
  correctOptionId?: string;
  matchingPairs?: { left: string; right: string; id: string }[];
  orderItems?: { id: string; text: string; correctOrder: number }[];
  fillInBlank?: {
    sentenceWithBlank: string;
    correctWord: string;
    options: string[];
    optionItems?: { id: string; text: string }[];
    acceptedAnswers?: string[];
  };
  optionOrder?: 'FIXED' | 'RANDOM';
  orderIndex?: number;
  isActive?: boolean;
  version?: number;
  visualAsset?: string;
  hint: string;
  xpValue: number;
}

export interface ActivityOption {
  id: string;
  text: string;
  iconName?: string;
  assetUrl?: string;
}

export interface DailyRoutineItem {
  id: string;
  title: string;
  subtitle: string;
  subjectId?: SubjectId;
  type: 'LESSON' | 'TEACHER_SESSION' | 'PRACTICE' | 'DAILY_CHALLENGE';
  estimatedMinutes: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED';
  targetRoute?: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: 'STREAK' | 'LEARNING' | 'MASTERY' | 'EXPLORER';
  icon: string;
  color: string;
  unlocked: boolean;
  unlockedAt?: string;
  progress: number; // 0 to 100
  totalNeeded: number;
  currentCount: number;
}

export interface AIRecommendation {
  id: string;
  subjectId: SubjectId;
  activityTitle: string;
  lessonId: string;
  difficulty: 'EASY' | 'MEDIUM' | 'CHALLENGING';
  reason: string;
  adaptiveFactor: 'STRENGTH_PRACTICE' | 'GENTLE_RECOVERY' | 'DAILY_MOMENTUM';
}

// ----------------------------------------------------------------------------
// ASSESSMENT MODELS
// ----------------------------------------------------------------------------

export interface AssessmentQuestion {
  id: string;
  subjectId: SubjectId;
  question: string;
  audioPrompt: string;
  options: { id: string; text: string; icon?: string }[];
  correctOptionId: string;
  skillEvaluated: string;
  difficultyWeight: number; // 1 to 3
}

export interface AssessmentResult {
  completedAt: string;
  overallScore: number; // 0 - 100
  subjectBreakdown: Record<SubjectId, number>;
  subjectLevels: Record<SubjectId, LearningLevel>;
  answers?: Record<string, string>;
  recommendedLevel: LearningLevel;
  recommendedStartingPath: string;
  personalizedStrengths: string[];
  areasToSupport: string[];
  suggestedDailyPaceMinutes: number;
}

// ----------------------------------------------------------------------------
// TEACHER & SESSIONS
// ----------------------------------------------------------------------------

export interface TeacherAvailability {
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6; // Sunday = 0
  dayName: string;
  slots: {
    id: string;
    startTime: string; // "10:00 AM"
    endTime: string;   // "10:45 AM"
    isBooked: boolean;
  }[];
}

export type SessionStatus =
  | 'UPCOMING'
  | 'CONFIRMED'
  | 'PENDING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'RESCHEDULED';

export interface TeacherSession {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherAvatar: string;
  studentId: string;
  studentName: string;
  studentAvatar: string;
  subjectId: SubjectId;
  topic: string;
  day?: string; // YYYY-MM-DD (Asia/Kolkata)
  startTime?: string; // HH:mm:ss
  endTime?: string; // HH:mm:ss
  scheduledStart?: string;
  scheduledEnd?: string;
  date: string; // 24-hour display e.g. "Dec 31 • 14:00 - 14:30"
  rawDate: string; // ISO
  durationMinutes: number;
  status: SessionStatus;
  meetingRoomId: string;
  meetingUrl?: string | null;
  notes?: string | null;
  feedback?: TeacherFeedback | null;
}

export interface TeacherFeedback {
  id: string;
  bookingId: string;
  sessionId?: string;
  authorId: string;
  studentId?: string;
  teacherId?: string;
  engagementScore: number;
  rating: number;
  summary: string;
  strengths?: string | null;
  nextSteps?: string | null;
  recommendedTopic?: string | null;
  day: string;
  createdAt: string;
  updatedAt?: string;
}

export type AssignmentStatus =
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'REVIEWED'
  | 'VERIFIED'
  | 'COMPLETED'
  | 'REJECTED'
  | 'OVERDUE';

export interface StudentAssignment {
  id: string;
  teacherId: string;
  teacherName: string;
  studentId: string;
  studentName: string;
  subjectId: SubjectId;
  level?: LearningLevel;
  title: string;
  instructions: string;
  description: string;
  lessonId: string;
  dueDay?: string | null;
  dueDate: string;
  isOverdue?: boolean;
  status: AssignmentStatus;
  submissionText?: string | null;
  submissionUrl?: string | null;
  createdDay?: string | null;
  createdTime?: string | null;
  submittedDay?: string | null;
  submittedAt?: string | null;
  reviewedDay?: string | null;
  reviewedAt?: string | null;
  adminVerified?: boolean;
  verifiedAt?: string;
  verifiedBy?: string;
  xpReward: number;
  feedback?: string | null;
  rejectionReason?: string | null;
  teacherFeedbackNotes?: string | null;
  offlinePendingSync?: boolean;
}

// ----------------------------------------------------------------------------
// MESSAGING & NOTIFICATIONS
// ----------------------------------------------------------------------------

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName?: string;
  senderRole?: UserRole;
  body: string;
  day: string; // YYYY-MM-DD (Asia/Kolkata)
  createdTime: string; // HH:mm:ss (24-hour Asia/Kolkata)
  createdAt: string;
  readAt?: string | null;
  status?: 'SENDING' | 'SENT' | 'FAILED' | 'READ';
}

export interface Conversation {
  id: string;
  participantId: string;
  participantName: string | null;
  participantRole: UserRole | null;
  lastMessageBody: string | null;
  lastMessageDay: string | null;
  lastMessageTime: string | null;
  unreadCount: number;
  updatedAt?: string;
}

export type NotificationCategory = 'ALL' | 'LEARNING' | 'TEACHERS' | 'ACHIEVEMENTS' | 'ACCOUNT';

export interface NotificationItem {
  id: string;
  userId?: string;
  eventKey?: string;
  category: NotificationCategory;
  title: string;
  message: string;
  timestamp: string;
  createdAt?: string;
  day?: string;
  time?: string;
  read: boolean;
  readDay?: string;
  readTime?: string;
  deepLinkRoute?: string;
  icon: string;
  color: string;
}

// ----------------------------------------------------------------------------
// ACCESSIBILITY & APP SETTINGS
// ----------------------------------------------------------------------------

export interface AccessibilitySettings {
  textSize: 'STANDARD' | 'LARGE' | 'EXTRA_LARGE';
  textScaleMultiplier: number;
  simpleInterface: boolean;
  reducedAnimation: boolean;
  highContrast: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  soundEffects: boolean;
  audioInstructionsAutoplay: boolean;
  hapticFeedback: boolean;
}

export interface OfflineSyncStatus {
  isOffline: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  lastSyncTimestamp: string;
  syncError?: string;
}
