// ============================================================================
// LUMINA ASSIGNMENT SERVICE
// Teacher assignment creation and student completion tracking
// ============================================================================

import { StudentAssignment } from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';

export const INITIAL_ASSIGNMENTS: StudentAssignment[] = [
  {
    id: 'asg_01',
    teacherId: 'tch_sarah_jenkins',
    teacherName: 'Sarah Jenkins, M.Ed.',
    studentId: 'usr_student_alex_01',
    studentName: 'Alex Rivera',
    subjectId: 'math',
    title: 'Visual Addition Patterns',
    description:
      'Practice combining 2s and 5s blocks before our upcoming session. Take your time and use the block counter.',
    lessonId: 'lesson_math_2',
    dueDate: 'Tomorrow at 5:00 PM',
    status: 'IN_PROGRESS',
    xpReward: 30,
  },
  {
    id: 'asg_02',
    teacherId: 'tch_sarah_jenkins',
    teacherName: 'Sarah Jenkins, M.Ed.',
    studentId: 'usr_student_alex_01',
    studentName: 'Alex Rivera',
    subjectId: 'english',
    title: 'Feelings & Descriptive Words',
    description:
      'Explore 3 feeling words and match them with peaceful facial expressions.',
    lessonId: 'lesson_eng_2',
    dueDate: 'Friday at 6:00 PM',
    status: 'ASSIGNED',
    xpReward: 25,
  },
  {
    id: 'asg_03',
    teacherId: 'tch_elena_rodriguez',
    teacherName: 'Elena Rodriguez, BCBA',
    studentId: 'usr_student_alex_01',
    studentName: 'Alex Rivera',
    subjectId: 'lifeskills',
    title: 'Morning Routine Checklist',
    description: 'Check off morning steps in your visual schedule.',
    lessonId: 'lesson_life_1',
    dueDate: 'Last Monday',
    status: 'COMPLETED',
    submittedAt: '2026-01-20T08:30:00Z',
    xpReward: 30,
  },
];

class AssignmentService {
  private assignments: StudentAssignment[] = INITIAL_ASSIGNMENTS;

  async getAssignments(studentId?: string): Promise<StudentAssignment[]> {
    const saved = await getItem<StudentAssignment[] | null>(StorageKeys.ASSIGNMENTS, null);
    if (saved) {
      this.assignments = saved;
    }
    if (studentId) {
      return this.assignments.filter((a) => a.studentId === studentId);
    }
    return this.assignments;
  }

  async getAssignmentById(id: string): Promise<StudentAssignment | undefined> {
    const all = await this.getAssignments();
    return all.find((a) => a.id === id);
  }

  async createAssignment(
    assignment: Omit<StudentAssignment, 'id' | 'status'>
  ): Promise<StudentAssignment> {
    await new Promise((r) => setTimeout(r, 500));
    const newAssignment: StudentAssignment = {
      ...assignment,
      id: 'asg_' + Date.now(),
      status: 'ASSIGNED',
    };
    this.assignments = [newAssignment, ...this.assignments];
    await setItem(StorageKeys.ASSIGNMENTS, this.assignments);
    return newAssignment;
  }

  async updateAssignmentStatus(
    id: string,
    status: StudentAssignment['status'],
    teacherFeedbackNotes?: string
  ): Promise<StudentAssignment | undefined> {
    await new Promise((r) => setTimeout(r, 400));
    let updated: StudentAssignment | undefined;
    this.assignments = this.assignments.map((a) => {
      if (a.id === id) {
        updated = {
          ...a,
          status,
          submittedAt: status === 'SUBMITTED' || status === 'COMPLETED' ? new Date().toISOString() : a.submittedAt,
          teacherFeedbackNotes: teacherFeedbackNotes !== undefined ? teacherFeedbackNotes : a.teacherFeedbackNotes,
        };
        return updated;
      }
      return a;
    });
    await setItem(StorageKeys.ASSIGNMENTS, this.assignments);
    return updated;
  }

  async completeAssignment(id: string): Promise<boolean> {
    await this.updateAssignmentStatus(id, 'COMPLETED');
    return true;
  }
}

export const assignmentService = new AssignmentService();
