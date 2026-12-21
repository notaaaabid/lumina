// ============================================================================
// LUMINA ASSIGNMENT SERVICE
// Assignment distribution, submission, Admin verification, and centralized 30 XP
// ============================================================================

import { StudentAssignment } from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { request } from '../../lib/apiClient';
import { authService } from '../auth/authService';
import { xpService, XP_REWARD_RULES } from '../rewards/xpService';
import { achievementService } from '../achievements/achievementService';
import { notificationService } from '../notifications/notificationService';

export const INITIAL_ASSIGNMENTS: StudentAssignment[] = [];

export function isAssignmentVerifiedCompleted(assignment: StudentAssignment): boolean {
  return assignment.status === 'COMPLETED' && assignment.adminVerified === true;
}

class AssignmentService {
  private assignments: StudentAssignment[] = [];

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

  async getAssignments(studentId?: string): Promise<StudentAssignment[]> {
    const token = authService.getCurrentSession()?.token;

    if (studentId) {
      const apiRes = await request<StudentAssignment[]>(
        `/assignments?studentId=${encodeURIComponent(studentId)}`,
        { method: 'GET', token, timeoutMs: 2500 }
      );
      if (!apiRes.error && Array.isArray(apiRes.data)) {
        const scoped = apiRes.data.filter((a) => a.studentId === studentId);
        await this.reconcileVerifiedRewards(scoped, studentId);
        return scoped;
      }
    }

    const saved = await getItem<StudentAssignment[]>(StorageKeys.ASSIGNMENTS, []);
    this.assignments = Array.isArray(saved) ? saved : [];

    if (studentId) {
      const scoped = this.assignments.filter((a) => a.studentId === studentId);
      await this.reconcileVerifiedRewards(scoped, studentId);
      return scoped;
    }
    return this.assignments;
  }

  async getAssignmentById(id: string, studentId?: string): Promise<StudentAssignment | undefined> {
    const all = await this.getAssignments(studentId);
    return all.find((a) => a.id === id);
  }

  async createAssignment(
    assignment: Omit<StudentAssignment, 'id' | 'status' | 'xpReward'> & { xpReward?: number }
  ): Promise<StudentAssignment> {
    const token = authService.getCurrentSession()?.token;
    const payload = {
      ...assignment,
      xpReward: XP_REWARD_RULES.ASSIGNMENT_VERIFIED,
    };

    const apiRes = await request<StudentAssignment>('/assignments', {
      method: 'POST',
      body: payload,
      token,
      timeoutMs: 2500,
    });

    const newAssignment: StudentAssignment =
      !apiRes.error && apiRes.data
        ? apiRes.data
        : {
            ...payload,
            id: 'asg_' + Date.now(),
            status: 'ASSIGNED',
            adminVerified: false,
          };

    const existing = await getItem<StudentAssignment[]>(StorageKeys.ASSIGNMENTS, []);
    this.assignments = [newAssignment, ...(Array.isArray(existing) ? existing : [])];
    await setItem(StorageKeys.ASSIGNMENTS, this.assignments);
    await notificationService.notifyAssignmentAssigned(newAssignment);
    return newAssignment;
  }

  /**
   * Updates student-facing assignment submission status.
   * Submitting NEVER awards XP; XP requires explicit Admin verification via verifyAssignmentByAdmin.
   */
  async updateAssignmentStatus(
    id: string,
    status: Exclude<StudentAssignment['status'], 'COMPLETED'>,
    teacherFeedbackNotes?: string
  ): Promise<StudentAssignment | undefined> {
    const token = authService.getCurrentSession()?.token;
    await request<StudentAssignment>(`/assignments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { status, teacherFeedbackNotes },
      token,
      timeoutMs: 2500,
    });

    const existing = await getItem<StudentAssignment[]>(StorageKeys.ASSIGNMENTS, []);
    let updated: StudentAssignment | undefined;
    this.assignments = (Array.isArray(existing) ? existing : []).map((a) => {
      if (a.id === id) {
        updated = {
          ...a,
          status,
          adminVerified: status === 'REJECTED' ? false : a.adminVerified,
          submittedAt: status === 'SUBMITTED' ? new Date().toISOString() : a.submittedAt,
          teacherFeedbackNotes:
            teacherFeedbackNotes !== undefined ? teacherFeedbackNotes : a.teacherFeedbackNotes,
        };
        return updated;
      }
      return a;
    });
    await setItem(StorageKeys.ASSIGNMENTS, this.assignments);
    if (updated && (status === 'REVIEWED' || status === 'REJECTED')) {
      await notificationService.notifyAssignmentStatusUpdated(updated);
    }
    return updated;
  }

  /**
   * Authorized Admin / Educator verification step.
   * Awards 30 XP strictly once ONLY when approved=true and confirmed by backend/verifier.
   */
  async verifyAssignmentByAdmin(params: {
    assignmentId: string;
    verifierId: string;
    approved: boolean;
    notes?: string;
  }): Promise<{
    assignment: StudentAssignment | undefined;
    xpAwarded: number;
  }> {
    const token = authService.getCurrentSession()?.token;
    const nowIso = new Date().toISOString();

    const apiRes = await request<StudentAssignment>(
      `/assignments/${encodeURIComponent(params.assignmentId)}/verify`,
      {
        method: 'POST',
        body: {
          verifierId: params.verifierId,
          approved: params.approved,
          notes: params.notes,
        },
        token,
        timeoutMs: 2500,
      }
    );

    const existing = await getItem<StudentAssignment[]>(StorageKeys.ASSIGNMENTS, []);
    let updated: StudentAssignment | undefined;

    this.assignments = (Array.isArray(existing) ? existing : []).map((a) => {
      if (a.id === params.assignmentId) {
        if (!apiRes.error && apiRes.data) {
          updated = apiRes.data;
          return updated;
        }
        updated = {
          ...a,
          status: params.approved ? 'COMPLETED' : 'REJECTED',
          adminVerified: params.approved,
          verifiedAt: params.approved ? nowIso : undefined,
          verifiedBy: params.approved ? params.verifierId : undefined,
          teacherFeedbackNotes: params.notes ?? a.teacherFeedbackNotes,
        };
        return updated;
      }
      return a;
    });

    await setItem(StorageKeys.ASSIGNMENTS, this.assignments);

    let xpAwarded = 0;
    if (updated && params.approved && isAssignmentVerifiedCompleted(updated)) {
      const res = await xpService.awardReward({
        userId: updated.studentId,
        type: 'ASSIGNMENT_VERIFIED',
        referenceKey: `assignment_verified:${updated.id}`,
        amountOverride: XP_REWARD_RULES.ASSIGNMENT_VERIFIED,
        description: `Verified assignment: ${updated.title}`,
        countsForStreak: true,
        incrementEligibleActivities: 1,
      });
      xpAwarded = res.xpAwarded;
    }

    if (updated) {
      await notificationService.notifyAssignmentStatusUpdated(updated);
    }

    return { assignment: updated, xpAwarded };
  }
}

export const assignmentService = new AssignmentService();
