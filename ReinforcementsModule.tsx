import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  MessageSquare,
  PlusCircle,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AuthSession, UserRole } from '../../types/auth';
import {
  AcademicReinforcement,
  CourseDetail,
  GradeRecord,
  InstitutionalUserRecord,
  ReinforcementStatus,
  StudentTaskSubmission,
  TaskAssignment,
  TutoringRequest,
} from '../../types/classroom';
import { reinforcementsService } from '../../services/reinforcementsService';
import { sanitizationService } from '../../services/sanitizationService';

interface ReinforcementsModuleProps {
  session: AuthSession;
  courses: CourseDetail[];
  gradeRecords: GradeRecord[];
  tasks: TaskAssignment[];
  submissions: StudentTaskSubmission[];
  users: InstitutionalUserRecord[];
  storedReinforcements: AcademicReinforcement[];
  autoStatusOverrides: Record<string, ReinforcementStatus>;
  tutoringRequests: TutoringRequest[];
  searchQuery: string;
  onUpdateReinforcementStatus: (
    reinforcementId: string,
    nextStatus: ReinforcementStatus,
    isAutoDetected: boolean
  ) => void;
  onCreateTutoringRequest: (request: TutoringRequest) => void;
  onAssignReinforcement: (reinforcement: AcademicReinforcement) => void;
  onRespondTutoringRequest: (updatedRequest: TutoringRequest) => void;
  onNavigate?: (routeId: string) => void;
}

export function ReinforcementsModule({
  session,
  courses,
  gradeRecords,
  tasks,
  submissions,
  users,
  storedReinforcements,
  autoStatusOverrides,
  tutoringRequests,
  searchQuery,
  onUpdateReinforcementStatus,
  onCreateTutoringRequest,
  onAssignReinforcement,
  onRespondTutoringRequest,
  onNavigate,
}: ReinforcementsModuleProps) {
  const isStudent = session.user.role === UserRole.ESTUDIANTE;
  const isTeacher = session.user.role === UserRole.DOCENTE;

  const [courseFilter, setCourseFilter] = useState<string>('Todos');
  const [statusFilter, setStatusFilter] = useState<'Todos' | ReinforcementStatus>('Todos');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Estado formulario de solicitud de tutoría (Estudiante)
  const [tutCourseId, setTutCourseId] = useState<string>(courses[0]?.id ?? '');
  const [tutReinforcementId, setTutReinforcementId] = useState<string>('');
  const [tutSubject, setTutSubject] = useState('');
  const [tutMessage, setTutMessage] = useState('');
  const [tutError, setTutError] = useState<string | null>(null);

  // Estado formulario de asignación de refuerzo (Docente)
  const studentUsers = useMemo(
    () => users.filter((u) => u.role === UserRole.ESTUDIANTE && u.status === 'Activo'),
    [users]
  );
  const [assignStudentId, setAssignStudentId] = useState<string>(
    studentUsers[0]?.id ?? ''
  );
  const [assignCourseId, setAssignCourseId] = useState<string>(courses[0]?.id ?? '');
  const [assignTopic, setAssignTopic] = useState('');
  const [assignGuideSummary, setAssignGuideSummary] = useState('');
  const [assignStepsText, setAssignStepsText] = useState('');
  const [assignResourceTitle, setAssignResourceTitle] = useState('');
  const [assignResourceUrl, setAssignResourceUrl] = useState('');
  const [assignError, setAssignError] = useState<string | null>(null);

  // Estado respuestas del docente a tutorías
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyErrors, setReplyErrors] = useState<Record<string, string>>({});

  const q = searchQuery.trim().toLowerCase();

  const studentReinforcements = useMemo(() => {
    if (!isStudent) return [];
    return reinforcementsService.getReinforcementsForStudent(
      session.user.id,
      courses,
      gradeRecords,
      tasks,
      submissions,
      storedReinforcements,
      autoStatusOverrides
    );
  }, [
    isStudent,
    session.user.id,
    courses,
    gradeRecords,
    tasks,
    submissions,
    storedReinforcements,
    autoStatusOverrides,
  ]);

  const filteredStudentReinforcements = useMemo(() => {
    return studentReinforcements.filter((item) => {
      const currentStatus =
        item.statusByStudentId[session.user.id] ?? 'Pendiente';
      if (courseFilter !== 'Todos' && item.courseId !== courseFilter) return false;
      if (statusFilter !== 'Todos' && currentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        item.topic.toLowerCase().includes(q) ||
        item.courseCode.toLowerCase().includes(q) ||
        item.courseTitle.toLowerCase().includes(q) ||
        item.reviewGuideSummary.toLowerCase().includes(q)
      );
    });
  }, [studentReinforcements, session.user.id, courseFilter, statusFilter, q]);

  const cohortInsights = useMemo(() => {
    if (!isTeacher) return [];
    return reinforcementsService.getCohortLowPerformanceInsights(
      gradeRecords,
      tasks,
      submissions
    );
  }, [isTeacher, gradeRecords, tasks, submissions]);

  const studentTutoringHistory = useMemo(
    () => tutoringRequests.filter((t) => t.studentId === session.user.id),
    [tutoringRequests, session.user.id]
  );

  const showNotice = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => setFeedbackBanner(null), 3500);
  };

  const handleSendTutoringRequest = (e: React.FormEvent) => {
    e.preventDefault();
    setTutError(null);

    const res = reinforcementsService.createTutoringRequest(
      session,
      {
        courseId: tutCourseId,
        reinforcementId: tutReinforcementId || undefined,
        subject: tutSubject,
        message: tutMessage,
      },
      courses
    );

    if (!res.ok) {
      setTutError(res.error);
      return;
    }

    onCreateTutoringRequest(res.data);
    setTutSubject('');
    setTutMessage('');
    setTutReinforcementId('');
    showNotice('Solicitud de apoyo académico enviada al docente responsable.');
  };

  const handleTeacherAssign = (e: React.FormEvent) => {
    e.preventDefault();
    setAssignError(null);

    const res = reinforcementsService.createTeacherReinforcement(
      session,
      {
        courseId: assignCourseId,
        studentId: assignStudentId,
        topic: assignTopic,
        reviewGuideSummary: assignGuideSummary,
        guidedExerciseText: assignStepsText,
        complementaryResourceTitle: assignResourceTitle,
        complementaryResourceUrl: assignResourceUrl,
      },
      courses
    );

    if (!res.ok) {
      setAssignError(res.error);
      return;
    }

    onAssignReinforcement(res.data);
    setAssignTopic('');
    setAssignGuideSummary('');
    setAssignStepsText('');
    setAssignResourceTitle('');
    setAssignResourceUrl('');
    showNotice(`Refuerzo "${res.data.topic}" asignado al estudiante seleccionado.`);
  };

  const handleTeacherReply = (e: React.FormEvent, req: TutoringRequest) => {
    e.preventDefault();
    setReplyErrors((prev) => ({ ...prev, [req.id]: '' }));

    const res = reinforcementsService.respondToTutoringRequest(
      session,
      req,
      replyDrafts[req.id] ?? ''
    );
    if (!res.ok) {
      setReplyErrors((prev) => ({ ...prev, [req.id]: res.error }));
      return;
    }

    onRespondTutoringRequest(res.data);
    setReplyDrafts((prev) => ({ ...prev, [req.id]: '' }));
    showNotice(`Respuesta enviada a ${req.studentName}.`);
  };

  // ================= VISTA ESTUDIANTE =================
  if (isStudent) {
    const completedCount = studentReinforcements.filter(
      (r) => (r.statusByStudentId[session.user.id] ?? 'Pendiente') === 'Completado'
    ).length;

    return (
      <div className="space-y-6">
        <section className="bg-[#111827] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-[#FACC15]">
              Acompañamiento Académico Personalizado · {studentReinforcements.length} planes activos
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance leading-tight">
              Refuerzos Académicos y Tutorías
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Identificamos automáticamente asignaturas con bajo rendimiento o actividades pendientes y te entregamos guías de repaso, ejercicios paso a paso y contacto directo con tu docente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-3 text-xs tabular-nums flex-1 sm:flex-initial">
              <p className="text-slate-300">Avance en refuerzos</p>
              <p className="font-mono text-lg font-bold text-[#FACC15] mt-0.5">
                {completedCount} / {studentReinforcements.length} completados
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('est-cursos-interactivos')}
                className="px-4 min-h-[44px] py-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto"
              >
                Ir a Cursos Interactivos
              </button>
            )}
          </div>
        </section>

        {feedbackBanner && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{feedbackBanner}</span>
          </div>
        )}

        {/* Filtros */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 w-full sm:w-auto">
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filtrar refuerzos por asignatura"
              className="w-full sm:w-auto px-3.5 min-h-[40px] py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-[#F8FAFC] text-[#111827] focus:outline-none focus:border-[#EA580C]"
            >
              <option value="Todos">Todas las asignaturas</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 max-w-full overflow-x-auto">
              {(['Todos', 'Pendiente', 'En progreso', 'Completado'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 min-h-[36px] py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-slate-600 hover:text-[#111827]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <span className="text-xs text-slate-500 tabular-nums">
            {filteredStudentReinforcements.length} refuerzo
            {filteredStudentReinforcements.length === 1 ? '' : 's'}
          </span>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Listado de refuerzos */}
          <div className="lg:col-span-7 space-y-4">
            {filteredStudentReinforcements.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                <p className="font-display font-bold text-[#111827]">
                  No hay refuerzos para los filtros seleccionados
                </p>
                <p className="text-xs text-slate-500">
                  Cambia el estado o la asignatura para visualizar tus planes de repaso.
                </p>
              </div>
            ) : (
              filteredStudentReinforcements.map((refItem) => {
                const status =
                  refItem.statusByStudentId[session.user.id] ?? 'Pendiente';
                const isAuto = refItem.sourceType !== 'teacher_assigned';
                const safeComplementary = refItem.complementaryResourceUrl
                  ? sanitizationService.validateStrictHttpsUrl(
                      refItem.complementaryResourceUrl,
                      'resource'
                    )
                  : null;

                return (
                  <article
                    key={refItem.id}
                    className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-[#EA580C]">
                            {refItem.courseCode}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span
                            className={`font-semibold inline-flex items-center gap-1 ${
                              refItem.sourceType === 'auto_grade'
                                ? 'text-[#DC2626]'
                                : 'text-slate-700'
                            }`}
                          >
                            {refItem.sourceType === 'auto_grade' && (
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{refItem.reasonLabel}</span>
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-[#111827]">
                          {refItem.topic}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {refItem.assignedBy} · {refItem.createdAtLabel}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 max-w-full overflow-x-auto shrink-0 self-start">
                        {(['Pendiente', 'En progreso', 'Completado'] as const).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                onUpdateReinforcementStatus(refItem.id, st, isAuto)
                              }
                              className={`px-2.5 min-h-[34px] py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                status === st
                                  ? st === 'Completado'
                                    ? 'bg-emerald-700 text-white'
                                    : st === 'En progreso'
                                      ? 'bg-[#EA580C] text-white'
                                      : 'bg-[#111827] text-white'
                                  : 'text-slate-600 hover:text-[#111827]'
                              }`}
                            >
                              {st}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2">
                      <p className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                        <span>Guía de repaso recomendada</span>
                      </p>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {refItem.reviewGuideSummary}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-bold text-[#111827]">
                        Ejercicios guiados paso a paso
                      </p>
                      <ol className="space-y-1.5 text-xs text-slate-700 list-decimal pl-4">
                        {refItem.guidedExerciseSteps.map((stepText, idx) => (
                          <li key={idx} className="leading-relaxed">
                            {stepText}
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      {safeComplementary?.valid ? (
                        <a
                          href={safeComplementary.normalizedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C]"
                        >
                          <span>{refItem.complementaryResourceTitle}</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate && onNavigate('est-catalogo')}
                          className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                        >
                          {refItem.complementaryResourceTitle} (ver en Catálogo) →
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setTutCourseId(refItem.courseId);
                          setTutReinforcementId(refItem.id);
                          setTutSubject(`Apoyo en: ${refItem.topic}`.slice(0, 120));
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                        <span>Solicitar tutoría</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Columna derecha: Solicitar apoyo/tutoría e historial */}
          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-[#111827]">
                  Solicitar Apoyo o Tutoría al Docente
                </h3>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>Mensajes validados contra XSS y dirigidos a tu profesor titular.</span>
              </p>

              <form onSubmit={handleSendTutoringRequest} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Asignatura
                  </label>
                  <select
                    value={tutCourseId}
                    onChange={(e) => setTutCourseId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} · {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tema o inquietud puntual
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={tutSubject}
                    onChange={(e) => setTutSubject(e.target.value)}
                    placeholder="Ej. Duda sobre variación presupuestal en DAX"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Descripción breve de lo que necesitas reforzar
                  </label>
                  <textarea
                    rows={4}
                    maxLength={450}
                    value={tutMessage}
                    onChange={(e) => setTutMessage(e.target.value)}
                    placeholder="Indica en qué paso del ejercicio o taller te detuviste..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                {tutError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                  >
                    {tutError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Enviar solicitud al docente</span>
                </button>
              </form>
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
              <div className="px-6 py-4">
                <h3 className="font-display text-base font-bold text-[#111827]">
                  Mis Solicitudes de Tutoría ({studentTutoringHistory.length})
                </h3>
              </div>
              {studentTutoringHistory.length === 0 ? (
                <p className="p-6 text-xs text-slate-500 text-center">
                  Aún no has enviado solicitudes de apoyo.
                </p>
              ) : (
                studentTutoringHistory.map((req) => (
                  <div key={req.id} className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#EA580C]">
                        {req.courseCode} · {req.createdAtLabel}
                      </span>
                      <span
                        className={`font-semibold ${
                          req.status === 'Respondida'
                            ? 'text-emerald-700'
                            : 'text-[#F97316]'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                    <p className="font-display text-sm font-bold text-[#111827]">
                      {req.subject}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">{req.message}</p>

                    {req.teacherResponse && (
                      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 space-y-1">
                        <p className="text-[11px] font-semibold text-[#111827]">
                          Respuesta de {req.respondedBy} · {req.respondedAtLabel}
                        </p>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {req.teacherResponse}
                        </p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </section>
          </div>
        </div>
      </div>
    );
  }

  // ================= VISTA DOCENTE =================
  const pendingTutoringCount = tutoringRequests.filter(
    (t) => t.status === 'Pendiente'
  ).length;

  return (
    <div className="space-y-6">
      <section className="bg-[#111827] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#FACC15]">
            Seguimiento Preventivo de Cohorte · {cohortInsights.length} alertas detectadas
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance leading-tight">
            Gestión de Refuerzos y Tutorías
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Supervisa estudiantes con bajo rendimiento o entregas pendientes, asigna planes específicos de nivelación y responde solicitudes de acompañamiento.
          </p>
        </div>

        <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-3 text-xs tabular-nums shrink-0">
          <p className="text-slate-300">Tutorías por responder</p>
          <p className="font-mono text-2xl font-bold text-[#FACC15] mt-0.5">
            {pendingTutoringCount}
          </p>
        </div>
      </section>

      {feedbackBanner && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Alertas automáticas detectadas en la cohorte */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#DC2626]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#111827]">
              Alertas Detectadas de Bajo Rendimiento o Entregas Pendientes ({cohortInsights.length})
            </h3>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {cohortInsights.slice(0, 6).map((insight, index) => (
            <div
              key={`${insight.studentId}-${insight.courseId}-${index}`}
              className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#EA580C]">
                    {insight.courseCode}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-semibold text-[#111827]">
                    {insight.studentName}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono text-slate-500">{insight.studentCode}</span>
                </div>
                <p className="text-xs text-slate-600">
                  {insight.reason} ·{' '}
                  <strong className="text-[#DC2626] tabular-nums">
                    {insight.metricLabel}
                  </strong>
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setAssignStudentId(insight.studentId);
                  setAssignCourseId(insight.courseId);
                  setAssignTopic(
                    `Refuerzo ${insight.courseCode}: ${insight.reason}`.slice(0, 120)
                  );
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                Preparar refuerzo
              </button>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Formulario docente para asignar refuerzo */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#111827]">
              Asignar Refuerzo Específico
            </h3>
          </div>

          <form onSubmit={handleTeacherAssign} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Estudiante
                </label>
                <select
                  value={assignStudentId}
                  onChange={(e) => setAssignStudentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {studentUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Asignatura
                </label>
                <select
                  value={assignCourseId}
                  onChange={(e) => setAssignCourseId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tema del refuerzo
              </label>
              <input
                type="text"
                maxLength={130}
                value={assignTopic}
                onChange={(e) => setAssignTopic(e.target.value)}
                placeholder="Ej. Práctica de conciliación de cuentas puente NIIF"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Guía de repaso y objetivo
              </label>
              <textarea
                rows={2}
                maxLength={450}
                value={assignGuideSummary}
                onChange={(e) => setAssignGuideSummary(e.target.value)}
                placeholder="Explica qué conceptos debe repasar el estudiante antes de su siguiente evaluación..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pasos del ejercicio guiado (un paso por línea)
              </label>
              <textarea
                rows={3}
                value={assignStepsText}
                onChange={(e) => setAssignStepsText(e.target.value)}
                placeholder={
                  'Descarga la plantilla del catálogo.\nCompleta las 5 partidas conciliatorias.\nEnvía dudas si alguna diferencia persiste.'
                }
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Título recurso complementario
                </label>
                <input
                  type="text"
                  value={assignResourceTitle}
                  onChange={(e) => setAssignResourceTitle(e.target.value)}
                  placeholder="Manual técnico de apoyo"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Enlace https:// (opcional)
                </label>
                <input
                  type="url"
                  value={assignResourceUrl}
                  onChange={(e) => setAssignResourceUrl(e.target.value)}
                  placeholder="https://learn.microsoft.com/es-es/"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono"
                />
              </div>
            </div>

            {assignError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
              >
                {assignError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Asignar refuerzo al estudiante
            </button>
          </form>
        </section>

        {/* Bandeja de solicitudes de tutoría */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          <div className="px-6 py-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#111827]">
                Solicitudes de Tutoría Recibidas ({tutoringRequests.length})
              </h3>
            </div>
          </div>

          {tutoringRequests.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">
              No hay solicitudes de tutoría pendientes.
            </p>
          ) : (
            tutoringRequests.map((req) => (
              <div key={req.id} className="p-5 sm:px-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#EA580C]">
                    {req.courseCode} · {req.studentName} ({req.studentCode})
                  </span>
                  <span
                    className={`font-semibold ${
                      req.status === 'Respondida'
                        ? 'text-emerald-700'
                        : 'text-[#DC2626]'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>

                <div>
                  <h4 className="font-display text-sm font-bold text-[#111827]">
                    {req.subject}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {req.message}
                  </p>
                </div>

                {req.teacherResponse ? (
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 space-y-1">
                    <p className="text-[11px] font-semibold text-emerald-700">
                      Respondida por {req.respondedBy} · {req.respondedAtLabel}
                    </p>
                    <p className="text-xs text-slate-700">{req.teacherResponse}</p>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => handleTeacherReply(e, req)}
                    className="space-y-2 pt-1"
                  >
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={replyDrafts[req.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      placeholder="Escribe orientación académica, horario de tutoría o pasos sugeridos..."
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                    />
                    {replyErrors[req.id] && (
                      <p role="alert" className="text-xs font-medium text-[#DC2626]">
                        {replyErrors[req.id]}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                      <span>Enviar respuesta al estudiante</span>
                    </button>
                  </form>
                )}
              </div>
            ))
          )}
        </section>
      </div>

      {/* Seguimiento de refuerzos asignados */}
      <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        <div className="px-6 py-4">
          <h3 className="font-display text-base font-bold text-[#111827]">
            Seguimiento de Refuerzos Asignados ({storedReinforcements.length})
          </h3>
        </div>
        {storedReinforcements.map((refItem) => (
          <div
            key={refItem.id}
            className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <p className="font-mono text-xs font-semibold text-[#EA580C]">
                {refItem.courseCode} · {refItem.createdAtLabel}
              </p>
              <p className="font-display text-sm font-bold text-[#111827]">
                {refItem.topic}
              </p>
              <p className="text-xs text-slate-600">{refItem.reviewGuideSummary}</p>
            </div>
            <div className="text-xs space-y-1 shrink-0">
              {refItem.targetStudentIds.map((stId) => {
                const stUser = users.find((u) => u.id === stId);
                const stStatus = refItem.statusByStudentId[stId] ?? 'Pendiente';
                return (
                  <p key={stId} className="font-medium text-slate-700">
                    {stUser?.fullName ?? stId}:{' '}
                    <strong
                      className={
                        stStatus === 'Completado'
                          ? 'text-emerald-700'
                          : stStatus === 'En progreso'
                            ? 'text-[#EA580C]'
                            : 'text-[#111827]'
                      }
                    >
                      {stStatus}
                    </strong>
                  </p>
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
