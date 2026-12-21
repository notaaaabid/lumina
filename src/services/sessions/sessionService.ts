// ============================================================================
// LUMINA SESSION SERVICE
// Session management, booking records, cancellation, and teacher feedback
// ============================================================================

import { TeacherSession, SessionStatus, TeacherFeedback } from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { request } from '../../lib/apiClient';
import { authService } from '../auth/authService';
import { notificationService } from '../notifications/notificationService';

// Keep empty by default so unbooked students do not see fabricated sessions.
export const INITIAL_SESSIONS: TeacherSession[] = [];

export function isSessionUpcomingConfirmed(status?: SessionStatus | string): boolean {
  const normalized = String(status || '').toUpperCase();
  return normalized === 'UPCOMING' || normalized === 'CONFIRMED';
}

export function isSessionCompleted(status?: SessionStatus | string): boolean {
  return String(status || '').toUpperCase() === 'COMPLETED';
}

export function isSessionCancelled(status?: SessionStatus | string): boolean {
  return String(status || '').toUpperCase() === 'CANCELLED';
}

function matchesSessionFilter(
  sessionStatus: SessionStatus,
  filter?: SessionStatus
): boolean {
  if (!filter) return true;
  if (filter === 'UPCOMING' || filter === 'CONFIRMED') {
    return isSessionUpcomingConfirmed(sessionStatus);
  }
  return String(sessionStatus || '').toUpperCase() === filter;
}

class SessionService {
  private sessions: TeacherSession[] = [];

  async getSessions(filter?: SessionStatus, studentId?: string): Promise<TeacherSession[]> {
    const activeStudentId = studentId || authService.getCurrentUser()?.id;
    const token = authService.getCurrentSession()?.token;

    if (activeStudentId) {
      const apiRes = await request<TeacherSession[]>(
        `/sessions?studentId=${encodeURIComponent(activeStudentId)}`,
        { method: 'GET', token, timeoutMs: 2500 }
      );
      if (!apiRes.error && Array.isArray(apiRes.data)) {
        const list = apiRes.data;
        if (filter) return list.filter((s) => matchesSessionFilter(s.status, filter));
        return list;
      }
    }

    const saved = await getItem<TeacherSession[] | null>(StorageKeys.BOOKED_SESSIONS, null);
    this.sessions = Array.isArray(saved) ? saved : [];

    const scoped = activeStudentId
      ? this.sessions.filter((s) => !s.studentId || s.studentId === activeStudentId)
      : this.sessions;

    if (filter) {
      return scoped.filter((s) => matchesSessionFilter(s.status, filter));
    }
    return scoped;
  }

  async addBookedSession(session: TeacherSession): Promise<TeacherSession> {
    const saved = await getItem<TeacherSession[]>(StorageKeys.BOOKED_SESSIONS, []);
    const list = Array.isArray(saved) ? saved : [];
    const next = [session, ...list.filter((s) => s.id !== session.id)];
    this.sessions = next;
    await setItem(StorageKeys.BOOKED_SESSIONS, next);
    if (isSessionUpcomingConfirmed(session.status)) {
      await notificationService.notifySessionConfirmed(session);
    }
    return session;
  }

  async getSessionById(id: string): Promise<TeacherSession | undefined> {
    const list = await this.getSessions();
    return list.find((s) => s.id === id);
  }

  async cancelSession(id: string, reason?: string): Promise<boolean> {
    const token = authService.getCurrentSession()?.token;
    await request(`/sessions/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: { reason },
      token,
      timeoutMs: 2500,
    });

    const saved = await getItem<TeacherSession[]>(StorageKeys.BOOKED_SESSIONS, []);
    let updatedSession: TeacherSession | undefined;
    this.sessions = (Array.isArray(saved) ? saved : this.sessions).map((s) => {
      if (s.id === id) {
        updatedSession = { ...s, status: 'CANCELLED' as SessionStatus, notes: reason || s.notes };
        return updatedSession;
      }
      return s;
    });
    await setItem(StorageKeys.BOOKED_SESSIONS, this.sessions);
    if (updatedSession) {
      await notificationService.notifySessionUpdated({
        session: updatedSession,
        updateType: 'CANCELLED',
        reason,
      });
    }
    return true;
  }

  async rescheduleSession(id: string, newDateText: string): Promise<boolean> {
    const token = authService.getCurrentSession()?.token;
    await request(`/sessions/${encodeURIComponent(id)}/reschedule`, {
      method: 'PATCH',
      body: { date: newDateText },
      token,
      timeoutMs: 2500,
    });

    const saved = await getItem<TeacherSession[]>(StorageKeys.BOOKED_SESSIONS, []);
    let updatedSession: TeacherSession | undefined;
    this.sessions = (Array.isArray(saved) ? saved : this.sessions).map((s) => {
      if (s.id === id) {
        updatedSession = { ...s, date: newDateText, status: 'RESCHEDULED' as SessionStatus };
        return updatedSession;
      }
      return s;
    });
    await setItem(StorageKeys.BOOKED_SESSIONS, this.sessions);
    if (updatedSession) {
      await notificationService.notifySessionUpdated({
        session: updatedSession,
        updateType: 'RESCHEDULED',
      });
    }
    return true;
  }

  async addSessionFeedback(sessionId: string, feedback: TeacherFeedback): Promise<boolean> {
    const token = authService.getCurrentSession()?.token;
    await request(`/sessions/${encodeURIComponent(sessionId)}/feedback`, {
      method: 'POST',
      body: feedback,
      token,
      timeoutMs: 2500,
    });

    const saved = await getItem<TeacherSession[]>(StorageKeys.BOOKED_SESSIONS, []);
    this.sessions = (Array.isArray(saved) ? saved : this.sessions).map((s) =>
      s.id === sessionId ? { ...s, status: 'COMPLETED' as SessionStatus, feedback } : s
    );
    await setItem(StorageKeys.BOOKED_SESSIONS, this.sessions);
    return true;
  }
}

export const sessionService = new SessionService();
