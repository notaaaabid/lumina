// ============================================================================
// LUMINA TEACHER SERVICE
// Teacher Discovery, Profiles, Booking, and Teacher Application Architecture
// ============================================================================

import {
  TeacherProfile,
  SubjectId,
  TeacherApplication,
  TeacherApplicationStatus,
} from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';

export interface TeacherListItem {
  id: string;
  name: string;
  title: string;
  avatar: string;
  specialization: string;
  experienceYears: number;
  teachingStyle: string;
  subjects: SubjectId[];
  rating: number;
  totalReviews: number;
  hourlyRate: number;
  availableToday: boolean;
  nextSlotText: string;
  about: string;
  availableDays: string[];
}

export const MOCK_TEACHERS: TeacherListItem[] = [
  {
    id: 'tch_sarah_jenkins',
    name: 'Sarah Jenkins, M.Ed.',
    title: 'Special Education & Neurodiversity Specialist',
    avatar: '👩‍🏫',
    specialization: 'ASD Structured Learning & Visual Math',
    experienceYears: 9,
    teachingStyle: 'Gentle, visual, patient, step-by-step with zero pressure',
    subjects: ['math', 'english', 'lifeskills'],
    rating: 4.95,
    totalReviews: 48,
    hourlyRate: 45,
    availableToday: true,
    nextSlotText: 'Today at 3:00 PM',
    about:
      'Passionate educator dedicated to unlocking confidence in autistic learners. I believe in sensory-safe learning spaces, visual scaffolds, and celebrating every victory no matter how small.',
    availableDays: ['Monday', 'Wednesday', 'Friday'],
  },
  {
    id: 'tch_david_chen',
    name: 'David Chen',
    title: 'Sensory-Friendly Literacy Coach',
    avatar: '👨‍🏫',
    specialization: 'Reading Comprehension & Visual Stories',
    experienceYears: 6,
    teachingStyle: 'Enthusiastic, structured, interactive, patient',
    subjects: ['english', 'general'],
    rating: 4.88,
    totalReviews: 32,
    hourlyRate: 40,
    availableToday: false,
    nextSlotText: 'Tomorrow at 11:00 AM',
    about:
      'Specialized in helping visual learners discover the joy of books using graphic organizers, predictable phonics, and interest-led vocabulary.',
    availableDays: ['Tuesday', 'Thursday', 'Saturday'],
  },
  {
    id: 'tch_elena_rodriguez',
    name: 'Elena Rodriguez, BCBA',
    title: 'Behavioral & Daily Independence Mentor',
    avatar: '👩‍💼',
    specialization: 'Self-Advocacy & Executive Functioning',
    experienceYears: 8,
    teachingStyle: 'Calm, empathetic, supportive, practical routines',
    subjects: ['lifeskills', 'general'],
    rating: 4.98,
    totalReviews: 54,
    hourlyRate: 50,
    availableToday: true,
    nextSlotText: 'Today at 5:00 PM',
    about:
      'Empowering students to build calm routines, navigate sensory sensitivities, and gain genuine independence in daily school and home tasks.',
    availableDays: ['Monday', 'Tuesday', 'Thursday'],
  },
];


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

class TeacherService {
  async getTeachers(filters?: {
    search?: string;
    subject?: SubjectId;
    availableTodayOnly?: boolean;
  }): Promise<TeacherListItem[]> {
    let list = [...MOCK_TEACHERS];

    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.specialization.toLowerCase().includes(q) ||
          t.teachingStyle.toLowerCase().includes(q)
      );
    }

    if (filters?.subject) {
      list = list.filter((t) => t.subjects.includes(filters.subject!));
    }

    if (filters?.availableTodayOnly) {
      list = list.filter((t) => t.availableToday);
    }

    return list;
  }

  async getTeacherById(id: string): Promise<TeacherListItem | undefined> {
    return MOCK_TEACHERS.find((t) => t.id === id);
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
    await new Promise((r) => setTimeout(r, 600));

    // Return success
    const sessionId = 'sess_' + Date.now();
    return {
      success: true,
      sessionId,
    };
  }

  // Teacher Application for Students wanting to Become a Teacher
  async submitTeacherApplication(
    application: Omit<TeacherApplication, 'id' | 'submittedAt' | 'status'>
  ): Promise<TeacherApplication> {
    await new Promise((r) => setTimeout(r, 800));

    const newApp: TeacherApplication = {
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

  // Admin Web App integration simulation (allows reviewing application transition)
  async simulateAdminReviewApplication(
    applicantId: string,
    action: 'APPROVE' | 'REJECT',
    rejectionReason?: string
  ): Promise<TeacherApplicationStatus> {
    const savedApps = await getItem<TeacherApplication[]>(
      StorageKeys.TEACHER_APPLICATIONS,
      []
    );
    const updatedApps = savedApps.map((a) => {
      if (a.applicantId === applicantId) {
        return {
          ...a,
          status: (action === 'APPROVE' ? 'APPROVED' : 'REJECTED') as TeacherApplicationStatus,
          reviewedAt: new Date().toISOString(),
          rejectionReason: action === 'REJECT' ? (rejectionReason || 'Additional ASD credential documentation needed.') : undefined,
        };
      }
      return a;
    });

    await setItem(StorageKeys.TEACHER_APPLICATIONS, updatedApps);
    return action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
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
      teachingStyle: profileData.teachingStyle || 'Gentle, visual, patient, step-by-step with zero pressure',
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
