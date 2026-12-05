import {
  AlertTriangle,
  BarChart3,
  BookOpenCheck,
  ClipboardList,
  Compass,
  Library,
  MessageSquare,
  ThumbsUp,
  Users,
  Video,
} from 'lucide-react';
import { AuthSession } from '../../types/auth';
import {
  AcademicReinforcement,
  CatalogResource,
  CourseDetail,
  ForumThread,
  ForumThreadReply,
  GradeRecord,
  InstitutionalUserRecord,
  LiveClassSession,
  LiveClassStatus,
  PlatformReviewRecord,
  QuizAttempt,
  QuizDefinition,
  ReinforcementStatus,
  StudentTaskSubmission,
  TaskAssignment,
  TeacherGroup,
  TutoringRequest,
} from '../../types/classroom';
import { CourseManagementModule } from '../courses/CourseManagementModule';
import { PlatformRatingModule } from '../evaluations/PlatformRatingModule';
import { ForumsAndQuizzesModule } from '../forums/ForumsAndQuizzesModule';
import { TeacherGradebookModule } from '../grades/TeacherGradebookModule';
import { LiveClassesModule } from '../live/LiveClassesModule';
import { ReinforcementsModule } from '../reinforcements/ReinforcementsModule';
import { ResourceCatalogModule } from '../resources/ResourceCatalogModule';
import { ProfileSecurityModule } from '../security/ProfileSecurityModule';
import { TeacherTasksModule } from '../tasks/TeacherTasksModule';

interface TeacherDashboardProps {
  session: AuthSession;
  activeRouteId: string;
  searchQuery: string;
  onClearSearch: () => void;
  courses: CourseDetail[];
  groups: TeacherGroup[];
  tasks: TaskAssignment[];
  submissions: StudentTaskSubmission[];
  gradeRecords: GradeRecord[];
  liveClasses: LiveClassSession[];
  catalogResources: CatalogResource[];
  storedReinforcements: AcademicReinforcement[];
  autoReinforcementStatusOverrides: Record<string, ReinforcementStatus>;
  tutoringRequests: TutoringRequest[];
  users: InstitutionalUserRecord[];
  forumThreads: ForumThread[];
  quizzes: QuizDefinition[];
  quizAttempts: QuizAttempt[];
  platformRatings: PlatformReviewRecord[];
  onCreateTask: (
    task: TaskAssignment,
    initialSubmissions: StudentTaskSubmission[]
  ) => void;
  onToggleLateSubmission: (taskId: string) => void;
  onGradeSubmission: (updatedSubmission: StudentTaskSubmission) => void;
  onPublishGradeRecord: (updatedRecord: GradeRecord) => void;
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
  onAssignReinforcement: (reinforcement: AcademicReinforcement) => void;
  onRespondTutoringRequest: (updatedRequest: TutoringRequest) => void;
  onPasswordChanged: (updatedUser: InstitutionalUserRecord) => void;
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
  onSavePlatformRating: (record: PlatformReviewRecord, isUpdate: boolean) => void;
  onNavigate: (routeId: string) => void;
}

export function TeacherDashboard({
  session,
  activeRouteId,
  searchQuery,
  onClearSearch,
  courses,
  groups,
  tasks,
  submissions,
  gradeRecords,
  liveClasses,
  catalogResources,
  storedReinforcements,
  autoReinforcementStatusOverrides,
  tutoringRequests,
  users,
  forumThreads,
  quizzes,
  quizAttempts,
  platformRatings,
  onCreateTask,
  onToggleLateSubmission,
  onGradeSubmission,
  onPublishGradeRecord,
  onSaveLiveSession,
  onUpdateLiveStatus,
  onAttachLiveRecording,
  onDeleteLiveSession,
  onSaveCatalogResource,
  onToggleFavoriteResource,
  onIncrementResourceDownload,
  onAssignReinforcement,
  onRespondTutoringRequest,
  onPasswordChanged,
  onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
  onCreateForumThread,
  onAddZoneForumReply,
  onToggleThreadPinned,
  onToggleThreadClosed,
  onCreateQuiz,
  onToggleQuizStatus,
  onSavePlatformRating,
  onNavigate,
}: TeacherDashboardProps) {
  const query = searchQuery.trim().toLowerCase();

  const filteredGroups = groups.filter(
    (g) =>
      !query ||
      g.name.toLowerCase().includes(query) ||
      g.code.toLowerCase().includes(query) ||
      g.program.toLowerCase().includes(query)
  );

  const totalStudents = groups.reduce((acc, g) => acc + g.studentsCount, 0);
  const pendingToGradeSubmissions = submissions.filter((s) => s.status === 'Entregado');
  const pendingToGradeCount = pendingToGradeSubmissions.length;
  const avgAttendance = Math.round(
    groups.reduce((acc, g) => acc + g.attendanceRate, 0) / Math.max(groups.length, 1)
  );
  const avgGroupGrade = (
    groups.reduce((acc, g) => acc + g.averageGrade, 0) / Math.max(groups.length, 1)
  ).toFixed(2);
  const ownUserRecord = users.find((u) => u.id === session.user.id);

  if (activeRouteId === 'doc-perfil') {
    return (
      <ProfileSecurityModule
        session={session}
        users={users}
        courses={courses}
        onPasswordChanged={onPasswordChanged}
      />
    );
  }

  if (activeRouteId === 'doc-grupos') {
    return (
      <div className="space-y-8">
        <CourseManagementModule
          session={session}
          courses={courses}
          users={users}
          searchQuery={searchQuery}
          onClearSearch={onClearSearch}
          onCreateCourse={onCreateCourse}
          onUpdateCourse={onUpdateCourse}
          onDeleteCourse={onDeleteCourse}
          titleOverride="Mis Materias y Grupos"
          subtitleOverride="Crea nuevas materias, arma el temario semanal de tus asignaturas y supervisa tus cohortes activas."
        />

        <section className="space-y-4 pt-4 border-t border-slate-200">
          <div>
            <h3 className="font-display text-lg font-bold text-[#111827]">
              Indicadores por Cohorte Asignada
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {session.user.programOrDepartment} · {session.user.cohortOrUnit}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 sm:gap-6">
            {filteredGroups.map((grp) => (
              <article
                key={grp.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-1.5">
                  <p className="font-mono text-xs font-semibold text-[#EA580C]">
                    {grp.code} · {grp.program}
                  </p>
                  <h4 className="font-display text-lg font-bold text-[#111827] leading-snug">
                    {grp.name}
                  </h4>
                  <p className="text-xs text-slate-500">Próxima sesión: {grp.nextClass}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 text-center">
                  <div>
                    <p className="text-[11px] text-slate-500">Estudiantes</p>
                    <p className="font-mono text-base font-bold text-[#111827] tabular-nums">
                      {grp.studentsCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Asistencia</p>
                    <p className="font-mono text-base font-bold text-[#EA580C] tabular-nums">
                      {grp.attendanceRate}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Promedio</p>
                    <p className="font-mono text-base font-bold text-[#111827] tabular-nums">
                      {grp.averageGrade.toFixed(1)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('doc-evaluacion')}
                    className="min-h-[40px] py-2 px-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Entregas
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('doc-analitica')}
                    className="min-h-[40px] py-2 px-3 rounded-xl border border-slate-200 hover:border-[#EA580C] text-[#111827] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Sábana notas
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (activeRouteId === 'doc-clases-vivo') {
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

  if (activeRouteId === 'doc-evaluacion') {
    return (
      <TeacherTasksModule
        session={session}
        courses={courses}
        tasks={tasks}
        submissions={submissions}
        searchQuery={searchQuery}
        onCreateTask={onCreateTask}
        onToggleLateSubmission={onToggleLateSubmission}
        onGradeSubmission={onGradeSubmission}
      />
    );
  }

  if (activeRouteId === 'doc-recursos') {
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

  if (activeRouteId === 'doc-foros-cuestionarios') {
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

  if (activeRouteId === 'doc-refuerzos') {
    return (
      <ReinforcementsModule
        session={session}
        courses={courses}
        gradeRecords={gradeRecords}
        tasks={tasks}
        submissions={submissions}
        users={users}
        storedReinforcements={storedReinforcements}
        autoStatusOverrides={autoReinforcementStatusOverrides}
        tutoringRequests={tutoringRequests}
        searchQuery={searchQuery}
        onUpdateReinforcementStatus={() => {}}
        onCreateTutoringRequest={() => {}}
        onAssignReinforcement={onAssignReinforcement}
        onRespondTutoringRequest={onRespondTutoringRequest}
      />
    );
  }

  // Sábana editable de calificaciones + Analítica de cohorte
  if (activeRouteId === 'doc-analitica') {
    return (
      <TeacherGradebookModule
        session={session}
        courses={courses}
        gradeRecords={gradeRecords}
        tasks={tasks}
        submissions={submissions}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onPublishGradeRecord={onPublishGradeRecord}
      />
    );
  }

  if (activeRouteId === 'doc-calificar-plataforma') {
    return (
      <PlatformRatingModule
        session={session}
        ratings={platformRatings}
        onSaveRating={onSavePlatformRating}
      />
    );
  }

  // Dashboard Principal del Docente
  return (
    <div className="space-y-6">
      {ownUserRecord?.debeCambiarClave && (
        <section
          role="alert"
          className="bg-white rounded-2xl border border-[#DC2626] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-[#DC2626]">
                Aviso prioritario de seguridad
              </p>
              <p className="font-display text-sm font-bold text-[#111827] mt-0.5">
                Tu cuenta tiene una contraseña temporal activa asignada por Administración.
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Actualiza tu clave personal de inmediato para proteger el acceso a calificaciones y actas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('doc-perfil')}
            className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Actualizar contraseña ahora
          </button>
        </section>
      )}

      <section className="bg-[#111827] text-white rounded-2xl p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#FACC15]">
            {session.user.programOrDepartment}
          </p>
          <h2 className="font-display text-xl sm:text-3xl font-bold text-balance leading-tight">
            Bienvenida, {session.user.fullName.split(' ')[0]}. Tienes {pendingToGradeCount} entrega
            {pendingToGradeCount === 1 ? '' : 's'} esperando calificación.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Supervisas {groups.length} cohortes activas con {totalStudents} estudiantes, {tasks.length} actividades publicadas y una asistencia promedio del {avgAttendance}%.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('doc-evaluacion')}
          className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] py-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto lg:self-auto"
        >
          <BookOpenCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Gestionar Tareas y Calificar ({pendingToGradeCount})</span>
        </button>
      </section>

      <section aria-label="Indicadores docentes" className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Estudiantes a Cargo</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 sm:mt-2 tabular-nums">
            {totalStudents}
          </p>
          <p className="text-xs text-slate-500 mt-1">En {groups.length} grupos técnicos</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Por Calificar</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#F97316] mt-1.5 sm:mt-2 tabular-nums">
            {pendingToGradeCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Entregas recibidas sin nota</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Asistencia Síncrona</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 sm:mt-2 tabular-nums">
            {avgAttendance}%
          </p>
          <p className="text-xs text-[#EA580C] font-medium mt-1">Meta institucional 90%</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Promedio de Cohortes</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 sm:mt-2 tabular-nums">
            {avgGroupGrade}
          </p>
          <p className="text-xs text-slate-500 mt-1">Sobre escala 5.0</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#111827]">
                Mis Grupos Asignados
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('doc-grupos')}
              className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer"
            >
              Crear o gestionar materias
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {filteredGroups.map((grp) => (
              <div
                key={grp.id}
                className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="font-mono text-xs font-semibold text-[#EA580C]">
                    {grp.code} · {grp.program}
                  </p>
                  <p className="font-display text-sm font-bold text-[#111827] mt-0.5">
                    {grp.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {grp.studentsCount} estudiantes · Próxima clase: {grp.nextClass}
                  </p>
                </div>
                <div className="flex items-center gap-5 text-xs tabular-nums shrink-0">
                  <div>
                    <p className="text-slate-500">Asistencia</p>
                    <p className="font-mono font-bold text-[#111827]">{grp.attendanceRate}%</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Promedio</p>
                    <p className="font-mono font-bold text-[#EA580C]">
                      {grp.averageGrade.toFixed(1)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ClipboardList className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-[#111827]">
                  Entregas Recientes por Calificar
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('doc-evaluacion')}
                className="text-xs font-semibold text-[#F97316] hover:text-[#EA580C] cursor-pointer"
              >
                Abrir panel
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {pendingToGradeSubmissions.slice(0, 3).map((sub) => {
                const task = tasks.find((t) => t.id === sub.taskId);
                return (
                  <div key={sub.id} className="p-5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[#EA580C] font-semibold">
                        {task?.courseCode ?? 'MOD'} · {sub.submittedAtLabel}
                      </p>
                      <p className="text-sm font-semibold text-[#111827] truncate">
                        {sub.studentName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {task?.title ?? sub.fileName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('doc-evaluacion')}
                      className="px-3 py-1.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Revisar
                    </button>
                  </div>
                );
              })}
              {pendingToGradeSubmissions.length === 0 && (
                <p className="p-6 text-sm text-slate-500 text-center">
                  Todas las entregas recibidas ya han sido calificadas.
                </p>
              )}
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#EA580C]/10 flex items-center justify-center shrink-0">
                <Library className="w-5 h-5 text-[#EA580C]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Catálogo de Recursos ({catalogResources.length})
                </p>
                <p className="text-xs text-slate-500">
                  Publica guías, plantillas y enlaces HTTPS
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('doc-recursos')}
              className="px-3.5 min-h-[40px] py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap w-full sm:w-auto shrink-0"
            >
              Gestionar
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#DC2626]/10 flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5 text-[#DC2626]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Refuerzos y Tutorías ({tutoringRequests.filter((t) => t.status === 'Pendiente').length} pendientes)
                </p>
                <p className="text-xs text-slate-500">
                  Asigna planes y responde solicitudes
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('doc-refuerzos')}
              className="px-3.5 min-h-[40px] py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap w-full sm:w-auto shrink-0"
            >
              Atender
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#111827]/10 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5 text-[#111827]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Sábana de Notas Editable
                </p>
                <p className="text-xs text-slate-500">
                  Corte 1, Corte 2, Proyecto Final y promedios
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('doc-analitica')}
              className="px-3.5 min-h-[40px] py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap w-full sm:w-auto shrink-0"
            >
              Abrir sábana
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#F97316]/10 flex items-center justify-center shrink-0">
                <Video className="w-5 h-5 text-[#F97316]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Clases en Vivo ({liveClasses.filter((c) => c.status !== 'Finalizada').length} activas)
                </p>
                <p className="text-xs text-slate-500">
                  Programa salas HTTPS y revisa asistencia automática
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('doc-clases-vivo')}
              className="px-3.5 min-h-[40px] py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap w-full sm:w-auto shrink-0"
            >
              Gestionar
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#EA580C]/10 flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5 text-[#EA580C]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Foros y Cuestionarios ({quizzes.length} cuestionarios)
                </p>
                <p className="text-xs text-slate-500">
                  Crea evaluaciones y modera debates por curso
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('doc-foros-cuestionarios')}
              className="px-3.5 min-h-[40px] py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap w-full sm:w-auto shrink-0"
            >
              Abrir zona
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#FACC15]/25 flex items-center justify-center shrink-0">
                <ThumbsUp className="w-5 h-5 text-[#111827]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Calificar la Plataforma ({platformRatings.length})
                </p>
                <p className="text-xs text-slate-500">
                  Evalúa usabilidad, velocidad y herramientas docentes
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('doc-calificar-plataforma')}
              className="px-3.5 min-h-[40px] py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap w-full sm:w-auto shrink-0"
            >
              Calificar
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
