// ============================================================================
// LUMINA NOTIFICATION SERVICE
// Real event-driven student notifications with per-user persistence,
// idempotent event keys, timezone-aware timestamps, and read/clear tracking.
// ============================================================================

import {
  NotificationItem,
  NotificationCategory,
  StudentAssignment,
  TeacherSession,
  Achievement,
  LearningLevel,
  SubjectId,
} from '../../types';
import { Colors } from '../../constants/theme';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { request } from '../../lib/apiClient';
import { authService, DEFAULT_STUDENT_TIMEZONE } from '../auth/authService';
import {
  diffCalendarDays,
  getLocalDateKey,
  resolveTimezone,
} from '../rewards/xpService';

interface StudentNotificationStore {
  items: NotificationItem[];
  issuedKeys: string[];
}

type NotificationsByUserMap = Record<string, StudentNotificationStore>;

const SUBJECT_NAMES: Record<SubjectId, string> = {
  math: 'Mathematics',
  english: 'English',
  general: 'General Knowledge',
  lifeskills: 'Life Skills',
};

function formatNotificationTime(isoDate: string, timezone?: string): string {
  const tz = resolveTimezone(timezone);
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return 'Just now';

  const now = new Date();
  const msgDay = getLocalDateKey(dt, tz);
  const todayDay = getLocalDateKey(now, tz);
  const dayDiff = diffCalendarDays(msgDay, todayDay);

  let timePart = '';
  try {
    timePart = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(dt);
  } catch {
    timePart = dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  if (dayDiff === 0) return `Today, ${timePart}`;
  if (dayDiff === 1) return `Yesterday, ${timePart}`;

  try {
    const datePart = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      month: 'short',
      day: 'numeric',
    }).format(dt);
    return `${datePart}, ${timePart}`;
  } catch {
    return `${msgDay}, ${timePart}`;
  }
}

function parseDueDateKey(dueDate?: string, timezone?: string): string | null {
  if (!dueDate) return null;
  const trimmed = dueDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return getLocalDateKey(parsed, timezone);
  }
  return null;
}

class NotificationService {
  private listeners = new Set<() => void>();
  private opQueue: Promise<any> = Promise.resolve();

  private runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.opQueue.then(fn, fn);
    this.opQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private resolveStudentId(explicitUserId?: string): string | undefined {
    return explicitUserId || authService.getCurrentUser()?.id;
  }

  private resolveStudentTimezone(): string {
    return resolveTimezone(
      authService.getCurrentSession()?.studentProfile?.timezone || DEFAULT_STUDENT_TIMEZONE
    );
  }

  private async readAllStores(): Promise<NotificationsByUserMap> {
    const raw = await getItem<NotificationsByUserMap | NotificationItem[] | null>(
      StorageKeys.NOTIFICATIONS,
      null
    );
    if (!raw || Array.isArray(raw) || typeof raw !== 'object') {
      return {};
    }
    return raw;
  }

  private async readUserStore(userId: string): Promise<StudentNotificationStore> {
    const all = await this.readAllStores();
    const entry = all[userId];
    if (!entry || typeof entry !== 'object') {
      return { items: [], issuedKeys: [] };
    }
    return {
      items: Array.isArray(entry.items) ? entry.items : [],
      issuedKeys: Array.isArray(entry.issuedKeys) ? entry.issuedKeys : [],
    };
  }

  private async writeUserStore(
    userId: string,
    store: StudentNotificationStore
  ): Promise<void> {
    const all = await this.readAllStores();
    await setItem(StorageKeys.NOTIFICATIONS, {
      ...all,
      [userId]: {
        items: store.items
          .slice()
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
          .slice(0, 100),
        issuedKeys: Array.from(new Set(store.issuedKeys)).slice(-400),
      },
    });
  }

  private async emitNotificationUnlocked(params: {
    userId?: string;
    eventKey: string;
    category: NotificationCategory;
    title: string;
    message: string;
    deepLinkRoute?: string;
    icon: string;
    color: string;
    createdAt?: string;
  }): Promise<NotificationItem | null> {
    const userId = this.resolveStudentId(params.userId);
    if (!userId || !params.eventKey) return null;

    const session = authService.getCurrentSession();
    // Only scope student notifications to student accounts
    if (session?.user?.id === userId && session.user.role !== 'STUDENT') {
      return null;
    }

    const store = await this.readUserStore(userId);
    if (
      store.issuedKeys.includes(params.eventKey) ||
      store.items.some((n) => n.eventKey === params.eventKey)
    ) {
      return null;
    }

    const createdAt = params.createdAt || new Date().toISOString();
    const tz = this.resolveStudentTimezone();
    const created: NotificationItem = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId,
      eventKey: params.eventKey,
      category: params.category,
      title: params.title,
      message: params.message,
      timestamp: formatNotificationTime(createdAt, tz),
      createdAt,
      read: false,
      deepLinkRoute: params.deepLinkRoute,
      icon: params.icon,
      color: params.color,
    };

    await this.writeUserStore(userId, {
      items: [created, ...store.items],
      issuedKeys: [...store.issuedKeys, params.eventKey],
    });

    this.notifyListeners();
    return created;
  }

  async emitNotification(params: {
    userId?: string;
    eventKey: string;
    category: NotificationCategory;
    title: string;
    message: string;
    deepLinkRoute?: string;
    icon: string;
    color: string;
    createdAt?: string;
  }): Promise<NotificationItem | null> {
    return this.runExclusive(() => this.emitNotificationUnlocked(params));
  }

  // --------------------------------------------------------------------------
  // DOMAIN EVENT HELPERS (Called by real assignments, achievements, lessons, sessions)
  // --------------------------------------------------------------------------

  async notifyAssignmentAssigned(assignment: StudentAssignment): Promise<void> {
    if (!assignment.studentId) return;
    const teacherPart = assignment.teacherName ? ` from ${assignment.teacherName}` : '';
    const duePart = assignment.dueDate ? ` Due: ${assignment.dueDate}.` : '';
    await this.emitNotification({
      userId: assignment.studentId,
      eventKey: `assignment_assigned:${assignment.id}`,
      category: 'LEARNING',
      title: `New Assignment: ${assignment.title}`,
      message: `Assigned${teacherPart}.${duePart}`,
      deepLinkRoute: `/(student)/assignments/${assignment.id}`,
      icon: 'document-text-outline',
      color: Colors.purple,
    });
  }

  async notifyAssignmentStatusUpdated(assignment: StudentAssignment): Promise<void> {
    if (!assignment.studentId) return;
    const isVerified = assignment.status === 'COMPLETED' && assignment.adminVerified === true;
    const isReviewed = assignment.status === 'REVIEWED';
    const isRejected = assignment.status === 'REJECTED';

    if (!isVerified && !isReviewed && !isRejected) return;

    const statusLabel = isVerified
      ? 'Approved & Verified'
      : isReviewed
        ? 'Reviewed by Teacher'
        : 'Needs Revision';

    const feedbackPart = assignment.teacherFeedbackNotes
      ? ` Feedback: "${assignment.teacherFeedbackNotes}"`
      : '';

    await this.emitNotification({
      userId: assignment.studentId,
      eventKey: `assignment_status:${assignment.id}:${assignment.status}:${Boolean(assignment.adminVerified)}`,
      category: 'LEARNING',
      title: `Assignment ${statusLabel}: ${assignment.title}`,
      message: `Your submission status is now ${statusLabel.toLowerCase()}.${feedbackPart}`,
      deepLinkRoute: `/(student)/assignments/${assignment.id}`,
      icon: isRejected ? 'alert-circle-outline' : 'checkmark-done-circle-outline',
      color: isRejected ? Colors.orange : Colors.primary,
    });
  }

  async notifyAchievementUnlocked(
    userId: string,
    achievement: Pick<Achievement, 'id' | 'title' | 'description' | 'icon' | 'color'>
  ): Promise<void> {
    if (!userId) return;
    await this.emitNotification({
      userId,
      eventKey: `achievement_unlocked:${achievement.id}`,
      category: 'ACHIEVEMENTS',
      title: `Achievement Unlocked: ${achievement.title}`,
      message: achievement.description,
      deepLinkRoute: '/(student)/progress',
      icon: achievement.icon || 'trophy-outline',
      color: achievement.color || Colors.butterDark,
    });
  }

  async notifyLearningMilestone(params: {
    userId: string;
    milestoneType: 'SUBJECT_LEVEL_CLEARED' | 'LEVEL_UNLOCKED' | 'JOURNEY_COMPLETED';
    subjectId?: SubjectId;
    level: LearningLevel;
  }): Promise<void> {
    const levelLabel = params.level.charAt(0) + params.level.slice(1).toLowerCase();

    if (params.milestoneType === 'JOURNEY_COMPLETED') {
      await this.emitNotification({
        userId: params.userId,
        eventKey: 'milestone_journey_completed',
        category: 'ACHIEVEMENTS',
        title: 'Learning Journey Completed!',
        message: 'You completed Beginner, Intermediate, and Advanced across all four subjects.',
        deepLinkRoute: '/(student)/progress',
        icon: 'trophy',
        color: Colors.primary,
      });
      return;
    }

    if (params.milestoneType === 'LEVEL_UNLOCKED') {
      await this.emitNotification({
        userId: params.userId,
        eventKey: `milestone_level_unlocked:${params.level}`,
        category: 'ACHIEVEMENTS',
        title: `${levelLabel} Level Unlocked!`,
        message: `Great work! You cleared your previous level and unlocked ${levelLabel} lessons.`,
        deepLinkRoute: '/(student)/learn',
        icon: 'ribbon-outline',
        color: Colors.purple,
      });
      return;
    }

    if (params.milestoneType === 'SUBJECT_LEVEL_CLEARED' && params.subjectId) {
      const subName = SUBJECT_NAMES[params.subjectId] || params.subjectId;
      await this.emitNotification({
        userId: params.userId,
        eventKey: `milestone_subject_cleared:${params.subjectId}:${params.level}`,
        category: 'ACHIEVEMENTS',
        title: `${subName} (${levelLabel}) Completed!`,
        message: `You completed every lesson in ${subName} at the ${levelLabel} level.`,
        deepLinkRoute: '/(student)/progress',
        icon: 'star',
        color: Colors.blue,
      });
    }
  }

  async notifySessionConfirmed(session: TeacherSession): Promise<void> {
    if (!session.studentId) return;
    const statusUpper = String(session.status || '').toUpperCase();
    if (statusUpper !== 'UPCOMING' && statusUpper !== 'CONFIRMED') return;

    await this.emitNotification({
      userId: session.studentId,
      eventKey: `session_confirmed:${session.id}`,
      category: 'TEACHERS',
      title: `Confirmed Session with ${session.teacherName}`,
      message: `${session.topic} scheduled for ${session.date}.`,
      deepLinkRoute: `/(student)/sessions/${session.id}`,
      icon: 'videocam-outline',
      color: Colors.blue,
    });
  }

  async notifySessionUpdated(params: {
    session: TeacherSession;
    updateType: 'RESCHEDULED' | 'CANCELLED';
    reason?: string;
  }): Promise<void> {
    const { session, updateType, reason } = params;
    if (!session.studentId) return;

    if (updateType === 'RESCHEDULED') {
      await this.emitNotification({
        userId: session.studentId,
        eventKey: `session_rescheduled:${session.id}:${session.date}`,
        category: 'TEACHERS',
        title: `Session Rescheduled: ${session.teacherName}`,
        message: `Your session "${session.topic}" has moved to ${session.date}.`,
        deepLinkRoute: `/(student)/sessions/${session.id}`,
        icon: 'calendar-outline',
        color: Colors.blue,
      });
    } else {
      await this.emitNotification({
        userId: session.studentId,
        eventKey: `session_cancelled:${session.id}`,
        category: 'TEACHERS',
        title: `Session Cancelled: ${session.teacherName}`,
        message: reason
          ? `Your session on ${session.date} was cancelled (${reason}).`
          : `Your session "${session.topic}" on ${session.date} was cancelled.`,
        deepLinkRoute: '/(student)/teachers?tab=sessions',
        icon: 'close-circle-outline',
        color: Colors.red,
      });
    }
  }

  /**
   * Synchronizes real backend notifications and checks real student assignments/sessions
   * for genuine due reminders and confirmed session interval reminders (24h & 1h before),
   * without duplicating cleared or previously issued events.
   */
  async syncStudentNotifications(userId?: string): Promise<void> {
    const activeUserId = this.resolveStudentId(userId);
    if (!activeUserId) return;

    const session = authService.getCurrentSession();
    if (session?.user?.id === activeUserId && session.user.role !== 'STUDENT') return;

    const tz = this.resolveStudentTimezone();
    const now = new Date();
    const todayKey = getLocalDateKey(now, tz);

    // 1. Optional backend notification feed merge (when FastAPI backend is reachable)
    const apiRes = await request<NotificationItem[]>(
      `/notifications?userId=${encodeURIComponent(activeUserId)}`,
      { method: 'GET', token: session?.token, timeoutMs: 2500 }
    );
    if (!apiRes.error && Array.isArray(apiRes.data)) {
      await this.runExclusive(async () => {
        const store = await this.readUserStore(activeUserId);
        const existingKeys = new Set(store.issuedKeys);
        const added: NotificationItem[] = [];
        const newKeys: string[] = [];

        for (const remote of apiRes.data!) {
          const evKey = remote.eventKey || `remote:${remote.id}`;
          if (existingKeys.has(evKey)) continue;
          existingKeys.add(evKey);
          newKeys.push(evKey);
          added.push({
            ...remote,
            userId: activeUserId,
            eventKey: evKey,
            timestamp: remote.createdAt
              ? formatNotificationTime(remote.createdAt, tz)
              : remote.timestamp,
          });
        }

        if (added.length > 0) {
          await this.writeUserStore(activeUserId, {
            items: [...added, ...store.items],
            issuedKeys: [...store.issuedKeys, ...newKeys],
          });
          this.notifyListeners();
        }
      });
    }

    // 2. Check real persisted assignments for new assignments, status updates, and due reminders
    const rawAssignments = await getItem<StudentAssignment[]>(StorageKeys.ASSIGNMENTS, []);
    const studentAssignments = (Array.isArray(rawAssignments) ? rawAssignments : []).filter(
      (a) => a.studentId === activeUserId
    );

    for (const asg of studentAssignments) {
      if (asg.status === 'ASSIGNED' || asg.status === 'IN_PROGRESS') {
        await this.notifyAssignmentAssigned(asg);

        const dueKey = parseDueDateKey(asg.dueDate, tz);
        if (dueKey) {
          const daysLeft = diffCalendarDays(todayKey, dueKey);
          if (daysLeft === 0 || daysLeft === 1) {
            await this.emitNotification({
              userId: activeUserId,
              eventKey: `assignment_due:${asg.id}:${dueKey}`,
              category: 'LEARNING',
              title: `Assignment Due ${daysLeft === 0 ? 'Today' : 'Tomorrow'}: ${asg.title}`,
              message: `Complete your assignment before ${asg.dueDate}.`,
              deepLinkRoute: `/(student)/assignments/${asg.id}`,
              icon: 'alarm-outline',
              color: Colors.orange,
            });
          }
        }
      } else if (
        asg.status === 'REVIEWED' ||
        asg.status === 'REJECTED' ||
        (asg.status === 'COMPLETED' && asg.adminVerified === true)
      ) {
        await this.notifyAssignmentStatusUpdated(asg);
      }
    }

    // 3. Check real booked sessions for confirmed upcoming 24h / 1h reminders
    const rawSessions = await getItem<TeacherSession[]>(StorageKeys.BOOKED_SESSIONS, []);
    const studentSessions = (Array.isArray(rawSessions) ? rawSessions : []).filter(
      (s) => s.studentId === activeUserId
    );

    for (const sess of studentSessions) {
      const statusUpper = String(sess.status || '').toUpperCase();
      if (statusUpper !== 'UPCOMING' && statusUpper !== 'CONFIRMED') continue;

      const startMs = new Date(sess.rawDate).getTime();
      if (Number.isNaN(startMs)) continue;
      const msUntil = startMs - now.getTime();
      if (msUntil <= 0) continue;

      if (msUntil <= 60 * 60 * 1000) {
        await this.emitNotification({
          userId: activeUserId,
          eventKey: `session_reminder_1h:${sess.id}`,
          category: 'TEACHERS',
          title: `Session Starting Soon: ${sess.teacherName}`,
          message: `Your ${sess.topic} session begins within 1 hour (${sess.date}).`,
          deepLinkRoute: `/(student)/sessions/${sess.id}`,
          icon: 'videocam',
          color: Colors.blue,
        });
      } else if (msUntil <= 24 * 60 * 60 * 1000) {
        await this.emitNotification({
          userId: activeUserId,
          eventKey: `session_reminder_24h:${sess.id}`,
          category: 'TEACHERS',
          title: `Upcoming Session Reminder: ${sess.teacherName}`,
          message: `${sess.topic} is scheduled for ${sess.date}.`,
          deepLinkRoute: `/(student)/sessions/${sess.id}`,
          icon: 'calendar-outline',
          color: Colors.blue,
        });
      }
    }
  }

  // --------------------------------------------------------------------------
  // PANEL QUERIES & READ / CLEAR STATE PERSISTENCE
  // --------------------------------------------------------------------------

  async getNotifications(
    category: NotificationCategory = 'ALL',
    userId?: string
  ): Promise<NotificationItem[]> {
    return this.runExclusive(async () => {
      const activeUserId = this.resolveStudentId(userId);
      if (!activeUserId) return [];

      const store = await this.readUserStore(activeUserId);
      const tz = this.resolveStudentTimezone();
      const sorted = store.items
        .slice()
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .map((n) => ({
          ...n,
          timestamp: n.createdAt ? formatNotificationTime(n.createdAt, tz) : n.timestamp,
        }));

      if (category === 'ALL') return sorted;
      return sorted.filter((n) => n.category === category);
    });
  }

  async markAsRead(id: string, userId?: string): Promise<void> {
    await this.runExclusive(async () => {
      const activeUserId = this.resolveStudentId(userId);
      if (!activeUserId) return;

      const store = await this.readUserStore(activeUserId);
      const nextItems = store.items.map((n) => (n.id === id ? { ...n, read: true } : n));
      await this.writeUserStore(activeUserId, {
        ...store,
        items: nextItems,
      });

      const token = authService.getCurrentSession()?.token;
      void request(`/notifications/${encodeURIComponent(id)}/read`, {
        method: 'PATCH',
        token,
        timeoutMs: 2500,
      }).catch(() => {});

      this.notifyListeners();
    });
  }

  async markAllAsRead(userId?: string): Promise<void> {
    await this.runExclusive(async () => {
      const activeUserId = this.resolveStudentId(userId);
      if (!activeUserId) return;

      const store = await this.readUserStore(activeUserId);
      const nextItems = store.items.map((n) => ({ ...n, read: true }));
      await this.writeUserStore(activeUserId, {
        ...store,
        items: nextItems,
      });

      const token = authService.getCurrentSession()?.token;
      void request('/notifications/mark-all-read', {
        method: 'POST',
        body: { userId: activeUserId },
        token,
        timeoutMs: 2500,
      }).catch(() => {});

      this.notifyListeners();
    });
  }

  async clearNotification(id: string, userId?: string): Promise<void> {
    await this.runExclusive(async () => {
      const activeUserId = this.resolveStudentId(userId);
      if (!activeUserId) return;

      const store = await this.readUserStore(activeUserId);
      const nextItems = store.items.filter((n) => n.id !== id);
      await this.writeUserStore(activeUserId, {
        ...store,
        items: nextItems,
      });

      const token = authService.getCurrentSession()?.token;
      void request(`/notifications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        token,
        timeoutMs: 2500,
      }).catch(() => {});

      this.notifyListeners();
    });
  }

  async getUnreadCount(userId?: string): Promise<number> {
    const list = await this.getNotifications('ALL', userId);
    return list.filter((n) => !n.read).length;
  }
}

export const notificationService = new NotificationService();
