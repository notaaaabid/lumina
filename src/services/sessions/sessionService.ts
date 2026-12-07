// ============================================================================
// LUMINA SESSION SERVICE
// Session management, booking records, cancellation, and teacher feedback
// ============================================================================

import { TeacherSession, SessionStatus, TeacherFeedback } from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';

export const INITIAL_SESSIONS: TeacherSession[] = [
  {
    id: 'sess_today_01',
    teacherId: 'tch_sarah_jenkins',
    teacherName: 'Sarah Jenkins, M.Ed.',
    teacherAvatar: '👩‍🏫',
    studentId: 'usr_student_alex_01',
    studentName: 'Alex Rivera',
    studentAvatar: '🌱',
    subjectId: 'math',
    topic: 'Visual Patterns & Calming Math Strategies',
    date: 'Today at 3:00 PM',
    rawDate: new Date().toISOString(),
    durationMinutes: 45,
    status: 'UPCOMING',
    meetingRoomId: 'room_lumina_livekit_alpha_01',
    notes: 'Focusing on 2s and 5s group counting with interactive visual blocks.',
  },
  {
    id: 'sess_upcoming_02',
    teacherId: 'tch_elena_rodriguez',
    teacherName: 'Elena Rodriguez, BCBA',
    teacherAvatar: '👩‍💼',
    studentId: 'usr_student_alex_01',
    studentName: 'Alex Rivera',
    studentAvatar: '🌱',
    subjectId: 'lifeskills',
    topic: 'Calm Sensory Routines & Self-Advocacy',
    date: 'Wednesday at 4:00 PM',
    rawDate: new Date(Date.now() + 86400000 * 2).toISOString(),
    durationMinutes: 45,
    status: 'UPCOMING',
    meetingRoomId: 'room_lumina_livekit_beta_02',
  },
  {
    id: 'sess_past_01',
    teacherId: 'tch_sarah_jenkins',
    teacherName: 'Sarah Jenkins, M.Ed.',
    teacherAvatar: '👩‍🏫',
    studentId: 'usr_student_alex_01',
    studentName: 'Alex Rivera',
    studentAvatar: '🌱',
    subjectId: 'math',
    topic: 'Introduction to Visual Addition',
    date: 'Last Friday at 2:00 PM',
    rawDate: new Date(Date.now() - 86400000 * 3).toISOString(),
    durationMinutes: 45,
    status: 'COMPLETED',
    meetingRoomId: 'room_lumina_livekit_old_01',
    feedback: {
      id: 'fb_01',
      sessionId: 'sess_past_01',
      studentId: 'usr_student_alex_01',
      teacherId: 'tch_sarah_jenkins',
      date: 'Jan 23, 2026',
      understandingLevel: 'EXCELLENT',
      difficultyPerceived: 'EASY',
      studentVisibleNotes:
        'Alex did a fantastic job recognizing patterns with colorful blocks! Wonderful focus and great self-regulation during our 45-minute lesson.',
      privateTeacherNotes:
        'Alex responded exceptionally well to the 3-step visual timer. Keep using high-contrast block cards for multi-step addition.',
      recommendedPracticeSubject: 'math',
      recommendedTopic: 'Visual Addition Patterns',
    },
  },
];

class SessionService {
  private sessions: TeacherSession[] = INITIAL_SESSIONS;

  async getSessions(filter?: SessionStatus): Promise<TeacherSession[]> {
    const saved = await getItem<TeacherSession[] | null>(StorageKeys.BOOKED_SESSIONS, null);
    if (saved) {
      this.sessions = saved;
    }
    if (filter) {
      return this.sessions.filter((s) => s.status === filter);
    }
    return this.sessions;
  }

  async getSessionById(id: string): Promise<TeacherSession | undefined> {
    const list = await this.getSessions();
    return list.find((s) => s.id === id);
  }

  async cancelSession(id: string, reason?: string): Promise<boolean> {
    await new Promise((r) => setTimeout(r, 400));
    this.sessions = this.sessions.map((s) =>
      s.id === id ? { ...s, status: 'CANCELLED' as SessionStatus, notes: reason || s.notes } : s
    );
    await setItem(StorageKeys.BOOKED_SESSIONS, this.sessions);
    return true;
  }

  async rescheduleSession(id: string, newDateText: string): Promise<boolean> {
    await new Promise((r) => setTimeout(r, 400));
    this.sessions = this.sessions.map((s) =>
      s.id === id ? { ...s, date: newDateText, status: 'RESCHEDULED' as SessionStatus } : s
    );
    await setItem(StorageKeys.BOOKED_SESSIONS, this.sessions);
    return true;
  }

  async addSessionFeedback(sessionId: string, feedback: TeacherFeedback): Promise<boolean> {
    await new Promise((r) => setTimeout(r, 500));
    this.sessions = this.sessions.map((s) =>
      s.id === sessionId ? { ...s, status: 'COMPLETED' as SessionStatus, feedback } : s
    );
    await setItem(StorageKeys.BOOKED_SESSIONS, this.sessions);
    return true;
  }
}

export const sessionService = new SessionService();
