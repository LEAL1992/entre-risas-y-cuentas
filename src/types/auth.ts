export enum UserRole {
  ESTUDIANTE = 'estudiante',
  DOCENTE = 'docente',
  ADMINISTRADOR = 'administrador',
}

export type Permission =
  | 'student:view_courses'
  | 'student:submit_assignments'
  | 'student:view_grades'
  | 'student:use_tech_lab'
  | 'student:manage_own_profile'
  | 'student:view_resources'
  | 'student:access_interactive_courses'
  | 'student:manage_reinforcements'
  | 'student:participate_forums_quizzes'
  | 'student:submit_teacher_evaluation'
  | 'teacher:view_groups'
  | 'teacher:grade_submissions'
  | 'teacher:manage_materials'
  | 'teacher:view_cohort_analytics'
  | 'teacher:manage_live_classes'
  | 'teacher:manage_reinforcements'
  | 'teacher:manage_own_profile'
  | 'teacher:manage_forums_quizzes'
  | 'admin:view_institutional_metrics'
  | 'admin:manage_users'
  | 'admin:manage_programs'
  | 'admin:view_rbac_audit'
  | 'admin:manage_settings'
  | 'admin:manage_live_classes'
  | 'admin:manage_resources'
  | 'admin:manage_forums_quizzes'
  | 'admin:view_teacher_evaluations'
  | 'platform:rate_app';

export interface UserProfile {
  id: string;
  fullName: string;
  documentId?: string;
  email: string;
  institutionalCode: string;
  role: UserRole;
  roleTitle: string;
  programOrDepartment: string;
  cohortOrUnit: string;
  assignedCourseIds?: string[];
  avatarUrl: string;
  securityPinHint: string;
  verifiedPin: string;
}

export interface RoleDefinition {
  role: UserRole;
  label: string;
  shortDescription: string;
  accessScopeSummary: string;
  defaultRouteId: string;
  permissions: Permission[];
}

export interface AuthSession {
  user: UserProfile;
  sessionToken: string;
  authenticatedAt: string;
  permissions: Permission[];
}

export interface RouteGuardResult {
  allowed: boolean;
  reason?: string;
  requiredRoles?: UserRole[];
  requiredPermission?: Permission;
}
