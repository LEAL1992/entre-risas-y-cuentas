import { StudentTaskSubmission, TaskAssignment } from '../types/classroom';

export const COHORT_ROSTER_STUDENTS: Array<{
  studentId: string;
  studentName: string;
  studentCode: string;
}> = [];

export const INITIAL_TASKS: TaskAssignment[] = [];

export const INITIAL_TASK_SUBMISSIONS: StudentTaskSubmission[] = [];
