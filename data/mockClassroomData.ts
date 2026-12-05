import { UserRole } from '../types/auth';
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

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

export const STUDENT_MODULES: StudentModule[] = [];

export const INITIAL_STUDENT_ASSIGNMENTS: StudentAssignment[] = [];

export const STUDENT_LIVE_SESSIONS: LiveSessionItem[] = [];

export const TEACHER_GROUPS: TeacherGroup[] = [];

export const INITIAL_GRADING_QUEUE: GradingItem[] = [];

export const TEACHING_MATERIALS: TeachingMaterial[] = [];

/**
 * Única cuenta inicial habilitada para arrancar la plataforma desde cero:
 * Administrador Steven Matallana.
 * La contraseña se almacena exclusivamente como hash PBKDF2-HMAC-SHA256 con salt
 * (120.000 iteraciones); jamás se guarda en texto plano en el código ni en memoria visible.
 */
export const INITIAL_INSTITUTIONAL_USERS: InstitutionalUserRecord[] = [
  {
    id: 'usr-adm-steven-01',
    fullName: 'Steven Matallana',
    documentId: '1000000001',
    email: 'steven.matallana@entrerisasycuentas.edu.co',
    code: 'ADM-2026-0001',
    role: UserRole.ADMINISTRADOR,
    department: 'Dirección Académica y Administración',
    assignedCourseIds: [],
    status: 'Activo',
    lastAccess: 'Primer ingreso pendiente',
    passwordSalt: '49a2de3c524fd7acb644c134698c9c64',
    passwordHash:
      'pbkdf2$120000$65e61e133e98c97d719c290bedb8103270951ef1a02ca5179f8336c8aa2c4ba7',
    debeCambiarClave: false,
    lastPasswordChangeAt: 'Cuenta administrativa inicial',
  },
];

export const TECHNICAL_PROGRAMS: TechnicalProgram[] = [];

export const INITIAL_AUDIT_LOG: RbacAuditEntry[] = [];
