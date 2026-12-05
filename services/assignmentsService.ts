import { AuthSession } from '../types/auth';
import {
  AllowedFileFormat,
  CourseDetail,
  StudentTaskSubmission,
  TaskAssignment,
  TaskPdfAttachment,
  TaskVideoLink,
} from '../types/classroom';
import { authService } from './authService';
import { sanitizationService } from './sanitizationService';

export interface CreateTaskInput {
  courseId: string;
  title: string;
  instructions: string;
  dueDateTimeLocal: string;
  maxScore: number;
  allowedFormats: AllowedFileFormat[];
  allowLateSubmission: boolean;
  videoLinks?: Array<{ title: string; url: string }>;
  pdfFiles?: File[];
}

export interface SubmitWorkInput {
  mode: 'file' | 'link';
  file?: File | null;
  externalLink?: string;
  comment: string;
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type TaskUrgencyStatus =
  | 'Calificado'
  | 'Entregado'
  | 'Vencido'
  | 'Urgente'
  | 'Próximo';

export const assignmentsService = {
  formatBytes(bytes?: number): string {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  },

  formatDueDateLabel(dueAtIso: string): string {
    const date = new Date(dueAtIso);
    if (Number.isNaN(date.getTime())) return dueAtIso;
    const day = date.getDate().toString().padStart(2, '0');
    const monthNames = [
      'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
      'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
    ];
    const month = monthNames[date.getMonth()] ?? '';
    const hours = date.getHours().toString().padStart(2, '0');
    const mins = date.getMinutes().toString().padStart(2, '0');
    return `${day} ${month} · ${hours}:${mins} h`;
  },

  isExpired(task: TaskAssignment, nowMs = Date.now()): boolean {
    const dueMs = new Date(task.dueAtIso).getTime();
    if (Number.isNaN(dueMs)) return false;
    return nowMs > dueMs;
  },

  getTaskStatusForStudent(
    task: TaskAssignment,
    submission: StudentTaskSubmission | undefined,
    nowMs = Date.now()
  ): { label: TaskUrgencyStatus; hoursRemaining: number; expired: boolean } {
    if (submission?.status === 'Calificado') {
      return { label: 'Calificado', hoursRemaining: 0, expired: false };
    }
    if (submission?.status === 'Entregado') {
      return { label: 'Entregado', hoursRemaining: 0, expired: false };
    }

    const dueMs = new Date(task.dueAtIso).getTime();
    const diffHours = Math.ceil((dueMs - nowMs) / (1000 * 60 * 60));

    if (nowMs > dueMs) {
      return { label: 'Vencido', hoursRemaining: diffHours, expired: true };
    }

    if (diffHours <= 48) {
      return { label: 'Urgente', hoursRemaining: Math.max(1, diffHours), expired: false };
    }

    return { label: 'Próximo', hoursRemaining: diffHours, expired: false };
  },

  createTask(
    session: AuthSession,
    input: CreateTaskInput,
    coursesCatalog: CourseDetail[]
  ): ServiceResult<{ task: TaskAssignment; initialSubmissions: StudentTaskSubmission[] }> {
    if (!authService.hasPermission(session, 'teacher:grade_submissions')) {
      return { ok: false, error: 'Tu rol no tiene permiso para crear actividades evaluativas.' };
    }

    const course = coursesCatalog.find((c) => c.id === input.courseId);
    if (!course) {
      return { ok: false, error: 'Selecciona un curso técnico válido.' };
    }

    const titleCheck = sanitizationService.validateForumText(input.title, {
      fieldName: 'El título de la actividad',
      minLength: 5,
      maxLength: 140,
    });
    if (!titleCheck.valid) {
      return { ok: false, error: titleCheck.error };
    }

    const instructionsCheck = sanitizationService.validateForumText(input.instructions, {
      fieldName: 'Las instrucciones',
      minLength: 10,
      maxLength: 1000,
    });
    if (!instructionsCheck.valid) {
      return { ok: false, error: instructionsCheck.error };
    }

    if (!input.dueDateTimeLocal) {
      return { ok: false, error: 'Define una fecha y hora límite válida.' };
    }

    const parsedDue = new Date(input.dueDateTimeLocal);
    if (Number.isNaN(parsedDue.getTime())) {
      return { ok: false, error: 'El formato de fecha límite no es válido.' };
    }

    if (!Number.isFinite(input.maxScore) || input.maxScore < 1 || input.maxScore > 100) {
      return { ok: false, error: 'El puntaje máximo debe estar entre 1 y 100.' };
    }

    if (!input.allowedFormats || input.allowedFormats.length === 0) {
      return { ok: false, error: 'Selecciona al menos un formato de archivo permitido.' };
    }

    // Validar enlaces de video (strict https:// y título sanitizado)
    const validatedVideos: TaskVideoLink[] = [];
    for (let i = 0; i < (input.videoLinks ?? []).length; i++) {
      const rawVideo = input.videoLinks![i];
      if (!rawVideo.url.trim()) continue;

      const urlCheck = sanitizationService.validateStrictHttpsUrl(
        rawVideo.url,
        'recording'
      );
      if (!urlCheck.valid) {
        return {
          ok: false,
          error: `Enlace de video #${i + 1}: ${urlCheck.error}`,
        };
      }

      const titleCheckVideo = sanitizationService.validateOptionalSafeText(
        rawVideo.title,
        `Título del video #${i + 1}`,
        120
      );
      if (!titleCheckVideo.valid) {
        return { ok: false, error: titleCheckVideo.error };
      }

      validatedVideos.push({
        id: `vid-${Date.now()}-${i}`,
        title:
          titleCheckVideo.sanitized ||
          `Video de apoyo #${validatedVideos.length + 1}`,
        url: urlCheck.normalizedUrl,
      });
    }

    // Validar archivos PDF adjuntos de la actividad (solo .pdf hasta 10 MB)
    const validatedPdfs: TaskPdfAttachment[] = [];
    for (let i = 0; i < (input.pdfFiles ?? []).length; i++) {
      const pdfFile = input.pdfFiles![i];
      const fileCheck = sanitizationService.validateFileUpload(pdfFile, ['PDF'], 10);
      if (!fileCheck.valid) {
        return {
          ok: false,
          error: `PDF adjunto (${pdfFile.name}): ${fileCheck.error}`,
        };
      }
      validatedPdfs.push({
        id: `pdf-${Date.now()}-${i}`,
        fileName: fileCheck.safeFileName,
        sizeBytes: fileCheck.sizeBytes,
        objectUrl: URL.createObjectURL(
          new Blob([pdfFile], { type: 'application/pdf' })
        ),
      });
    }

    const taskId = `task-${Date.now()}`;
    const task: TaskAssignment = {
      id: taskId,
      courseId: course.id,
      courseCode: course.code,
      courseTitle: course.title,
      title: titleCheck.sanitized,
      instructions: instructionsCheck.sanitized,
      dueAtIso: input.dueDateTimeLocal,
      maxScore: Number(input.maxScore.toFixed(1)),
      allowedFormats: [...input.allowedFormats],
      maxFileSizeMb: 10,
      allowLateSubmission: input.allowLateSubmission,
      videoLinks: validatedVideos,
      attachmentPdfs: validatedPdfs,
      createdBy: session.user.fullName,
      createdAtLabel: 'Publicada hace un momento',
    };

    const initialSubmissions: StudentTaskSubmission[] = [];

    return { ok: true, data: { task, initialSubmissions } };
  },

  submitStudentWork(
    session: AuthSession,
    task: TaskAssignment,
    existingSubmission: StudentTaskSubmission | undefined,
    payload: SubmitWorkInput,
    nowMs = Date.now()
  ): ServiceResult<StudentTaskSubmission> {
    if (!authService.hasPermission(session, 'student:submit_assignments')) {
      return { ok: false, error: 'Tu rol actual no tiene permiso para enviar entregas.' };
    }

    if (existingSubmission && existingSubmission.studentId !== session.user.id) {
      return { ok: false, error: 'No puedes modificar la entrega de otro estudiante.' };
    }

    const expired = this.isExpired(task, nowMs);
    if (expired && !task.allowLateSubmission) {
      return {
        ok: false,
        error:
          'Envío bloqueado: la fecha límite expiró y el docente no ha habilitado entregas tardías.',
      };
    }

    const commentCheck = sanitizationService.validateOptionalSafeText(
      payload.comment,
      'El comentario de entrega',
      400
    );
    if (!commentCheck.valid) {
      return { ok: false, error: commentCheck.error };
    }

    const baseSubmission: StudentTaskSubmission = existingSubmission ?? {
      id: `sub-${task.id}-${session.user.id}`,
      taskId: task.id,
      studentId: session.user.id,
      studentName: session.user.fullName,
      studentCode: session.user.institutionalCode,
      status: 'Pendiente',
    };

    if (payload.mode === 'file') {
      if (!payload.file) {
        return { ok: false, error: 'Adjunta un archivo válido antes de confirmar el envío.' };
      }

      const fileCheck = sanitizationService.validateFileUpload(
        payload.file,
        task.allowedFormats,
        task.maxFileSizeMb
      );
      if (!fileCheck.valid) {
        return { ok: false, error: fileCheck.error };
      }

      let previewUrl: string | undefined;
      if (fileCheck.format === 'PDF') {
        previewUrl = URL.createObjectURL(
          new Blob([payload.file], { type: 'application/pdf' })
        );
      }

      return {
        ok: true,
        data: {
          ...baseSubmission,
          status: 'Entregado',
          submittedAtIso: new Date(nowMs).toISOString(),
          submittedAtLabel: 'Entregado hace un momento',
          submissionType: 'file',
          fileName: fileCheck.safeFileName,
          fileSizeBytes: fileCheck.sizeBytes,
          fileFormat: fileCheck.format,
          filePreviewUrl: previewUrl,
          externalLink: undefined,
          studentComment: commentCheck.sanitized || undefined,
          isLate: expired,
        },
      };
    }

    // Modo enlace HTTPS
    const safeUrl = sanitizationService.validateSafeExternalUrl(payload.externalLink ?? '');
    if (!safeUrl) {
      return {
        ok: false,
        error: 'Ingresa un enlace público válido con protocolo cifrado https://.',
      };
    }

    return {
      ok: true,
      data: {
        ...baseSubmission,
        status: 'Entregado',
        submittedAtIso: new Date(nowMs).toISOString(),
        submittedAtLabel: 'Entregado hace un momento',
        submissionType: 'link',
        externalLink: safeUrl,
        fileName: undefined,
        fileSizeBytes: undefined,
        fileFormat: undefined,
        filePreviewUrl: undefined,
        studentComment: commentCheck.sanitized || undefined,
        isLate: expired,
      },
    };
  },

  gradeSubmission(
    session: AuthSession,
    task: TaskAssignment,
    submission: StudentTaskSubmission,
    rawScore: string,
    rawFeedback: string
  ): ServiceResult<StudentTaskSubmission> {
    if (!authService.hasPermission(session, 'teacher:grade_submissions')) {
      return { ok: false, error: 'Tu rol no tiene permiso para calificar entregas.' };
    }

    if (submission.status === 'Pendiente') {
      return {
        ok: false,
        error: 'No se puede calificar una entrega que el estudiante aún no ha enviado.',
      };
    }

    const numericScore = Number(rawScore);
    if (
      rawScore.trim() === '' ||
      Number.isNaN(numericScore) ||
      numericScore < 0 ||
      numericScore > task.maxScore
    ) {
      return {
        ok: false,
        error: `La nota debe ser un número entre 0 y ${task.maxScore}.`,
      };
    }

    const feedbackCheck = sanitizationService.validateForumText(rawFeedback, {
      fieldName: 'La retroalimentación escrita',
      minLength: 6,
      maxLength: 600,
    });
    if (!feedbackCheck.valid) {
      return { ok: false, error: feedbackCheck.error };
    }

    return {
      ok: true,
      data: {
        ...submission,
        status: 'Calificado',
        score: Number(numericScore.toFixed(1)),
        teacherFeedback: feedbackCheck.sanitized,
        gradedAtLabel: 'Calificado hace un momento',
      },
    };
  },

  triggerTaskPdfDownload(pdf: TaskPdfAttachment, task: TaskAssignment): void {
    if (pdf.objectUrl) {
      const anchor = document.createElement('a');
      anchor.href = pdf.objectUrl;
      anchor.download = pdf.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      return;
    }

    const content = [
      `ENTRE RISAS Y CUENTAS - GUÍA DE ACTIVIDAD`,
      `==================================================`,
      `Asignatura: ${task.courseCode} · ${task.courseTitle}`,
      `Actividad: ${task.title}`,
      `Docente: ${task.createdBy}`,
      `Fecha límite: ${this.formatDueDateLabel(task.dueAtIso)}`,
      `--------------------------------------------------`,
      `Instrucciones:`,
      task.instructions,
    ].join('\n');

    const blob = new Blob([content], { type: 'application/pdf' });
    const fallbackUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = fallbackUrl;
    anchor.download = pdf.fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(fallbackUrl);
  },
};
