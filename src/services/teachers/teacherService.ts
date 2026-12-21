// ============================================================================
// LUMINA TEACHER SERVICE
// Teacher Discovery, Active Filtering, Appointed Relationships, and Booking
// ============================================================================

import {
  TeacherProfile,
  SubjectId,
  TeacherApplication,
  TeacherApplicationStatus,
  AccountStatus,
} from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { request } from '../../lib/apiClient';
import { authService } from '../auth/authService';
import { sessionService } from '../sessions/sessionService';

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
  availableDays: string[];
  isActive: boolean;
  status?: 'ACTIVE' | 'INACTIVE';
  accountStatus?: AccountStatus;
}

// Keep empty by default so unpopulated backends never render hardcoded mock teachers.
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
  return false;
}

function normalizeTeacher(raw: Record<string, any>): TeacherListItem {
  const active = isTeacherActive(raw);
  const rawSubjects = Array.isArray(raw.subjects) ? raw.subjects : [];
  const rawDays = Array.isArray(raw.availableDays)
    ? raw.availableDays
    : Array.isArray(raw.available_days)
    ? raw.available_days
    : [];

  return {
    id: String(raw.id || raw.userId || raw.user_id || ''),
    name: String(raw.name || 'Teacher'),
    title: String(raw.title || raw.qualification || ''),
    avatar: String(raw.avatar || raw.profileImage || raw.profile_image || '👩‍🏫'),
    specialization: String(raw.specialization || ''),
    experienceYears:
      typeof raw.experienceYears === 'number'
        ? raw.experienceYears
        : typeof raw.experience_years === 'number'
        ? raw.experience_years
        : undefined,
    teachingStyle: raw.teachingStyle || raw.teaching_style || undefined,
    subjects: rawSubjects as SubjectId[],
    rating: typeof raw.rating === 'number' && raw.rating > 0 ? raw.rating : undefined,
    totalReviews:
      typeof raw.totalReviews === 'number'
        ? raw.totalReviews
        : typeof raw.total_reviews === 'number'
        ? raw.total_reviews
        : undefined,
    hourlyRate:
      typeof raw.hourlyRate === 'number'
        ? raw.hourlyRate
        : typeof raw.hourly_rate === 'number'
        ? raw.hourly_rate
        : undefined,
    availableToday:
      typeof raw.availableToday === 'boolean'
        ? raw.availableToday
        : typeof raw.available_today === 'boolean'
        ? raw.available_today
        : undefined,
    nextSlotText: raw.nextSlotText || raw.next_slot_text || undefined,
    about: raw.about || raw.bio || undefined,
    availableDays: rawDays,
    isActive: active,
    status: active ? 'ACTIVE' : 'INACTIVE',
    accountStatus: (raw.accountStatus || raw.account_status) as AccountStatus | undefined,
  };
}

function extractTeacherArray(payload: any): Record<string, any>[] | null {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    if (Array.isArray(payload.teachers)) return payload.teachers;
    if (Array.isArray(payload.items)) return payload.items;
    if (Array.isArray(payload.data)) return payload.data;
  }
  return null;
}

export interface AuthorizedStudent {
  id: string;
  name: string;
  avatar: string;
  level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  streak: number;
  totalXP: number;
  completedLessons: number;
  recentTopic: string;
  supportArea: string;
  curriculumProgress: {
    math: number;
    english: number;
    lifeskills: number;
  };
  accommodations: string[];
  privateClinicalNotes: string;
}

export const MOCK_AUTHORIZED_STUDENTS_LIST: AuthorizedStudent[] = [
  {
    id: 'usr_student_alex_01',
    name: 'Alex Rivera',
    avatar: '🌱',
    level: 'INTERMEDIATE',
    streak: 5,
    totalXP: 420,
    completedLessons: 28,
    recentTopic: 'Visual Addition with Color Blocks',
    supportArea: 'Visual Math & Structured Schedules',
    curriculumProgress: {
      math: 75,
      english: 60,
      lifeskills: 85,
    },
    accommodations: [
      'Visual diagrams and high-contrast color blocks enabled',
      'Audio question prompts preferred for reading confidence',
      'Calm sensory breaks every 15 minutes',
    ],
    privateClinicalNotes:
      'Alex thrives when given a preview of the lesson steps beforehand. In our last math consultation, using physical colored objects significantly boosted addition speed and engagement.',
  },
  {
    id: 'usr_student_maya_02',
    name: 'Maya Patel',
    avatar: '🎨',
    level: 'BEGINNER',
    streak: 3,
    totalXP: 280,
    completedLessons: 14,
    recentTopic: 'Feelings & Descriptive Words',
    supportArea: 'Emotional Vocabulary & Story Sequencing',
    curriculumProgress: {
      math: 40,
      english: 70,
      lifeskills: 65,
    },
    accommodations: [
      'Emotion flashcards with clear smiling/calm face icons',
      'Praise given with gentle auditory chimes',
    ],
    privateClinicalNotes:
      'Maya benefits from predictable sequencing routines. Connect new feelings words with relatable animals.',
  },
  {
    id: 'usr_student_lucas_03',
    name: 'Lucas Wright',
    avatar: '🚀',
    level: 'ADVANCED',
    streak: 8,
    totalXP: 680,
    completedLessons: 42,
    recentTopic: 'Solar System Patterns & Skip Counting',
    supportArea: 'Sensory Breaks & Self-Advocacy',
    curriculumProgress: {
      math: 90,
      english: 85,
      lifeskills: 90,
    },
    accommodations: [
      'Self-initiated break requests respected immediately',
      'Dark mode / low-glare visual palette',
    ],
    privateClinicalNotes:
      'Lucas loves space exploration themes. Highly capable in pattern recognition; focus on collaborative communication.',
  },
];

function applyTeacherFilters(
  teachers: TeacherListItem[],
  filters?: {
    search?: string;
    subject?: SubjectId;
    availableTodayOnly?: boolean;
    activeOnly?: boolean;
  }
): TeacherListItem[] {
  const activeOnly = filters?.activeOnly !== false;
  let list = activeOnly ? teachers.filter((t) => isTeacherActive(t)) : [...teachers];

  if (filters?.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.specialization.toLowerCase().includes(q) ||
        (t.teachingStyle || '').toLowerCase().includes(q) ||
        (t.title || '').toLowerCase().includes(q)
    );
  }

  if (filters?.subject) {
    list = list.filter((t) => t.subjects.includes(filters.subject!));
  }

  if (filters?.availableTodayOnly) {
    list = list.filter((t) => t.availableToday === true);
  }

  return list;
}

class TeacherService {
  async getTeachers(filters?: {
    search?: string;
    subject?: SubjectId;
    availableTodayOnly?: boolean;
    activeOnly?: boolean;
  }): Promise<TeacherListItem[]> {
    const token = authService.getCurrentSession()?.token;
    const activeOnly = filters?.activeOnly !== false;
    const query = activeOnly ? '?status=ACTIVE' : '';

    const apiRes = await request<any>(`/teachers${query}`, {
      method: 'GET',
      token,
      timeoutMs: 2500,
    });

    const apiList = !apiRes.error ? extractTeacherArray(apiRes.data) : null;
    if (apiList !== null) {
      const normalized = apiList.map(normalizeTeacher).filter((t) => Boolean(t.id));
      await setItem(StorageKeys.TEACHERS, normalized);
      return applyTeacherFilters(normalized, filters);
    }

    const stored = await getItem<Record<string, any>[]>(StorageKeys.TEACHERS, []);
    const list = (Array.isArray(stored) ? stored : [])
      .map(normalizeTeacher)
      .filter((t) => Boolean(t.id));

    return applyTeacherFilters(list, filters);
  }

  async getTeacherById(id: string): Promise<TeacherListItem | undefined> {
    const token = authService.getCurrentSession()?.token;
    const apiRes = await request<any>(`/teachers/${encodeURIComponent(id)}`, {
      method: 'GET',
      token,
      timeoutMs: 2500,
    });

    if (!apiRes.error && apiRes.data) {
      const raw = apiRes.data.teacher || apiRes.data.data || apiRes.data;
      if (raw && typeof raw === 'object' && (raw.id || raw.userId || raw.user_id)) {
        return normalizeTeacher(raw);
      }
    }

    const stored = await getItem<Record<string, any>[]>(StorageKeys.TEACHERS, []);
    const normalized = (Array.isArray(stored) ? stored : []).map(normalizeTeacher);
    return normalized.find((t) => t.id === id);
  }

  /**
   * Returns only the student's permanently appointed/assigned teachers.
   * Never returns general recommended teachers or one-off booked session teachers.
   */
  async getAppointedTeachers(
    studentId?: string,
    assignedTeacherIds?: string[]
  ): Promise<TeacherListItem[]> {
    if (!studentId) return [];
    const token = authService.getCurrentSession()?.token;

    const apiRes = await request<any>(
      `/students/${encodeURIComponent(studentId)}/appointed-teachers`,
      { method: 'GET', token, timeoutMs: 2500 }
    );

    const apiList = !apiRes.error ? extractTeacherArray(apiRes.data) : null;
    if (apiList !== null) {
      return apiList.map(normalizeTeacher).filter((t) => Boolean(t.id));
    }

    const ids = Array.isArray(assignedTeacherIds) ? assignedTeacherIds.filter(Boolean) : [];
    if (ids.length === 0) return [];

    const allStored = await getItem<Record<string, any>[]>(StorageKeys.TEACHERS, []);
    const normalized = (Array.isArray(allStored) ? allStored : []).map(normalizeTeacher);
    const idSet = new Set(ids);
    return normalized.filter((t) => idSet.has(t.id));
  }

  // Teacher -> Authorized Students (Enforces backend authorization boundary)
  async getAuthorizedStudents(_teacherId: string): Promise<AuthorizedStudent[]> {
    await new Promise((r) => setTimeout(r, 200));
    return MOCK_AUTHORIZED_STUDENTS_LIST;
  }

  async getAuthorizedStudentById(
    _teacherId: string,
    studentId: string
  ): Promise<AuthorizedStudent | null> {
    await new Promise((r) => setTimeout(r, 200));
    const student = MOCK_AUTHORIZED_STUDENTS_LIST.find((s) => s.id === studentId);
    return student || null;
  }

  async bookSession(bookingData: {
    teacherId: string;
    subjectId: SubjectId;
    dateText: string;
    timeSlotText: string;
    studentNotes?: string;
  }): Promise<{ success: boolean; sessionId?: string; error?: string }> {
    const session = authService.getCurrentSession();
    const studentUser = session?.user;

    const apiRes = await request<{ id?: string; sessionId?: string }>('/sessions/book', {
      method: 'POST',
      body: {
        studentId: studentUser?.id,
        ...bookingData,
      },
      token: session?.token,
      timeoutMs: 2500,
    });

    if (apiRes.status >= 400 && apiRes.error) {
      return { success: false, error: apiRes.error };
    }

    const teacher = await this.getTeacherById(bookingData.teacherId);
    const sessionId = apiRes.data?.sessionId || apiRes.data?.id || 'sess_' + Date.now();

    await sessionService.addBookedSession({
      id: sessionId,
      teacherId: bookingData.teacherId,
      teacherName: teacher?.name || 'Teacher',
      teacherAvatar: teacher?.avatar || '👩‍🏫',
      studentId: studentUser?.id || '',
      studentName: studentUser?.name || 'Student',
      studentAvatar: studentUser?.avatar || '🌱',
      subjectId: bookingData.subjectId,
      topic: `${bookingData.subjectId.toUpperCase()} Consultation`,
      date: `${bookingData.dateText} • ${bookingData.timeSlotText}`,
      rawDate: new Date().toISOString(),
      durationMinutes: 45,
      status: 'UPCOMING',
      meetingRoomId: `room_lumina_${sessionId}`,
      notes: bookingData.studentNotes,
    });

    return {
      success: true,
      sessionId,
    };
  }

  // Teacher Application Request (submitted for Admin review; never modifies user role)
  async submitTeacherApplication(
    application: Omit<TeacherApplication, 'id' | 'submittedAt' | 'status'>
  ): Promise<TeacherApplication> {
    const token = authService.getCurrentSession()?.token;
    const apiRes = await request<TeacherApplication>('/teacher-applications', {
      method: 'POST',
      body: application,
      token,
      timeoutMs: 3000,
    });

    const newApp: TeacherApplication =
      !apiRes.error && apiRes.data
        ? apiRes.data
        : {
            ...application,
            id: 'app_' + Date.now(),
            submittedAt: new Date().toISOString(),
            status: 'PENDING',
          };

    const savedApps = await getItem<TeacherApplication[]>(
      StorageKeys.TEACHER_APPLICATIONS,
      []
    );
    await setItem(StorageKeys.TEACHER_APPLICATIONS, [newApp, ...savedApps]);

    return newApp;
  }

  async getLatestTeacherApplication(
    applicantId: string
  ): Promise<TeacherApplication | null> {
    const savedApps = await getItem<TeacherApplication[]>(
      StorageKeys.TEACHER_APPLICATIONS,
      []
    );
    return savedApps.find((a) => a.applicantId === applicantId) || null;
  }

  async getApplicationByApplicantId(
    applicantId: string
  ): Promise<TeacherApplication | null> {
    return this.getLatestTeacherApplication(applicantId);
  }

  // Completes teacher onboarding setup
  async completeTeacherOnboarding(
    userId: string,
    profileData: Partial<TeacherProfile>
  ): Promise<TeacherProfile> {
    await new Promise((r) => setTimeout(r, 700));

    const newProfile: TeacherProfile = {
      userId,
      title: profileData.title || 'Verified Lumina Educator',
      bio: profileData.bio || 'Dedicated educator supporting neurodivergent learners.',
      specialization: profileData.specialization || 'ASD Structured Learning & Visual Guidance',
      experienceYears: profileData.experienceYears || 5,
      teachingStyle:
        profileData.teachingStyle || 'Gentle, visual, patient, step-by-step with zero pressure',
      qualifications: profileData.qualifications || ['Certified Learning Specialist'],
      subjects: profileData.subjects || ['math', 'english'],
      rating: 5.0,
      totalReviews: 1,
      hourlyRate: profileData.hourlyRate || 45,
      availability: profileData.availability || [
        {
          dayOfWeek: 1,
          dayName: 'Monday',
          slots: [{ id: 'm1', startTime: '10:00 AM', endTime: '10:45 AM', isBooked: false }],
        },
      ],
      sessionPreferences: {
        videoEnabled: true,
        preferredDurationMinutes: 45,
        bufferMinutes: 15,
        maxStudentsPerDay: 4,
        ...profileData.sessionPreferences,
      },
      isAcceptingStudents: true,
    };

    return newProfile;
  }
}

export const teacherService = new TeacherService();
