import { Permission, UserRole } from './auth';

export type NavIconName =
  | 'LayoutDashboard'
  | 'BookOpen'
  | 'ClipboardCheck'
  | 'Award'
  | 'Cpu'
  | 'CalendarCheck'
  | 'Users'
  | 'FileCheck2'
  | 'FolderKanban'
  | 'BarChart3'
  | 'Building2'
  | 'UserCog'
  | 'GraduationCap'
  | 'ShieldCheck'
  | 'Settings'
  | 'Video'
  | 'KeyRound'
  | 'Library'
  | 'Layers'
  | 'Compass'
  | 'MessageSquare'
  | 'Star'
  | 'ThumbsUp';

export interface AppRoute {
  id: string;
  path: string;
  label: string;
  breadcrumb: string;
  section: string;
  icon: NavIconName;
  allowedRoles: UserRole[];
  requiredPermission: Permission;
}

export type NotificationSeverity = 'urgent' | 'tech' | 'info';

export interface NotificationItem {
  id: string;
  targetRoles: UserRole[];
  title: string;
  description: string;
  timestamp: string;
  severity: NotificationSeverity;
  read: boolean;
  actionRouteId?: string;
}

export type ModuleStatus = 'En curso' | 'Evaluación próxima' | 'Completado';

export interface StudentModule {
  id: string;
  code: string;
  title: string;
  instructor: string;
  instructorId: string;
  schedule: string;
  techStack: string;
  status: ModuleStatus;
  progressPercent: number;
  currentGrade: number;
  nextSession: string;
  pendingTasksCount: number;
  credits: number;
}

export interface CourseUnit {
  id: string;
  weekNumber: number;
  title: string;
  summary: string;
  durationHours: number;
  completed: boolean;
  topics: string[];
}

export type StudyMaterialKind = 'Guía PDF' | 'Enlace' | 'Recurso Descargable';

export interface StudyMaterialItem {
  id: string;
  courseId: string;
  weekNumber: number;
  title: string;
  kind: StudyMaterialKind;
  description: string;
  urlOrFileName: string;
  metaLabel: string;
}

export interface CourseForumReply {
  id: string;
  authorName: string;
  authorRoleLabel: string;
  createdAt: string;
  body: string;
}

export interface CourseForumPost {
  id: string;
  courseId: string;
  authorName: string;
  authorRoleLabel: string;
  createdAt: string;
  title: string;
  body: string;
  replies: CourseForumReply[];
}

export interface CourseDetail extends StudentModule {
  overview: string;
  units: CourseUnit[];
  materials: StudyMaterialItem[];
  forumPosts: CourseForumPost[];
}

export type AnnouncementCategory = 'Académico' | 'Tecnología' | 'Institucional';

export interface FoundationAnnouncement {
  id: string;
  title: string;
  summary: string;
  category: AnnouncementCategory;
  publishedAt: string;
  issuer: string;
  priority: 'alta' | 'normal';
  acknowledged: boolean;
}

export interface CourseAttendanceSummary {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  attendedSessions: number;
  totalSessions: number;
  percentage: number;
  lastSessionDate: string;
  lastSessionStatus: 'Presente' | 'Justificado' | 'Inasistencia';
}

export type AcademicPeriod = '2026-II' | '2026-I';

export type AcademicStatus = 'Aprobado' | 'En riesgo' | 'Reprobado';

export interface GradeRecord {
  id: string;
  period: AcademicPeriod;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  credits: number;
  instructorName: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  corte1: number;
  corte2: number;
  proyectoFinal: number;
  average: number;
  status: AcademicStatus;
  updatedAtLabel: string;
  publishedByTeacher: boolean;
}

export type AllowedFileFormat = 'PDF' | 'DOCX' | 'XLSX' | 'ZIP';

export interface TaskVideoLink {
  id: string;
  title: string;
  url: string;
}

export interface TaskPdfAttachment {
  id: string;
  fileName: string;
  sizeBytes: number;
  objectUrl?: string;
}

export interface TaskAssignment {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  title: string;
  instructions: string;
  dueAtIso: string;
  maxScore: number;
  allowedFormats: AllowedFileFormat[];
  maxFileSizeMb: number;
  allowLateSubmission: boolean;
  videoLinks?: TaskVideoLink[];
  attachmentPdfs?: TaskPdfAttachment[];
  createdBy: string;
  createdAtLabel: string;
}

export interface StudentTaskSubmission {
  id: string;
  taskId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  status: 'Pendiente' | 'Entregado' | 'Calificado';
  submittedAtIso?: string;
  submittedAtLabel?: string;
  submissionType?: 'file' | 'link';
  fileName?: string;
  fileSizeBytes?: number;
  fileFormat?: AllowedFileFormat;
  filePreviewUrl?: string;
  externalLink?: string;
  studentComment?: string;
  score?: number;
  teacherFeedback?: string;
  gradedAtLabel?: string;
  isLate?: boolean;
}

export interface StudentAssignment {
  id: string;
  moduleCode: string;
  moduleTitle: string;
  title: string;
  dueDateLabel: string;
  hoursRemaining: number;
  urgency: 'critical' | 'upcoming' | 'submitted';
  status: 'Pendiente' | 'Entregado' | 'Calificado';
  modality: string;
  score?: number;
}

export interface LiveSessionItem {
  id: string;
  title: string;
  courseCode: string;
  instructorOrGroup: string;
  dayLabel: string;
  timeRange: string;
  platformTool: string;
}

export type LiveClassPlatform = 'Google Meet' | 'Zoom' | 'Microsoft Teams';

export type LiveClassStatus = 'En vivo ahora' | 'Programada' | 'Finalizada';

export interface LiveClassAttendanceEntry {
  studentId: string;
  studentName: string;
  studentCode: string;
  joinedAtLabel: string;
}

export interface LiveClassSession {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  instructorId: string;
  instructorName: string;
  title: string;
  dateIso: string;
  startTime: string;
  durationMinutes: number;
  platform: LiveClassPlatform;
  meetingUrl: string;
  isTrustedMeetingDomain: boolean;
  accessCode?: string;
  status: LiveClassStatus;
  recordingUrl?: string;
  isTrustedRecordingDomain?: boolean;
  attendanceLog: LiveClassAttendanceEntry[];
  createdAtLabel: string;
}

export interface TeacherGroup {
  id: string;
  code: string;
  name: string;
  program: string;
  studentsCount: number;
  attendanceRate: number;
  averageGrade: number;
  pendingGrading: number;
  nextClass: string;
}

export interface GradingItem {
  id: string;
  studentName: string;
  studentCode: string;
  groupCode: string;
  assignmentTitle: string;
  submittedAt: string;
  slaStatus: 'Por vencer' | 'A tiempo' | 'Calificado';
  rubricMax: number;
  assignedScore?: number;
}

export interface TeachingMaterial {
  id: string;
  title: string;
  groupCode: string;
  format: string;
  updatedAt: string;
  downloads: number;
}

export interface InstitutionalUserRecord {
  id: string;
  fullName: string;
  documentId: string;
  email: string;
  code: string;
  role: UserRole;
  department: string;
  assignedCourseIds: string[];
  status: 'Activo' | 'Bloqueado';
  blockedReason?: string;
  blockedAtLabel?: string;
  createdByAdminName?: string;
  lastAccess: string;
  /** Salt criptográfico por usuario. En producción, delegar a bcrypt/Argon2 en servidor o Supabase/Firebase Auth. */
  passwordSalt: string;
  /** Hash SHA-256 hex (simulación prototipo con Web Crypto API). Nunca almacenar ni renderizar texto plano. */
  passwordHash: string;
  debeCambiarClave: boolean;
  lastPasswordChangeAt?: string;
}

export interface TechnicalProgram {
  id: string;
  code: string;
  name: string;
  level: string;
  activeStudents: number;
  techEmphasis: string;
  completionRate: number;
  coordinator: string;
}

export interface RbacAuditEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  attemptedRoute: string;
  outcome: 'Permitido' | 'Bloqueado';
  detail: string;
}

// 1. Catálogo de Recursos Académicos
export type ResourceCategory =
  | 'Contabilidad Digital'
  | 'Automatización'
  | 'Analítica y BI'
  | 'Normativa y NIIF'
  | 'Herramientas Cloud';

export type ResourceFormat =
  | 'Guía'
  | 'Plantilla'
  | 'Caso Práctico'
  | 'Recurso Web';

export interface CatalogResource {
  id: string;
  title: string;
  summary: string;
  category: ResourceCategory;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  format: ResourceFormat;
  sourceType: 'url' | 'file';
  resourceUrl?: string;
  fileName?: string;
  fileSizeLabel?: string;
  fileContentPreview?: string;
  isTrustedDomain?: boolean;
  createdBy: string;
  createdByRole: UserRole;
  updatedAtLabel: string;
  downloadsCount: number;
  favoritedByStudentIds: string[];
}

// 2. Cursos Interactivos
export interface InteractiveLessonBlock {
  id: string;
  tabLabel: string;
  heading: string;
  body: string;
  keyTakeaway: string;
}

export interface InteractiveLessonScenarioStep {
  id: string;
  stepTitle: string;
  instruction: string;
  tip: string;
  deliverableHint: string;
}

export interface InteractiveLessonScenario {
  title: string;
  context: string;
  steps: InteractiveLessonScenarioStep[];
}

export interface InteractiveLessonQuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface InteractiveLessonStep {
  id: string;
  title: string;
  summary: string;
  blocks: InteractiveLessonBlock[];
  scenario: InteractiveLessonScenario;
  questions: InteractiveLessonQuizQuestion[];
}

export interface InteractiveCourseModule {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  linkedUnitId?: string;
  title: string;
  description: string;
  estimatedMinutes: number;
  steps: InteractiveLessonStep[];
}

export interface InteractiveQuizAnswer {
  selectedIndex: number;
  isCorrect: boolean;
}

export interface InteractiveLessonProgress {
  studentId: string;
  completedStepIds: string[];
  completedScenarioStepIds: string[];
  quizAnswers: Record<string, InteractiveQuizAnswer>;
}

// 3. Refuerzos Académicos y Solicitudes de Tutoría
export type ReinforcementStatus = 'Pendiente' | 'En progreso' | 'Completado';

export interface AcademicReinforcement {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  topic: string;
  reasonLabel: string;
  sourceType: 'auto_grade' | 'auto_task' | 'teacher_assigned';
  targetStudentIds: string[];
  reviewGuideSummary: string;
  guidedExerciseSteps: string[];
  complementaryResourceTitle: string;
  complementaryResourceUrl?: string;
  statusByStudentId: Record<string, ReinforcementStatus>;
  assignedBy: string;
  createdAtLabel: string;
}

export interface TutoringRequest {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  reinforcementId?: string;
  subject: string;
  message: string;
  status: 'Pendiente' | 'Respondida';
  createdAtLabel: string;
  teacherResponse?: string;
  respondedBy?: string;
  respondedAtLabel?: string;
}

// 4. Zona de Foros y Cuestionarios
export type ForumCategory =
  | 'Debate Académico'
  | 'Resolución de Casos'
  | 'Dudas Técnicas'
  | 'Anuncio Participativo';

export interface ForumThreadReply {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorRoleLabel: string;
  createdAtLabel: string;
  body: string;
}

export interface ForumThread {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  category: ForumCategory;
  title: string;
  body: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorRoleLabel: string;
  createdAtLabel: string;
  pinned: boolean;
  closed: boolean;
  replies: ForumThreadReply[];
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface QuizDefinition {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  title: string;
  description: string;
  timeLimitMinutes: number;
  passingScore: number; // Escala 0.0 - 5.0 (ej. 3.0)
  maxAttempts: number;
  status: 'Activo' | 'Cerrado';
  createdById: string;
  createdByName: string;
  createdAtLabel: string;
  questions: QuizQuestion[];
}

export interface QuizAttemptAnswer {
  questionId: string;
  selectedIndex: number;
  isCorrect: boolean;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  courseId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  score: number; // Escala 0.0 - 5.0
  percentage: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  elapsedSeconds: number;
  submittedAtLabel: string;
  answers: QuizAttemptAnswer[];
}

// 5. Evaluación Docente (exclusiva para envío del Estudiante al Administrador)
export type EvaluationCriterionKey =
  | 'clarity'
  | 'techTools'
  | 'feedback'
  | 'respect'
  | 'activities';

export type TeacherEvaluationStatus = 'Nueva' | 'Revisada' | 'Plan de mejora';

export interface TeacherEvaluationRecord {
  id: string;
  period: AcademicPeriod;
  teacherId: string;
  teacherName: string;
  teacherCode: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  studentId: string;
  studentLabel: string;
  isConfidential: boolean;
  ratings: Record<EvaluationCriterionKey, number>; // Valores 1 a 5
  overallScore: number; // Promedio 1.0 a 5.0
  strengthsComment: string;
  improvementComment: string;
  submittedAtIso: string;
  submittedAtLabel: string;
  adminStatus: TeacherEvaluationStatus;
  adminNote?: string;
  exclusiveRecipientRole: UserRole.ADMINISTRADOR;
}

// 6. Calificación General de la Plataforma
export type PlatformRatingCriterionKey =
  | 'usability'
  | 'performance'
  | 'academicTools'
  | 'supportDesign';

export interface PlatformReviewRecord {
  id: string;
  authorId: string;
  authorName: string;
  authorCode: string;
  authorRole: UserRole;
  authorRoleLabel: string;
  overallStars: number; // 1 a 5
  criteriaRatings: Record<PlatformRatingCriterionKey, number>; // 1 a 5
  wouldRecommend: boolean;
  headline: string;
  comment: string;
  createdAtLabel: string;
  updatedAtLabel?: string;
  visibleInLanding: boolean;
}

