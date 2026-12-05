import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  Compass,
  Cpu,
  ExternalLink,
  FileUp,
  Layers,
  Library,
  Megaphone,
  MessageSquare,
  Star,
  Terminal,
  ThumbsUp,
} from 'lucide-react';
import { AuthSession } from '../../types/auth';
import {
  CatalogResource,
  CourseAttendanceSummary,
  CourseDetail,
  CourseForumPost,
  CourseForumReply,
  ForumThread,
  ForumThreadReply,
  FoundationAnnouncement,
  GradeRecord,
  InstitutionalUserRecord,
  InteractiveCourseModule,
  InteractiveLessonProgress,
  LiveClassSession,
  ModuleStatus,
  PlatformReviewRecord,
  QuizAttempt,
  QuizDefinition,
  ReinforcementStatus,
  StudentTaskSubmission,
  TaskAssignment,
  TeacherEvaluationRecord,
  TutoringRequest,
} from '../../types/classroom';
import { assignmentsService } from '../../services/assignmentsService';
import { gradesService } from '../../services/gradesService';
import { liveClassesService } from '../../services/liveClassesService';
import { sanitizationService } from '../../services/sanitizationService';
import { studentCoursesService } from '../../services/studentCoursesService';
import { InteractiveCoursesModule } from '../courses/InteractiveCoursesModule';
import { PlatformRatingModule } from '../evaluations/PlatformRatingModule';
import { TeacherEvaluationStudentModule } from '../evaluations/TeacherEvaluationStudentModule';
import { ForumsAndQuizzesModule } from '../forums/ForumsAndQuizzesModule';
import { StudentGradesModule } from '../grades/StudentGradesModule';
import { LiveClassesModule } from '../live/LiveClassesModule';
import { ReinforcementsModule } from '../reinforcements/ReinforcementsModule';
import { ResourceCatalogModule } from '../resources/ResourceCatalogModule';
import { ProfileSecurityModule } from '../security/ProfileSecurityModule';
import { AttendanceAnnouncementsView } from '../student/AttendanceAnnouncementsView';
import { CourseDetailView } from '../student/CourseDetailView';
import { StudentTasksModule } from '../tasks/StudentTasksModule';

interface StudentDashboardProps {
  session: AuthSession;
  activeRouteId: string;
  searchQuery: string;
  onClearSearch: () => void;
  courses: CourseDetail[];
  selectedCourseId: string | null;
  tasks: TaskAssignment[];
  submissions: StudentTaskSubmission[];
  gradeRecords: GradeRecord[];
  liveClasses: LiveClassSession[];
  attendanceRecords: CourseAttendanceSummary[];
  announcements: FoundationAnnouncement[];
  users: InstitutionalUserRecord[];
  catalogResources: CatalogResource[];
  interactiveModules: InteractiveCourseModule[];
  interactiveProgress: InteractiveLessonProgress;
  storedReinforcements: import('../../types/classroom').AcademicReinforcement[];
  autoReinforcementStatusOverrides: Record<string, ReinforcementStatus>;
  tutoringRequests: TutoringRequest[];
  forumThreads: ForumThread[];
  quizzes: QuizDefinition[];
  quizAttempts: QuizAttempt[];
  teacherEvaluations: TeacherEvaluationRecord[];
  platformRatings: PlatformReviewRecord[];
  onSelectCourse: (courseId: string | null) => void;
  onToggleUnitCompleted: (courseId: string, unitId: string) => void;
  onAddForumPost: (courseId: string, post: CourseForumPost) => void;
  onAddForumReply: (courseId: string, postId: string, reply: CourseForumReply) => void;
  onCreateForumThread: (thread: ForumThread) => void;
  onAddZoneForumReply: (threadId: string, reply: ForumThreadReply) => void;
  onSubmitQuizAttempt: (attempt: QuizAttempt) => void;
  onSubmitTeacherEvaluation: (record: TeacherEvaluationRecord) => void;
  onSavePlatformRating: (record: PlatformReviewRecord, isUpdate: boolean) => void;
  onAcknowledgeAnnouncement: (announcementId: string) => void;
  onSubmissionUpdated: (submission: StudentTaskSubmission) => void;
  onJoinLiveSession: (liveSession: LiveClassSession) => void;
  onPasswordChanged: (updatedUser: InstitutionalUserRecord) => void;
  onToggleFavoriteResource: (resourceId: string) => void;
  onIncrementResourceDownload: (resourceId: string) => void;
  onToggleInteractiveStep: (stepId: string, module: InteractiveCourseModule) => void;
  onToggleScenarioStep: (scenarioStepId: string) => void;
  onAnswerInteractiveQuiz: (
    questionId: string,
    selectedIndex: number,
    isCorrect: boolean
  ) => void;
  onUpdateReinforcementStatus: (
    reinforcementId: string,
    nextStatus: ReinforcementStatus,
    isAutoDetected: boolean
  ) => void;
  onCreateTutoringRequest: (request: TutoringRequest) => void;
  onNavigate: (routeId: string) => void;
}

export function StudentDashboard({
  session,
  activeRouteId,
  searchQuery,
  onClearSearch,
  courses,
  selectedCourseId,
  tasks,
  submissions,
  gradeRecords,
  liveClasses,
  attendanceRecords,
  announcements,
  users,
  catalogResources,
  interactiveModules,
  interactiveProgress,
  storedReinforcements,
  autoReinforcementStatusOverrides,
  tutoringRequests,
  forumThreads,
  quizzes,
  quizAttempts,
  teacherEvaluations,
  platformRatings,
  onSelectCourse,
  onToggleUnitCompleted,
  onAddForumPost,
  onAddForumReply,
  onCreateForumThread,
  onAddZoneForumReply,
  onSubmitQuizAttempt,
  onSubmitTeacherEvaluation,
  onSavePlatformRating,
  onAcknowledgeAnnouncement,
  onSubmissionUpdated,
  onJoinLiveSession,
  onPasswordChanged,
  onToggleFavoriteResource,
  onIncrementResourceDownload,
  onToggleInteractiveStep,
  onToggleScenarioStep,
  onAnswerInteractiveQuiz,
  onUpdateReinforcementStatus,
  onCreateTutoringRequest,
  onNavigate,
}: StudentDashboardProps) {
  const [courseStatusFilter, setCourseStatusFilter] = useState<'Todos' | ModuleStatus>('Todos');
  const [activeLabId, setActiveLabId] = useState<string>('erp-odoo');
  const [interactiveCourseId, setInteractiveCourseId] = useState<string | null>(null);

  const query = searchQuery.trim().toLowerCase();

  const filteredCourses = courses.filter((m) => {
    const matchesSearch =
      !query ||
      m.title.toLowerCase().includes(query) ||
      m.code.toLowerCase().includes(query) ||
      m.instructor.toLowerCase().includes(query) ||
      m.techStack.toLowerCase().includes(query);
    if (!matchesSearch) return false;
    if (courseStatusFilter !== 'Todos') return m.status === courseStatusFilter;
    return true;
  });

  const enrichedTasks = tasks.map((task) => {
    const submission = submissions.find(
      (s) => s.taskId === task.id && s.studentId === session.user.id
    );
    const urgency = assignmentsService.getTaskStatusForStudent(task, submission);
    return { task, submission, urgency };
  });

  const pendingTasks = enrichedTasks.filter(
    ({ urgency }) =>
      urgency.label === 'Urgente' ||
      urgency.label === 'Próximo' ||
      urgency.label === 'Vencido'
  );
  const urgentCount = enrichedTasks.filter(
    ({ urgency }) => urgency.label === 'Urgente'
  ).length;

  const currentPeriodGrades = gradesService.getStudentGrades(
    session,
    gradeRecords,
    '2026-II'
  );
  const liveGpa = gradesService.calculateCumulativeGpa(currentPeriodGrades);

  const avgProgress = Math.round(
    courses.reduce((sum, m) => sum + m.progressPercent, 0) / Math.max(courses.length, 1)
  );
  const overallAttendance = studentCoursesService.calculateOverallAttendance(attendanceRecords);

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) ?? null;
  const ownUserRecord = users.find((u) => u.id === session.user.id);

  const openCourseInternalView = (courseId: string) => {
    onSelectCourse(courseId);
    onNavigate('est-modulos');
  };

  if (activeRouteId === 'est-perfil') {
    return (
      <ProfileSecurityModule
        session={session}
        users={users}
        courses={courses}
        onPasswordChanged={onPasswordChanged}
      />
    );
  }

  if (activeRouteId === 'est-modulos' && selectedCourse) {
    const courseTasks = tasks.filter((t) => t.courseId === selectedCourse.id);
    const courseLiveSessions = liveClasses.filter(
      (s) => s.courseId === selectedCourse.id
    );

    return (
      <CourseDetailView
        session={session}
        course={selectedCourse}
        courseTasks={courseTasks}
        courseLiveSessions={courseLiveSessions}
        submissions={submissions}
        onBack={() => onSelectCourse(null)}
        onToggleUnitCompleted={onToggleUnitCompleted}
        onAddForumPost={onAddForumPost}
        onAddForumReply={onAddForumReply}
        onJoinLiveSession={onJoinLiveSession}
        onGoToSubmissions={() => onNavigate('est-entregas')}
        onOpenInteractiveCourse={(cid) => {
          setInteractiveCourseId(cid);
          onNavigate('est-cursos-interactivos');
        }}
      />
    );
  }

  if (activeRouteId === 'est-cursos-interactivos') {
    return (
      <InteractiveCoursesModule
        courses={courses}
        modules={interactiveModules}
        progress={interactiveProgress}
        initialCourseId={interactiveCourseId}
        onToggleStepCompleted={onToggleInteractiveStep}
        onToggleScenarioStep={onToggleScenarioStep}
        onAnswerQuiz={onAnswerInteractiveQuiz}
        onOpenCourseDetail={openCourseInternalView}
      />
    );
  }

  if (activeRouteId === 'est-catalogo') {
    return (
      <ResourceCatalogModule
        session={session}
        courses={courses}
        resources={catalogResources}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onSaveResource={() => {}}
        onToggleFavorite={onToggleFavoriteResource}
        onIncrementDownload={onIncrementResourceDownload}
      />
    );
  }

  if (activeRouteId === 'est-refuerzos') {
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
        onUpdateReinforcementStatus={onUpdateReinforcementStatus}
        onCreateTutoringRequest={onCreateTutoringRequest}
        onAssignReinforcement={() => {}}
        onRespondTutoringRequest={() => {}}
        onNavigate={onNavigate}
      />
    );
  }

  if (activeRouteId === 'est-foros-cuestionarios') {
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
        onToggleThreadPinned={() => {}}
        onToggleThreadClosed={() => {}}
        onCreateQuiz={() => {}}
        onToggleQuizStatus={() => {}}
        onSubmitQuizAttempt={onSubmitQuizAttempt}
      />
    );
  }

  if (activeRouteId === 'est-evaluacion-docente') {
    return (
      <TeacherEvaluationStudentModule
        session={session}
        courses={courses}
        users={users}
        evaluations={teacherEvaluations}
        onSubmitEvaluation={onSubmitTeacherEvaluation}
      />
    );
  }

  if (activeRouteId === 'est-calificar-plataforma') {
    return (
      <PlatformRatingModule
        session={session}
        ratings={platformRatings}
        onSaveRating={onSavePlatformRating}
      />
    );
  }

  if (activeRouteId === 'est-clases-vivo') {
    return (
      <LiveClassesModule
        session={session}
        courses={courses}
        liveClasses={liveClasses}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onSaveSession={() => {}}
        onUpdateStatus={() => {}}
        onAttachRecording={() => {}}
        onDeleteSession={() => {}}
        onJoinSession={onJoinLiveSession}
        onOpenCourse={openCourseInternalView}
      />
    );
  }

  if (activeRouteId === 'est-modulos') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#111827]">
              Mis Cursos Técnicos Administrativos
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {session.user.programOrDepartment} · {session.user.cohortOrUnit}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 w-full lg:w-auto">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 overflow-x-auto max-w-full">
              {(['Todos', 'En curso', 'Evaluación próxima', 'Completado'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setCourseStatusFilter(st)}
                    className={`px-3 min-h-[38px] py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      courseStatusFilter === st
                        ? 'bg-white text-[#111827] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('est-laboratorio')}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto"
            >
              <Cpu className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <span>Laboratorio Tech</span>
            </button>
          </div>
        </div>

        {filteredCourses.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
            <p className="font-display font-semibold text-slate-900">
              No se encontraron cursos para los filtros actuales
            </p>
            <p className="text-sm text-slate-500">
              Ajusta el texto de búsqueda o el estado del módulo.
            </p>
            <button
              type="button"
              onClick={() => {
                setCourseStatusFilter('Todos');
                onClearSearch();
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#111827] hover:border-[#EA580C] cursor-pointer"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredCourses.map((course) => {
              const statusColor =
                course.status === 'Evaluación próxima'
                  ? 'text-[#F97316]'
                  : course.status === 'Completado'
                    ? 'text-emerald-700'
                    : 'text-[#EA580C]';

              return (
                <article
                  key={course.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-5 hover:border-[#EA580C]/60 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#EA580C]">
                        {course.code} · {course.techStack}
                      </span>
                      <span className={`font-semibold shrink-0 ${statusColor}`}>
                        {course.status}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#111827] leading-snug">
                      {course.title}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {course.instructor} · {course.schedule}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">Avance del módulo</span>
                      <span className="font-mono font-semibold text-[#111827] tabular-nums">
                        {course.progressPercent}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#EA580C] transition-all"
                        style={{ width: `${course.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <span className="text-slate-600 tabular-nums">
                      Próxima sesión: <strong className="text-slate-900">{course.nextSession}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => openCourseInternalView(course.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-semibold transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto"
                    >
                      <span>Abrir curso</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (activeRouteId === 'est-asistencia') {
    return (
      <AttendanceAnnouncementsView
        attendanceRecords={attendanceRecords}
        announcements={announcements}
        searchQuery={searchQuery}
        onAcknowledgeAnnouncement={onAcknowledgeAnnouncement}
        onOpenCourse={openCourseInternalView}
      />
    );
  }

  if (activeRouteId === 'est-entregas') {
    return (
      <StudentTasksModule
        session={session}
        tasks={tasks}
        submissions={submissions}
        searchQuery={searchQuery}
        onSubmissionUpdated={onSubmissionUpdated}
      />
    );
  }

  // Zona de Notas y Rendimiento Académico (conectada con entregas y vista de impresión)
  if (activeRouteId === 'est-calificaciones') {
    return (
      <StudentGradesModule
        session={session}
        gradeRecords={gradeRecords}
        tasks={tasks}
        submissions={submissions}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onOpenCourse={openCourseInternalView}
      />
    );
  }

  if (activeRouteId === 'est-laboratorio') {
    const labs = [
      {
        id: 'erp-odoo',
        name: 'Sandbox ERP Contable (Odoo / Siigo)',
        code: 'LAB-ERP-01',
        description:
          'Entorno aislado para registrar comprobantes de egreso, facturación electrónica y conciliación bancaria NIIF.',
        dataset: 'Empresa simulada: Comercializadora Andina S.A.S. · NIT 900.412.881-3',
      },
      {
        id: 'power-query',
        name: 'Simulador ETL Power Query & Macros',
        code: 'LAB-ETL-02',
        description:
          'Práctica guiada de limpieza de cartera vencida y automatización de informes financieros mensuales.',
        dataset: 'Dataset: Cartera_Q4_2026.csv (4,280 registros)',
      },
      {
        id: 'nomina-xml',
        name: 'Validador de Nómina Electrónica DIAN',
        code: 'LAB-NOM-03',
        description:
          'Verificación de estructura XML, cálculo automático de PILA, horas extras y provisiones prestacionales.',
        dataset: 'Esquema: Resolución 000013 · Documento Soporte de Pago',
      },
    ];
    const currentLab = labs.find((l) => l.id === activeLabId) ?? labs[0];

    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Laboratorio de Nuevas Tecnologías Administrativas
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Selecciona una herramienta práctica para iniciar tu sesión controlada de entrenamiento.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            {labs.map((lab) => {
              const selected = lab.id === currentLab.id;
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => setActiveLabId(lab.id)}
                  className={`w-full text-left p-5 rounded-2xl border transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#111827] text-white border-[#111827]'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-[#EA580C]'
                  }`}
                >
                  <p className="font-mono text-xs font-semibold text-[#EA580C]">
                    {lab.code}
                  </p>
                  <p className="font-display text-base font-bold mt-1">{lab.name}</p>
                  <p
                    className={`text-xs mt-1.5 leading-relaxed ${
                      selected ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {lab.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-[#EA580C] font-semibold">
                    {currentLab.code} · Entorno de Práctica
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#111827] mt-1">
                    {currentLab.name}
                  </h3>
                </div>
                <Terminal className="w-6 h-6 text-[#111827] shrink-0" aria-hidden="true" />
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{currentLab.description}</p>

              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 font-mono text-xs text-slate-700 space-y-1.5 break-words">
                <p className="font-semibold text-[#111827]">Fuente de datos cargada:</p>
                <p>{currentLab.dataset}</p>
                <p className="text-slate-500">
                  Usuario asignado: {session.user.institutionalCode}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100">
              <span className="text-xs text-slate-500">
                Tus avances quedan guardados en tu portafolio de módulo.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('est-entregas')}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto"
              >
                <span>Ir a entregar evidencia</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Dashboard Principal del Estudiante
  const latestPriorityAnnouncement =
    announcements.find((a) => !a.acknowledged) ?? announcements[0];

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
                Ingresaste con una contraseña temporal asignada por Administración.
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Te recomendamos cambiarla por una clave personal segura de inmediato.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('est-perfil')}
            className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Actualizar contraseña ahora
          </button>
        </section>
      )}

      <section className="bg-[#111827] text-white rounded-2xl p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#FACC15]">
            {session.user.programOrDepartment} · {session.user.cohortOrUnit}
          </p>
          <h2 className="font-display text-xl sm:text-3xl font-bold text-balance leading-tight">
            Hola, {session.user.fullName.split(' ')[0]}. Tienes {urgentCount} entrega
            {urgentCount === 1 ? '' : 's'} prioritaria{urgentCount === 1 ? '' : 's'} esta semana.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Tu promedio acumulado del período 2026-II es {liveGpa.toFixed(2)} sobre 5.0, tu asistencia acumulada es del{' '}
            {overallAttendance.percentage}% y llevas un {avgProgress}% de avance en tus cursos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => onNavigate('est-entregas')}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] py-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto"
          >
            <FileUp className="w-4 h-4" aria-hidden="true" />
            <span>Revisar Entregas ({pendingTasks.length})</span>
          </button>
        </div>
      </section>

      <section aria-label="Indicadores académicos" className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Promedio Acumulado</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 sm:mt-2 tabular-nums">
            {liveGpa.toFixed(2)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('est-calificaciones')}
            className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] mt-1 cursor-pointer text-left"
          >
            Ver detalle por corte →
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Asistencia Acumulada</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#EA580C] mt-1.5 sm:mt-2 tabular-nums">
            {overallAttendance.percentage}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {overallAttendance.attended} de {overallAttendance.total} sesiones
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Alertas de Entrega</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#F97316] mt-1.5 sm:mt-2 tabular-nums">
            {urgentCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Vencen en menos de 48 h</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Avance en Cursos</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 sm:mt-2 tabular-nums">
            {avgProgress}%
          </p>
          <p className="text-xs text-slate-500 mt-1">{courses.length} materias técnicas</p>
        </div>
      </section>

      {/* Accesos directos a Cursos Interactivos, Catálogo y Refuerzos */}
      <section aria-label="Herramientas de formación activa" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('est-cursos-interactivos')}
          className="bg-white rounded-2xl border border-slate-200 hover:border-[#EA580C] p-5 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#EA580C]/10 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5 text-[#EA580C]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#111827] truncate">
                Cursos Interactivos
              </p>
              <p className="text-xs text-slate-500 truncate">
                Escenarios guiados y autoevaluación
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('est-catalogo')}
          className="bg-white rounded-2xl border border-slate-200 hover:border-[#EA580C] p-5 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#111827]/10 flex items-center justify-center shrink-0">
              <Library className="w-5 h-5 text-[#111827]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#111827] truncate">
                Catálogo de Recursos ({catalogResources.length})
              </p>
              <p className="text-xs text-slate-500 truncate">
                Guías, plantillas y favoritos
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('est-refuerzos')}
          className="bg-white rounded-2xl border border-slate-200 hover:border-[#EA580C] p-5 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#DC2626]/10 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5 text-[#DC2626]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#111827] truncate">
                Refuerzos y Tutorías
              </p>
              <p className="text-xs text-slate-500 truncate">
                Planes de repaso y apoyo docente
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('est-foros-cuestionarios')}
          className="bg-white rounded-2xl border border-slate-200 hover:border-[#EA580C] p-5 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#F97316]/10 flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5 text-[#F97316]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#111827] truncate">
                Foros y Cuestionarios ({quizzes.length})
              </p>
              <p className="text-xs text-slate-500 truncate">
                Debates de aula y evaluaciones rápidas
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('est-evaluacion-docente')}
          className="bg-white rounded-2xl border border-slate-200 hover:border-[#EA580C] p-5 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#111827] flex items-center justify-center shrink-0">
              <Star className="w-5 h-5 text-[#FACC15]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#111827] truncate">
                Evaluación Docente Confidencial
              </p>
              <p className="text-xs text-slate-500 truncate">
                Envío directo y exclusivo al Administrador
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('est-calificar-plataforma')}
          className="bg-white rounded-2xl border border-slate-200 hover:border-[#EA580C] p-5 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#FACC15]/25 flex items-center justify-center shrink-0">
              <ThumbsUp className="w-5 h-5 text-[#111827]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#111827] truncate">
                Calificar la Plataforma ({platformRatings.length})
              </p>
              <p className="text-xs text-slate-500 truncate">
                Opina sobre el aula virtual y su diseño
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#111827]">
                Mis Cursos Técnicos
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelectCourse(null);
                onNavigate('est-modulos');
              }}
              className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer whitespace-nowrap"
            >
              Ver todos
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredCourses.map((course) => (
              <div
                key={course.id}
                className="p-5 sm:px-6 hover:bg-[#F8FAFC] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#EA580C]">
                      {course.code}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-600 font-medium">{course.status}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCourseInternalView(course.id)}
                    className="font-display text-sm font-bold text-[#111827] hover:text-[#EA580C] transition-colors text-left truncate block w-full cursor-pointer"
                  >
                    {course.title}
                  </button>
                  <p className="text-xs text-slate-500">
                    {course.instructor} · {course.schedule}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto shrink-0">
                  <div className="flex-1 sm:flex-initial sm:w-28 space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-500">Avance</span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {course.progressPercent}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#EA580C]"
                        style={{ width: `${course.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openCourseInternalView(course.id)}
                    aria-label={`Entrar a ${course.title}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 hover:border-[#EA580C] text-[#111827] transition-colors cursor-pointer shrink-0"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {filteredCourses.length === 0 && (
              <p className="p-8 text-sm text-slate-500 text-center">
                Aún no tienes materias técnicas asignadas. Cuando Administración o tu Docente publiquen cursos, aparecerán aquí.
              </p>
            )}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-6">
          {latestPriorityAnnouncement && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#F97316]">
                  <Megaphone className="w-4 h-4" aria-hidden="true" />
                  <span>Anuncio de la Fundación</span>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('est-asistencia')}
                  className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer whitespace-nowrap"
                >
                  Tablero completo
                </button>
              </div>
              <h3 className="font-display text-sm font-bold text-[#111827]">
                {latestPriorityAnnouncement.title}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {latestPriorityAnnouncement.summary}
              </p>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>
                  {latestPriorityAnnouncement.issuer} · {latestPriorityAnnouncement.publishedAt}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('est-asistencia')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#111827] hover:text-[#EA580C] cursor-pointer whitespace-nowrap"
                >
                  <CalendarCheck className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                  <span>Ver asistencia ({overallAttendance.percentage}%)</span>
                </button>
              </div>
            </section>
          )}

          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-[#111827]">
                  Próximas Entregas
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('est-entregas')}
                className="text-xs font-semibold text-[#F97316] hover:text-[#EA580C] cursor-pointer whitespace-nowrap"
              >
                Abrir buzón
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {pendingTasks.slice(0, 3).map(({ task, urgency }) => (
                <div key={task.id} className="p-5 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="font-mono text-[11px] font-semibold text-slate-500">
                      {task.courseCode} · {task.allowedFormats.join(', ')}
                    </p>
                    <p className="text-sm font-semibold text-[#111827] leading-snug">
                      {task.title}
                    </p>
                    <p
                      className={`text-xs font-semibold tabular-nums ${
                        urgency.label === 'Vencido'
                          ? 'text-red-700'
                          : urgency.label === 'Urgente'
                            ? 'text-[#F97316]'
                            : 'text-slate-500'
                      }`}
                    >
                      {urgency.label} · {assignmentsService.formatDueDateLabel(task.dueAtIso)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('est-entregas')}
                    className="px-3 py-1.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Entregar
                  </button>
                </div>
              ))}
              {pendingTasks.length === 0 && (
                <p className="p-6 text-sm text-slate-500 text-center">
                  Estás al día con todos tus talleres pendientes.
                </p>
              )}
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <CalendarClock className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-[#111827]">
                  Clases en Vivo y Agenda Síncrona
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('est-clases-vivo')}
                className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer whitespace-nowrap"
              >
                Ver sala completa
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {liveClasses
                .filter((s) => s.status !== 'Finalizada')
                .slice(0, 3)
                .map((ses) => {
                  const safeUrl = sanitizationService.validateStrictHttpsUrl(
                    ses.meetingUrl,
                    'meeting'
                  );

                  return (
                    <div key={ses.id} className="px-6 py-4 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`font-mono font-semibold ${
                            ses.status === 'En vivo ahora'
                              ? 'text-[#F97316]'
                              : 'text-[#EA580C]'
                          }`}
                        >
                          {ses.courseCode} · {ses.status}
                        </span>
                        <span className="font-medium text-slate-600 tabular-nums">
                          {liveClassesService.formatSessionSchedule(
                            ses.dateIso,
                            ses.startTime,
                            ses.durationMinutes
                          )}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#111827]">{ses.title}</p>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500">
                          {ses.instructorName} · {ses.platform}
                        </span>
                        {safeUrl.valid && (
                          <a
                            href={safeUrl.normalizedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onJoinLiveSession(ses)}
                            className="font-semibold text-[#F97316] hover:text-[#EA580C] whitespace-nowrap"
                          >
                            Unirse →
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              {liveClasses.filter((s) => s.status !== 'Finalizada').length === 0 && (
                <p className="p-6 text-sm text-slate-500 text-center">
                  No hay clases en vivo programadas por ahora.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
