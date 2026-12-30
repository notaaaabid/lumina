// ============================================================================
// LUMINA SESSION SERVICE
// Online-only booking, cancellation, rescheduling, and post-session feedback
// with 24-hour Asia/Kolkata times and read-only offline cache for booked sessions.
// ============================================================================

import {
  SessionStatus,
  SubjectId,
  TeacherFeedback,
  TeacherSession,
} from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { isDeviceOnline, request } from '../../lib/apiClient';
import { authService } from '../auth/authService';
import { notificationService } from '../notifications/notificationService';
import {
  fromBackendSubject,
  toBackendSubject,
} from '../../utils/learningMappings';
import {
  DEFAULT_APP_TIMEZONE,
  formatSessionSlotDisplay,
} from '../../utils/dateTime';

// Empty by default so unbooked users never see fabricated sessions.
export const INITIAL_SESSIONS: TeacherSession[] = [];

export function isSessionUpcomingConfirmed(status?: SessionStatus | string): boolean {
  const normalized = String(status || '').toUpperCase();
  return (
    normalized === 'UPCOMING' ||
    normalized === 'CONFIRMED' ||
    normalized === 'RESCHEDULED'
  );
}

export function isSessionCompleted(status?: SessionStatus | string): boolean {
  return String(status || '').toUpperCase() === 'COMPLETED';
}

export function isSessionCancelled(status?: SessionStatus | string): boolean {
  return String(status || '').toUpperCase() === 'CANCELLED';
}

export interface SessionMutationResult {
  success: boolean;
  offlineOrNetwork?: boolean;
  slotConflict?: boolean;
  notFound?: boolean;
  session?: TeacherSession;
  error?: string;
}

export interface SessionListResult {
  items: TeacherSession[];
  fromCache: boolean;
  offline: boolean;
  error?: string;
}

function mapFeedbackDto(raw: Record<string, any>): TeacherFeedback {
  return {
    id: String(raw.id || ''),
    bookingId: String(raw.bookingId || ''),
    sessionId: String(raw.bookingId || ''),
    authorId: String(raw.authorId || ''),
    engagementScore:
      typeof raw.engagementScore === 'number'
        ? raw.engagementScore
        : typeof raw.rating === 'number'
          ? raw.rating
          : 5,
    rating:
      typeof raw.rating === 'number'
        ? raw.rating
        : typeof raw.engagementScore === 'number'
          ? raw.engagementScore
          : 5,
    summary: String(raw.summary || ''),
    strengths: raw.strengths ?? null,
    nextSteps: raw.nextSteps ?? null,
    recommendedTopic: raw.recommendedTopic ?? null,
    day: String(raw.day || ''),
    createdAt: String(raw.createdAt || ''),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

function computeDurationMinutes(
  startTime?: string | null,
  endTime?: string | null,
  scheduledStart?: string | null,
  scheduledEnd?: string | null
): number {
  if (startTime && endTime) {
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    if (
      Number.isFinite(sh) &&
      Number.isFinite(sm) &&
      Number.isFinite(eh) &&
      Number.isFinite(em)
    ) {
      const diff = eh * 60 + em - (sh * 60 + sm);
      if (diff > 0) return diff;
    }
  }
  if (scheduledStart && scheduledEnd) {
    const ms = new Date(scheduledEnd).getTime() - new Date(scheduledStart).getTime();
    if (Number.isFinite(ms) && ms > 0) {
      return Math.round(ms / 60000);
    }
  }
  return 30;
}

const SUBJECT_NAMES: Record<SubjectId, string> = {
  math: 'Mathematics',
  english: 'English',
  general: 'General Knowledge',
  lifeskills: 'Life Skills',
};

function mapBookingDto(raw: Record<string, any>): TeacherSession {
  const subjectId = fromBackendSubject(String(raw.subject || 'MATH'));
  const day = typeof raw.day === 'string' ? raw.day : '';
  const startTime = typeof raw.startTime === 'string' ? raw.startTime : '';
  const endTime = typeof raw.endTime === 'string' ? raw.endTime : '';
  const dateDisplay = formatSessionSlotDisplay(
    day,
    startTime,
    endTime,
    DEFAULT_APP_TIMEZONE
  );
  const scheduledStart =
    typeof raw.scheduledStart === 'string' ? raw.scheduledStart : '';
  const scheduledEnd = typeof raw.scheduledEnd === 'string' ? raw.scheduledEnd : '';

  return {
    id: String(raw.id || ''),
    teacherId: String(raw.teacherId || ''),
    teacherName: String(raw.teacherName || raw.teacher?.name || 'Lumina Educator'),
    teacherAvatar: '👩‍🏫',
    studentId: String(raw.studentId || ''),
    studentName: String(raw.studentName || raw.student?.name || 'Student'),
    studentAvatar: '🌱',
    subjectId,
    topic: `${SUBJECT_NAMES[subjectId] || 'Learning'} Consultation`,
    day,
    startTime,
    endTime,
    scheduledStart,
    scheduledEnd,
    date: dateDisplay || scheduledStart,
    rawDate: scheduledStart,
    durationMinutes: computeDurationMinutes(
      startTime,
      endTime,
      scheduledStart,
      scheduledEnd
    ),
    status: String(raw.status || 'CONFIRMED').toUpperCase() as SessionStatus,
    meetingRoomId: String(raw.meetingUrl || raw.id || ''),
    meetingUrl: raw.meetingUrl ?? null,
    notes: raw.notes ?? null,
    feedback:
      raw.feedback && typeof raw.feedback === 'object'
        ? mapFeedbackDto(raw.feedback)
        : null,
  };
}

function getCacheKey(): string {
  const uid = authService.getCurrentUser()?.id;
  return uid ? `${StorageKeys.BOOKED_SESSIONS}:${uid}` : StorageKeys.BOOKED_SESSIONS;
}

class SessionService {
  async syncUpcomingRemindersFromCache(studentId?: string): Promise<TeacherSession[]> {
    const activeStudentId = studentId || authService.getCurrentUser()?.id;
    const saved = await getItem<TeacherSession[]>(getCacheKey(), []);
    const list = Array.isArray(saved) ? saved : [];
    const scoped = activeStudentId
      ? list.filter((s) => !s.studentId || s.studentId === activeStudentId)
      : list;

    if (activeStudentId) {
      await notificationService.syncStudentNotifications(activeStudentId).catch(() => {});
    }

    return scoped.filter((s) => isSessionUpcomingConfirmed(s.status));
  }

  async fetchSessions(filter?: 'upcoming' | 'past'): Promise<SessionListResult> {
    const currentUser = authService.getCurrentUser();
    const online = await isDeviceOnline();

    if (!online) {
      const cached = await getItem<TeacherSession[]>(getCacheKey(), []);
      const list = Array.isArray(cached) ? cached : [];
      const nowMs = Date.now();
      const filtered =
        filter === 'upcoming'
          ? list.filter((s) => {
              const endMs = s.scheduledEnd ? new Date(s.scheduledEnd).getTime() : 0;
              return endMs > nowMs && s.status !== 'CANCELLED';
            })
          : filter === 'past'
            ? list.filter((s) => {
                const endMs = s.scheduledEnd ? new Date(s.scheduledEnd).getTime() : 0;
                return (endMs > 0 && endMs <= nowMs) || s.status === 'COMPLETED';
              })
            : list;
      return {
        items: filtered,
        fromCache: true,
        offline: true,
        error:
          currentUser?.role === 'TEACHER'
            ? 'Sessions require an internet connection.'
            : 'Offline — showing saved sessions in read-only mode.',
      };
    }

    const qs = filter ? `?filter=${encodeURIComponent(filter)}` : '';
    const apiRes = await request<{ items?: Record<string, any>[] }>(
      `/sessions${qs}`,
      {
        method: 'GET',
        timeoutMs: 8000,
      }
    );

    if (apiRes.error || !apiRes.data) {
      return {
        items: [],
        fromCache: false,
        offline: apiRes.status === 0,
        error: apiRes.error || 'Could not load sessions.',
      };
    }

    const rawItems = Array.isArray(apiRes.data.items) ? apiRes.data.items : [];
    const mapped = rawItems.map(mapBookingDto).filter((s) => Boolean(s.id));

    // Cache upcoming/all sessions for offline student read-only reminders
    if (!filter) {
      await setItem(getCacheKey(), mapped);
    } else {
      const existing = await getItem<TeacherSession[]>(getCacheKey(), []);
      const byId = new Map<string, TeacherSession>();
      for (const prev of Array.isArray(existing) ? existing : []) {
        if (prev?.id) byId.set(prev.id, prev);
      }
      for (const next of mapped) {
        byId.set(next.id, next);
      }
      await setItem(getCacheKey(), Array.from(byId.values()));
    }

    if (currentUser?.role === 'STUDENT' && currentUser.id) {
      await notificationService.syncStudentNotifications(currentUser.id).catch(() => {});
    }

    return {
      items: mapped,
      fromCache: false,
      offline: false,
    };
  }

  async getSessions(filter?: 'upcoming' | 'past'): Promise<TeacherSession[]> {
    const res = await this.fetchSessions(filter);
    if (res.error && !res.fromCache) {
      throw new Error(res.error);
    }
    return res.items;
  }

  async getSessionById(id: string): Promise<TeacherSession | undefined> {
    const online = await isDeviceOnline();
    if (!online) {
      const cached = await getItem<TeacherSession[]>(getCacheKey(), []);
      return (Array.isArray(cached) ? cached : []).find((s) => s.id === id);
    }

    const apiRes = await request<Record<string, any>>(
      `/sessions/${encodeURIComponent(id)}`,
      {
        method: 'GET',
        timeoutMs: 8000,
      }
    );

    if (apiRes.status === 404) {
      return undefined;
    }

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not load session details.');
    }

    return mapBookingDto(apiRes.data);
  }

  async bookSession(bookingData: {
    teacherId: string;
    subjectId: SubjectId;
    day: string;
    startTime: string;
    endTime?: string;
    notes?: string;
  }): Promise<SessionMutationResult> {
    const online = await isDeviceOnline();
    if (!online) {
      return {
        success: false,
        offlineOrNetwork: true,
        error: 'Booking needs an internet connection. Connect to book your session.',
      };
    }

    const apiRes = await request<Record<string, any>>('/sessions/book', {
      method: 'POST',
      body: {
        teacherId: bookingData.teacherId,
        subject: toBackendSubject(bookingData.subjectId),
        day: bookingData.day,
        startTime: bookingData.startTime,
        ...(bookingData.endTime ? { endTime: bookingData.endTime } : {}),
        ...(bookingData.notes?.trim() ? { notes: bookingData.notes.trim() } : {}),
      },
      timeoutMs: 8000,
    });

    if (apiRes.status === 404) {
      return {
        success: false,
        notFound: true,
        error: "This teacher isn't available right now.",
      };
    }

    if (apiRes.status === 409) {
      return {
        success: false,
        slotConflict: true,
        error: 'That time was just taken. Please choose another slot.',
      };
    }

    if (apiRes.error || !apiRes.data) {
      const isNetwork = apiRes.status === 0 || apiRes.status >= 500;
      return {
        success: false,
        offlineOrNetwork: isNetwork,
        error: isNetwork
          ? 'Booking needs an internet connection. Connect to book your session.'
          : apiRes.error || 'Could not confirm booking.',
      };
    }

    const createdSession = mapBookingDto(apiRes.data);
    await this.upsertCachedSession(createdSession);
    if (isSessionUpcomingConfirmed(createdSession.status)) {
      await notificationService.notifySessionConfirmed(createdSession).catch(() => {});
    }

    return {
      success: true,
      session: createdSession,
    };
  }

  async cancelSession(id: string): Promise<SessionMutationResult> {
    const online = await isDeviceOnline();
    if (!online) {
      return {
        success: false,
        offlineOrNetwork: true,
        error: 'Cancelling a session needs an internet connection. Connect to continue.',
      };
    }

    const apiRes = await request<Record<string, any>>(
      `/sessions/${encodeURIComponent(id)}/cancel`,
      {
        method: 'POST',
        timeoutMs: 8000,
      }
    );

    if (apiRes.error || !apiRes.data) {
      const isNetwork = apiRes.status === 0 || apiRes.status >= 500;
      return {
        success: false,
        offlineOrNetwork: isNetwork,
        error: isNetwork
          ? 'Cancelling a session needs an internet connection. Connect to continue.'
          : apiRes.error || 'Could not cancel session.',
      };
    }

    const updated = mapBookingDto(apiRes.data);
    await this.upsertCachedSession(updated);
    await notificationService
      .notifySessionUpdated({ session: updated, updateType: 'CANCELLED' })
      .catch(() => {});

    return {
      success: true,
      session: updated,
    };
  }

  async rescheduleSession(
    id: string,
    params: { day: string; startTime: string; endTime?: string }
  ): Promise<SessionMutationResult> {
    const online = await isDeviceOnline();
    if (!online) {
      return {
        success: false,
        offlineOrNetwork: true,
        error: 'Rescheduling needs an internet connection. Connect to continue.',
      };
    }

    const apiRes = await request<Record<string, any>>(
      `/sessions/${encodeURIComponent(id)}/reschedule`,
      {
        method: 'POST',
        body: {
          day: params.day,
          startTime: params.startTime,
          ...(params.endTime ? { endTime: params.endTime } : {}),
        },
        timeoutMs: 8000,
      }
    );

    if (apiRes.status === 409) {
      return {
        success: false,
        slotConflict: true,
        error: 'That time was just taken. Please choose another slot.',
      };
    }

    if (apiRes.error || !apiRes.data) {
      const isNetwork = apiRes.status === 0 || apiRes.status >= 500;
      return {
        success: false,
        offlineOrNetwork: isNetwork,
        error: isNetwork
          ? 'Rescheduling needs an internet connection. Connect to continue.'
          : apiRes.error || 'Could not reschedule session.',
      };
    }

    const updated = mapBookingDto(apiRes.data);
    await this.upsertCachedSession(updated);
    await notificationService
      .notifySessionUpdated({ session: updated, updateType: 'RESCHEDULED' })
      .catch(() => {});

    return {
      success: true,
      session: updated,
    };
  }

  async submitFeedback(
    sessionId: string,
    payload: {
      summary: string;
      strengths?: string;
      nextSteps?: string;
      recommendedTopic?: string;
      engagementScore: number;
    }
  ): Promise<{ success: boolean; feedback?: TeacherFeedback; error?: string }> {
    const online = await isDeviceOnline();
    if (!online) {
      return {
        success: false,
        error: 'Submitting feedback needs an internet connection. Connect to continue.',
      };
    }

    const apiRes = await request<Record<string, any>>(
      `/sessions/${encodeURIComponent(sessionId)}/feedback`,
      {
        method: 'POST',
        body: {
          summary: payload.summary.trim(),
          ...(payload.strengths?.trim()
            ? { strengths: payload.strengths.trim() }
            : {}),
          ...(payload.nextSteps?.trim()
            ? { nextSteps: payload.nextSteps.trim() }
            : {}),
          ...(payload.recommendedTopic?.trim()
            ? { recommendedTopic: payload.recommendedTopic.trim() }
            : {}),
          engagementScore: payload.engagementScore,
        },
        timeoutMs: 8000,
      }
    );

    if (apiRes.error || !apiRes.data) {
      return {
        success: false,
        error: apiRes.error || 'Could not save session feedback.',
      };
    }

    const fb = mapFeedbackDto(apiRes.data);
    return {
      success: true,
      feedback: fb,
    };
  }

  async getSessionFeedback(sessionId: string): Promise<TeacherFeedback | null> {
    const online = await isDeviceOnline();
    if (!online) {
      const cached = await this.getSessionById(sessionId);
      return cached?.feedback ?? null;
    }

    const apiRes = await request<Record<string, any>>(
      `/sessions/${encodeURIComponent(sessionId)}/feedback`,
      {
        method: 'GET',
        timeoutMs: 8000,
      }
    );

    if (apiRes.status === 404) {
      return null;
    }

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not load session feedback.');
    }

    return mapFeedbackDto(apiRes.data);
  }

  private async upsertCachedSession(session: TeacherSession): Promise<void> {
    const existing = await getItem<TeacherSession[]>(getCacheKey(), []);
    const list = Array.isArray(existing) ? existing : [];
    const next = [session, ...list.filter((s) => s.id !== session.id)];
    await setItem(getCacheKey(), next);
  }
}

export const sessionService = new SessionService();
