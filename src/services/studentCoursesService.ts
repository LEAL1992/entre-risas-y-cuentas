import {
  INITIAL_COURSE_ASSIGNMENTS,
  INITIAL_FOUNDATION_ANNOUNCEMENTS,
  INITIAL_STUDENT_COURSES,
  STUDENT_ATTENDANCE_SUMMARY,
} from '../data/mockStudentCourses';
import { AuthSession } from '../types/auth';
import {
  CourseAttendanceSummary,
  CourseDetail,
  CourseForumPost,
  CourseForumReply,
  FoundationAnnouncement,
  StudentAssignment,
} from '../types/classroom';
import { authService } from './authService';
import { sanitizationService } from './sanitizationService';

export type ForumMutationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export const studentCoursesService = {
  getInitialCourses(session: AuthSession): CourseDetail[] {
    if (!authService.hasPermission(session, 'student:view_courses')) {
      return [];
    }
    return INITIAL_STUDENT_COURSES;
  },

  getInitialAssignments(session: AuthSession): StudentAssignment[] {
    if (!authService.hasPermission(session, 'student:view_courses')) {
      return [];
    }
    return INITIAL_COURSE_ASSIGNMENTS;
  },

  getInitialAnnouncements(session: AuthSession): FoundationAnnouncement[] {
    if (!authService.hasPermission(session, 'student:view_courses')) {
      return [];
    }
    return INITIAL_FOUNDATION_ANNOUNCEMENTS;
  },

  getAttendanceSummary(session: AuthSession): CourseAttendanceSummary[] {
    if (!authService.hasPermission(session, 'student:view_courses')) {
      return [];
    }
    return STUDENT_ATTENDANCE_SUMMARY;
  },

  calculateOverallAttendance(records: CourseAttendanceSummary[]): {
    attended: number;
    total: number;
    percentage: number;
  } {
    const attended = records.reduce((sum, r) => sum + r.attendedSessions, 0);
    const total = records.reduce((sum, r) => sum + r.totalSessions, 0);
    const percentage = total > 0 ? Math.round((attended / total) * 100) : 0;
    return { attended, total, percentage };
  },

  createForumPost(
    session: AuthSession,
    courseId: string,
    rawTitle: string,
    rawBody: string
  ): ForumMutationResult<CourseForumPost> {
    if (!authService.hasPermission(session, 'student:view_courses')) {
      return { ok: false, error: 'Tu rol actual no tiene permiso para publicar en el foro.' };
    }

    const titleCheck = sanitizationService.validateForumText(rawTitle, {
      fieldName: 'El título de la consulta',
      minLength: 6,
      maxLength: 120,
    });
    if (!titleCheck.valid) {
      return { ok: false, error: titleCheck.error };
    }

    const bodyCheck = sanitizationService.validateForumText(rawBody, {
      fieldName: 'El detalle de la consulta',
      minLength: 10,
      maxLength: 600,
    });
    if (!bodyCheck.valid) {
      return { ok: false, error: bodyCheck.error };
    }

    const newPost: CourseForumPost = {
      id: `fp-${Date.now()}`,
      courseId,
      authorName: session.user.fullName,
      authorRoleLabel: 'Estudiante',
      createdAt: 'Justo ahora',
      title: titleCheck.sanitized,
      body: bodyCheck.sanitized,
      replies: [],
    };

    return { ok: true, data: newPost };
  },

  createForumReply(
    session: AuthSession,
    rawBody: string
  ): ForumMutationResult<CourseForumReply> {
    if (!authService.hasPermission(session, 'student:view_courses')) {
      return { ok: false, error: 'Tu rol actual no tiene permiso para comentar en el foro.' };
    }

    const bodyCheck = sanitizationService.validateForumText(rawBody, {
      fieldName: 'El comentario',
      minLength: 4,
      maxLength: 400,
    });
    if (!bodyCheck.valid) {
      return { ok: false, error: bodyCheck.error };
    }

    const newReply: CourseForumReply = {
      id: `fr-${Date.now()}`,
      authorName: session.user.fullName,
      authorRoleLabel: 'Estudiante',
      createdAt: 'Justo ahora',
      body: bodyCheck.sanitized,
    };

    return { ok: true, data: newReply };
  },

  triggerSafeResourceDownload(title: string, fileName: string, description: string): void {
    const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const content = [
      `Fundación Universitaria Entre Risas y Cuentas`,
      `Recurso de Estudio: ${title}`,
      `Descripción: ${description}`,
      `Archivo generado de muestra académica.`,
    ].join('\n\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = safeFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
  },
};
