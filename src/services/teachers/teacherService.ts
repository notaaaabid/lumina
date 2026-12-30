// ============================================================================
// LUMINA TEACHER SERVICE
// Online-only teacher discovery, slots, teacher portal endpoints, and
// admin-reviewed teacher applications (never modifies user roles locally).
// ============================================================================

import {
  AccountStatus,
  LearningLevel,
  SubjectId,
  TeacherApplication,
  TeacherProfile,
} from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { isDeviceOnline, request } from '../../lib/apiClient';
import {
  fromBackendLearningLevel,
  fromBackendSubject,
  toBackendSubject,
} from '../../utils/learningMappings';
import {
  DEFAULT_APP_TIMEZONE,
  format24HourTimeRange,
  formatCalendarDayLabel,
  getLocalDateKey,
} from '../../utils/dateTime';

export interface TeacherListItem {
  id: string;
  name: string;
  title: string;
  avatar: string;
  specialization: string;
  experienceYears?: number;
  teachingStyle?: string;
  subjects: SubjectId[];
  rating?: number;
  totalReviews?: number;
  hourlyRate?: number;
  availableToday?: boolean;
  nextSlotText?: string;
  about?: string;
  qualifications?: string;
  availableDays: string[];
  isActive: boolean;
  status?: 'ACTIVE' | 'INACTIVE';
  accountStatus?: AccountStatus;
}

export interface BackendAvailableSlot {
  day: string;
  startTime: string;
  endTime: string;
  scheduledStart: string;
  scheduledEnd: string;
  slotMinutes: number;
}

export interface BookingDateOption {
  id: string; // YYYY-MM-DD
  label: string;
  subText: string;
}

export interface BookingSlotOption {
  id: string;
  day: string;
  startTime: string; // HH:mm:ss
  endTime: string; // HH:mm:ss
  scheduledStart: string;
  scheduledEnd: string;
  slotMinutes: number;
  time: string; // 24-hour HH:mm - HH:mm IST
  available: boolean;
}

export interface TeacherAvailabilityResult {
  dates: BookingDateOption[];
  slotsByDay: Record<string, BookingSlotOption[]>;
  slots: BookingSlotOption[];
  fromServer: boolean;
  networkError?: boolean;
  notFound?: boolean;
  error?: string;
}

export interface TeacherDashboardStats {
  activeStudentsCount: number;
  upcomingSessionsCount: number;
  pendingAssignmentsCount: number;
  averageFeedbackScore: number | null;
  feedbackCount: number;
}

export interface TeacherStudentListItem {
  id: string;
  name: string;
  learningLevel: LearningLevel;
  totalXp: number;
  upcomingBookingsCount: number;
  pendingAssignmentsCount: number;
  completedLessonsCount: number;
}

export interface TeacherStudentSubjectProgress {
  subjectId: SubjectId;
  completedCount: number;
  inProgressCount: number;
  avgScorePercent: number | null;
}

export interface WeakTopicSummary {
  topic: string;
  attemptsCount: number;
  firstTryCorrectCount: number;
  firstTryAccuracyPercent: number;
  avgResponseTimeMs: number;
}

export interface TeacherStudentDetail {
  student: {
    id: string;
    name: string;
    learningLevel: LearningLevel;
    dailyGoalMinutes: number;
    goals: string[];
    onboardingAssessmentCompleted: boolean;
    totalXp: number;
  };
  perSubjectProgress: TeacherStudentSubjectProgress[];
  recentAttemptsSummary: {
    totalAttempts: number;
    correctAttempts: number;
    firstTryCorrectAttempts: number;
    accuracyPercent: number;
    firstTryAccuracyPercent: number;
    weakTopics: WeakTopicSummary[];
  };
}

export interface TeacherAvailabilityWindow {
  id?: string;
  teacherId?: string;
  weekday: number | null;
  specificDay: string | null;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  isActive: boolean;
}

export interface PutTeacherAvailabilityInput {
  weekday?: number | null;
  specificDay?: string | null;
  startTime: string;
  endTime: string;
  slotMinutes?: number;
  isActive?: boolean;
}

// Kept empty so unpopulated backends never display mock teachers.
export const MOCK_TEACHERS: TeacherListItem[] = [];

export function isTeacherActive(teacher: Partial<TeacherListItem> & Record<string, any>): boolean {
  if (!teacher) return false;
  const accountStatus = teacher.accountStatus ?? teacher.account_status;
  if (typeof accountStatus === 'string' && accountStatus.toUpperCase() !== 'ACTIVE') {
    return false;
  }
  const status = teacher.status;
  if (typeof status === 'string') {
    return status.toUpperCase() === 'ACTIVE';
  }
  const activeFlag = teacher.isActive ?? teacher.is_active;
  if (typeof activeFlag === 'boolean') {
    return activeFlag;
  }
  return true;
}

function normalizeTeacher(raw: Record<string, any>): TeacherListItem {
  const active = isTeacherActive(raw);
  const rawSubjects = Array.isArray(raw.subjects)
    ? raw.subjects
    : Array.isArray(raw.specializations)
      ? raw.specializations
      : [];
  const subjects = rawSubjects
    .map((s) => fromBackendSubject(String(s)))
    .filter(Boolean);
  const qualifications =
    typeof raw.qualifications === 'string' && raw.qualifications.trim()
      ? raw.qualifications.trim()
      : typeof raw.qualification === 'string' && raw.qualification.trim()
        ? raw.qualification.trim()
        : undefined;

  return {
    id: String(raw.id || raw.userId || raw.user_id || ''),
    name: String(raw.name || 'Lumina Educator'),
    title: qualifications || String(raw.title || 'Certified Educator'),
    avatar: String(raw.avatar || raw.profileImage || raw.profile_image || '👩‍🏫'),
    specialization: String(raw.specialization || qualifications || ''),
    qualifications,
    experienceYears:
      typeof raw.experienceYears === 'number'
        ? raw.experienceYears
        : typeof raw.experience_years === 'number'
          ? raw.experience_years
          : undefined,
    teachingStyle: raw.teachingStyle || raw.teaching_style || undefined,
    subjects,
    rating: typeof raw.rating === 'number' && raw.rating > 0 ? raw.rating : undefined,
    totalReviews:
      typeof raw.totalReviews === 'number' ? raw.totalReviews : undefined,
    about:
      typeof raw.bio === 'string' && raw.bio.trim()
        ? raw.bio.trim()
        : typeof raw.about === 'string' && raw.about.trim()
          ? raw.about.trim()
          : undefined,
    availableDays: Array.isArray(raw.availableDays) ? raw.availableDays : [],
    isActive: active,
    status: active ? 'ACTIVE' : 'INACTIVE',
    accountStatus: (raw.accountStatus || raw.account_status) as AccountStatus | undefined,
  };
}

function extractArray(payload: any): Record<string, any>[] | null {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    if (Array.isArray(payload.items)) return payload.items;
    if (Array.isArray(payload.teachers)) return payload.teachers;
    if (Array.isArray(payload.data)) return payload.data;
  }
  return null;
}

function normalizeApplication(raw: Record<string, any>): TeacherApplication {
  const rawSubjects = Array.isArray(raw.subjects) ? raw.subjects : [];
  return {
    id: String(raw.id || ''),
    userId: typeof raw.userId === 'string' ? raw.userId : undefined,
    applicantId: typeof raw.userId === 'string' ? raw.userId : undefined,
    fullName: String(raw.fullName || raw.applicantName || ''),
    email: String(raw.email || raw.applicantEmail || ''),
    qualifications: String(raw.qualifications || ''),
    experienceYears:
      typeof raw.experienceYears === 'number' ? raw.experienceYears : 0,
    subjects: rawSubjects.map((s) => fromBackendSubject(String(s))),
    coverNote: raw.coverNote ?? null,
    status: (raw.status || 'PENDING') as TeacherApplication['status'],
    rejectionReason: raw.rejectionReason ?? null,
    submittedAt: String(raw.createdAt || raw.submittedAt || new Date().toISOString()),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : undefined,
    reviewedAt: raw.reviewedAt ?? null,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

class TeacherService {
  async fetchTeachers(filters?: {
    search?: string;
    subject?: SubjectId;
    page?: number;
    limit?: number;
  }): Promise<{
    items: TeacherListItem[];
    total: number;
    offline?: boolean;
    error?: string;
  }> {
    const online = await isDeviceOnline();
    if (!online) {
      return {
        items: [],
        total: 0,
        offline: true,
        error: 'Viewing teachers needs an internet connection. Connect to continue.',
      };
    }

    const params = new URLSearchParams();
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    if (filters?.subject) params.set('subject', toBackendSubject(filters.subject));
    if (filters?.page) params.set('page', String(filters.page));
    if (filters?.limit) params.set('limit', String(filters.limit));
    const qs = params.toString();

    const apiRes = await request<{
      items?: Record<string, any>[];
      total?: number;
    }>(`/teachers${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      timeoutMs: 8000,
    });

    if (apiRes.error) {
      return {
        items: [],
        total: 0,
        offline: apiRes.status === 0,
        error: apiRes.error || 'Could not load teachers right now.',
      };
    }

    const rawList = extractArray(apiRes.data) || [];
    const items = rawList
      .map((item) => normalizeTeacher({ status: 'ACTIVE', ...item }))
      .filter((t) => Boolean(t.id));

    return {
      items,
      total: typeof apiRes.data?.total === 'number' ? apiRes.data.total : items.length,
    };
  }

  async getTeachers(filters?: {
    search?: string;
    subject?: SubjectId;
    page?: number;
    limit?: number;
  }): Promise<TeacherListItem[]> {
    const res = await this.fetchTeachers(filters);
    if (res.error) {
      throw new Error(res.error);
    }
    return res.items;
  }

  async getTeacherById(id: string): Promise<TeacherListItem | undefined> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Viewing teacher profiles needs an internet connection. Connect to continue.');
    }

    const apiRes = await request<Record<string, any>>(
      `/teachers/${encodeURIComponent(id)}`,
      {
        method: 'GET',
        timeoutMs: 8000,
      }
    );

    if (apiRes.status === 404) {
      return undefined;
    }

    if (apiRes.status === 403 && apiRes.code === 'ACCOUNT_DISABLED') {
      return undefined;
    }

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not load teacher details.');
    }

    const raw = apiRes.data.teacher || apiRes.data.data || apiRes.data;
    if (raw && typeof raw === 'object' && (raw.id || raw.userId)) {
      return normalizeTeacher({ status: 'ACTIVE', ...raw });
    }
    return undefined;
  }

  async getTeacherSlots(
    teacherId: string,
    fromDay?: string,
    toDay?: string
  ): Promise<TeacherAvailabilityResult> {
    const online = await isDeviceOnline();
    if (!online) {
      return {
        dates: [],
        slotsByDay: {},
        slots: [],
        fromServer: false,
        networkError: true,
        error: 'Loading available times needs an internet connection. Connect to continue.',
      };
    }

    const from = fromDay || getLocalDateKey(new Date(), DEFAULT_APP_TIMEZONE);
    const params = new URLSearchParams({ from });
    if (toDay) params.set('to', toDay);

    const apiRes = await request<{
      teacherId?: string;
      timezone?: string;
      from?: string;
      to?: string;
      slots?: BackendAvailableSlot[];
    }>(`/teachers/${encodeURIComponent(teacherId)}/slots?${params.toString()}`, {
      method: 'GET',
      timeoutMs: 8000,
    });

    if (apiRes.status === 404) {
      return {
        dates: [],
        slotsByDay: {},
        slots: [],
        fromServer: true,
        notFound: true,
        error: "This teacher isn't available right now.",
      };
    }

    if (apiRes.error || !apiRes.data) {
      return {
        dates: [],
        slotsByDay: {},
        slots: [],
        fromServer: false,
        networkError: apiRes.status === 0 || apiRes.status >= 500,
        error: apiRes.error || 'Could not load available slots right now.',
      };
    }

    const rawSlots = Array.isArray(apiRes.data.slots) ? apiRes.data.slots : [];
    const slotsByDay: Record<string, BookingSlotOption[]> = {};
    const flatSlots: BookingSlotOption[] = [];

    for (const s of rawSlots) {
      if (!s?.day || !s?.startTime || !s?.endTime) continue;
      const option: BookingSlotOption = {
        id: `${s.day}_${s.startTime}_${s.endTime}`,
        day: s.day,
        startTime: s.startTime,
        endTime: s.endTime,
        scheduledStart: s.scheduledStart,
        scheduledEnd: s.scheduledEnd,
        slotMinutes: typeof s.slotMinutes === 'number' ? s.slotMinutes : 30,
        time: format24HourTimeRange(s.startTime, s.endTime),
        available: true,
      };
      if (!slotsByDay[s.day]) slotsByDay[s.day] = [];
      slotsByDay[s.day].push(option);
      flatSlots.push(option);
    }

    const dates: BookingDateOption[] = Object.keys(slotsByDay)
      .sort()
      .map((day) => ({
        id: day,
        label: formatCalendarDayLabel(day, DEFAULT_APP_TIMEZONE),
        subText: `${slotsByDay[day].length} open`,
      }));

    return {
      dates,
      slotsByDay,
      slots: flatSlots,
      fromServer: true,
    };
  }

  async getAppointedTeachers(studentId?: string): Promise<TeacherListItem[]> {
    if (!studentId) return [];
    const online = await isDeviceOnline();
    if (!online) return [];

    const apiRes = await request<any>(
      `/students/${encodeURIComponent(studentId)}/appointed-teachers`,
      { method: 'GET', timeoutMs: 5000 }
    );

    const apiList = !apiRes.error ? extractArray(apiRes.data) : null;
    if (!apiList) return [];

    return apiList
      .map((item) => normalizeTeacher({ status: 'ACTIVE', ...item }))
      .filter((t) => Boolean(t.id));
  }

  // --------------------------------------------------------------------------
  // TEACHER SELF-SERVICE ENDPOINTS (ONLINE-ONLY)
  // --------------------------------------------------------------------------

  async getMyDashboard(): Promise<TeacherDashboardStats> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Teacher dashboard requires an internet connection.');
    }

    const apiRes = await request<TeacherDashboardStats>('/teachers/me/dashboard', {
      method: 'GET',
      timeoutMs: 8000,
    });

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not load dashboard metrics.');
    }

    return apiRes.data;
  }

  async getMyStudents(): Promise<TeacherStudentListItem[]> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Student list requires an internet connection.');
    }

    const apiRes = await request<{ items?: Record<string, any>[] }>(
      '/teachers/me/students',
      {
        method: 'GET',
        timeoutMs: 8000,
      }
    );

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not load your students.');
    }

    const rawItems = Array.isArray(apiRes.data.items) ? apiRes.data.items : [];
    return rawItems.map((row) => ({
      id: String(row.id || ''),
      name: String(row.name || 'Student'),
      learningLevel: fromBackendLearningLevel(String(row.learningLevel || 'BEGINNER')),
      totalXp: typeof row.totalXp === 'number' ? row.totalXp : 0,
      upcomingBookingsCount:
        typeof row.upcomingBookingsCount === 'number' ? row.upcomingBookingsCount : 0,
      pendingAssignmentsCount:
        typeof row.pendingAssignmentsCount === 'number' ? row.pendingAssignmentsCount : 0,
      completedLessonsCount:
        typeof row.completedLessonsCount === 'number' ? row.completedLessonsCount : 0,
    }));
  }

  async getMyStudentDetail(studentId: string): Promise<TeacherStudentDetail> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Student details require an internet connection.');
    }

    const apiRes = await request<Record<string, any>>(
      `/teachers/me/students/${encodeURIComponent(studentId)}`,
      {
        method: 'GET',
        timeoutMs: 8000,
      }
    );

    if (apiRes.status === 403) {
      throw new Error(
        'You do not have an active booking or assignment relationship with this student.'
      );
    }
    if (apiRes.status === 404) {
      throw new Error('Student record not found.');
    }
    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not load student details.');
    }

    const rawStudent = apiRes.data.student || {};
    const rawProgress = Array.isArray(apiRes.data.perSubjectProgress)
      ? apiRes.data.perSubjectProgress
      : [];
    const rawAttempts = apiRes.data.recentAttemptsSummary || {};
    const rawWeak = Array.isArray(rawAttempts.weakTopics) ? rawAttempts.weakTopics : [];

    return {
      student: {
        id: String(rawStudent.id || studentId),
        name: String(rawStudent.name || 'Student'),
        learningLevel: fromBackendLearningLevel(
          String(rawStudent.learningLevel || 'BEGINNER')
        ),
        dailyGoalMinutes:
          typeof rawStudent.dailyGoalMinutes === 'number' ? rawStudent.dailyGoalMinutes : 15,
        goals: Array.isArray(rawStudent.goals) ? rawStudent.goals.map(String) : [],
        onboardingAssessmentCompleted: Boolean(rawStudent.onboardingAssessmentCompleted),
        totalXp: typeof rawStudent.totalXp === 'number' ? rawStudent.totalXp : 0,
      },
      perSubjectProgress: rawProgress.map((p: Record<string, any>) => ({
        subjectId: fromBackendSubject(String(p.subject || 'MATH')),
        completedCount: typeof p.completedCount === 'number' ? p.completedCount : 0,
        inProgressCount: typeof p.inProgressCount === 'number' ? p.inProgressCount : 0,
        avgScorePercent:
          typeof p.avgScorePercent === 'number' ? p.avgScorePercent : null,
      })),
      recentAttemptsSummary: {
        totalAttempts:
          typeof rawAttempts.totalAttempts === 'number' ? rawAttempts.totalAttempts : 0,
        correctAttempts:
          typeof rawAttempts.correctAttempts === 'number' ? rawAttempts.correctAttempts : 0,
        firstTryCorrectAttempts:
          typeof rawAttempts.firstTryCorrectAttempts === 'number'
            ? rawAttempts.firstTryCorrectAttempts
            : 0,
        accuracyPercent:
          typeof rawAttempts.accuracyPercent === 'number' ? rawAttempts.accuracyPercent : 0,
        firstTryAccuracyPercent:
          typeof rawAttempts.firstTryAccuracyPercent === 'number'
            ? rawAttempts.firstTryAccuracyPercent
            : 0,
        weakTopics: rawWeak.map((w: Record<string, any>) => ({
          topic: String(w.topic || ''),
          attemptsCount: typeof w.attemptsCount === 'number' ? w.attemptsCount : 0,
          firstTryCorrectCount:
            typeof w.firstTryCorrectCount === 'number' ? w.firstTryCorrectCount : 0,
          firstTryAccuracyPercent:
            typeof w.firstTryAccuracyPercent === 'number' ? w.firstTryAccuracyPercent : 0,
          avgResponseTimeMs:
            typeof w.avgResponseTimeMs === 'number' ? w.avgResponseTimeMs : 0,
        })),
      },
    };
  }

  async getMyAvailability(): Promise<TeacherAvailabilityWindow[]> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Loading availability requires an internet connection.');
    }

    const apiRes = await request<{ items?: TeacherAvailabilityWindow[] }>(
      '/teachers/me/availability',
      {
        method: 'GET',
        timeoutMs: 8000,
      }
    );

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not load your availability.');
    }

    return Array.isArray(apiRes.data.items) ? apiRes.data.items : [];
  }

  async putMyAvailability(
    slots: PutTeacherAvailabilityInput[]
  ): Promise<{ success: boolean; items?: TeacherAvailabilityWindow[]; error?: string }> {
    const online = await isDeviceOnline();
    if (!online) {
      return {
        success: false,
        error: 'Saving availability needs an internet connection. Connect to save changes.',
      };
    }

    const apiRes = await request<{ items?: TeacherAvailabilityWindow[] }>(
      '/teachers/me/availability',
      {
        method: 'PUT',
        body: { slots },
        timeoutMs: 8000,
      }
    );

    if (apiRes.error || !apiRes.data) {
      return {
        success: false,
        error: apiRes.error || 'Could not save availability.',
      };
    }

    return {
      success: true,
      items: Array.isArray(apiRes.data.items) ? apiRes.data.items : [],
    };
  }

  async updateMyProfile(updates: {
    bio?: string | null;
    specializations?: SubjectId[];
    qualifications?: string | null;
    experienceYears?: number | null;
  }): Promise<{ success: boolean; teacher?: TeacherListItem; error?: string }> {
    const online = await isDeviceOnline();
    if (!online) {
      return {
        success: false,
        error: 'Updating your profile needs an internet connection. Connect to save changes.',
      };
    }

    const body: Record<string, unknown> = {};
    if (updates.bio !== undefined) body.bio = updates.bio;
    if (updates.specializations !== undefined) {
      body.specializations = updates.specializations.map((s) => toBackendSubject(s));
    }
    if (updates.qualifications !== undefined) body.qualifications = updates.qualifications;
    if (updates.experienceYears !== undefined) body.experienceYears = updates.experienceYears;

    const apiRes = await request<Record<string, any>>('/teachers/me/profile', {
      method: 'PUT',
      body,
      timeoutMs: 8000,
    });

    if (apiRes.error || !apiRes.data) {
      return {
        success: false,
        error: apiRes.error || 'Could not update teacher profile.',
      };
    }

    return {
      success: true,
      teacher: normalizeTeacher({ status: 'ACTIVE', ...apiRes.data }),
    };
  }

  // --------------------------------------------------------------------------
  // TEACHER APPLICATION (Submitted for Admin provisioning; never grants role)
  // --------------------------------------------------------------------------

  async submitTeacherApplication(payload: {
    fullName: string;
    email: string;
    qualifications: string;
    experienceYears: number;
    subjects: SubjectId[];
    coverNote?: string;
  }): Promise<TeacherApplication> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Submitting an application needs an internet connection.');
    }

    const apiRes = await request<Record<string, any>>('/teacher-applications', {
      method: 'POST',
      body: {
        fullName: payload.fullName.trim(),
        email: payload.email.trim().toLowerCase(),
        qualifications: payload.qualifications.trim(),
        experienceYears: Math.max(0, Math.min(60, Math.round(payload.experienceYears))),
        subjects: payload.subjects.map((s) => toBackendSubject(s)),
        ...(payload.coverNote?.trim() ? { coverNote: payload.coverNote.trim() } : {}),
      },
      timeoutMs: 8000,
    });

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not submit application.');
    }

    return normalizeApplication(apiRes.data);
  }

  async getMyTeacherApplications(): Promise<TeacherApplication[]> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Checking application status needs an internet connection.');
    }

    const apiRes = await request<{ items?: Record<string, any>[] }>(
      '/teacher-applications/mine',
      {
        method: 'GET',
        timeoutMs: 8000,
      }
    );

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not load your applications.');
    }

    const items = Array.isArray(apiRes.data.items) ? apiRes.data.items : [];
    return items.map(normalizeApplication);
  }

  // Kept only for onboarding persistence via backend PUT /teachers/me/profile + availability
  async completeTeacherOnboarding(
    userId: string,
    profileData: {
      bio?: string;
      specializations: SubjectId[];
      qualifications?: string;
      experienceYears?: number;
      slots: PutTeacherAvailabilityInput[];
    }
  ): Promise<TeacherProfile> {
    const profileRes = await this.updateMyProfile({
      bio: profileData.bio ?? null,
      specializations: profileData.specializations,
      qualifications: profileData.qualifications ?? null,
      experienceYears: profileData.experienceYears ?? null,
    });
    if (!profileRes.success) {
      throw new Error(profileRes.error || 'Failed to save teacher profile.');
    }

    if (profileData.slots.length > 0) {
      const availRes = await this.putMyAvailability(profileData.slots);
      if (!availRes.success) {
        throw new Error(availRes.error || 'Failed to save availability.');
      }
    }

    const savedProfile: TeacherProfile = {
      userId,
      title: profileData.qualifications || 'Verified Lumina Educator',
      bio: profileData.bio || '',
      specialization: profileData.qualifications || '',
      experienceYears: profileData.experienceYears || 0,
      teachingStyle: '',
      qualifications: profileData.qualifications ? [profileData.qualifications] : [],
      subjects: profileData.specializations,
      rating: profileRes.teacher?.rating || 0,
      totalReviews: 0,
      hourlyRate: 0,
      availability: [],
      sessionPreferences: {
        videoEnabled: false,
        preferredDurationMinutes: 30,
        bufferMinutes: 0,
        maxStudentsPerDay: 4,
      },
      isAcceptingStudents: true,
    };

    return savedProfile;
  }

  // Keep unused storage cache cleanup helper if called elsewhere
  async clearTeachersCache(): Promise<void> {
    const current = await getItem<unknown[]>(StorageKeys.TEACHERS, []);
    if (Array.isArray(current) && current.length > 0) {
      await setItem(StorageKeys.TEACHERS, []);
    }
  }
}

export const teacherService = new TeacherService();
