import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Library,
  Lock,
  MessageSquare,
  Plus,
  Settings,
  ShieldCheck,
  Star,
  ThumbsUp,
  UserCog,
} from 'lucide-react';
import { ROLE_DEFINITIONS } from '../../data/mockUsers';
import { MAX_TEST_USERS_LIMIT } from '../../services/accountSecurityService';
import { AuthSession, UserRole } from '../../types/auth';
import {
  CatalogResource,
  CourseDetail,
  ForumThread,
  ForumThreadReply,
  InstitutionalUserRecord,
  LiveClassSession,
  LiveClassStatus,
  PlatformReviewRecord,
  QuizAttempt,
  QuizDefinition,
  RbacAuditEntry,
  TeacherEvaluationRecord,
  TechnicalProgram,
} from '../../types/classroom';
import { authService } from '../../services/authService';
import { AdminUsersModule } from '../admin/AdminUsersModule';
import { CourseManagementModule } from '../courses/CourseManagementModule';
import { AdminTeacherEvaluationsModule } from '../evaluations/AdminTeacherEvaluationsModule';
import { PlatformRatingModule } from '../evaluations/PlatformRatingModule';
import { ForumsAndQuizzesModule } from '../forums/ForumsAndQuizzesModule';
import { LiveClassesModule } from '../live/LiveClassesModule';
import { ResourceCatalogModule } from '../resources/ResourceCatalogModule';

interface AdminDashboardProps {
  session: AuthSession;
  activeRouteId: string;
  searchQuery: string;
  onClearSearch: () => void;
  courses: CourseDetail[];
  liveClasses: LiveClassSession[];
  catalogResources: CatalogResource[];
  users: InstitutionalUserRecord[];
  programs: TechnicalProgram[];
  auditLog: RbacAuditEntry[];
  forumThreads: ForumThread[];
  quizzes: QuizDefinition[];
  quizAttempts: QuizAttempt[];
  teacherEvaluations: TeacherEvaluationRecord[];
  platformRatings: PlatformReviewRecord[];
  onSaveLiveSession: (saved: LiveClassSession, isEdit: boolean) => void;
  onUpdateLiveStatus: (sessionId: string, nextStatus: LiveClassStatus) => void;
  onAttachLiveRecording: (
    sessionId: string,
    recordingUrl: string,
    isTrusted: boolean
  ) => void;
  onDeleteLiveSession: (sessionId: string) => void;
  onSaveCatalogResource: (resource: CatalogResource, isEdit: boolean) => void;
  onToggleFavoriteResource: (resourceId: string) => void;
  onIncrementResourceDownload: (resourceId: string) => void;
  onCreateUser: (newUser: InstitutionalUserRecord) => void;
  onUpdateUser: (updatedUser: InstitutionalUserRecord, auditNote: string) => void;
  onCreateCourse: (
    course: CourseDetail,
    options: { enrollActiveStudents: boolean; initGradebook: boolean }
  ) => void;
  onUpdateCourse: (updatedCourse: CourseDetail) => void;
  onDeleteCourse: (courseId: string) => void;
  onCreateForumThread: (thread: ForumThread) => void;
  onAddZoneForumReply: (threadId: string, reply: ForumThreadReply) => void;
  onToggleThreadPinned: (threadId: string) => void;
  onToggleThreadClosed: (threadId: string) => void;
  onCreateQuiz: (quiz: QuizDefinition) => void;
  onToggleQuizStatus: (quizId: string) => void;
  onUpdateTeacherEvaluationFollowUp: (updated: TeacherEvaluationRecord) => void;
  onSavePlatformRating: (record: PlatformReviewRecord, isUpdate: boolean) => void;
  onTogglePlatformRatingVisibility: (updatedRecord: PlatformReviewRecord) => void;
  onNavigate: (routeId: string) => void;
}

export function AdminDashboard({
  session,
  activeRouteId,
  searchQuery,
  onClearSearch,
  courses,
  liveClasses,
  catalogResources,
  users,
  programs,
  auditLog,
  forumThreads,
  quizzes,
  quizAttempts,
  teacherEvaluations,
  platformRatings,
  onSaveLiveSession,
  onUpdateLiveStatus,
  onAttachLiveRecording,
  onDeleteLiveSession,
  onSaveCatalogResource,
  onToggleFavoriteResource,
  onIncrementResourceDownload,
  onCreateUser,
  onUpdateUser,
  onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
  onCreateForumThread,
  onAddZoneForumReply,
  onToggleThreadPinned,
  onToggleThreadClosed,
  onCreateQuiz,
  onToggleQuizStatus,
  onUpdateTeacherEvaluationFollowUp,
  onSavePlatformRating,
  onTogglePlatformRatingVisibility,
  onNavigate,
}: AdminDashboardProps) {
  const [academicPeriod, setAcademicPeriod] = useState('2026-II (En curso)');
  const [strictRbac, setStrictRbac] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const query = searchQuery.trim().toLowerCase();

  const filteredPrograms = programs.filter(
    (p) =>
      !query ||
      p.name.toLowerCase().includes(query) ||
      p.code.toLowerCase().includes(query) ||
      p.techEmphasis.toLowerCase().includes(query)
  );

  const totalEnrolled = programs.reduce((sum, p) => sum + p.activeStudents, 0);
  const blockedAttempts = auditLog.filter((a) => a.outcome === 'Bloqueado').length;
  const avgCompletion = Math.round(
    programs.reduce((sum, p) => sum + p.completionRate, 0) / Math.max(programs.length, 1)
  );

  if (activeRouteId === 'adm-usuarios') {
    return (
      <AdminUsersModule
        session={session}
        users={users}
        courses={courses}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onCreateUser={onCreateUser}
        onUpdateUser={onUpdateUser}
        onReturnHome={() => onNavigate('adm-dashboard')}
      />
    );
  }

  if (activeRouteId === 'adm-materias') {
    return (
      <CourseManagementModule
        session={session}
        courses={courses}
        users={users}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onCreateCourse={onCreateCourse}
        onUpdateCourse={onUpdateCourse}
        onDeleteCourse={onDeleteCourse}
      />
    );
  }

  if (activeRouteId === 'adm-programas') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#111827]">
              Programas Técnicos Administrativos
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Oferta académica vigente con énfasis en transformación digital ({courses.length} materias activas).
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('adm-materias')}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Crear o gestionar materias</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredPrograms.map((prog) => (
            <article
              key={prog.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <p className="font-mono text-xs font-semibold text-[#EA580C]">
                  {prog.code} · {prog.level}
                </p>
                <h3 className="font-display text-lg font-bold text-[#111827] leading-snug">
                  {prog.name}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Énfasis Tech: {prog.techEmphasis}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-slate-500">Matriculados</p>
                  <p className="font-mono text-lg font-bold text-[#111827] tabular-nums">
                    {prog.activeStudents}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Retención</p>
                  <p className="font-mono text-lg font-bold text-[#EA580C] tabular-nums">
                    {prog.completionRate}%
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (activeRouteId === 'adm-clases-vivo') {
    return (
      <LiveClassesModule
        session={session}
        courses={courses}
        liveClasses={liveClasses}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onSaveSession={onSaveLiveSession}
        onUpdateStatus={onUpdateLiveStatus}
        onAttachRecording={onAttachLiveRecording}
        onDeleteSession={onDeleteLiveSession}
        onJoinSession={() => {}}
      />
    );
  }

  if (activeRouteId === 'adm-foros-cuestionarios') {
    return (
      <ForumsAndQuizzesModule
        session={session}
        courses={courses}
        forumThreads={forumThreads}
        quizzes={quizzes}
        quizAttempts={quizAttempts}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onCreateForumThread={onCreateForumThread}
        onAddForumReply={onAddZoneForumReply}
        onToggleThreadPinned={onToggleThreadPinned}
        onToggleThreadClosed={onToggleThreadClosed}
        onCreateQuiz={onCreateQuiz}
        onToggleQuizStatus={onToggleQuizStatus}
        onSubmitQuizAttempt={() => {}}
      />
    );
  }

  if (activeRouteId === 'adm-evaluacion-docente') {
    return (
      <AdminTeacherEvaluationsModule
        session={session}
        evaluations={teacherEvaluations}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onUpdateFollowUp={onUpdateTeacherEvaluationFollowUp}
      />
    );
  }

  if (activeRouteId === 'adm-catalogo') {
    return (
      <ResourceCatalogModule
        session={session}
        courses={courses}
        resources={catalogResources}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onSaveResource={onSaveCatalogResource}
        onToggleFavorite={onToggleFavoriteResource}
        onIncrementDownload={onIncrementResourceDownload}
      />
    );
  }

  if (activeRouteId === 'adm-calificar-plataforma') {
    return (
      <PlatformRatingModule
        session={session}
        ratings={platformRatings}
        onSaveRating={onSavePlatformRating}
        onToggleVisibility={onTogglePlatformRatingVisibility}
      />
    );
  }

  if (activeRouteId === 'adm-seguridad') {
    const allRoutes = authService.getAllRoutesCatalog();

    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Auditoría de Seguridad y Matriz RBAC
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Verificación en tiempo real de aislamiento de rutas por rol y eventos bloqueados.
          </p>
        </div>

        {/* Matriz de rutas vs roles */}
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-100">
            <h3 className="font-display text-base font-bold text-[#111827]">
              Matriz de Permisos por Ruta ({allRoutes.length} rutas registradas)
            </h3>
          </div>

          {/* Vista en tarjetas para celular */}
          <div className="md:hidden divide-y divide-slate-100">
            {allRoutes.map((route) => (
              <div key={route.id} className="p-4 space-y-2.5 text-xs">
                <div>
                  <p className="font-mono font-semibold text-[#111827] break-all">
                    {route.path}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                    Permiso: {route.requiredPermission}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {[
                    { role: UserRole.ESTUDIANTE, label: 'Est.' },
                    { role: UserRole.DOCENTE, label: 'Doc.' },
                    { role: UserRole.ADMINISTRADOR, label: 'Adm.' },
                  ].map(({ role, label }) => {
                    const allowed = route.allowedRoles.includes(role);
                    return (
                      <div
                        key={role}
                        className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-2 text-center"
                      >
                        <p className="text-[10px] font-semibold text-slate-500">{label}</p>
                        <p
                          className={`mt-0.5 font-semibold inline-flex items-center gap-1 ${
                            allowed ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {allowed ? (
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Lock className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>{allowed ? 'Sí' : 'No'}</span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Vista tabular en tablet y computador */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Ruta</th>
                  <th className="py-3 px-5">Permiso Requerido</th>
                  <th className="py-3 px-5 text-center">Estudiante</th>
                  <th className="py-3 px-5 text-center">Docente</th>
                  <th className="py-3 px-5 text-center">Administrador</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {allRoutes.map((route) => (
                  <tr key={route.id} className="hover:bg-slate-50">
                    <td className="py-3 px-5 font-mono text-[#111827] font-medium">
                      {route.path}
                    </td>
                    <td className="py-3 px-5 font-mono text-slate-600">
                      {route.requiredPermission}
                    </td>
                    {[UserRole.ESTUDIANTE, UserRole.DOCENTE, UserRole.ADMINISTRADOR].map(
                      (role) => {
                        const allowed = route.allowedRoles.includes(role);
                        return (
                          <td key={role} className="py-3 px-5 text-center">
                            {allowed ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Permitido</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Bloqueado</span>
                              </span>
                            )}
                          </td>
                        );
                      }
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bitácora de auditoría */}
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="font-display text-base font-bold text-[#111827]">
              Registro de Accesos y Bloqueos RBAC
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {auditLog.map((entry) => (
              <div
                key={entry.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-slate-500 tabular-nums">
                      {entry.timestamp}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-semibold text-[#111827]">{entry.actorName}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-500">
                      {ROLE_DEFINITIONS[entry.actorRole].label}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-slate-700">{entry.attemptedRoute}</p>
                  <p className="text-xs text-slate-500">{entry.detail}</p>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    entry.outcome === 'Bloqueado' ? 'text-[#DC2626]' : 'text-emerald-700'
                  }`}
                >
                  {entry.outcome}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (activeRouteId === 'adm-configuracion') {
    const handleSave = (e: React.FormEvent) => {
      e.preventDefault();
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 3000);
    };

    return (
      <div className="max-w-2xl space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Configuración Institucional de Plataforma
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Parámetros generales del aula virtual Entre Risas y Cuentas.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Periodo Académico Activo
            </label>
            <input
              type="text"
              value={academicPeriod}
              onChange={(e) => setAcademicPeriod(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3 border-y border-slate-100">
            <div>
              <p className="text-sm font-semibold text-[#111827]">
                Guardia estricta de rutas por rol (RBAC)
              </p>
              <p className="text-xs text-slate-500">
                Impide la carga de componentes administrativos o docentes sin permiso explícito.
              </p>
            </div>
            <input
              type="checkbox"
              checked={strictRbac}
              onChange={(e) => setStrictRbac(e.target.checked)}
              aria-label="Activar guardia estricta RBAC"
              className="h-5 w-5 rounded border-slate-300 text-[#111827] focus:ring-[#EA580C]"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            {settingsSaved ? (
              <span className="text-xs font-semibold text-emerald-700">
                Parámetros actualizados correctamente.
              </span>
            ) : (
              <span className="text-xs text-slate-500">
                Responsable: {session.user.fullName}
              </span>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
              <span>Guardar cambios</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Dashboard Principal del Administrador
  return (
    <div className="space-y-6">
      <section className="bg-[#111827] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#FACC15]">
            {session.user.programOrDepartment} · {session.user.cohortOrUnit}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance leading-tight">
            Gobierno Académico y Tecnológico · Periodo 2026-II
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            La Fundación Universitaria registra {totalEnrolled.toLocaleString('es-CO')} estudiantes activos en {programs.length} programas técnicos con un {avgCompletion}% de retención semestral.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('adm-seguridad')}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap self-start lg:self-auto"
        >
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>Auditar Seguridad RBAC</span>
        </button>
      </section>

      <section aria-label="Indicadores institucionales" className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Estudiantes Matriculados</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-2 tabular-nums">
            {users.filter((u) => u.role === UserRole.ESTUDIANTE).length}
          </p>
          <p className="text-xs text-[#EA580C] font-medium mt-1 tabular-nums">
            {courses.length} {courses.length === 1 ? 'materia activa' : 'materias activas'}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Cuentas Registradas</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-2 tabular-nums">
            {users.length} / {MAX_TEST_USERS_LIMIT}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {Math.max(0, MAX_TEST_USERS_LIMIT - users.length)} cupos disponibles (piloto)
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Bloqueos RBAC</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#DC2626] mt-2 tabular-nums">
            {blockedAttempts}
          </p>
          <p className="text-xs text-slate-500 mt-1">Rutas protegidas hoy</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Retención Semestral</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-2 tabular-nums">
            {avgCompletion}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Consolidado técnico</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <GraduationCap className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#111827]">
                Programas Técnicos con Énfasis Tech
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('adm-programas')}
              className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer"
            >
              Ver oferta
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {filteredPrograms.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="font-display text-sm font-bold text-[#111827]">
                  No hay programas ni materias precargadas
                </p>
                <p className="text-xs text-slate-500">
                  Comienza creando tus materias desde Gestión de Materias y registrando usuarios reales.
                </p>
              </div>
            ) : (
              filteredPrograms.map((prog) => (
                <div
                  key={prog.id}
                  className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#EA580C]">
                      {prog.code} · {prog.coordinator}
                    </p>
                    <p className="font-display text-sm font-bold text-[#111827] mt-0.5">
                      {prog.name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{prog.techEmphasis}</p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="font-mono text-base font-bold text-[#111827]">
                      {prog.activeStudents} est.
                    </p>
                    <p className="text-xs text-slate-500">{prog.completionRate}% retención</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-[#111827]">
                  Eventos de Seguridad RBAC
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('adm-seguridad')}
                className="text-xs font-semibold text-[#F97316] hover:text-[#EA580C] cursor-pointer"
              >
                Bitácora
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {auditLog.length === 0 ? (
                <p className="p-6 text-xs text-slate-500 text-center">
                  Sin eventos de auditoría registrados todavía.
                </p>
              ) : (
                auditLog.slice(0, 3).map((entry) => (
                  <div key={entry.id} className="p-5 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#111827]">{entry.actorName}</span>
                      <span
                        className={`font-semibold ${
                          entry.outcome === 'Bloqueado' ? 'text-[#DC2626]' : 'text-emerald-700'
                        }`}
                      >
                        {entry.outcome}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-slate-600">{entry.attemptedRoute}</p>
                    <p className="text-xs text-slate-500">{entry.detail}</p>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#F97316]/10 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-[#F97316]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Gestión de Materias ({courses.length})
                </p>
                <p className="text-xs text-slate-500">
                  Crear asignaturas, temarios y asignar docentes
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('adm-materias')}
              className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              Crear / Gestionar
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#EA580C]/10 flex items-center justify-center shrink-0">
                <UserCog className="w-5 h-5 text-[#EA580C]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Gestión de Usuarios
                </p>
                <p className="text-xs text-slate-500">
                  Administrar roles y estados de cuenta
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('adm-usuarios')}
              className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
            >
              Abrir directorio
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#111827]/10 flex items-center justify-center shrink-0">
                <Library className="w-5 h-5 text-[#111827]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Catálogo de Recursos ({catalogResources.length})
                </p>
                <p className="text-xs text-slate-500">
                  Publicar y actualizar repositorio académico
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('adm-catalogo')}
              className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
            >
              Administrar
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#111827] flex items-center justify-center shrink-0">
                <Star className="w-5 h-5 text-[#FACC15]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Evaluación Docente ({teacherEvaluations.length})
                </p>
                <p className="text-xs text-slate-500">
                  Reporte confidencial exclusivo enviado por estudiantes
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('adm-evaluacion-docente')}
              className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              Ver informe
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#EA580C]/10 flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5 text-[#EA580C]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Foros y Cuestionarios ({quizzes.length})
                </p>
                <p className="text-xs text-slate-500">
                  Supervisión de debates y evaluaciones en línea
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('adm-foros-cuestionarios')}
              className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
            >
              Supervisar
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#FACC15]/25 flex items-center justify-center shrink-0">
                <ThumbsUp className="w-5 h-5 text-[#111827]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Calificación de Plataforma ({platformRatings.length})
                </p>
                <p className="text-xs text-slate-500">
                  Índice de experiencia y moderación en portada
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('adm-calificar-plataforma')}
              className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
            >
              Gestionar
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
