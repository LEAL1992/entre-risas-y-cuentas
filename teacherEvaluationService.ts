import { AuthSession, UserRole } from '../types/auth';
import {
  AcademicPeriod,
  CourseDetail,
  EvaluationCriterionKey,
  InstitutionalUserRecord,
  TeacherEvaluationRecord,
  TeacherEvaluationStatus,
} from '../types/classroom';
import { authService } from './authService';
import { sanitizationService } from './sanitizationService';

const TEACHER_EVALUATIONS_STORAGE_KEY = 'eryc_teacher_evaluations_exclusive_v2_clean';

type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };

export interface EvaluationCriterionMeta {
  key: EvaluationCriterionKey;
  label: string;
  description: string;
}

export const TEACHER_EVALUATION_CRITERIA: EvaluationCriterionMeta[] = [
  {
    key: 'clarity',
    label: 'Dominio temático y claridad explicativa',
    description: 'Explica los conceptos técnicos y normativos con orden y ejemplos comprensibles.',
  },
  {
    key: 'techTools',
    label: 'Uso de herramientas tecnológicas',
    description: 'Integra ERP, hojas de cálculo, automatización o plataformas cloud en clase.',
  },
  {
    key: 'feedback',
    label: 'Acompañamiento y retroalimentación',
    description: 'Responde inquietudes oportunamente y entrega comentarios útiles en talleres.',
  },
  {
    key: 'respect',
    label: 'Trato respetuoso y participación',
    description: 'Promueve un ambiente inclusivo, participativo y de respeto en el aula.',
  },
  {
    key: 'activities',
    label: 'Pertinencia de actividades y evaluaciones',
    description: 'Las tareas, foros y exámenes guardan coherencia con lo enseñado en clase.',
  },
];

export interface TeacherAggregateSummary {
  teacherId: string;
  teacherName: string;
  teacherCode: string;
  evaluationsCount: number;
  overallAverage: number;
  criteriaAverages: Record<EvaluationCriterionKey, number>;
  coursesEvaluated: string[];
  standingLabel: 'Sobresaliente' | 'Satisfactorio' | 'Requiere seguimiento';
}

export interface EvaluableTeacherOption {
  teacherId: string;
  teacherName: string;
  teacherCode: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
}

function createSecureSuffix(): string {
  const bytes = new Uint8Array(4);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const teacherEvaluationService = {
  loadEvaluations(fallback: TeacherEvaluationRecord[]): TeacherEvaluationRecord[] {
    try {
      const raw = localStorage.getItem(TEACHER_EVALUATIONS_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as TeacherEvaluationRecord[]) : fallback;
    } catch {
      return fallback;
    }
  },

  saveEvaluations(records: TeacherEvaluationRecord[]): void {
    try {
      localStorage.setItem(TEACHER_EVALUATIONS_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignora restricciones de almacenamiento
    }
  },

  canStudentSubmitEvaluation(session: AuthSession | null): boolean {
    if (!session) return false;
    return (
      session.user.role === UserRole.ESTUDIANTE &&
      authService.hasPermission(session, 'student:submit_teacher_evaluation')
    );
  },

  /**
   * Control estricto: ÚNICAMENTE el rol Administrador puede leer evaluaciones docentes.
   * Los Docentes y Estudiantes nunca tienen acceso a este repositorio.
   */
  canAdminReadEvaluations(session: AuthSession | null): boolean {
    if (!session) return false;
    return (
      session.user.role === UserRole.ADMINISTRADOR &&
      authService.hasPermission(session, 'admin:view_teacher_evaluations')
    );
  },

  getExclusiveAdminEvaluations(
    session: AuthSession | null,
    allEvaluations: TeacherEvaluationRecord[]
  ): TeacherEvaluationRecord[] {
    if (!this.canAdminReadEvaluations(session)) {
      return [];
    }
    return allEvaluations.filter(
      (ev) => ev.exclusiveRecipientRole === UserRole.ADMINISTRADOR
    );
  },

  getEvaluableTeacherOptionsForStudent(
    session: AuthSession,
    courses: CourseDetail[],
    users: InstitutionalUserRecord[]
  ): EvaluableTeacherOption[] {
    const assignedIds = session.user.assignedCourseIds;
    const studentCourses =
      assignedIds && assignedIds.length > 0
        ? courses.filter((c) => assignedIds.includes(c.id))
        : courses;

    return studentCourses.map((course) => {
      const matchedTeacher = users.find(
        (u) => u.id === course.instructorId && u.role === UserRole.DOCENTE
      );
      return {
        teacherId: course.instructorId,
        teacherName: matchedTeacher?.fullName ?? course.instructor.replace(/^Prof\.\s*/i, ''),
        teacherCode: matchedTeacher?.code ?? `DOC-${course.code}`,
        courseId: course.id,
        courseCode: course.code,
        courseTitle: course.title,
      };
    });
  },

  submitTeacherEvaluation(
    session: AuthSession,
    existingEvaluations: TeacherEvaluationRecord[],
    payload: {
      period: AcademicPeriod;
      option: EvaluableTeacherOption;
      isConfidential: boolean;
      ratings: Record<EvaluationCriterionKey, number>;
      strengthsComment: string;
      improvementComment: string;
    }
  ): ServiceResult<TeacherEvaluationRecord> {
    if (!this.canStudentSubmitEvaluation(session)) {
      return {
        ok: false,
        error: 'Solo los estudiantes activos pueden enviar evaluaciones docentes.',
      };
    }

    const alreadySubmitted = existingEvaluations.some(
      (ev) =>
        ev.studentId === session.user.id &&
        ev.teacherId === payload.option.teacherId &&
        ev.courseId === payload.option.courseId &&
        ev.period === payload.period
    );

    if (alreadySubmitted) {
      return {
        ok: false,
        error: `Ya enviaste una evaluación para ${payload.option.teacherName} en ${payload.option.courseCode} (${payload.period}).`,
      };
    }

    const ratingValues: number[] = [];
    for (const crit of TEACHER_EVALUATION_CRITERIA) {
      const val = payload.ratings[crit.key];
      if (!Number.isFinite(val) || val < 1 || val > 5) {
        return {
          ok: false,
          error: `Debes calificar de 1 a 5 el criterio "${crit.label}".`,
        };
      }
      ratingValues.push(Math.round(val));
    }

    const strengthsCheck = sanitizationService.validateForumText(
      payload.strengthsComment,
      {
        fieldName: 'Aspectos destacados',
        minLength: 10,
        maxLength: 600,
      }
    );
    if (!strengthsCheck.valid) {
      return { ok: false, error: strengthsCheck.error };
    }

    const improvementCheck = sanitizationService.validateOptionalSafeText(
      payload.improvementComment,
      'Sugerencias de mejora',
      600
    );
    if (!improvementCheck.valid) {
      return { ok: false, error: improvementCheck.error };
    }

    const sum = ratingValues.reduce((acc, n) => acc + n, 0);
    const overallScore = Number((sum / ratingValues.length).toFixed(2));
    const now = new Date();
    const formattedTime = now.toTimeString().slice(0, 5);

    return {
      ok: true,
      data: {
        id: `teval-${Date.now()}-${createSecureSuffix()}`,
        period: payload.period,
        teacherId: payload.option.teacherId,
        teacherName: payload.option.teacherName,
        teacherCode: payload.option.teacherCode,
        courseId: payload.option.courseId,
        courseCode: payload.option.courseCode,
        courseTitle: payload.option.courseTitle,
        studentId: session.user.id,
        studentLabel: payload.isConfidential
          ? 'Confidencial (Estudiante verificado)'
          : `${session.user.fullName} (${session.user.institutionalCode})`,
        isConfidential: payload.isConfidential,
        ratings: {
          clarity: Math.round(payload.ratings.clarity),
          techTools: Math.round(payload.ratings.techTools),
          feedback: Math.round(payload.ratings.feedback),
          respect: Math.round(payload.ratings.respect),
          activities: Math.round(payload.ratings.activities),
        },
        overallScore,
        strengthsComment: strengthsCheck.sanitized,
        improvementComment:
          improvementCheck.sanitized || 'Sin observaciones adicionales registradas.',
        submittedAtIso: now.toISOString(),
        submittedAtLabel: `Hoy · ${formattedTime} h`,
        adminStatus: 'Nueva',
        exclusiveRecipientRole: UserRole.ADMINISTRADOR,
      },
    };
  },

  updateEvaluationFollowUp(
    session: AuthSession,
    record: TeacherEvaluationRecord,
    nextStatus: TeacherEvaluationStatus,
    rawAdminNote: string
  ): ServiceResult<TeacherEvaluationRecord> {
    if (!this.canAdminReadEvaluations(session)) {
      return {
        ok: false,
        error: 'Acceso exclusivo de Administración para gestionar evaluaciones docentes.',
      };
    }

    const noteCheck = sanitizationService.validateOptionalSafeText(
      rawAdminNote,
      'Nota administrativa',
      500
    );
    if (!noteCheck.valid) {
      return { ok: false, error: noteCheck.error };
    }

    return {
      ok: true,
      data: {
        ...record,
        adminStatus: nextStatus,
        adminNote: noteCheck.sanitized || undefined,
      },
    };
  },

  aggregateByTeacher(
    session: AuthSession,
    evaluations: TeacherEvaluationRecord[]
  ): TeacherAggregateSummary[] {
    const authorized = this.getExclusiveAdminEvaluations(session, evaluations);
    const grouped = new Map<string, TeacherEvaluationRecord[]>();

    for (const ev of authorized) {
      const bucket = grouped.get(ev.teacherId) ?? [];
      bucket.push(ev);
      grouped.set(ev.teacherId, bucket);
    }

    const summaries: TeacherAggregateSummary[] = [];
    for (const [teacherId, items] of grouped.entries()) {
      const count = items.length;
      const overallAverage = Number(
        (items.reduce((acc, item) => acc + item.overallScore, 0) / count).toFixed(2)
      );

      const criteriaAverages: Record<EvaluationCriterionKey, number> = {
        clarity: Number(
          (items.reduce((acc, i) => acc + i.ratings.clarity, 0) / count).toFixed(2)
        ),
        techTools: Number(
          (items.reduce((acc, i) => acc + i.ratings.techTools, 0) / count).toFixed(2)
        ),
        feedback: Number(
          (items.reduce((acc, i) => acc + i.ratings.feedback, 0) / count).toFixed(2)
        ),
        respect: Number(
          (items.reduce((acc, i) => acc + i.ratings.respect, 0) / count).toFixed(2)
        ),
        activities: Number(
          (items.reduce((acc, i) => acc + i.ratings.activities, 0) / count).toFixed(2)
        ),
      };

      const coursesEvaluated = Array.from(new Set(items.map((i) => i.courseCode)));
      const standingLabel =
        overallAverage >= 4.4
          ? 'Sobresaliente'
          : overallAverage >= 3.5
            ? 'Satisfactorio'
            : 'Requiere seguimiento';

      summaries.push({
        teacherId,
        teacherName: items[0].teacherName,
        teacherCode: items[0].teacherCode,
        evaluationsCount: count,
        overallAverage,
        criteriaAverages,
        coursesEvaluated,
        standingLabel,
      });
    }

    return summaries.sort((a, b) => b.overallAverage - a.overallAverage);
  },
};
