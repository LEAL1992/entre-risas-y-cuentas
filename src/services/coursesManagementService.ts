import { AuthSession, UserRole } from '../types/auth';
import {
  CourseAttendanceSummary,
  CourseDetail,
  CourseUnit,
  GradeRecord,
  InstitutionalUserRecord,
  ModuleStatus,
} from '../types/classroom';
import { authService } from './authService';
import { sanitizationService } from './sanitizationService';

export interface CourseUnitDraft {
  id: string;
  title: string;
  summary: string;
  durationHours: number;
  topicsText: string;
  completed?: boolean;
}

export interface SaveCourseInput {
  code: string;
  title: string;
  instructorId: string;
  schedule: string;
  techStack: string;
  status: ModuleStatus;
  credits: number;
  nextSession: string;
  overview: string;
  units: CourseUnitDraft[];
}

export type CourseMutationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface CourseTemplatePreset {
  id: string;
  label: string;
  description: string;
  codePrefix: string;
  title: string;
  techStack: string;
  credits: number;
  schedule: string;
  overview: string;
  units: Omit<CourseUnitDraft, 'id'>[];
}

export const COURSE_TEMPLATES: CourseTemplatePreset[] = [
  {
    id: 'blank',
    label: 'Materia en blanco',
    description: 'Estructura limpia con 1 semana inicial para personalizar desde cero.',
    codePrefix: 'MATER',
    title: '',
    techStack: '',
    credits: 3,
    schedule: 'Mar y Jue · 18:30 – 20:30',
    overview: '',
    units: [
      {
        title: 'Fundamentos e introducción al módulo',
        summary: 'Contextualización normativa, herramientas y alcances prácticos.',
        durationHours: 4,
        topicsText: 'Conceptos base del área\nConfiguración inicial del entorno',
      },
    ],
  },
  {
    id: 'contable',
    label: 'Contabilidad & ERP',
    description: 'Plantilla de 4 semanas orientada a NIIF, facturación electrónica y ERP.',
    codePrefix: 'CONT',
    title: 'Gestión Tributaria y ERP Cloud',
    techStack: 'Siigo Cloud · Odoo ERP · NIIF',
    credits: 3,
    schedule: 'Lun y Mié · 18:30 – 20:30',
    overview:
      'Aplicación práctica de normas contables y tributarias mediante parametrización de software ERP en la nube, liquidación de impuestos y cierre automatizado.',
    units: [
      {
        title: 'Parametrización de Cuentas e Impuestos',
        summary: 'Creación de catálogo NIIF, terceros y centros de costos.',
        durationHours: 4,
        topicsText: 'Estructura del plan de cuentas\nConfiguración de IVA y retenciones',
      },
      {
        title: 'Documentos Soporte y Validación XML',
        summary: 'Emisión, recepción y control de consecutivos electrónicos.',
        durationHours: 4,
        topicsText: 'Facturación electrónica y notas crédito\nVerificación de anexos técnicos',
      },
      {
        title: 'Conciliación y Flujo de Tesorería',
        summary: 'Cruce automático de extractos bancarios y cuentas por pagar.',
        durationHours: 4,
        topicsText: 'Importación de extractos CSV\nReglas de conciliación automática',
      },
      {
        title: 'Cierre de Período y Reportes Gerenciales',
        summary: 'Generación de balances y estados financieros auditables.',
        durationHours: 4,
        topicsText: 'Ajustes de cierre contable\nExportación de informes financieros',
      },
    ],
  },
  {
    id: 'automatizacion',
    label: 'Automatización & RPA',
    description: 'Plantilla de 3 semanas para flujos ETL, macros y ahorro operativo.',
    codePrefix: 'AUTO',
    title: 'Automatización Administrativa Aplicada',
    techStack: 'Power Query · Excel VBA · Flujos RPA',
    credits: 3,
    schedule: 'Mar y Jue · 19:00 – 21:00',
    overview:
      'Diseño e implementación de flujos repetitivos cero-errores para depuración de bases administrativas, consolidación automática de reportes y control operativo.',
    units: [
      {
        title: 'Transformación ETL con Power Query',
        summary: 'Limpieza de archivos sucios y consolidación desde carpetas.',
        durationHours: 4,
        topicsText: 'Normalización de fechas y textos\nUnión automática de libros mensuales',
      },
      {
        title: 'Automatización con Macros y Validaciones',
        summary: 'Formularios de captura segura y generación automática de actas.',
        durationHours: 4,
        topicsText: 'Validación previa de registros\nExportación masiva en PDF',
      },
      {
        title: 'Orquestación de Aprobaciones RPA',
        summary: 'Alertas automáticas de cartera, compras y bitácora auditable.',
        durationHours: 4,
        topicsText: 'Disparadores por correo y formularios\nTrazabilidad de ejecuciones',
      },
    ],
  },
  {
    id: 'analitica',
    label: 'Analítica & Power BI',
    description: 'Plantilla de 3 semanas enfocada en tableros KPI y toma de decisiones.',
    codePrefix: 'ANLY',
    title: 'Inteligencia Financiera y Tableros KPI',
    techStack: 'Power BI · DAX · Modelado Estándar',
    credits: 3,
    schedule: 'Sáb · 08:00 – 11:00',
    overview:
      'Construcción de modelos dimensionales, cálculo de indicadores financieros con DAX y diseño de tableros ejecutivos para seguimiento presupuestal.',
    units: [
      {
        title: 'Modelado de Datos Financieros',
        summary: 'Relaciones entre tablas de hechos presupuestales y dimensiones.',
        durationHours: 4,
        topicsText: 'Esquema estrella administrativo\nTabla calendario y cierre fiscal',
      },
      {
        title: 'Indicadores Clave con Lenguaje DAX',
        summary: 'Variación presupuestal, margen y comparativos intermensuales.',
        durationHours: 4,
        topicsText: 'CALCULATE, SUMX y DIVIDE\nIndicadores de liquidez y rotación',
      },
      {
        title: 'Visualización Ejecutiva y Publicación',
        summary: 'Jerarquía visual, filtros por sede y seguridad de acceso.',
        durationHours: 4,
        topicsText: 'Diseño limpio de tableros gerenciales\nSeguridad por rol en informes',
      },
    ],
  },
];

const VALID_STATUSES: ModuleStatus[] = ['En curso', 'Evaluación próxima', 'Completado'];

export const coursesManagementService = {
  canManageAllCourses(session: AuthSession): boolean {
    return (
      session.user.role === UserRole.ADMINISTRADOR &&
      authService.hasPermission(session, 'admin:manage_programs')
    );
  },

  canCreateCourses(session: AuthSession): boolean {
    if (this.canManageAllCourses(session)) return true;
    return (
      session.user.role === UserRole.DOCENTE &&
      authService.hasPermission(session, 'teacher:view_groups') &&
      authService.hasPermission(session, 'teacher:manage_materials')
    );
  },

  canEditCourse(session: AuthSession, course: CourseDetail): boolean {
    if (this.canManageAllCourses(session)) return true;
    if (
      session.user.role === UserRole.DOCENTE &&
      authService.hasPermission(session, 'teacher:manage_materials')
    ) {
      return course.instructorId === session.user.id;
    }
    return false;
  },

  canDeleteCourse(session: AuthSession, course: CourseDetail): boolean {
    return this.canEditCourse(session, course);
  },

  suggestNextCode(prefix: string, existingCourses: CourseDetail[]): string {
    const normalizedPrefix =
      prefix
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6) || 'MATER';

    let num = 101 + existingCourses.length;
    let candidate = `${normalizedPrefix}-${num}`;
    const usedCodes = new Set(existingCourses.map((c) => c.code.toUpperCase()));
    while (usedCodes.has(candidate) && num < 999) {
      num += 1;
      candidate = `${normalizedPrefix}-${num}`;
    }
    return candidate;
  },

  validateAndBuildCourse(
    session: AuthSession,
    input: SaveCourseInput,
    existingCourses: CourseDetail[],
    institutionalUsers: InstitutionalUserRecord[],
    editingCourse?: CourseDetail
  ): CourseMutationResult<CourseDetail> {
    if (editingCourse) {
      if (!this.canEditCourse(session, editingCourse)) {
        return {
          ok: false,
          error:
            'No tienes permiso para modificar esta materia. Solo el docente titular asignado o un administrador puede editarla.',
        };
      }
    } else if (!this.canCreateCourses(session)) {
      return {
        ok: false,
        error: 'Tu rol actual no tiene permisos para crear nuevas materias.',
      };
    }

    const normalizedCode = input.code
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '-');

    if (!/^[A-Z0-9]{2,6}-[A-Z0-9]{2,5}$/.test(normalizedCode)) {
      return {
        ok: false,
        error:
          'El código de la materia debe tener formato institucional (ej. CONT-305 o GEST-102).',
      };
    }

    const duplicateCode = existingCourses.some(
      (c) =>
        c.code.toUpperCase() === normalizedCode &&
        c.id !== editingCourse?.id
    );
    if (duplicateCode) {
      return {
        ok: false,
        error: `Ya existe una materia registrada con el código ${normalizedCode}. Usa un código distinto.`,
      };
    }

    const titleCheck = sanitizationService.validateForumText(input.title, {
      fieldName: 'El nombre de la materia',
      minLength: 4,
      maxLength: 90,
    });
    if (!titleCheck.valid) {
      return { ok: false, error: titleCheck.error };
    }

    const stackCheck = sanitizationService.validateForumText(input.techStack, {
      fieldName: 'Las herramientas / enfoque tech',
      minLength: 3,
      maxLength: 80,
    });
    if (!stackCheck.valid) {
      return { ok: false, error: stackCheck.error };
    }

    const scheduleCheck = sanitizationService.validateForumText(input.schedule, {
      fieldName: 'El horario',
      minLength: 4,
      maxLength: 60,
    });
    if (!scheduleCheck.valid) {
      return { ok: false, error: scheduleCheck.error };
    }

    const nextSessionCheck = sanitizationService.validateOptionalSafeText(
      input.nextSession,
      'La próxima sesión',
      45
    );
    if (!nextSessionCheck.valid) {
      return { ok: false, error: nextSessionCheck.error };
    }

    const overviewCheck = sanitizationService.validateForumText(input.overview, {
      fieldName: 'La descripción académica',
      minLength: 15,
      maxLength: 380,
    });
    if (!overviewCheck.valid) {
      return { ok: false, error: overviewCheck.error };
    }

    if (!Number.isInteger(input.credits) || input.credits < 1 || input.credits > 6) {
      return {
        ok: false,
        error: 'Los créditos académicos deben ser un número entero entre 1 y 6.',
      };
    }

    if (!VALID_STATUSES.includes(input.status)) {
      return { ok: false, error: 'Selecciona un estado válido para la materia.' };
    }

    // Control estricto de asignación docente para evitar escalada o suplantación
    const effectiveInstructorId = this.canManageAllCourses(session)
      ? input.instructorId
      : session.user.id;

    const assignedTeacher = institutionalUsers.find(
      (u) =>
        u.id === effectiveInstructorId &&
        u.role === UserRole.DOCENTE &&
        u.status === 'Activo'
    );

    let instructorName = session.user.fullName;
    if (assignedTeacher) {
      instructorName = assignedTeacher.fullName.startsWith('Prof.')
        ? assignedTeacher.fullName
        : `Prof. ${assignedTeacher.fullName}`;
    } else if (this.canManageAllCourses(session)) {
      return {
        ok: false,
        error: 'Selecciona un docente titular activo para asignar a la materia.',
      };
    } else if (!instructorName.startsWith('Prof.')) {
      instructorName = `Prof. ${instructorName}`;
    }

    if (!input.units || input.units.length === 0) {
      return {
        ok: false,
        error: 'Agrega al menos 1 unidad o semana temática para la materia.',
      };
    }

    const sanitizedUnits: CourseUnit[] = [];
    for (let index = 0; index < input.units.length; index++) {
      const unitDraft = input.units[index];
      const unitTitleCheck = sanitizationService.validateForumText(unitDraft.title, {
        fieldName: `El título de la Semana ${index + 1}`,
        minLength: 4,
        maxLength: 100,
      });
      if (!unitTitleCheck.valid) {
        return { ok: false, error: unitTitleCheck.error };
      }

      const unitSummaryCheck = sanitizationService.validateForumText(unitDraft.summary, {
        fieldName: `El resumen de la Semana ${index + 1}`,
        minLength: 6,
        maxLength: 180,
      });
      if (!unitSummaryCheck.valid) {
        return { ok: false, error: unitSummaryCheck.error };
      }

      const durationHours = Number(unitDraft.durationHours);
      if (!Number.isFinite(durationHours) || durationHours < 1 || durationHours > 20) {
        return {
          ok: false,
          error: `Las horas de la Semana ${index + 1} deben estar entre 1 y 20.`,
        };
      }

      const rawTopics = unitDraft.topicsText
        .split(/\n|;/)
        .map((t) => t.trim())
        .filter(Boolean);

      if (rawTopics.length === 0) {
        return {
          ok: false,
          error: `Agrega al menos un tema clave en la Semana ${index + 1}.`,
        };
      }

      const sanitizedTopics: string[] = [];
      for (const rawTopic of rawTopics) {
        const topicCheck = sanitizationService.validateForumText(rawTopic, {
          fieldName: `Tema de la Semana ${index + 1}`,
          minLength: 3,
          maxLength: 110,
        });
        if (!topicCheck.valid) {
          return { ok: false, error: topicCheck.error };
        }
        sanitizedTopics.push(topicCheck.sanitized);
      }

      const existingUnit = editingCourse?.units.find((u) => u.id === unitDraft.id);
      sanitizedUnits.push({
        id: existingUnit?.id ?? unitDraft.id ?? `unit-${Date.now()}-${index + 1}`,
        weekNumber: index + 1,
        title: unitTitleCheck.sanitized,
        summary: unitSummaryCheck.sanitized,
        durationHours: Math.round(durationHours),
        completed: existingUnit?.completed ?? Boolean(unitDraft.completed),
        topics: sanitizedTopics,
      });
    }

    const completedUnitsCount = sanitizedUnits.filter((u) => u.completed).length;
    const progressPercent = editingCourse
      ? Math.round((completedUnitsCount / Math.max(sanitizedUnits.length, 1)) * 100)
      : input.status === 'Completado'
        ? 100
        : 0;

    const randSuffix =
      globalThis.crypto?.getRandomValues?.(new Uint32Array(1))[0]?.toString(36) ??
      String(Date.now());

    const builtCourse: CourseDetail = {
      id: editingCourse?.id ?? `mod-${Date.now()}-${randSuffix}`,
      code: normalizedCode,
      title: titleCheck.sanitized,
      instructor: instructorName,
      instructorId: effectiveInstructorId,
      schedule: scheduleCheck.sanitized,
      techStack: stackCheck.sanitized,
      status: input.status,
      progressPercent,
      currentGrade: editingCourse?.currentGrade ?? 0,
      nextSession: nextSessionCheck.sanitized || 'Por confirmar en aula',
      pendingTasksCount: editingCourse?.pendingTasksCount ?? 0,
      credits: input.credits,
      overview: overviewCheck.sanitized,
      units: sanitizedUnits,
      materials: editingCourse?.materials ?? [],
      forumPosts: editingCourse?.forumPosts ?? [],
    };

    return { ok: true, data: builtCourse };
  },

  buildInitialAttendanceSummary(course: CourseDetail): CourseAttendanceSummary {
    return {
      courseId: course.id,
      courseCode: course.code,
      courseTitle: course.title,
      attendedSessions: 0,
      totalSessions: 0,
      percentage: 100,
      lastSessionDate: 'Sin sesiones aún',
      lastSessionStatus: 'Presente',
    };
  },

  buildInitialGradeRecords(
    course: CourseDetail,
    activeStudents: InstitutionalUserRecord[]
  ): GradeRecord[] {
    return activeStudents.map((student) => ({
      id: `grd-262-${course.id}-${student.id}`,
      period: '2026-II',
      courseId: course.id,
      courseCode: course.code,
      courseTitle: course.title,
      credits: course.credits,
      instructorName: course.instructor,
      studentId: student.id,
      studentName: student.fullName,
      studentCode: student.code,
      corte1: 0,
      corte2: 0,
      proyectoFinal: 0,
      average: 0,
      status: 'En riesgo',
      updatedAtLabel: 'Pendiente de evaluación',
      publishedByTeacher: false,
    }));
  },
};
