import { RoleDefinition, UserRole } from '../types/auth';

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  [UserRole.ESTUDIANTE]: {
    role: UserRole.ESTUDIANTE,
    label: 'Estudiante',
    shortDescription:
      'Acceso a módulos técnicos, cursos interactivos, recursos, refuerzos y entregas.',
    accessScopeSummary:
      'Consulta y favoritos en catálogo · Cursos interactivos · Solicitud de tutorías',
    defaultRouteId: 'est-dashboard',
    permissions: [
      'student:view_courses',
      'student:submit_assignments',
      'student:view_grades',
      'student:use_tech_lab',
      'student:manage_own_profile',
      'student:view_resources',
      'student:access_interactive_courses',
      'student:manage_reinforcements',
      'student:participate_forums_quizzes',
      'student:submit_teacher_evaluation',
      'platform:rate_app',
    ],
  },
  [UserRole.DOCENTE]: {
    role: UserRole.DOCENTE,
    label: 'Docente',
    shortDescription:
      'Gestión de cohortes, rúbricas, foros, cuestionarios, recursos y refuerzos.',
    accessScopeSummary:
      'Evaluación de entregas · Foros y cuestionarios · Asignación de refuerzos',
    defaultRouteId: 'doc-dashboard',
    permissions: [
      'teacher:view_groups',
      'teacher:grade_submissions',
      'teacher:manage_materials',
      'teacher:view_cohort_analytics',
      'teacher:manage_live_classes',
      'teacher:manage_reinforcements',
      'teacher:manage_own_profile',
      'teacher:manage_forums_quizzes',
      'platform:rate_app',
    ],
  },
  [UserRole.ADMINISTRADOR]: {
    role: UserRole.ADMINISTRADOR,
    label: 'Administrador',
    shortDescription:
      'Gobierno institucional, usuarios, programas, evaluación docente y auditoría RBAC.',
    accessScopeSummary:
      'Control de usuarios · Evaluación docente exclusiva · Auditoría RBAC',
    defaultRouteId: 'adm-dashboard',
    permissions: [
      'admin:view_institutional_metrics',
      'admin:manage_users',
      'admin:manage_programs',
      'admin:view_rbac_audit',
      'admin:manage_settings',
      'admin:manage_live_classes',
      'admin:manage_resources',
      'admin:manage_forums_quizzes',
      'admin:view_teacher_evaluations',
      'platform:rate_app',
    ],
  },
};

export const ROLE_DEFAULT_AVATARS: Record<UserRole, string> = {
  [UserRole.ESTUDIANTE]: '/src/assets/images/avatar_estudiante_1795358961348.jpg',
  [UserRole.DOCENTE]: '/src/assets/images/avatar_docente_1795358961328.jpg',
  [UserRole.ADMINISTRADOR]: '/src/assets/images/avatar_administrador_1795358961922.jpg',
};
