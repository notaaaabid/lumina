// ============================================================================
// LUMINA AUTH SERVICE
// Clerk + FastAPI Authentication and Role Management Architecture
// ============================================================================

import { getItem, setItem, removeItem, StorageKeys } from '../../lib/storage';
import { User, StudentProfile, TeacherProfile, UserRole, AccountStatus } from '../../types';

// Default mock initial student for instant demo / returning experience
const DEFAULT_STUDENT_USER: User = {
  id: 'usr_student_alex_01',
  email: 'alex.learner@lumina.app',
  name: 'Alex Rivera',
  avatar: '🌱',
  role: 'STUDENT',
  accountStatus: 'ACTIVE',
  createdAt: '2026-01-15T09:00:00Z',
  lastLoginAt: new Date().toISOString(),
};

const DEFAULT_STUDENT_PROFILE: StudentProfile = {
  userId: 'usr_student_alex_01',
  learningLevel: 'INTERMEDIATE',
  dailyGoalMinutes: 15,
  streakCount: 5,
  totalXP: 420,
  completedActivitiesCount: 28,
  favoriteSubjects: ['math', 'english'],
  learningPreferences: {
    visualAids: true,
    audioAssistance: true,
    handsOnPractice: true,
    simplifiedInterface: false,
    pacePreference: 'RELAXED',
  },
  accessibilitySettings: {
    textSize: 'STANDARD',
    textScaleMultiplier: 1.0,
    simpleInterface: false,
    reducedAnimation: false,
    highContrast: false,
    soundEffects: true,
    audioInstructionsAutoplay: false,
    hapticFeedback: true,
  },
  teacherApplicationStatus: 'NOT_APPLIED',
  assignedTeacherIds: ['tch_sarah_jenkins'],
};

// Teacher account for testing / previewing teacher flow
const DEFAULT_TEACHER_USER: User = {
  id: 'usr_teacher_sarah_01',
  email: 'sarah.jenkins@lumina.app',
  name: 'Sarah Jenkins, M.Ed.',
  avatar: '👩‍🏫',
  role: 'TEACHER',
  accountStatus: 'ACTIVE',
  createdAt: '2025-08-20T10:00:00Z',
  lastLoginAt: new Date().toISOString(),
};

const DEFAULT_TEACHER_PROFILE: TeacherProfile = {
  userId: 'usr_teacher_sarah_01',
  title: 'Special Education & Neurodiversity Specialist',
  bio: 'Passionate educator with 9+ years experience supporting autistic learners with visual math, structured literacy, and calm, predictable routines.',
  specialization: 'ASD Structured Learning & Visual Math',
  experienceYears: 9,
  teachingStyle: 'Gentle, visual, patient, step-by-step with zero pressure',
  qualifications: ['M.Ed. Special Education', 'Certified ASD Learning Specialist', 'B.S. Cognitive Science'],
  subjects: ['math', 'english', 'lifeskills'],
  rating: 4.95,
  totalReviews: 48,
  hourlyRate: 45,
  availability: [
    {
      dayOfWeek: 1,
      dayName: 'Monday',
      slots: [
        { id: 'mon_1', startTime: '10:00 AM', endTime: '10:45 AM', isBooked: false },
        { id: 'mon_2', startTime: '02:00 PM', endTime: '02:45 PM', isBooked: true },
        { id: 'mon_3', startTime: '04:00 PM', endTime: '04:45 PM', isBooked: false },
      ],
    },
    {
      dayOfWeek: 3,
      dayName: 'Wednesday',
      slots: [
        { id: 'wed_1', startTime: '09:30 AM', endTime: '10:15 AM', isBooked: false },
        { id: 'wed_2', startTime: '01:00 PM', endTime: '01:45 PM', isBooked: false },
        { id: 'wed_3', startTime: '03:30 PM', endTime: '04:15 PM', isBooked: true },
      ],
    },
    {
      dayOfWeek: 5,
      dayName: 'Friday',
      slots: [
        { id: 'fri_1', startTime: '11:00 AM', endTime: '11:45 AM', isBooked: false },
        { id: 'fri_2', startTime: '02:30 PM', endTime: '03:15 PM', isBooked: false },
      ],
    },
  ],
  sessionPreferences: {
    videoEnabled: true,
    preferredDurationMinutes: 45,
    bufferMinutes: 15,
    maxStudentsPerDay: 5,
  },
  isAcceptingStudents: true,
};

export interface AuthSession {
  token: string;
  user: User;
  studentProfile?: StudentProfile;
  teacherProfile?: TeacherProfile;
}

class AuthService {
  private currentSession: AuthSession | null = null;
  private listeners: ((session: AuthSession | null) => void)[] = [];

  // Initialize from storage or load default student
  async initialize(): Promise<AuthSession | null> {
    const saved = await getItem<AuthSession | null>(StorageKeys.AUTH_SESSION, null);
    if (saved && saved.user) {
      this.currentSession = saved;
      return saved;
    }

    // Default to Alex Rivera so reviewers can immediately explore the complete app
    const initialSession: AuthSession = {
      token: 'jwt_mock_alex_student_token',
      user: DEFAULT_STUDENT_USER,
      studentProfile: DEFAULT_STUDENT_PROFILE,
    };
    await setItem(StorageKeys.AUTH_SESSION, initialSession);
    this.currentSession = initialSession;
    return initialSession;
  }

  getCurrentSession(): AuthSession | null {
    return this.currentSession;
  }

  getCurrentUser(): User | null {
    return this.currentSession?.user || null;
  }

  getCurrentRole(): UserRole {
    return this.currentSession?.user.role || 'STUDENT';
  }

  // Login: never shows role selection. User role is resolved via backend check
  async login(email: string, _password: string): Promise<AuthSession> {
    // Artificial slight delay for realistic network feel
    await new Promise((r) => setTimeout(r, 600));

    const trimmed = email.trim().toLowerCase();

    // Check if logging in as existing teacher
    if (trimmed.includes('teacher') || trimmed.includes('sarah')) {
      const session: AuthSession = {
        token: 'jwt_mock_teacher_sarah_token',
        user: DEFAULT_TEACHER_USER,
        teacherProfile: DEFAULT_TEACHER_PROFILE,
      };
      await setItem(StorageKeys.AUTH_SESSION, session);
      this.currentSession = session;
      this.notifyListeners();
      return session;
    }

    // Default to student
    const session: AuthSession = {
      token: 'jwt_mock_student_token_' + Date.now(),
      user: {
        id: 'usr_' + Date.now(),
        email: trimmed,
        name: trimmed.split('@')[0] || 'Alex',
        avatar: '🌟',
        role: 'STUDENT', // ALWAYS student on login/signup
        accountStatus: 'ACTIVE',
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      },
      studentProfile: {
        ...DEFAULT_STUDENT_PROFILE,
        userId: 'usr_' + Date.now(),
      },
    };

    await setItem(StorageKeys.AUTH_SESSION, session);
    this.currentSession = session;
    this.notifyListeners();
    return session;
  }

  // Signup: ALWAYS ROLE = STUDENT. Never allow teacher signup directly.
  async signup(name: string, email: string, _password: string): Promise<AuthSession> {
    await new Promise((r) => setTimeout(r, 700));

    const newUserId = 'usr_' + Math.random().toString(36).substring(2, 9);
    const session: AuthSession = {
      token: 'jwt_mock_student_new_' + Date.now(),
      user: {
        id: newUserId,
        email: email.trim().toLowerCase(),
        name: name.trim(),
        avatar: '🌱',
        role: 'STUDENT', // Rule: newly registered user automatically receives ROLE = STUDENT
        accountStatus: 'ACTIVE',
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      },
      studentProfile: {
        userId: newUserId,
        learningLevel: 'BEGINNER',
        dailyGoalMinutes: 15,
        streakCount: 1,
        totalXP: 50,
        completedActivitiesCount: 0,
        favoriteSubjects: ['math'],
        learningPreferences: {
          visualAids: true,
          audioAssistance: true,
          handsOnPractice: true,
          simplifiedInterface: false,
          pacePreference: 'RELAXED',
        },
        accessibilitySettings: {
          textSize: 'STANDARD',
          textScaleMultiplier: 1.0,
          simpleInterface: false,
          reducedAnimation: false,
          highContrast: false,
          soundEffects: true,
          audioInstructionsAutoplay: false,
          hapticFeedback: true,
        },
        teacherApplicationStatus: 'NOT_APPLIED',
        assignedTeacherIds: ['tch_sarah_jenkins'],
      },
    };

    await setItem(StorageKeys.AUTH_SESSION, session);
    this.currentSession = session;
    this.notifyListeners();
    return session;
  }

  async verifyEmailCode(_code: string): Promise<boolean> {
    await new Promise((r) => setTimeout(r, 600));
    return true;
  }

  async requestPasswordReset(_email: string): Promise<boolean> {
    await new Promise((r) => setTimeout(r, 500));
    return true;
  }

  async resetPassword(_password: string): Promise<boolean> {
    await new Promise((r) => setTimeout(r, 500));
    return true;
  }

  async updateStudentProfile(updates: Partial<StudentProfile>): Promise<StudentProfile | null> {
    if (!this.currentSession || !this.currentSession.studentProfile) return null;
    const updated = { ...this.currentSession.studentProfile, ...updates };
    this.currentSession = { ...this.currentSession, studentProfile: updated };
    await setItem(StorageKeys.AUTH_SESSION, this.currentSession);
    this.notifyListeners();
    return updated;
  }

  async updateTeacherProfile(updates: Partial<TeacherProfile>): Promise<TeacherProfile | null> {
    if (!this.currentSession || !this.currentSession.teacherProfile) return null;
    const updated = { ...this.currentSession.teacherProfile, ...updates };
    this.currentSession = { ...this.currentSession, teacherProfile: updated };
    await setItem(StorageKeys.AUTH_SESSION, this.currentSession);
    this.notifyListeners();
    return updated;
  }

  // Backend sync / Role change detection from Admin Web App review
  async refreshSessionFromBackend(): Promise<AuthSession | null> {
    if (!this.currentSession) return null;
    const apps = await getItem<any[]>(StorageKeys.TEACHER_APPLICATIONS, []);
    const userApp = apps.find((a) => a.applicantId === this.currentSession?.user.id);

    if (userApp) {
      let changed = false;
      let newStudentProfile = this.currentSession.studentProfile;
      let newUser = this.currentSession.user;

      if (userApp.status === 'APPROVED' && this.currentSession.user.role !== 'TEACHER') {
        newUser = {
          ...this.currentSession.user,
          role: 'TEACHER',
        };
        changed = true;
      }

      if (newStudentProfile && (newStudentProfile.teacherApplicationStatus !== userApp.status || newStudentProfile.teacherApplicationReason !== userApp.rejectionReason)) {
        newStudentProfile = {
          ...newStudentProfile,
          teacherApplicationStatus: userApp.status,
          teacherApplicationReason: userApp.rejectionReason,
        };
        changed = true;
      }

      if (changed) {
        const updatedSession: AuthSession = {
          ...this.currentSession,
          user: newUser,
          studentProfile: newStudentProfile,
        };
        this.currentSession = updatedSession;
        await setItem(StorageKeys.AUTH_SESSION, updatedSession);
        this.notifyListeners();
        return updatedSession;
      }
    }
    return this.currentSession;
  }

  // Completes Teacher Onboarding after application approval
  async completeTeacherOnboarding(profileData: Partial<TeacherProfile>): Promise<AuthSession | null> {
    if (!this.currentSession) return null;
    const teacherProfile: TeacherProfile = {
      userId: this.currentSession.user.id,
      title: profileData.title || 'Special Education Specialist',
      bio: profileData.bio || 'Passionate educator supporting autistic and neurodivergent learners.',
      specialization: profileData.specialization || 'ASD Structured Learning & Visual Guidance',
      experienceYears: profileData.experienceYears || 5,
      teachingStyle: profileData.teachingStyle || 'Gentle, visual, patient, step-by-step with zero pressure',
      qualifications: profileData.qualifications || ['Certified Learning Specialist'],
      subjects: profileData.subjects || ['math', 'english'],
      rating: 5.0,
      totalReviews: 1,
      hourlyRate: profileData.hourlyRate || 45,
      availability: profileData.availability || DEFAULT_TEACHER_PROFILE.availability,
      sessionPreferences: {
        videoEnabled: true,
        preferredDurationMinutes: 45,
        bufferMinutes: 15,
        maxStudentsPerDay: 4,
        ...profileData.sessionPreferences,
      },
      isAcceptingStudents: true,
    };

    const updatedUser: User = {
      ...this.currentSession.user,
      role: 'TEACHER',
      avatar: '👩‍🏫',
    };

    const updatedSession: AuthSession = {
      ...this.currentSession,
      user: updatedUser,
      teacherProfile,
    };

    this.currentSession = updatedSession;
    await setItem(StorageKeys.AUTH_SESSION, updatedSession);
    this.notifyListeners();
    return updatedSession;
  }

  async logout(): Promise<void> {
    await removeItem(StorageKeys.AUTH_SESSION);
    this.currentSession = null;
    this.notifyListeners();
  }

  async deleteAccount(): Promise<boolean> {
    await removeItem(StorageKeys.AUTH_SESSION);
    this.currentSession = null;
    this.notifyListeners();
    return true;
  }

  subscribe(listener: (session: AuthSession | null) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    for (const listener of this.listeners) {
      listener(this.currentSession);
    }
  }
}

export const authService = new AuthService();
