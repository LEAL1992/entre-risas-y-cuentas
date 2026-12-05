import { AuthSession, UserRole } from '../types/auth';
import {
  CourseDetail,
  LiveClassPlatform,
  LiveClassSession,
  LiveClassStatus,
} from '../types/classroom';
import { authService } from './authService';
import { sanitizationService } from './sanitizationService';

export interface SaveLiveClassInput {
  courseId: string;
  title: string;
  dateIso: string;
  startTime: string;
  durationMinutes: number;
  platform: LiveClassPlatform;
  meetingUrl: string;
  accessCode?: string;
}

export type LiveClassMutationResult<T> =
  | { ok: true; data: T; domainWarning?: string }
  | { ok: false; error: string };

const PLATFORMS: LiveClassPlatform[] = ['Google Meet', 'Zoom', 'Microsoft Teams'];

export const liveClassesService = {
  /**
   * Restringe creación, edición, cambio de estado y eliminación exclusivamente
   * al Administrador o al Docente asignado como titular del curso.
   */
  canManageCourseLiveClasses(session: AuthSession, course?: CourseDetail | null): boolean {
    if (!course) return false;

    if (
      session.user.role === UserRole.ADMINISTRADOR &&
      authService.hasPermission(session, 'admin:manage_live_classes')
    ) {
      return true;
    }

    if (
      session.user.role === UserRole.DOCENTE &&
      authService.hasPermission(session, 'teacher:manage_live_classes')
    ) {
      return course.instructorId === session.user.id;
    }

    return false;
  },

  canManageAnyLiveClass(session: AuthSession): boolean {
    return (
      (session.user.role === UserRole.DOCENTE &&
        authService.hasPermission(session, 'teacher:manage_live_classes')) ||
      (session.user.role === UserRole.ADMINISTRADOR &&
        authService.hasPermission(session, 'admin:manage_live_classes'))
    );
  },

  createOrUpdateSession(
    session: AuthSession,
    course: CourseDetail | undefined,
    input: SaveLiveClassInput,
    existingSession?: LiveClassSession
  ): LiveClassMutationResult<LiveClassSession> {
    if (!course || !this.canManageCourseLiveClasses(session, course)) {
      return {
        ok: false,
        error:
          'Permiso denegado: solo el docente titular asignado a este curso o un administrador puede gestionar clases en vivo.',
      };
    }

    const titleCheck = sanitizationService.validateForumText(input.title, {
      fieldName: 'El título de la clase',
      minLength: 6,
      maxLength: 140,
    });
    if (!titleCheck.valid) {
      return { ok: false, error: titleCheck.error };
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dateIso)) {
      return { ok: false, error: 'Selecciona una fecha válida para la clase.' };
    }

    if (!/^\d{2}:\d{2}$/.test(input.startTime)) {
      return { ok: false, error: 'Ingresa una hora de inicio válida (HH:MM).' };
    }

    if (
      !Number.isFinite(input.durationMinutes) ||
      input.durationMinutes < 15 ||
      input.durationMinutes > 360
    ) {
      return {
        ok: false,
        error: 'La duración debe estar entre 15 y 360 minutos.',
      };
    }

    if (!PLATFORMS.includes(input.platform)) {
      return { ok: false, error: 'Selecciona una plataforma de videollamada válida.' };
    }

    const urlCheck = sanitizationService.validateStrictHttpsUrl(input.meetingUrl, 'meeting');
    if (!urlCheck.valid) {
      return { ok: false, error: urlCheck.error };
    }

    const accessCheck = sanitizationService.validateOptionalSafeText(
      input.accessCode ?? '',
      'El código de acceso',
      40
    );
    if (!accessCheck.valid) {
      return { ok: false, error: accessCheck.error };
    }

    const saved: LiveClassSession = {
      id: existingSession?.id ?? `live-${Date.now()}`,
      courseId: course.id,
      courseCode: course.code,
      courseTitle: course.title,
      instructorId: course.instructorId,
      instructorName: course.instructor,
      title: titleCheck.sanitized,
      dateIso: input.dateIso,
      startTime: input.startTime,
      durationMinutes: Math.round(input.durationMinutes),
      platform: input.platform,
      meetingUrl: urlCheck.normalizedUrl,
      isTrustedMeetingDomain: urlCheck.isTrustedDomain,
      accessCode: accessCheck.sanitized || undefined,
      status: existingSession?.status ?? 'Programada',
      recordingUrl: existingSession?.recordingUrl,
      isTrustedRecordingDomain: existingSession?.isTrustedRecordingDomain,
      attendanceLog: existingSession?.attendanceLog ?? [],
      createdAtLabel: existingSession
        ? `Actualizada por ${session.user.fullName}`
        : `Programada por ${session.user.fullName}`,
    };

    return {
      ok: true,
      data: saved,
      domainWarning: urlCheck.isTrustedDomain ? undefined : urlCheck.domainNotice,
    };
  },

  updateSessionStatus(
    session: AuthSession,
    course: CourseDetail | undefined,
    targetSession: LiveClassSession,
    nextStatus: LiveClassStatus
  ): LiveClassMutationResult<LiveClassSession> {
    if (!course || !this.canManageCourseLiveClasses(session, course)) {
      return {
        ok: false,
        error: 'No tienes autorización para cambiar el estado de esta clase.',
      };
    }

    return {
      ok: true,
      data: {
        ...targetSession,
        status: nextStatus,
      },
    };
  },

  attachRecordingUrl(
    session: AuthSession,
    course: CourseDetail | undefined,
    targetSession: LiveClassSession,
    rawRecordingUrl: string
  ): LiveClassMutationResult<LiveClassSession> {
    if (!course || !this.canManageCourseLiveClasses(session, course)) {
      return {
        ok: false,
        error: 'Solo el docente asignado o administrador puede publicar enlaces de grabación.',
      };
    }

    const urlCheck = sanitizationService.validateStrictHttpsUrl(
      rawRecordingUrl,
      'recording'
    );
    if (!urlCheck.valid) {
      return { ok: false, error: urlCheck.error };
    }

    return {
      ok: true,
      data: {
        ...targetSession,
        recordingUrl: urlCheck.normalizedUrl,
        isTrustedRecordingDomain: urlCheck.isTrustedDomain,
      },
      domainWarning: urlCheck.isTrustedDomain ? undefined : urlCheck.domainNotice,
    };
  },

  deleteSession(
    session: AuthSession,
    course: CourseDetail | undefined,
    targetSession: LiveClassSession
  ): LiveClassMutationResult<{ deletedId: string }> {
    if (!course || !this.canManageCourseLiveClasses(session, course)) {
      return {
        ok: false,
        error: 'Solo el docente asignado a este curso o un administrador puede eliminar esta clase.',
      };
    }

    return {
      ok: true,
      data: { deletedId: targetSession.id },
    };
  },

  recordStudentJoin(
    session: AuthSession,
    targetSession: LiveClassSession
  ): { updatedSession: LiveClassSession; newlyRecorded: boolean } {
    if (session.user.role !== UserRole.ESTUDIANTE) {
      return { updatedSession: targetSession, newlyRecorded: false };
    }

    const alreadyJoined = targetSession.attendanceLog.some(
      (entry) => entry.studentId === session.user.id
    );
    if (alreadyJoined) {
      return { updatedSession: targetSession, newlyRecorded: false };
    }

    const now = new Date();
    const joinedAtLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} h`;

    return {
      newlyRecorded: true,
      updatedSession: {
        ...targetSession,
        attendanceLog: [
          ...targetSession.attendanceLog,
          {
            studentId: session.user.id,
            studentName: session.user.fullName,
            studentCode: session.user.institutionalCode,
            joinedAtLabel,
          },
        ],
      },
    };
  },

  formatSessionSchedule(dateIso: string, startTime: string, durationMinutes: number): string {
    const parsed = new Date(`${dateIso}T${startTime}:00`);
    if (Number.isNaN(parsed.getTime())) {
      return `${dateIso} · ${startTime} h (${durationMinutes} min)`;
    }
    const formattedDate = parsed.toLocaleDateString('es-CO', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    });
    return `${formattedDate} · ${startTime} h · ${durationMinutes} min`;
  },

  getHostname(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return 'dominio desconocido';
    }
  },
};
