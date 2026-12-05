import { AuthSession } from '../types/auth';
import {
  AcademicPeriod,
  AcademicStatus,
  GradeRecord,
  StudentTaskSubmission,
  TaskAssignment,
} from '../types/classroom';
import { authService } from './authService';

export const GRADE_WEIGHTS = {
  corte1: 0.3,
  corte2: 0.3,
  proyectoFinal: 0.4,
} as const;

export type GradeValidationResult =
  | { ok: true; value: number }
  | { ok: false; error: string };

export const gradesService = {
  validateGradeValue(rawValue: string | number, fieldLabel = 'La calificación'): GradeValidationResult {
    const str = String(rawValue).trim().replace(',', '.');
    if (str === '') {
      return { ok: false, error: `${fieldLabel} es obligatoria.` };
    }

    const numeric = Number(str);
    if (!Number.isFinite(numeric)) {
      return { ok: false, error: `${fieldLabel} debe ser un valor numérico válido.` };
    }

    if (numeric < 0 || numeric > 5) {
      return {
        ok: false,
        error: `${fieldLabel} debe estar estrictamente entre 0.0 y 5.0.`,
      };
    }

    return {
      ok: true,
      value: Number(numeric.toFixed(1)),
    };
  },

  calculateWeightedAverage(corte1: number, corte2: number, proyectoFinal: number): number {
    const raw =
      corte1 * GRADE_WEIGHTS.corte1 +
      corte2 * GRADE_WEIGHTS.corte2 +
      proyectoFinal * GRADE_WEIGHTS.proyectoFinal;
    return Number(raw.toFixed(2));
  },

  resolveAcademicStatus(average: number): AcademicStatus {
    if (average >= 3.5) return 'Aprobado';
    if (average >= 3.0) return 'En riesgo';
    return 'Reprobado';
  },

  getStudentGrades(
    session: AuthSession,
    records: GradeRecord[],
    periodFilter: 'Todos' | AcademicPeriod
  ): GradeRecord[] {
    if (!authService.hasPermission(session, 'student:view_grades')) {
      return [];
    }
    return records.filter((rec) => {
      if (rec.studentId !== session.user.id) return false;
      if (periodFilter !== 'Todos' && rec.period !== periodFilter) return false;
      return true;
    });
  },

  calculateCumulativeGpa(records: GradeRecord[]): number {
    const published = records.filter((r) => r.publishedByTeacher);
    if (published.length === 0) return 0;
    const totalCredits = published.reduce((acc, r) => acc + r.credits, 0);
    if (totalCredits === 0) {
      const simpleAvg =
        published.reduce((acc, r) => acc + r.average, 0) / published.length;
      return Number(simpleAvg.toFixed(2));
    }
    const weightedSum = published.reduce((acc, r) => acc + r.average * r.credits, 0);
    return Number((weightedSum / totalCredits).toFixed(2));
  },

  updateGradeRecord(
    session: AuthSession,
    record: GradeRecord,
    corte1Raw: string,
    corte2Raw: string,
    proyectoRaw: string
  ): { ok: true; data: GradeRecord } | { ok: false; error: string } {
    if (!authService.hasPermission(session, 'teacher:grade_submissions')) {
      return { ok: false, error: 'Tu rol no tiene permiso para modificar la sábana de notas.' };
    }

    const c1 = this.validateGradeValue(corte1Raw, 'Corte 1');
    if (!c1.ok) return c1;

    const c2 = this.validateGradeValue(corte2Raw, 'Corte 2');
    if (!c2.ok) return c2;

    const pf = this.validateGradeValue(proyectoRaw, 'Proyecto Final');
    if (!pf.ok) return pf;

    const average = this.calculateWeightedAverage(c1.value, c2.value, pf.value);
    const status = this.resolveAcademicStatus(average);

    return {
      ok: true,
      data: {
        ...record,
        corte1: c1.value,
        corte2: c2.value,
        proyectoFinal: pf.value,
        average,
        status,
        updatedAtLabel: 'Publicada hace un momento',
        publishedByTeacher: true,
      },
    };
  },

  /**
   * Calcula el promedio de entregas calificadas de un estudiante en un curso específico
   * para mantener sincronizada la Zona de Entregas con la Sábana de Notas.
   */
  getEvaluatedSubmissionsSummaryForCourse(
    courseCode: string,
    studentId: string,
    tasks: TaskAssignment[],
    submissions: StudentTaskSubmission[]
  ): { count: number; averageScore: number | null } {
    const courseTaskIds = new Set(
      tasks.filter((t) => t.courseCode === courseCode).map((t) => t.id)
    );
    const graded = submissions.filter(
      (s) =>
        s.studentId === studentId &&
        courseTaskIds.has(s.taskId) &&
        s.status === 'Calificado' &&
        typeof s.score === 'number'
    );

    if (graded.length === 0) {
      return { count: 0, averageScore: null };
    }

    const avg =
      graded.reduce((sum, s) => sum + (s.score ?? 0), 0) / graded.length;
    return {
      count: graded.length,
      averageScore: Number(avg.toFixed(2)),
    };
  },
};
