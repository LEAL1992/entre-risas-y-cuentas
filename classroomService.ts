import {
  INITIAL_AUDIT_LOG,
  INITIAL_GRADING_QUEUE,
  INITIAL_INSTITUTIONAL_USERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_STUDENT_ASSIGNMENTS,
  STUDENT_LIVE_SESSIONS,
  STUDENT_MODULES,
  TEACHER_GROUPS,
  TEACHING_MATERIALS,
  TECHNICAL_PROGRAMS,
} from '../data/mockClassroomData';
import { AuthSession } from '../types/auth';
import {
  GradingItem,
  InstitutionalUserRecord,
  LiveSessionItem,
  NotificationItem,
  RbacAuditEntry,
  StudentAssignment,
  StudentModule,
  TeacherGroup,
  TeachingMaterial,
  TechnicalProgram,
} from '../types/classroom';
import { authService } from './authService';

export const classroomService = {
  getNotificationsForSession(
    session: AuthSession,
    allNotifications: NotificationItem[]
  ): NotificationItem[] {
    return allNotifications.filter((item) => item.targetRoles.includes(session.user.role));
  },

  getInitialNotifications(): NotificationItem[] {
    return INITIAL_NOTIFICATIONS;
  },

  getStudentWorkspace(session: AuthSession): {
    modules: StudentModule[];
    assignments: StudentAssignment[];
    liveSessions: LiveSessionItem[];
  } | null {
    if (!authService.hasPermission(session, 'student:view_courses')) {
      return null;
    }
    return {
      modules: STUDENT_MODULES,
      assignments: INITIAL_STUDENT_ASSIGNMENTS,
      liveSessions: STUDENT_LIVE_SESSIONS,
    };
  },

  getTeacherWorkspace(session: AuthSession): {
    groups: TeacherGroup[];
    gradingQueue: GradingItem[];
    materials: TeachingMaterial[];
  } | null {
    if (!authService.hasPermission(session, 'teacher:view_groups')) {
      return null;
    }
    return {
      groups: TEACHER_GROUPS,
      gradingQueue: INITIAL_GRADING_QUEUE,
      materials: TEACHING_MATERIALS,
    };
  },

  getAdminWorkspace(session: AuthSession): {
    users: InstitutionalUserRecord[];
    programs: TechnicalProgram[];
    auditLog: RbacAuditEntry[];
  } | null {
    if (!authService.hasPermission(session, 'admin:view_institutional_metrics')) {
      return null;
    }
    return {
      users: INITIAL_INSTITUTIONAL_USERS,
      programs: TECHNICAL_PROGRAMS,
      auditLog: INITIAL_AUDIT_LOG,
    };
  },
};
