import { AuthSession, UserRole } from '../types/auth';
import {
  AcademicReinforcement,
  CourseDetail,
  GradeRecord,
  ReinforcementStatus,
  StudentTaskSubmission,
  TaskAssignment,
  TutoringRequest,
} from '../types/classroom';
import { authService } from './authService';
import { sanitizationService } from './sanitizationService';

export interface CreateReinforcementInput {
  courseId: string;
  studentId: string;
  topic: string;
  reviewGuideSummary: string;
  guidedExerciseText: string;
  complementaryResourceTitle: string;
  complementaryResourceUrl: string;
}

export const reinforcementsService = {
  /**
   * Detecta automáticamente necesidades de refuerzo a partir de:
   * 1) Asignaturas con promedio < 3.5 o estado "En riesgo" / "Reprobado" en el período actual
   * 2) Talleres pendientes o vencidos sin entrega
   * y los combina con los refuerzos asignados manualmente por el docente.
   */
  getReinforcementsForStudent(
    studentId: string,
    courses: CourseDetail[],
    gradeRecords: GradeRecord[],
    tasks: TaskAssignment[],
    submissions: StudentTaskSubmission[],
    storedReinforcements: AcademicReinforcement[],
    autoStatusOverrides: Record<string, ReinforcementStatus>
  ): AcademicReinforcement[] {
    const autoDetected: AcademicReinforcement[] = [];

    const studentCurrentGrades = gradeRecords.filter(
      (g) => g.studentId === studentId && g.period === '2026-II'
    );

    for (const grade of studentCurrentGrades) {
      if (!grade.publishedByTeacher) continue;
      if (grade.average < 3.5 || grade.status !== 'Aprobado') {
        const autoId = `auto-grade-${grade.courseId}-${studentId}`;
        const course = courses.find((c) => c.id === grade.courseId);
        autoDetected.push({
          id: autoId,
          courseId: grade.courseId,
          courseCode: grade.courseCode,
          courseTitle: grade.courseTitle,
          topic: `Plan de nivelación integral · ${grade.courseTitle}`,
          reasonLabel: `Detectado por rendimiento (${grade.average.toFixed(2)}/5.0 · ${grade.status})`,
          sourceType: 'auto_grade',
          targetStudentIds: [studentId],
          reviewGuideSummary:
            course?.overview ??
            `Guía de refuerzo prioritaria para consolidar competencias evaluadas en los cortes 1 y 2 de ${grade.courseTitle}.`,
          guidedExerciseSteps: [
            `Revisa las unidades pendientes de ${grade.courseCode} en la vista del curso o Cursos Interactivos.`,
            `Resuelve el caso práctico de repaso disponible en el Catálogo de Recursos para ${grade.courseCode}.`,
            'Verifica tus resultados con la rúbrica oficial y solicita tutoría si persiste alguna diferencia.',
          ],
          complementaryResourceTitle: `Material base recomendado de ${grade.courseCode}`,
          complementaryResourceUrl: 'https://learn.microsoft.com/es-es/',
          statusByStudentId: {
            [studentId]: autoStatusOverrides[autoId] ?? 'Pendiente',
          },
          assignedBy: 'Diagnóstico Académico Automático',
          createdAtLabel: 'Actualizado hoy',
        });
      }
    }

    for (const task of tasks) {
      const sub = submissions.find(
        (s) => s.taskId === task.id && s.studentId === studentId
      );
      if (!sub || sub.status === 'Pendiente') {
        const isPastDue = new Date(task.dueAtIso).getTime() < Date.now();
        const autoId = `auto-task-${task.id}-${studentId}`;
        autoDetected.push({
          id: autoId,
          courseId: task.courseId,
          courseCode: task.courseCode,
          courseTitle: task.courseTitle,
          topic: `Refuerzo previo a entrega: ${task.title}`,
          reasonLabel: isPastDue
            ? 'Actividad vencida pendiente de cierre'
            : 'Actividad pendiente por entregar',
          sourceType: 'auto_task',
          targetStudentIds: [studentId],
          reviewGuideSummary: task.instructions,
          guidedExerciseSteps: [
            `Prepara el entregable en formato permitido (${task.allowedFormats.join(', ')}).`,
            'Valida paso a paso los criterios técnicos solicitados antes de subir al buzón.',
            isPastDue
              ? 'Solicita apoyo al docente si requieres habilitación de entrega tardía.'
              : 'Realiza una autoevaluación rápida en Cursos Interactivos antes de enviar.',
          ],
          complementaryResourceTitle: `Guía relacionada · ${task.courseCode}`,
          statusByStudentId: {
            [studentId]: autoStatusOverrides[autoId] ?? 'Pendiente',
          },
          assignedBy: 'Alerta Temprana de Entregas',
          createdAtLabel: task.createdAtLabel,
        });
      }
    }

    const teacherAssignedForStudent = storedReinforcements.filter((r) =>
      r.targetStudentIds.includes(studentId)
    );

    return [...teacherAssignedForStudent, ...autoDetected];
  },

  /**
   * Consolida alertas de rendimiento de toda la cohorte para el Docente.
   */
  getCohortLowPerformanceInsights(
    gradeRecords: GradeRecord[],
    tasks: TaskAssignment[],
    submissions: StudentTaskSubmission[]
  ): Array<{
    studentId: string;
    studentName: string;
    studentCode: string;
    courseId: string;
    courseCode: string;
    courseTitle: string;
    reason: string;
    metricLabel: string;
  }> {
    const insights: Array<{
      studentId: string;
      studentName: string;
      studentCode: string;
      courseId: string;
      courseCode: string;
      courseTitle: string;
      reason: string;
      metricLabel: string;
    }> = [];

    for (const rec of gradeRecords) {
      if (rec.period === '2026-II' && (rec.average < 3.5 || rec.status !== 'Aprobado')) {
        insights.push({
          studentId: rec.studentId,
          studentName: rec.studentName,
          studentCode: rec.studentCode,
          courseId: rec.courseId,
          courseCode: rec.courseCode,
          courseTitle: rec.courseTitle,
          reason: `Promedio ${rec.status.toLowerCase()}`,
          metricLabel: `${rec.average.toFixed(2)} / 5.0`,
        });
      }
    }

    for (const sub of submissions) {
      if (sub.status === 'Pendiente') {
        const task = tasks.find((t) => t.id === sub.taskId);
        if (task) {
          insights.push({
            studentId: sub.studentId,
            studentName: sub.studentName,
            studentCode: sub.studentCode,
            courseId: task.courseId,
            courseCode: task.courseCode,
            courseTitle: task.courseTitle,
            reason: `Sin entrega en "${task.title}"`,
            metricLabel: 'Pendiente',
          });
        }
      }
    }

    return insights;
  },

  canStudentManageReinforcement(session: AuthSession): boolean {
    return (
      session.user.role === UserRole.ESTUDIANTE &&
      authService.hasPermission(session, 'student:manage_reinforcements')
    );
  },

  canTeacherManageReinforcement(session: AuthSession): boolean {
    return (
      session.user.role === UserRole.DOCENTE &&
      authService.hasPermission(session, 'teacher:manage_reinforcements')
    );
  },

  createTutoringRequest(
    session: AuthSession,
    input: {
      courseId: string;
      reinforcementId?: string;
      subject: string;
      message: string;
    },
    courses: CourseDetail[]
  ): { ok: true; data: TutoringRequest } | { ok: false; error: string } {
    if (!this.canStudentManageReinforcement(session)) {
      return {
        ok: false,
        error: 'Solo estudiantes autorizados pueden enviar solicitudes de tutoría.',
      };
    }

    const course = courses.find((c) => c.id === input.courseId);
    if (!course) {
      return { ok: false, error: 'Selecciona una asignatura válida.' };
    }

    const subjectCheck = sanitizationService.validateForumText(input.subject, {
      fieldName: 'El asunto de la tutoría',
      minLength: 5,
      maxLength: 120,
    });
    if (!subjectCheck.valid) {
      return { ok: false, error: subjectCheck.error };
    }

    const messageCheck = sanitizationService.validateForumText(input.message, {
      fieldName: 'El detalle de la solicitud',
      minLength: 12,
      maxLength: 450,
    });
    if (!messageCheck.valid) {
      return { ok: false, error: messageCheck.error };
    }

    return {
      ok: true,
      data: {
        id: `tut-${Date.now()}`,
        studentId: session.user.id,
        studentName: session.user.fullName,
        studentCode: session.user.institutionalCode,
        courseId: course.id,
        courseCode: course.code,
        courseTitle: course.title,
        reinforcementId: input.reinforcementId,
        subject: subjectCheck.sanitized,
        message: messageCheck.sanitized,
        status: 'Pendiente',
        createdAtLabel: 'Enviada hace un momento',
      },
    };
  },

  createTeacherReinforcement(
    session: AuthSession,
    input: CreateReinforcementInput,
    courses: CourseDetail[]
  ): { ok: true; data: AcademicReinforcement } | { ok: false; error: string } {
    if (!this.canTeacherManageReinforcement(session)) {
      return {
        ok: false,
        error: 'Permiso denegado: solo Docentes pueden asignar refuerzos académicos.',
      };
    }

    const course = courses.find((c) => c.id === input.courseId);
    if (!course) {
      return { ok: false, error: 'Selecciona una asignatura válida.' };
    }
    if (!input.studentId) {
      return { ok: false, error: 'Selecciona un estudiante destinatario.' };
    }

    const topicCheck = sanitizationService.validateForumText(input.topic, {
      fieldName: 'El tema del refuerzo',
      minLength: 5,
      maxLength: 130,
    });
    if (!topicCheck.valid) {
      return { ok: false, error: topicCheck.error };
    }

    const guideCheck = sanitizationService.validateForumText(input.reviewGuideSummary, {
      fieldName: 'La guía de repaso',
      minLength: 12,
      maxLength: 450,
    });
    if (!guideCheck.valid) {
      return { ok: false, error: guideCheck.error };
    }

    const rawSteps = input.guidedExerciseText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (rawSteps.length === 0) {
      return {
        ok: false,
        error: 'Incluye al menos un paso guiado para el ejercicio de refuerzo.',
      };
    }

    const sanitizedSteps: string[] = [];
    for (const step of rawSteps) {
      const stepCheck = sanitizationService.validateForumText(step, {
        fieldName: 'Cada paso del ejercicio',
        minLength: 4,
        maxLength: 220,
      });
      if (!stepCheck.valid) {
        return { ok: false, error: stepCheck.error };
      }
      sanitizedSteps.push(stepCheck.sanitized);
    }

    const resTitleCheck = sanitizationService.validateForumText(
      input.complementaryResourceTitle || `Guía complementaria ${course.code}`,
      {
        fieldName: 'El título del recurso complementario',
        minLength: 4,
        maxLength: 120,
      }
    );
    if (!resTitleCheck.valid) {
      return { ok: false, error: resTitleCheck.error };
    }

    let safeComplementaryUrl: string | undefined;
    if (input.complementaryResourceUrl.trim()) {
      const urlCheck = sanitizationService.validateStrictHttpsUrl(
        input.complementaryResourceUrl,
        'resource'
      );
      if (!urlCheck.valid) {
        return { ok: false, error: urlCheck.error };
      }
      safeComplementaryUrl = urlCheck.normalizedUrl;
    }

    return {
      ok: true,
      data: {
        id: `ref-doc-${Date.now()}`,
        courseId: course.id,
        courseCode: course.code,
        courseTitle: course.title,
        topic: topicCheck.sanitized,
        reasonLabel: 'Asignado por docente · Plan personalizado',
        sourceType: 'teacher_assigned',
        targetStudentIds: [input.studentId],
        reviewGuideSummary: guideCheck.sanitized,
        guidedExerciseSteps: sanitizedSteps,
        complementaryResourceTitle: resTitleCheck.sanitized,
        complementaryResourceUrl: safeComplementaryUrl,
        statusByStudentId: {
          [input.studentId]: 'Pendiente',
        },
        assignedBy: session.user.fullName,
        createdAtLabel: 'Asignado ahora',
      },
    };
  },

  respondToTutoringRequest(
    session: AuthSession,
    request: TutoringRequest,
    responseText: string
  ): { ok: true; data: TutoringRequest } | { ok: false; error: string } {
    if (!this.canTeacherManageReinforcement(session)) {
      return {
        ok: false,
        error: 'Permiso denegado: solo Docentes pueden responder solicitudes de tutoría.',
      };
    }

    const responseCheck = sanitizationService.validateForumText(responseText, {
      fieldName: 'La respuesta docente',
      minLength: 8,
      maxLength: 500,
    });
    if (!responseCheck.valid) {
      return { ok: false, error: responseCheck.error };
    }

    return {
      ok: true,
      data: {
        ...request,
        status: 'Respondida',
        teacherResponse: responseCheck.sanitized,
        respondedBy: session.user.fullName,
        respondedAtLabel: 'Respondida ahora',
      },
    };
  },
};
