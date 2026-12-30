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
import { PullPayloads, syncEngine } from '../sync/syncEngine';
import { authService, DEFAULT_STUDENT_TIMEZONE } from '../auth/authService';
import {
  compareDayAndTime,
  diffCalendarDays,
  extractDayAndTime,
  formatDisplayDayTime,
  formatIsoWithOffset,
  getLocalDateKey,
  getLocalTimeKey,
  resolveTimezone,
  toIsoWithOffsetFromDayTime,
} from '../../utils/dateTime';

const NOTIFICATION_UPLOAD_REPAIR_FLAG_KEY = '@lumina_notif_upload_repair_v1';

export type NotificationEventKind =
  | 'ACHIEVEMENT_UNLOCKED'
  | 'LEVEL_UP'
  | 'LEARNING_MILESTONE'
  | 'ASSIGNMENT_ASSIGNED'
  | 'ASSIGNMENT_DUE'
  | 'ASSIGNMENT_STATUS'
  | 'SESSION_CONFIRMED'
  | 'SESSION_REMINDER'
  | 'SESSION_UPDATE'
  | 'STREAK_NOTICE'
  | 'MESSAGE'
  | 'SYSTEM';

export interface CreateNotificationInput {
  userId?: string;
  eventKey: string;
  eventKind?: NotificationEventKind;
  category: NotificationCategory;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  deepLinkRoute?: string;
  icon: string;
  color: string;
  createdAt?: string;
}

interface StoredNotificationItem extends NotificationItem {
  readAt?: string;
  eventKind?: NotificationEventKind;
}

interface StudentNotificationStore {
  items: StoredNotificationItem[];
  issuedKeys: string[];
}

type NotificationsByUserMap = Record<string, StudentNotificationStore>;

export type BackendNotificationType =
  | 'SYSTEM'
  | 'ASSIGNMENT'
  | 'SESSION'
  | 'ACHIEVEMENT'
  | 'XP'
  | 'MESSAGE';

interface BackendNotificationDto {
  id: string;
  userId: string;
  type: BackendNotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown> | null;
  eventKey?: string | null;
  read?: boolean;
  readAt?: string | null;
  readDay?: string | null;
  readTime?: string | null;
  day?: string | null;
  time?: string | null;
  createdAt?: string;
}

interface CreateNotificationDto {
  type: BackendNotificationType;
  title: string;
  body: string;
  eventKey: string;
  data?: Record<string, unknown>;
}

export interface NotificationActionResult {
  success: boolean;
  error?: string;
}

const NOTIFICATION_EVENT_KIND_TO_BACKEND: Record<
  NotificationEventKind,
  BackendNotificationType
> = {
  ACHIEVEMENT_UNLOCKED: 'ACHIEVEMENT',
  LEVEL_UP: 'ACHIEVEMENT',
  LEARNING_MILESTONE: 'ACHIEVEMENT',
  ASSIGNMENT_ASSIGNED: 'ASSIGNMENT',
  ASSIGNMENT_DUE: 'ASSIGNMENT',
  ASSIGNMENT_STATUS: 'ASSIGNMENT',
  SESSION_CONFIRMED: 'SESSION',
  SESSION_REMINDER: 'SESSION',
  SESSION_UPDATE: 'SESSION',
  STREAK_NOTICE: 'XP',
  MESSAGE: 'MESSAGE',
  SYSTEM: 'SYSTEM',
};

const CATEGORY_TO_BACKEND_TYPE: Record<
  Exclude<NotificationCategory, 'ALL'>,
  BackendNotificationType
> = {
  LEARNING: 'ASSIGNMENT',
  TEACHERS: 'SESSION',
  ACHIEVEMENTS: 'ACHIEVEMENT',
  ACCOUNT: 'SYSTEM',
};

const BACKEND_TYPE_TO_CATEGORY: Record<
  BackendNotificationType,
  Exclude<NotificationCategory, 'ALL'>
> = {
  ASSIGNMENT: 'LEARNING',
  SESSION: 'TEACHERS',
  MESSAGE: 'TEACHERS',
  ACHIEVEMENT: 'ACHIEVEMENTS',
  XP: 'ACHIEVEMENTS',
  SYSTEM: 'ACCOUNT',
};

const BACKEND_TYPE_DEFAULT_META: Record<
  BackendNotificationType,
  { icon: string; color: string }
> = {
  ASSIGNMENT: { icon: 'document-text-outline', color: Colors.purple },
  SESSION: { icon: 'calendar-outline', color: Colors.blue },
  MESSAGE: { icon: 'chatbubble-ellipses-outline', color: Colors.blue },
  ACHIEVEMENT: { icon: 'trophy-outline', color: Colors.butterDark },
  XP: { icon: 'sparkles-outline', color: Colors.primary },
  SYSTEM: { icon: 'notifications-outline', color: Colors.ink },
};

function mapNotificationTypeToCategory(
  type: BackendNotificationType,
  data?: Record<string, unknown> | null
): Exclude<NotificationCategory, 'ALL'> {
  const rawCat = data?.category;
  if (
    rawCat === 'LEARNING' ||
    rawCat === 'TEACHERS' ||
    rawCat === 'ACHIEVEMENTS' ||
    rawCat === 'ACCOUNT'
  ) {
    return rawCat;
  }
  return BACKEND_TYPE_TO_CATEGORY[type] || 'ACCOUNT';
}

function mapToBackendNotificationType(
  category: NotificationCategory,
  eventKind?: NotificationEventKind
): BackendNotificationType {
  if (eventKind && NOTIFICATION_EVENT_KIND_TO_BACKEND[eventKind]) {
    return NOTIFICATION_EVENT_KIND_TO_BACKEND[eventKind];
  }
  if (category === 'ALL') return 'SYSTEM';
  return CATEGORY_TO_BACKEND_TYPE[category] || 'SYSTEM';
}

function mapCategoryToBackendType(
  category: NotificationCategory,
  eventKind?: NotificationEventKind
): BackendNotificationType {
  return mapToBackendNotificationType(category, eventKind);
}

function mapBackendNotificationToItem(
  remote: BackendNotificationDto,
  userId: string,
  tz: string
): StoredNotificationItem {
  const data =
    remote.data && typeof remote.data === 'object' && !Array.isArray(remote.data)
      ? remote.data
      : null;
  const fallbackMeta = BACKEND_TYPE_DEFAULT_META[remote.type] || BACKEND_TYPE_DEFAULT_META.SYSTEM;
  const dataEventKey = typeof data?.eventKey === 'string' ? data.eventKey : undefined;
  const eventKey =
    (typeof remote.eventKey === 'string' && remote.eventKey) ||
    dataEventKey ||
    `remote:${remote.id}`;

  const createdParts = extractDayAndTime(
    { day: remote.day, time: remote.time, iso: remote.createdAt },
    tz
  );
  const resolvedCreatedIso = toIsoWithOffsetFromDayTime(
    createdParts.day,
    createdParts.time,
    remote.createdAt,
    tz
  );

  const isRead = Boolean(remote.read || remote.readAt || remote.readDay);
  const readParts = isRead
    ? extractDayAndTime(
        {
          day: remote.readDay || remote.day,
          time: remote.readTime || remote.time,
          iso: remote.readAt || resolvedCreatedIso,
        },
        tz
      )
    : { day: '', time: '' };
  const resolvedReadIso = isRead
    ? toIsoWithOffsetFromDayTime(readParts.day, readParts.time, remote.readAt, tz)
    : undefined;

  return {
    id: remote.id,
    userId,
    eventKey,
    category: mapNotificationTypeToCategory(remote.type, data),
    title: remote.title,
    message: remote.body,
    timestamp: formatNotificationTime(resolvedCreatedIso, tz, createdParts.day, createdParts.time),
    createdAt: resolvedCreatedIso,
    day: createdParts.day || undefined,
    time: createdParts.time || undefined,
    read: isRead,
    readAt: resolvedReadIso,
    readDay: readParts.day || undefined,
    readTime: readParts.time || undefined,
    deepLinkRoute: typeof data?.deepLinkRoute === 'string' ? data.deepLinkRoute : undefined,
    icon: typeof data?.icon === 'string' ? data.icon : fallbackMeta.icon,
    color: typeof data?.color === 'string' ? data.color : fallbackMeta.color,
  };
}

function toCreateNotificationDto(
  item: StoredNotificationItem,
  extraData?: Record<string, unknown>
): CreateNotificationDto {
  const evKey = (item.eventKey || `local:${item.id}`).slice(0, 160);
  return {
    type: mapCategoryToBackendType(item.category, item.eventKind),
    title: item.title.slice(0, 200),
    body: item.message.slice(0, 2000),
    eventKey: evKey,
    data: {
      ...(extraData || {}),
      category: item.category,
      ...(item.eventKind ? { eventKind: item.eventKind } : {}),
      ...(item.deepLinkRoute ? { deepLinkRoute: item.deepLinkRoute } : {}),
      icon: item.icon,
      color: item.color,
    },
  };
}

const SUBJECT_NAMES: Record<SubjectId, string> = {
  math: 'Mathematics',
  english: 'English',
  general: 'General Knowledge',
  lifeskills: 'Life Skills',
};

function formatNotificationTime(
  isoDate?: string,
  timezone?: string,
  day?: string,
  time?: string
): string {
  return formatDisplayDayTime({ day, time, iso: isoDate }, timezone);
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
    const tz = this.resolveStudentTimezone();
    await setItem(StorageKeys.NOTIFICATIONS, {
      ...all,
      [userId]: {
        items: store.items
          .slice()
          .sort((a, b) =>
            compareDayAndTime(
              { day: b.day, time: b.time, iso: b.createdAt },
              { day: a.day, time: a.time, iso: a.createdAt },
              tz
            )
          )
          .slice(0, 100),
        issuedKeys: Array.from(new Set(store.issuedKeys)).slice(-400),
      },
    });
  }

  private async emitNotificationUnlocked(
    params: CreateNotificationInput
  ): Promise<StoredNotificationItem | null> {
    const userId = this.resolveStudentId(params.userId);
    if (!userId || !params.eventKey) return null;

    const session = authService.getCurrentSession();
    const authUserId = session?.user?.id;
    // Never create local/remote notifications for another user or from non-student sessions
    if (authUserId && userId !== authUserId) {
      return null;
    }
    if (session?.user && session.user.role !== 'STUDENT') {
      return null;
    }

    const store = await this.readUserStore(userId);
    if (
      store.issuedKeys.includes(params.eventKey) ||
      store.items.some((n) => n.eventKey === params.eventKey)
    ) {
      return null;
    }

    const tz = this.resolveStudentTimezone();
    const now = params.createdAt ? new Date(params.createdAt) : new Date();
    const createdAt = formatIsoWithOffset(Number.isNaN(now.getTime()) ? new Date() : now, tz);
    const createdDay = getLocalDateKey(Number.isNaN(now.getTime()) ? new Date() : now, tz);
    const createdTime = getLocalTimeKey(Number.isNaN(now.getTime()) ? new Date() : now, tz);

    const created: StoredNotificationItem = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId,
      eventKey: params.eventKey,
      eventKind: params.eventKind,
      category: params.category,
      title: params.title,
      message: params.message,
      timestamp: formatNotificationTime(createdAt, tz, createdDay, createdTime),
      createdAt,
      day: createdDay,
      time: createdTime,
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

  /**
   * Single canonical entry point for all student-side notifications.
   * Persists locally for the authenticated student and enqueues NOTIFICATION_CREATE
   * so every notification is stored in the backend database.
   */
  async create(params: CreateNotificationInput): Promise<NotificationItem | null> {
    const created = await this.runExclusive(() => this.emitNotificationUnlocked(params));
    if (created && created.userId) {
      const eventKey = created.eventKey || `local:${created.id}`;
      const dto = toCreateNotificationDto(created, params.data);
      await syncEngine.enqueueAndSchedule(created.userId, {
        type: 'NOTIFICATION_CREATE',
        idempotencyKey: eventKey,
        payload: {
          ...(dto as unknown as Record<string, unknown>),
          ...(created.createdAt ? { createdAt: created.createdAt } : {}),
        },
        clientTime:
          created.createdAt || formatIsoWithOffset(new Date(), this.resolveStudentTimezone()),
      });
    }
    return created;
  }

  async emitNotification(params: CreateNotificationInput): Promise<NotificationItem | null> {
    return this.create(params);
  }

  // --------------------------------------------------------------------------
  // DOMAIN EVENT HELPERS (Called by real assignments, achievements, lessons, sessions)
  // --------------------------------------------------------------------------

  async notifyAssignmentAssigned(assignment: StudentAssignment): Promise<void> {
    if (!assignment.studentId) return;
    // Teacher-assigned backend records generate server notifications directly
    if (!assignment.id.startsWith('asg_')) return;
    const teacherPart = assignment.teacherName ? ` from ${assignment.teacherName}` : '';
    const duePart = assignment.dueDate ? ` Due: ${assignment.dueDate}.` : '';
    await this.create({
      userId: assignment.studentId,
      eventKey: `assignment_assigned:${assignment.id}`,
      eventKind: 'ASSIGNMENT_ASSIGNED',
      category: 'LEARNING',
      title: `New Assignment: ${assignment.title}`,
      message: `Assigned${teacherPart}.${duePart}`,
      data: { assignmentId: assignment.id },
      deepLinkRoute: `/(student)/assignments/${assignment.id}`,
      icon: 'document-text-outline',
      color: Colors.purple,
    });
  }

  async notifyAssignmentStatusUpdated(assignment: StudentAssignment): Promise<void> {
    if (!assignment.studentId) return;
    if (!assignment.id.startsWith('asg_')) return;
    const isVerified =
      assignment.status === 'VERIFIED' ||
      (assignment.status === 'COMPLETED' && assignment.adminVerified === true);
    const isReviewed = assignment.status === 'REVIEWED';
    const isRejected = assignment.status === 'REJECTED';

    if (!isVerified && !isReviewed && !isRejected) return;

    const statusLabel = isVerified
      ? 'Approved & Verified'
      : isReviewed
        ? 'Reviewed by Teacher'
        : 'Needs Revision';

    const feedbackPart =
      assignment.feedback || assignment.teacherFeedbackNotes
        ? ` Feedback: "${assignment.feedback || assignment.teacherFeedbackNotes}"`
        : '';

    await this.create({
      userId: assignment.studentId,
      eventKey: `assignment_status:${assignment.id}:${assignment.status}:${Boolean(assignment.adminVerified)}`,
      eventKind: 'ASSIGNMENT_STATUS',
      category: 'LEARNING',
      title: `Assignment ${statusLabel}: ${assignment.title}`,
      message: `Your submission status is now ${statusLabel.toLowerCase()}.${feedbackPart}`,
      data: { assignmentId: assignment.id, status: assignment.status },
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
    await this.create({
      userId,
      eventKey: `achievement_unlocked:${achievement.id}`,
      eventKind: 'ACHIEVEMENT_UNLOCKED',
      category: 'ACHIEVEMENTS',
      title: `Achievement Unlocked: ${achievement.title}`,
      message: achievement.description,
      data: { achievementId: achievement.id },
      deepLinkRoute: '/(student)/progress',
      icon: achievement.icon || 'trophy-outline',
      color: achievement.color || Colors.butterDark,
    });
  }

  async notifyStreakNotice(params: {
    userId: string;
    days: number;
    xpAwarded?: number;
  }): Promise<void> {
    if (!params.userId || params.days <= 0) return;
    const bonusText = params.xpAwarded ? ` You earned +${params.xpAwarded} bonus XP!` : '';
    await this.create({
      userId: params.userId,
      eventKey: `streak_notice:${params.days}`,
      eventKind: 'STREAK_NOTICE',
      category: 'ACHIEVEMENTS',
      title: `${params.days}-Day Learning Streak!`,
      message: `Awesome consistency! You have kept your learning streak going for ${params.days} days.${bonusText}`,
      data: { streakDays: params.days, ...(params.xpAwarded ? { xpAwarded: params.xpAwarded } : {}) },
      deepLinkRoute: '/(student)/progress',
      icon: 'flame-outline',
      color: Colors.orange,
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
      await this.create({
        userId: params.userId,
        eventKey: 'milestone_journey_completed',
        eventKind: 'LEARNING_MILESTONE',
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
      await this.create({
        userId: params.userId,
        eventKey: `milestone_level_unlocked:${params.level}`,
        eventKind: 'LEVEL_UP',
        category: 'ACHIEVEMENTS',
        title: `${levelLabel} Level Unlocked!`,
        message: `Great work! You cleared your previous level and unlocked ${levelLabel} lessons.`,
        data: { level: params.level },
        deepLinkRoute: '/(student)/learn',
        icon: 'ribbon-outline',
        color: Colors.purple,
      });
      return;
    }

    if (params.milestoneType === 'SUBJECT_LEVEL_CLEARED' && params.subjectId) {
      const subName = SUBJECT_NAMES[params.subjectId] || params.subjectId;
      await this.create({
        userId: params.userId,
        eventKey: `milestone_subject_cleared:${params.subjectId}:${params.level}`,
        eventKind: 'LEARNING_MILESTONE',
        category: 'ACHIEVEMENTS',
        title: `${subName} (${levelLabel}) Completed!`,
        message: `You completed every lesson in ${subName} at the ${levelLabel} level.`,
        data: { subjectId: params.subjectId, level: params.level },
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

    await this.create({
      userId: session.studentId,
      eventKey: `session_confirmed:${session.id}`,
      eventKind: 'SESSION_CONFIRMED',
      category: 'TEACHERS',
      title: `Confirmed Session with ${session.teacherName}`,
      message: `${session.topic} scheduled for ${session.date}.`,
      data: { sessionId: session.id },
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
      await this.create({
        userId: session.studentId,
        eventKey: `session_rescheduled:${session.id}:${session.date}`,
        eventKind: 'SESSION_UPDATE',
        category: 'TEACHERS',
        title: `Session Rescheduled: ${session.teacherName}`,
        message: `Your session "${session.topic}" has moved to ${session.date}.`,
        data: { sessionId: session.id, updateType },
        deepLinkRoute: `/(student)/sessions/${session.id}`,
        icon: 'calendar-outline',
        color: Colors.blue,
      });
    } else {
      await this.create({
        userId: session.studentId,
        eventKey: `session_cancelled:${session.id}`,
        eventKind: 'SESSION_UPDATE',
        category: 'TEACHERS',
        title: `Session Cancelled: ${session.teacherName}`,
        message: reason
          ? `Your session on ${session.date} was cancelled (${reason}).`
          : `Your session "${session.topic}" on ${session.date} was cancelled.`,
        data: { sessionId: session.id, updateType },
        deepLinkRoute: '/(student)/teachers?tab=sessions',
        icon: 'close-circle-outline',
        color: Colors.red,
      });
    }
  }

  async mergeFromBackend(payload: PullPayloads): Promise<void> {
    const activeUserId = payload.userId;
    if (!activeUserId) return;

    const collected = (payload.notifications || null) as BackendNotificationDto[] | null;
    if (!collected) return;

    const pendingDeletesByKey = new Set<string>();
    const pendingDeletesById = new Set<string>();
    const pendingReadByKey = new Map<string, string>();
    const pendingReadById = new Map<string, string>();
    let latestMarkAllReadAt: string | null = null;

    for (const op of payload.pendingOutbox) {
      if (op.type === 'NOTIFICATION_DELETE') {
        const id = op.payload?.id;
        const evKey = op.payload?.eventKey;
        if (typeof id === 'string') pendingDeletesById.add(id);
        if (typeof evKey === 'string') pendingDeletesByKey.add(evKey);
      } else if (op.type === 'NOTIFICATION_MARK_READ') {
        const id = op.payload?.id;
        const evKey = op.payload?.eventKey;
        const readAt = typeof op.payload?.readAt === 'string' ? op.payload.readAt : op.clientTime;
        if (typeof id === 'string') pendingReadById.set(id, readAt);
        if (typeof evKey === 'string') pendingReadByKey.set(evKey, readAt);
      } else if (op.type === 'NOTIFICATION_MARK_ALL_READ') {
        const readAt = typeof op.payload?.readAt === 'string' ? op.payload.readAt : op.clientTime;
        if (!latestMarkAllReadAt || readAt > latestMarkAllReadAt) {
          latestMarkAllReadAt = readAt;
        }
      }
    }

    const tz = this.resolveStudentTimezone();
    await this.runExclusive(async () => {
      const store = await this.readUserStore(activeUserId);
      const issuedSet = new Set(store.issuedKeys);
      const byEventKey = new Map<string, StoredNotificationItem>();

      for (const localItem of store.items) {
        const key = localItem.eventKey || `local:${localItem.id}`;
        if (pendingDeletesByKey.has(key) || pendingDeletesById.has(localItem.id)) {
          continue;
        }
        byEventKey.set(key, { ...localItem, eventKey: key });
      }

      for (const remote of collected) {
        const mapped = mapBackendNotificationToItem(remote, activeUserId, tz);
        const key = mapped.eventKey || `remote:${mapped.id}`;
        if (pendingDeletesByKey.has(key) || pendingDeletesById.has(mapped.id)) {
          issuedSet.add(key);
          continue;
        }

        const existing = byEventKey.get(key);
        const pendingReadStr =
          pendingReadByKey.get(key) ||
          pendingReadById.get(mapped.id) ||
          (latestMarkAllReadAt && mapped.createdAt && mapped.createdAt <= latestMarkAllReadAt
            ? latestMarkAllReadAt
            : undefined);
        const pendingReadCandidate = pendingReadStr
          ? extractDayAndTime({ iso: pendingReadStr }, tz)
          : null;

        const serverReadCandidate = mapped.read
          ? {
              day: mapped.readDay || mapped.day,
              time: mapped.readTime || mapped.time,
              iso: mapped.readAt || mapped.createdAt,
            }
          : null;

        // Server wins for read state whenever there is no pending local read/mark-all-read op
        let mergedRead = Boolean(pendingReadCandidate || mapped.read);
        let mergedReadAt: string | undefined;
        let mergedReadDay: string | undefined;
        let mergedReadTime: string | undefined;

        if (pendingReadCandidate) {
          const winner =
            serverReadCandidate &&
            compareDayAndTime(serverReadCandidate, pendingReadCandidate, tz) > 0
              ? serverReadCandidate
              : pendingReadCandidate;
          const parts = extractDayAndTime(winner, tz);
          mergedReadDay = parts.day || undefined;
          mergedReadTime = parts.time || undefined;
          mergedReadAt = toIsoWithOffsetFromDayTime(
            mergedReadDay,
            mergedReadTime,
            'iso' in winner ? winner.iso : pendingReadStr,
            tz
          );
          mergedRead = true;
        } else if (serverReadCandidate) {
          mergedRead = true;
          mergedReadDay = mapped.readDay;
          mergedReadTime = mapped.readTime;
          mergedReadAt = mapped.readAt;
        } else {
          mergedRead = false;
        }

        byEventKey.set(key, {
          ...(existing || mapped),
          id: mapped.id,
          userId: activeUserId,
          eventKey: key,
          category: mapped.category,
          title: mapped.title,
          message: mapped.message,
          timestamp: mapped.timestamp,
          createdAt: mapped.createdAt,
          day: mapped.day,
          time: mapped.time,
          read: mergedRead,
          readAt: mergedReadAt,
          readDay: mergedReadDay,
          readTime: mergedReadTime,
          deepLinkRoute: mapped.deepLinkRoute || existing?.deepLinkRoute,
          icon: mapped.icon || existing?.icon || 'notifications-outline',
          color: mapped.color || existing?.color || Colors.ink,
        });

        issuedSet.add(key);
      }

      await this.writeUserStore(activeUserId, {
        items: Array.from(byEventKey.values()),
        issuedKeys: Array.from(issuedSet),
      });
      this.notifyListeners();
    });

    // One-time repair: upload any existing local student notifications not yet on server
    const repairFlags = await getItem<Record<string, boolean>>(
      NOTIFICATION_UPLOAD_REPAIR_FLAG_KEY,
      {}
    );
    if (!repairFlags?.[activeUserId]) {
      await setItem(NOTIFICATION_UPLOAD_REPAIR_FLAG_KEY, {
        ...(repairFlags && typeof repairFlags === 'object' ? repairFlags : {}),
        [activeUserId]: true,
      });

      const serverKeys = new Set<string>(
        collected.map((remote) => {
          const data =
            remote.data && typeof remote.data === 'object' && !Array.isArray(remote.data)
              ? remote.data
              : null;
          return (
            (typeof remote.eventKey === 'string' && remote.eventKey) ||
            (typeof data?.eventKey === 'string' && data.eventKey) ||
            `remote:${remote.id}`
          );
        })
      );
      const queuedCreateKeys = new Set<string>();
      for (const op of payload.pendingOutbox) {
        if (op.type === 'NOTIFICATION_CREATE') {
          const k =
            (typeof op.payload?.eventKey === 'string' && op.payload.eventKey) ||
            op.idempotencyKey;
          if (k) queuedCreateKeys.add(k);
        }
      }

      const authUser = authService.getCurrentUser();
      if (!authUser?.id || authUser.id === activeUserId) {
        const currentStore = await this.readUserStore(activeUserId);
        for (const item of currentStore.items) {
          const evKey = item.eventKey || `local:${item.id}`;
          if (
            evKey.startsWith('remote:') ||
            serverKeys.has(evKey) ||
            queuedCreateKeys.has(evKey) ||
            pendingDeletesByKey.has(evKey) ||
            pendingDeletesById.has(item.id)
          ) {
            continue;
          }
          const dto = toCreateNotificationDto({ ...item, eventKey: evKey });
          await syncEngine.enqueueAndSchedule(activeUserId, {
            type: 'NOTIFICATION_CREATE',
            idempotencyKey: evKey,
            payload: {
              ...(dto as unknown as Record<string, unknown>),
              ...(item.createdAt ? { createdAt: item.createdAt } : {}),
            },
            clientTime: item.createdAt || formatIsoWithOffset(new Date(), tz),
          });
        }
      }
    }
  }

  /**
   * Checks real student assignments and sessions for genuine due reminders and confirmed
   * session interval reminders (24h & 1h before) locally without blocking on network.
   */
  async syncStudentNotifications(
    userId?: string
  ): Promise<NotificationActionResult> {
    const activeUserId = this.resolveStudentId(userId);
    if (!activeUserId) return { success: true };

    const session = authService.getCurrentSession();
    if (session?.user?.id === activeUserId && session.user.role !== 'STUDENT') {
      return { success: true };
    }

    const tz = this.resolveStudentTimezone();
    const now = new Date();
    const todayKey = getLocalDateKey(now, tz);

    // Check real persisted assignments for new assignments, status updates, and due reminders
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
            await this.create({
              userId: activeUserId,
              eventKey: `assignment_due:${asg.id}:${dueKey}`,
              eventKind: 'ASSIGNMENT_DUE',
              category: 'LEARNING',
              title: `Assignment Due ${daysLeft === 0 ? 'Today' : 'Tomorrow'}: ${asg.title}`,
              message: `Complete your assignment before ${asg.dueDate}.`,
              data: { assignmentId: asg.id, dueKey },
              deepLinkRoute: `/(student)/assignments/${asg.id}`,
              icon: 'alarm-outline',
              color: Colors.orange,
            });
          }
        }
      } else if (
        asg.status === 'REVIEWED' ||
        asg.status === 'REJECTED' ||
        asg.status === 'VERIFIED' ||
        (asg.status === 'COMPLETED' && asg.adminVerified === true)
      ) {
        await this.notifyAssignmentStatusUpdated(asg);
      }
    }

    // Check real booked sessions for confirmed upcoming 24h / 1h reminders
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
        await this.create({
          userId: activeUserId,
          eventKey: `session_reminder_1h:${sess.id}`,
          eventKind: 'SESSION_REMINDER',
          category: 'TEACHERS',
          title: `Session Starting Soon: ${sess.teacherName}`,
          message: `Your ${sess.topic} session begins within 1 hour (${sess.date}).`,
          data: { sessionId: sess.id, interval: '1h' },
          deepLinkRoute: `/(student)/sessions/${sess.id}`,
          icon: 'videocam',
          color: Colors.blue,
        });
      } else if (msUntil <= 24 * 60 * 60 * 1000) {
        await this.create({
          userId: activeUserId,
          eventKey: `session_reminder_24h:${sess.id}`,
          eventKind: 'SESSION_REMINDER',
          category: 'TEACHERS',
          title: `Upcoming Session Reminder: ${sess.teacherName}`,
          message: `${sess.topic} is scheduled for ${sess.date}.`,
          data: { sessionId: sess.id, interval: '24h' },
          deepLinkRoute: `/(student)/sessions/${sess.id}`,
          icon: 'calendar-outline',
          color: Colors.blue,
        });
      }
    }

    return { success: true };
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
        .sort((a, b) =>
          compareDayAndTime(
            { day: b.day, time: b.time, iso: b.createdAt },
            { day: a.day, time: a.time, iso: a.createdAt },
            tz
          )
        )
        .map((n) => ({
          ...n,
          timestamp: formatNotificationTime(n.createdAt, tz, n.day, n.time),
        }));

      if (category === 'ALL') return sorted;
      return sorted.filter((n) => n.category === category);
    });
  }

  async markAsRead(id: string, userId?: string): Promise<NotificationActionResult> {
    const activeUserId = this.resolveStudentId(userId);
    if (!activeUserId) return { success: false, error: 'You must be signed in.' };

    const tz = this.resolveStudentTimezone();
    const now = new Date();
    const nowIso = formatIsoWithOffset(now, tz);
    const nowDay = getLocalDateKey(now, tz);
    const nowTime = getLocalTimeKey(now, tz);

    const target = await this.runExclusive(async () => {
      const store = await this.readUserStore(activeUserId);
      const found = store.items.find((n) => n.id === id) || null;
      if (!found) return null;

      if (!found.read) {
        const nextItems = store.items.map((n) =>
          n.id === id
            ? { ...n, read: true, readAt: nowIso, readDay: nowDay, readTime: nowTime }
            : n
        );
        await this.writeUserStore(activeUserId, { ...store, items: nextItems });
        this.notifyListeners();
      }
      return found;
    });

    if (!target) {
      return { success: false, error: 'Notification not found.' };
    }
    if (target.read) {
      return { success: true };
    }

    const evKey = target.eventKey || `local:${target.id}`;
    await syncEngine.enqueueAndSchedule(activeUserId, {
      type: 'NOTIFICATION_MARK_READ',
      idempotencyKey: `read:${evKey}`,
      payload: {
        id: target.id,
        eventKey: evKey,
        readAt: nowIso,
      },
      clientTime: nowIso,
    });

    return { success: true };
  }

  async markAllAsRead(userId?: string): Promise<NotificationActionResult> {
    const activeUserId = this.resolveStudentId(userId);
    if (!activeUserId) return { success: false, error: 'You must be signed in.' };

    const tz = this.resolveStudentTimezone();
    const now = new Date();
    const nowIso = formatIsoWithOffset(now, tz);
    const nowDay = getLocalDateKey(now, tz);
    const nowTime = getLocalTimeKey(now, tz);

    const hadUnread = await this.runExclusive(async () => {
      const store = await this.readUserStore(activeUserId);
      const anyUnread = store.items.some((n) => !n.read);
      if (!anyUnread) return false;
      const nextItems = store.items.map((n) =>
        n.read ? n : { ...n, read: true, readAt: nowIso, readDay: nowDay, readTime: nowTime }
      );
      await this.writeUserStore(activeUserId, { ...store, items: nextItems });
      this.notifyListeners();
      return true;
    });

    if (hadUnread) {
      await syncEngine.enqueueAndSchedule(activeUserId, {
        type: 'NOTIFICATION_MARK_ALL_READ',
        idempotencyKey: 'mark_all_read',
        payload: { readAt: nowIso },
        clientTime: nowIso,
      });
    }

    return { success: true };
  }

  async clearNotification(id: string, userId?: string): Promise<NotificationActionResult> {
    const activeUserId = this.resolveStudentId(userId);
    if (!activeUserId) return { success: false, error: 'You must be signed in.' };

    const removed = await this.runExclusive(async () => {
      const store = await this.readUserStore(activeUserId);
      const found = store.items.find((n) => n.id === id) || null;
      if (!found) return null;

      const nextItems = store.items.filter((n) => n.id !== id);
      await this.writeUserStore(activeUserId, {
        ...store,
        items: nextItems,
      });
      this.notifyListeners();
      return found;
    });

    if (!removed) {
      return { success: false, error: 'Notification not found.' };
    }

    const evKey = removed.eventKey || `local:${removed.id}`;
    await syncEngine.enqueueAndSchedule(activeUserId, {
      type: 'NOTIFICATION_DELETE',
      idempotencyKey: `del:${evKey}`,
      payload: {
        id: removed.id,
        eventKey: evKey,
      },
      clientTime: new Date().toISOString(),
    });

    return { success: true };
  }

  async getUnreadCount(userId?: string): Promise<number> {
    const activeUserId = this.resolveStudentId(userId);
    if (!activeUserId) return 0;

    const store = await this.readUserStore(activeUserId);
    return store.items.filter((n) => !n.read).length;
  }
}

export const notificationService = new NotificationService();

syncEngine.registerMergeAdapter('notifications', async (payload) => {
  await notificationService.mergeFromBackend(payload);
});
