// ============================================================================
// LUMINA AUTH SERVICE
// Clerk-backed User Profile & Per-User Local Learning State Store
// (Session tokens are persisted exclusively by Clerk's SecureStore tokenCache)
// ============================================================================

import { getItem, setItem, removeItem, StorageKeys } from '../../lib/storage';
import { request } from '../../lib/apiClient';
import { syncQueue } from '../sync/syncQueue';
import { syncEngine } from '../sync/syncEngine';
import {
  User,
  StudentProfile,
  TeacherProfile,
  UserRole,
  LearningLevel,
  TeacherApplication,
  StudentAssignment,
  TeacherSession,
} from '../../types';

const LEVEL_RANK: Record<LearningLevel, number> = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
};

export const DEFAULT_STUDENT_TIMEZONE = 'Asia/Kolkata';

export interface AuthSession {
  token: string;
  user: User;
  studentProfile?: StudentProfile;
  teacherProfile?: TeacherProfile;
}

export interface ClerkUserSnapshot {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  role: UserRole;
  createdAt: string;
  lastLoginAt: string;
}

export function resolveRoleFromPublicMetadata(publicMetadata: unknown): UserRole {
  if (publicMetadata && typeof publicMetadata === 'object' && 'role' in publicMetadata) {
    const rawRole = (publicMetadata as { role?: unknown }).role;
    if (typeof rawRole === 'string') {
      const normalized = rawRole.trim().toUpperCase();
      if (normalized === 'ADMIN') return 'ADMIN';
      if (normalized === 'TEACHER') return 'TEACHER';
      if (normalized === 'STUDENT') return 'STUDENT';
    }
  }
  return 'STUDENT';
}

function createInitialStudentProfile(userId: string): StudentProfile {
  return {
    userId,
    learningLevel: 'BEGINNER',
    unlockedLevels: ['BEGINNER'],
    completedLevels: [],
    learningJourneyCompleted: false,
    subjectLevels: {
      math: 'BEGINNER',
      english: 'BEGINNER',
      general: 'BEGINNER',
      lifeskills: 'BEGINNER',
    },
    onboardingAssessmentCompleted: false,
    dailyGoalMinutes: 15,
    streakCount: 0,
    lastActivityDate: undefined,
    timezone: DEFAULT_STUDENT_TIMEZONE,
    totalXP: 0,
    completedActivitiesCount: 0,
    awardedActivityIds: [],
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
      soundEnabled: true,
      hapticsEnabled: true,
      soundEffects: true,
      audioInstructionsAutoplay: false,
      hapticFeedback: true,
    },
    teacherApplicationStatus: 'NOT_APPLIED',
    assignedTeacherIds: [],
  };
}

class AuthService {
  private currentSession: AuthSession | null = null;
  private listeners: ((session: AuthSession | null) => void)[] = [];

  private async readSavedProfiles(): Promise<Record<string, Partial<User>>> {
    const raw = await getItem<Record<string, Partial<User>> | null>(
      StorageKeys.USER_PROFILE,
      null
    );
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async persistUserProfileRecord(user: User): Promise<void> {
    const map = await this.readSavedProfiles();
    const record: Partial<User> = {
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
    };
    await setItem(StorageKeys.USER_PROFILE, {
      ...map,
      [user.id]: record,
    });
  }

  private async readSavedStudentProfiles(): Promise<Record<string, StudentProfile>> {
    const raw = await getItem<Record<string, StudentProfile> | null>(
      StorageKeys.STUDENT_PROFILE,
      null
    );
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async persistStudentProfileRecord(profile: StudentProfile): Promise<void> {
    if (!profile.userId) return;
    const map = await this.readSavedStudentProfiles();
    await setItem(StorageKeys.STUDENT_PROFILE, {
      ...map,
      [profile.userId]: {
        ...profile,
        timezone: profile.timezone || DEFAULT_STUDENT_TIMEZONE,
      },
    });
  }

  private async readSavedTeacherProfiles(): Promise<Record<string, TeacherProfile>> {
    const raw = await getItem<Record<string, TeacherProfile> | null>(
      StorageKeys.TEACHER_PROFILE,
      null
    );
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async persistTeacherProfileRecord(profile: TeacherProfile): Promise<void> {
    if (!profile.userId) return;
    const map = await this.readSavedTeacherProfiles();
    await setItem(StorageKeys.TEACHER_PROFILE, {
      ...map,
      [profile.userId]: profile,
    });
  }

  async syncFromClerkUser(
    snapshot: ClerkUserSnapshot | null,
    token?: string | null
  ): Promise<AuthSession | null> {
    if (!snapshot || snapshot.role === 'ADMIN') {
      this.clearAuthSessionOnly();
      return null;
    }

    const [profiles, studentProfiles, teacherProfiles] = await Promise.all([
      this.readSavedProfiles(),
      this.readSavedStudentProfiles(),
      this.readSavedTeacherProfiles(),
    ]);

    const storedUser = profiles[snapshot.id];
    const defaultAvatar = snapshot.role === 'TEACHER' ? '👩‍🏫' : '🌱';

    const user: User = {
      id: snapshot.id,
      email: snapshot.email,
      name: snapshot.name || storedUser?.name || snapshot.email.split('@')[0] || 'Learner',
      avatar: storedUser?.avatar || snapshot.avatar || defaultAvatar,
      role: snapshot.role,
      accountStatus: 'ACTIVE',
      createdAt: snapshot.createdAt,
      lastLoginAt: snapshot.lastLoginAt,
    };

    let studentProfile: StudentProfile | undefined;
    let teacherProfile: TeacherProfile | undefined;

    if (snapshot.role === 'STUDENT') {
      const existing = studentProfiles[snapshot.id];
      const base = createInitialStudentProfile(snapshot.id);
      studentProfile = {
        ...base,
        ...existing,
        userId: snapshot.id,
        timezone: existing?.timezone || DEFAULT_STUDENT_TIMEZONE,
      };
      await this.persistStudentProfileRecord(studentProfile);
    } else if (snapshot.role === 'TEACHER') {
      teacherProfile = teacherProfiles[snapshot.id];
    }

    const session: AuthSession = {
      token: token || '',
      user,
      studentProfile,
      teacherProfile,
    };

    this.currentSession = session;
    await this.persistUserProfileRecord(user);
    this.notifyListeners();
    return session;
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

  async updateUserProfile(updates: {
    name?: string;
    avatar?: string;
  }): Promise<{ user: User | null; error?: string }> {
    if (!this.currentSession) {
      return { user: null, error: 'You must be signed in to update your profile.' };
    }

    const trimmedName =
      updates.name !== undefined ? updates.name.trim() : this.currentSession.user.name;
    if (!trimmedName) {
      return { user: null, error: 'Name cannot be empty.' };
    }

    const nextAvatar =
      updates.avatar !== undefined ? updates.avatar : this.currentSession.user.avatar;

    const updatedUser: User = {
      ...this.currentSession.user,
      name: trimmedName,
      avatar: nextAvatar,
    };

    const updatedSession: AuthSession = {
      ...this.currentSession,
      user: updatedUser,
    };

    this.currentSession = updatedSession;
    await this.persistUserProfileRecord(updatedUser);
    this.notifyListeners();

    if (updates.name !== undefined) {
      void syncEngine.enqueueAndSchedule(updatedUser.id, {
        type: 'USER_PROFILE_UPDATE',
        idempotencyKey: `user:${updatedUser.id}`,
        payload: { name: trimmedName },
      });
    }

    return { user: updatedUser };
  }

  async updateStudentProfile(
    updates: Partial<StudentProfile>,
    options?: { skipSyncEnqueue?: boolean }
  ): Promise<StudentProfile | null> {
    if (!this.currentSession || !this.currentSession.studentProfile) return null;
    const updated: StudentProfile = {
      ...this.currentSession.studentProfile,
      ...updates,
      timezone:
        updates.timezone ||
        this.currentSession.studentProfile.timezone ||
        DEFAULT_STUDENT_TIMEZONE,
    };
    this.currentSession = { ...this.currentSession, studentProfile: updated };
    await this.persistStudentProfileRecord(updated);
    this.notifyListeners();

    if (!options?.skipSyncEnqueue && updated.userId) {
      const profilePayload: Record<string, unknown> = {};
      if (updates.learningLevel !== undefined) {
        profilePayload.learningLevel = updates.learningLevel;
      }
      if (updates.dailyGoalMinutes !== undefined) {
        profilePayload.dailyGoalMinutes = updates.dailyGoalMinutes;
      }
      if (updates.timezone !== undefined) {
        profilePayload.timezone = updates.timezone;
      }
      if (Object.keys(profilePayload).length > 0) {
        void syncEngine.enqueueAndSchedule(updated.userId, {
          type: 'STUDENT_PROFILE_UPDATE',
          idempotencyKey: `profile:${updated.userId}`,
          payload: profilePayload,
        });
      }

      if (updates.accessibilitySettings) {
        const a = updates.accessibilitySettings;
        void syncEngine.enqueueAndSchedule(updated.userId, {
          type: 'ACCESSIBILITY_UPDATE',
          idempotencyKey: `a11y:${updated.userId}`,
          payload: {
            reducedMotion: Boolean(a.reducedAnimation),
            highContrast: Boolean(a.highContrast),
            soundEffects: Boolean(a.soundEnabled),
            fontScale: a.textScaleMultiplier,
            sensoryPreferences: {
              textSize: a.textSize,
              hapticsEnabled: a.hapticsEnabled,
              audioInstructionsAutoplay: a.audioInstructionsAutoplay,
            },
          },
        });
      }
    }

    return updated;
  }

  async updateTeacherProfile(updates: Partial<TeacherProfile>): Promise<TeacherProfile | null> {
    if (!this.currentSession || !this.currentSession.teacherProfile) return null;
    const updated: TeacherProfile = {
      ...this.currentSession.teacherProfile,
      ...updates,
    };
    this.currentSession = { ...this.currentSession, teacherProfile: updated };
    await this.persistTeacherProfileRecord(updated);
    this.notifyListeners();
    return updated;
  }

  async refreshSessionFromBackend(): Promise<AuthSession | null> {
    if (!this.currentSession) return null;

    let changed = false;
    let newStudentProfile = this.currentSession.studentProfile;
    let newUser = this.currentSession.user;

    const userApiRes = await request<User>(
      `/users/${encodeURIComponent(this.currentSession.user.id)}`,
      {
        method: 'GET',
        timeoutMs: 2500,
      }
    );
    if (!userApiRes.error && userApiRes.data) {
      if (
        userApiRes.data.name !== newUser.name ||
        userApiRes.data.avatar !== newUser.avatar
      ) {
        newUser = {
          ...newUser,
          name: userApiRes.data.name || newUser.name,
          avatar: userApiRes.data.avatar || newUser.avatar,
        };
        await this.persistUserProfileRecord(newUser);
        changed = true;
      }
    }

    const apps = await getItem<TeacherApplication[]>(StorageKeys.TEACHER_APPLICATIONS, []);
    const userApp = apps.find((a) => a.applicantId === this.currentSession?.user.id);

    if (
      userApp &&
      newStudentProfile &&
      (newStudentProfile.teacherApplicationStatus !== userApp.status ||
        newStudentProfile.teacherApplicationReason !== (userApp.rejectionReason ?? undefined))
    ) {
      newStudentProfile = {
        ...newStudentProfile,
        teacherApplicationStatus: userApp.status,
        teacherApplicationReason: userApp.rejectionReason ?? undefined,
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
      if (newStudentProfile) {
        await this.persistStudentProfileRecord(newStudentProfile);
      }
      this.notifyListeners();
      return updatedSession;
    }

    return this.currentSession;
  }

  /**
   * Completes teacher profile setup for an admin-provisioned Clerk user
   * whose publicMetadata.role is already TEACHER.
   */
  async completeTeacherOnboarding(profileData: Partial<TeacherProfile>): Promise<AuthSession | null> {
    if (!this.currentSession || this.currentSession.user.role !== 'TEACHER') {
      return null;
    }

    const teacherProfile: TeacherProfile = {
      userId: this.currentSession.user.id,
      title: profileData.title || 'Special Education Specialist',
      bio: profileData.bio || 'Passionate educator supporting autistic and neurodivergent learners.',
      specialization: profileData.specialization || 'ASD Structured Learning & Visual Guidance',
      experienceYears: profileData.experienceYears || 5,
      teachingStyle:
        profileData.teachingStyle || 'Gentle, visual, patient, step-by-step with zero pressure',
      qualifications: profileData.qualifications || ['Certified Learning Specialist'],
      subjects: profileData.subjects || ['math', 'english'],
      rating: 5.0,
      totalReviews: 0,
      hourlyRate: profileData.hourlyRate || 45,
      availability: profileData.availability || [],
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
      avatar: this.currentSession.user.avatar || '👩‍🏫',
    };

    const updatedSession: AuthSession = {
      ...this.currentSession,
      user: updatedUser,
      teacherProfile,
    };

    this.currentSession = updatedSession;
    await this.persistTeacherProfileRecord(teacherProfile);
    this.notifyListeners();
    return updatedSession;
  }

  clearAuthSessionOnly(): void {
    if (this.currentSession === null) return;
    this.currentSession = null;
    this.notifyListeners();
  }

  /**
   * Removes all AsyncStorage data belonging specifically to the given Clerk userId.
   * Preserves data belonging to any other user signed into the same device.
   */
  async clearUserLocalData(userId: string): Promise<void> {
    if (!userId) {
      this.clearAuthSessionOnly();
      return;
    }

    const deleteKeyFromMap = async (storageKey: string): Promise<void> => {
      const map = await getItem<Record<string, unknown> | null>(storageKey, null);
      if (map && typeof map === 'object' && !Array.isArray(map) && userId in map) {
        const nextMap = { ...map };
        delete nextMap[userId];
        await setItem(storageKey, nextMap);
      }
    };

    await Promise.all([
      deleteKeyFromMap(StorageKeys.USER_PROFILE),
      deleteKeyFromMap(StorageKeys.STUDENT_PROFILE),
      deleteKeyFromMap(StorageKeys.TEACHER_PROFILE),
      deleteKeyFromMap(StorageKeys.COMPLETED_LESSONS),
      deleteKeyFromMap(StorageKeys.UNLOCKED_LESSONS),
      deleteKeyFromMap(StorageKeys.RECENT_LESSONS),
      deleteKeyFromMap(StorageKeys.ONBOARDING_ASSESSMENT),
      deleteKeyFromMap(StorageKeys.XP_TRANSACTIONS),
      deleteKeyFromMap(StorageKeys.ACHIEVEMENTS),
      deleteKeyFromMap(StorageKeys.LEARNING_SESSIONS),
      deleteKeyFromMap(StorageKeys.NOTIFICATIONS),
      deleteKeyFromMap(StorageKeys.CONVERSATIONS),
    ]);

    const a11yRaw = await getItem<{ byUser?: Record<string, unknown> } | null>(
      StorageKeys.ACCESSIBILITY,
      null
    );
    if (a11yRaw?.byUser && userId in a11yRaw.byUser) {
      const nextByUser = { ...a11yRaw.byUser };
      delete nextByUser[userId];
      await setItem(StorageKeys.ACCESSIBILITY, { ...a11yRaw, byUser: nextByUser });
    }

    const [assignments, sessions, applications, checkpoint] = await Promise.all([
      getItem<StudentAssignment[]>(StorageKeys.ASSIGNMENTS, []),
      getItem<TeacherSession[]>(StorageKeys.BOOKED_SESSIONS, []),
      getItem<TeacherApplication[]>(StorageKeys.TEACHER_APPLICATIONS, []),
      getItem<{ userId?: string } | null>(StorageKeys.ACTIVE_LEARNING_CHECKPOINT, null),
    ]);

    await Promise.all([
      syncQueue.clearUserQueue(userId),
      setItem(
        StorageKeys.ASSIGNMENTS,
        Array.isArray(assignments) ? assignments.filter((a) => a.studentId !== userId) : []
      ),
      setItem(
        StorageKeys.BOOKED_SESSIONS,
        Array.isArray(sessions)
          ? sessions.filter((s) => s.studentId !== userId && s.teacherId !== userId)
          : []
      ),
      setItem(
        StorageKeys.TEACHER_APPLICATIONS,
        Array.isArray(applications) ? applications.filter((a) => a.applicantId !== userId) : []
      ),
      checkpoint?.userId === userId
        ? removeItem(StorageKeys.ACTIVE_LEARNING_CHECKPOINT)
        : Promise.resolve(true),
    ]);

    this.clearAuthSessionOnly();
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

syncEngine.registerMergeAdapter('studentProfile', async (pull) => {
  if (!pull.studentProfile) return;
  const session = authService.getCurrentSession();
  if (!session || session.user.id !== pull.userId || !session.studentProfile) return;

  const localProfile = session.studentProfile;
  const serverLevel = pull.studentProfile.learningLevel || 'BEGINNER';
  const localLevel = localProfile.learningLevel || 'BEGINNER';
  // Level = higher of local and server
  const mergedLevel =
    LEVEL_RANK[serverLevel] > LEVEL_RANK[localLevel] ? serverLevel : localLevel;
  const mergedCompleted = Boolean(
    localProfile.onboardingAssessmentCompleted || pull.studentProfile.onboardingAssessmentCompleted
  );

  // One-time repair for pre-sync accounts where local assessment completed/advanced
  // while the server still has onboardingAssessmentCompleted = false.
  if (
    pull.studentProfile.onboardingAssessmentCompleted === false &&
    (localProfile.onboardingAssessmentCompleted || localLevel !== 'BEGINNER') &&
    !pull.pendingOutbox.some((op) => op.type === 'ASSESSMENT_ONBOARDING')
  ) {
    const repairFlags = await getItem<Record<string, boolean>>('@lumina_student_profile_repaired_v1', {});
    if (!repairFlags?.[pull.userId]) {
      await setItem('@lumina_student_profile_repaired_v1', {
        ...(repairFlags && typeof repairFlags === 'object' ? repairFlags : {}),
        [pull.userId]: true,
      });
      const storedAssess = await getItem<
        Record<
          string,
          {
            answers?: Record<string, string>;
            result?: {
              overallScore?: number;
              answers?: Record<string, string>;
              subjectBreakdown?: Record<string, number>;
            };
            subjectLevels?: Record<string, LearningLevel>;
          }
        >
      >(StorageKeys.ONBOARDING_ASSESSMENT, {});
      const localAssess = storedAssess?.[pull.userId];

      await syncEngine.enqueueAndSchedule(pull.userId, {
        type: 'ASSESSMENT_ONBOARDING',
        idempotencyKey: `assessment:onboarding:repair:${pull.userId}`,
        payload: {
          recommendedLevel: mergedLevel,
          ...(localAssess?.result?.overallScore !== undefined
            ? { scorePercent: localAssess.result.overallScore }
            : {}),
          answers: {
            responses: localAssess?.answers ?? localAssess?.result?.answers ?? {},
            subjectBreakdown: localAssess?.result?.subjectBreakdown,
            subjectLevels: localProfile.subjectLevels ||
              localAssess?.subjectLevels || {
                math: mergedLevel,
                english: mergedLevel,
                general: mergedLevel,
                lifeskills: mergedLevel,
              },
            repairedFromLocal: true,
          },
        },
      });
      if (mergedLevel !== 'BEGINNER') {
        await syncEngine.enqueueAndSchedule(pull.userId, {
          type: 'STUDENT_PROFILE_UPDATE',
          idempotencyKey: `profile:${pull.userId}`,
          payload: { learningLevel: mergedLevel },
        });
      }
    }
  }

  const hasPendingProfileEdit = pull.pendingOutbox.some(
    (op) => op.type === 'STUDENT_PROFILE_UPDATE'
  );

  const unlockedLevels: LearningLevel[] = mergedCompleted
    ? Array.from(
        new Set<LearningLevel>([
          ...(localProfile.unlockedLevels || []).filter(
            (lvl) => LEVEL_RANK[lvl] <= LEVEL_RANK[mergedLevel]
          ),
          mergedLevel,
        ])
      )
    : [mergedLevel];

  await authService.updateStudentProfile(
    {
      learningLevel: mergedLevel,
      unlockedLevels,
      onboardingAssessmentCompleted: mergedCompleted,
      dailyGoalMinutes: hasPendingProfileEdit
        ? localProfile.dailyGoalMinutes
        : pull.studentProfile.dailyGoalMinutes || localProfile.dailyGoalMinutes,
      timezone: hasPendingProfileEdit
        ? localProfile.timezone
        : pull.studentProfile.timezone || localProfile.timezone,
    },
    { skipSyncEnqueue: true }
  );
});
