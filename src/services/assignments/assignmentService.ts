// ============================================================================
// LUMINA ASSIGNMENT SERVICE
// Teacher creation is online-only; student listing & submission support
// offline submission via the sync outbox (`assignment_submit`).
// ============================================================================

import { AssignmentStatus, StudentAssignment } from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { isDeviceOnline, request } from '../../lib/apiClient';
import { authService } from '../auth/authService';
import { xpService, XP_REWARD_RULES } from '../rewards/xpService';
import { achievementService } from '../achievements/achievementService';
import {
  fromBackendLearningLevel,
  fromBackendSubject,
} from '../../utils/learningMappings';
import {
  DEFAULT_APP_TIMEZONE,
  formatCalendarDayLabel,
  formatIsoWithOffset,
  getLocalDateKey,
  getLocalTimeKey,
} from '../../utils/dateTime';
import { syncEngine } from '../sync/syncEngine';
import { syncQueue } from '../sync/syncQueue';

export const INITIAL_ASSIGNMENTS: StudentAssignment[] = [];

export function isAssignmentVerifiedCompleted(assignment: StudentAssignment): boolean {
  return (
    assignment.status === 'VERIFIED' ||
    (assignment.status === 'COMPLETED' && assignment.adminVerified === true)
  );
}

function getCacheKey(): string {
  const uid = authService.getCurrentUser()?.id;
  return uid ? `${StorageKeys.ASSIGNMENTS}:${uid}` : StorageKeys.ASSIGNMENTS;
}

function formatDueDateLabel(dueDay?: string | null): string {
  if (!dueDay) return 'No due date';
  return formatCalendarDayLabel(dueDay, DEFAULT_APP_TIMEZONE) || dueDay;
}

function mapAssignmentDto(raw: Record<string, any>): StudentAssignment {
  const dueDay = typeof raw.dueDay === 'string' ? raw.dueDay : null;
  const instructions = String(raw.instructions || raw.description || '');
  const status = String(raw.status || 'ASSIGNED').toUpperCase() as AssignmentStatus;

  return {
    id: String(raw.id || ''),
    teacherId: String(raw.teacherId || ''),
    teacherName: String(raw.teacherName || 'Lumina Educator'),
    studentId: String(raw.studentId || ''),
    studentName: String(raw.studentName || 'Student'),
    subjectId: fromBackendSubject(String(raw.subject || 'MATH')),
    level: raw.level ? fromBackendLearningLevel(String(raw.level)) : undefined,
    title: String(raw.title || 'Assignment'),
    instructions,
    description: instructions,
    lessonId: String(raw.lessonId || ''),
    dueDay,
    dueDate: formatDueDateLabel(dueDay),
    isOverdue: Boolean(raw.isOverdue),
    status,
    submissionText: raw.submissionText ?? null,
    submissionUrl: raw.submissionUrl ?? null,
    createdDay: raw.createdDay ?? null,
    createdTime: raw.createdTime ?? null,
    submittedDay: raw.submittedDay ?? null,
    submittedAt: raw.submittedAt ?? null,
    reviewedDay: raw.reviewedDay ?? null,
    reviewedAt: raw.reviewedAt ?? null,
    adminVerified: status === 'VERIFIED',
    xpReward: XP_REWARD_RULES.ASSIGNMENT_VERIFIED,
    feedback: raw.feedback ?? null,
    rejectionReason: raw.rejectionReason ?? null,
    teacherFeedbackNotes: raw.feedback ?? null,
  };
}

class AssignmentService {
  private async reconcileVerifiedRewards(
    assignments: StudentAssignment[],
    studentId?: string
  ): Promise<void> {
    if (!studentId) return;
    let newlyAwarded = false;
    for (const a of assignments) {
      if (a.studentId === studentId && isAssignmentVerifiedCompleted(a)) {
        const res = await xpService.awardReward({
          userId: studentId,
          type: 'ASSIGNMENT_VERIFIED',
          referenceKey: `assignment_verified:${a.id}`,
          sourceId: a.id,
          amountOverride: XP_REWARD_RULES.ASSIGNMENT_VERIFIED,
          description: `Verified assignment: ${a.title}`,
          countsForStreak: false,
          incrementEligibleActivities: 1,
        });
        if (!res.duplicatePrevented && res.xpAwarded > 0) {
          newlyAwarded = true;
        }
      }
    }
    if (newlyAwarded) {
      const profile = authService.getCurrentSession()?.studentProfile;
      await achievementService.evaluateAndUnlockAchievements(studentId, {
        completedLessonsTotal: profile?.completedActivitiesCount ?? 0,
        subjectCompletedCounts: { math: 0, english: 0, general: 0, lifeskills: 0 },
        activeDaysCount: profile?.activeLearningDays?.length ?? 0,
        streakCount: profile?.streakCount ?? 0,
        maxStreakCount: profile?.maxStreakCount ?? 0,
        perfectScoreCount: profile?.perfectScoreCount ?? 0,
        completedEligibleActivitiesCount: profile?.completedEligibleActivitiesCount ?? 0,
        completedLevelsCount: profile?.completedLevels?.length ?? 0,
        totalXP: profile?.totalXP ?? 0,
      });
    }
  }

  async fetchAssignments(filters?: {
    status?: AssignmentStatus;
    studentId?: string;
  }): Promise<{
    items: StudentAssignment[];
    fromCache: boolean;
    offline: boolean;
    error?: string;
  }> {
    const currentUser = authService.getCurrentUser();
    const online = await isDeviceOnline();
    const pendingQueuedIds = new Set<string>();

    if (currentUser?.id) {
      const queue = await syncQueue.getQueue(currentUser.id);
      for (const op of queue) {
        if (op.type === 'ASSIGNMENT_SUBMIT' && typeof op.payload?.assignmentId === 'string') {
          pendingQueuedIds.add(op.payload.assignmentId);
        }
      }
    }

    if (!online) {
      const saved = await getItem<StudentAssignment[]>(getCacheKey(), []);
      let items = Array.isArray(saved) ? saved : [];
      if (filters?.studentId) {
        items = items.filter((a) => a.studentId === filters.studentId);
      }
      if (filters?.status) {
        items = items.filter((a) => a.status === filters.status);
      }
      return {
        items: items.map((a) => ({
          ...a,
          offlinePendingSync: a.offlinePendingSync || pendingQueuedIds.has(a.id),
        })),
        fromCache: true,
        offline: true,
        error:
          currentUser?.role === 'TEACHER'
            ? 'Loading assignments requires an internet connection.'
            : 'Offline — showing cached assignments.',
      };
    }

    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.studentId) params.set('studentId', filters.studentId);
    const qs = params.toString();

    const apiRes = await request<{ items?: Record<string, any>[] }>(
      `/assignments${qs ? `?${qs}` : ''}`,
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
        error: apiRes.error || 'Could not load assignments.',
      };
    }

    const rawItems = Array.isArray(apiRes.data.items) ? apiRes.data.items : [];
    const cached = await getItem<StudentAssignment[]>(getCacheKey(), []);
    const cachedById = new Map<string, StudentAssignment>();
    for (const prev of Array.isArray(cached) ? cached : []) {
      if (prev?.id) cachedById.set(prev.id, prev);
    }

    const mapped = rawItems.map((row) => {
      const item = mapAssignmentDto(row);
      if (item.status === 'ASSIGNED' && pendingQueuedIds.has(item.id)) {
        const localPrev = cachedById.get(item.id);
        return {
          ...item,
          status: 'SUBMITTED' as AssignmentStatus,
          submissionText: localPrev?.submissionText ?? item.submissionText,
          submissionUrl: localPrev?.submissionUrl ?? item.submissionUrl,
          submittedDay: localPrev?.submittedDay ?? item.submittedDay,
          submittedAt: localPrev?.submittedAt ?? item.submittedAt,
          offlinePendingSync: true,
        };
      }
      return { ...item, offlinePendingSync: false };
    });

    if (!filters?.status && !filters?.studentId) {
      await setItem(getCacheKey(), mapped);
    }

    if (currentUser?.role === 'STUDENT' && currentUser.id) {
      await this.reconcileVerifiedRewards(mapped, currentUser.id).catch(() => {});
    }

    return {
      items: mapped,
      fromCache: false,
      offline: false,
    };
  }

  async getAssignments(studentId?: string): Promise<StudentAssignment[]> {
    const res = await this.fetchAssignments(
      authService.getCurrentUser()?.role === 'TEACHER' && studentId
        ? { studentId }
        : undefined
    );
    if (res.error && !res.fromCache) {
      throw new Error(res.error);
    }
    return res.items;
  }

  async getAssignmentById(id: string): Promise<StudentAssignment | undefined> {
    const res = await this.fetchAssignments();
    if (res.error && !res.fromCache) {
      throw new Error(res.error);
    }
    return res.items.find((a) => a.id === id);
  }

  async createAssignment(input: {
    studentId: string;
    lessonId: string;
    title: string;
    instructions: string;
    dueDay?: string;
  }): Promise<StudentAssignment> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error(
        'Creating an assignment needs an internet connection. Connect to continue.'
      );
    }

    const apiRes = await request<Record<string, any>>('/assignments', {
      method: 'POST',
      body: {
        studentId: input.studentId,
        lessonId: input.lessonId,
        title: input.title.trim(),
        instructions: input.instructions.trim(),
        ...(input.dueDay?.trim() ? { dueDay: input.dueDay.trim() } : {}),
      },
      timeoutMs: 8000,
    });

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not create assignment.');
    }

    const created = mapAssignmentDto(apiRes.data);
    const existing = await getItem<StudentAssignment[]>(getCacheKey(), []);
    await setItem(getCacheKey(), [
      created,
      ...(Array.isArray(existing) ? existing.filter((a) => a.id !== created.id) : []),
    ]);
    return created;
  }

  async submitAssignment(
    id: string,
    payload: { submissionText?: string; submissionUrl?: string }
  ): Promise<{ assignment: StudentAssignment; queuedOffline: boolean }> {
    const submissionText = payload.submissionText?.trim() || undefined;
    const submissionUrl = payload.submissionUrl?.trim() || undefined;
    if (!submissionText && !submissionUrl) {
      throw new Error('Please write a short note or answer before submitting.');
    }

    const currentUserId = authService.getCurrentUser()?.id || '';
    const submittedAtIso = formatIsoWithOffset(new Date(), DEFAULT_APP_TIMEZONE);
    const submittedDay = getLocalDateKey(new Date(), DEFAULT_APP_TIMEZONE);
    const submittedTime = getLocalTimeKey(new Date(), DEFAULT_APP_TIMEZONE);

    const online = await isDeviceOnline();
    if (online) {
      const apiRes = await request<{
        alreadySubmitted?: boolean;
        assignment?: Record<string, any>;
      }>(`/assignments/${encodeURIComponent(id)}/submit`, {
        method: 'POST',
        body: {
          ...(submissionText ? { submissionText } : {}),
          ...(submissionUrl ? { submissionUrl } : {}),
          submittedAt: submittedAtIso,
        },
        timeoutMs: 8000,
      });

      if (!apiRes.error && apiRes.data?.assignment) {
        const updated = {
          ...mapAssignmentDto(apiRes.data.assignment),
          offlinePendingSync: false,
        };
        await this.upsertCachedAssignment(updated);
        return { assignment: updated, queuedOffline: false };
      }

      if (apiRes.status !== 0 && apiRes.status < 500) {
        throw new Error(apiRes.error || 'Could not submit assignment.');
      }
    }

    // Offline or network timeout: save locally immediately and queue `assignment_submit` in /sync/batch
    if (!currentUserId) {
      throw new Error('Please sign in again to submit your assignment.');
    }

    await syncEngine.enqueueAndSchedule(currentUserId, {
      type: 'ASSIGNMENT_SUBMIT',
      idempotencyKey: `assignment_submit:${id}`,
      clientTime: submittedAtIso,
      payload: {
        assignmentId: id,
        ...(submissionText ? { submissionText } : {}),
        ...(submissionUrl ? { submissionUrl } : {}),
        submittedAt: submittedAtIso,
      },
    });

    const cached = await getItem<StudentAssignment[]>(getCacheKey(), []);
    const existing = (Array.isArray(cached) ? cached : []).find((a) => a.id === id);
    const updated: StudentAssignment = {
      ...(existing || {
        id,
        teacherId: '',
        teacherName: 'Lumina Educator',
        studentId: currentUserId,
        studentName: authService.getCurrentUser()?.name || 'Student',
        subjectId: 'math',
        title: 'Assignment',
        instructions: '',
        description: '',
        lessonId: '',
        dueDate: '',
        xpReward: XP_REWARD_RULES.ASSIGNMENT_VERIFIED,
      }),
      status: 'SUBMITTED',
      submissionText: submissionText ?? existing?.submissionText ?? null,
      submissionUrl: submissionUrl ?? existing?.submissionUrl ?? null,
      submittedDay,
      submittedAt: submittedTime,
      offlinePendingSync: true,
    };

    await this.upsertCachedAssignment(updated);
    return { assignment: updated, queuedOffline: true };
  }

  private async upsertCachedAssignment(assignment: StudentAssignment): Promise<void> {
    const existing = await getItem<StudentAssignment[]>(getCacheKey(), []);
    const list = Array.isArray(existing) ? existing : [];
    const next = list.some((a) => a.id === assignment.id)
      ? list.map((a) => (a.id === assignment.id ? assignment : a))
      : [assignment, ...list];
    await setItem(getCacheKey(), next);
  }
}

export const assignmentService = new AssignmentService();
