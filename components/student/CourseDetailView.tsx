import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  Film,
  KeyRound,
  MessageSquarePlus,
  Radio,
  Send,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { AuthSession } from '../../types/auth';
import {
  CourseDetail,
  CourseForumPost,
  CourseForumReply,
  LiveClassSession,
  StudentTaskSubmission,
  TaskAssignment,
} from '../../types/classroom';
import { assignmentsService } from '../../services/assignmentsService';
import { liveClassesService } from '../../services/liveClassesService';
import { sanitizationService } from '../../services/sanitizationService';
import { studentCoursesService } from '../../services/studentCoursesService';

interface CourseDetailViewProps {
  session: AuthSession;
  course: CourseDetail;
  courseTasks: TaskAssignment[];
  courseLiveSessions: LiveClassSession[];
  submissions: StudentTaskSubmission[];
  onBack: () => void;
  onToggleUnitCompleted: (courseId: string, unitId: string) => void;
  onAddForumPost: (courseId: string, post: CourseForumPost) => void;
  onAddForumReply: (courseId: string, postId: string, reply: CourseForumReply) => void;
  onJoinLiveSession: (liveSession: LiveClassSession) => void;
  onGoToSubmissions: () => void;
  onOpenInteractiveCourse?: (courseId: string) => void;
}

type CourseTab = 'temario' | 'clases' | 'material' | 'foro' | 'entregas';

export function CourseDetailView({
  session,
  course,
  courseTasks,
  courseLiveSessions,
  submissions,
  onBack,
  onToggleUnitCompleted,
  onAddForumPost,
  onAddForumReply,
  onJoinLiveSession,
  onGoToSubmissions,
  onOpenInteractiveCourse,
}: CourseDetailViewProps) {
  const [activeTab, setActiveTab] = useState<CourseTab>('temario');
  const [expandedWeek, setExpandedWeek] = useState<number | null>(
    course.units[0]?.weekNumber ?? 1
  );

  // Estado del formulario rápido del foro con validación anti-XSS
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postError, setPostError] = useState<string | null>(null);
  const [postSuccess, setPostSuccess] = useState(false);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyErrors, setReplyErrors] = useState<Record<string, string>>({});

  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [copiedLiveKey, setCopiedLiveKey] = useState<string | null>(null);
  const [liveJoinBanner, setLiveJoinBanner] = useState<string | null>(null);

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    setPostError(null);
    setPostSuccess(false);

    const result = studentCoursesService.createForumPost(
      session,
      course.id,
      postTitle,
      postBody
    );

    if (!result.ok) {
      setPostError(result.error);
      return;
    }

    onAddForumPost(course.id, result.data);
    setPostTitle('');
    setPostBody('');
    setPostSuccess(true);
    setTimeout(() => setPostSuccess(false), 3000);
  };

  const handleCreateReply = (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    setReplyErrors((prev) => ({ ...prev, [postId]: '' }));

    const result = studentCoursesService.createForumReply(
      session,
      replyDrafts[postId] ?? ''
    );

    if (!result.ok) {
      setReplyErrors((prev) => ({ ...prev, [postId]: result.error }));
      return;
    }

    onAddForumReply(course.id, postId, result.data);
    setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  const handleDownload = (title: string, fileName: string, description: string) => {
    studentCoursesService.triggerSafeResourceDownload(title, fileName, description);
    setDownloadNotice(`Descarga iniciada: ${fileName}`);
    setTimeout(() => setDownloadNotice(null), 3000);
  };

  const pendingCount = courseTasks.filter((t) => {
    const sub = submissions.find(
      (s) => s.taskId === t.id && s.studentId === session.user.id
    );
    return !sub || sub.status === 'Pendiente';
  }).length;

  const featuredLiveSession =
    courseLiveSessions.find((s) => s.status === 'En vivo ahora') ??
    courseLiveSessions.find((s) => s.status === 'Programada') ??
    null;

  const pastLiveSessions = courseLiveSessions.filter((s) => s.status === 'Finalizada');
  const activeOrUpcomingLiveSessions = courseLiveSessions.filter(
    (s) => s.status !== 'Finalizada'
  );

  const handleCopyLiveValue = async (key: string, value: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
      }
      setCopiedLiveKey(key);
      setTimeout(() => setCopiedLiveKey(null), 2200);
    } catch {
      setCopiedLiveKey(key);
      setTimeout(() => setCopiedLiveKey(null), 2200);
    }
  };

  const handleJoinCourseLive = (liveSes: LiveClassSession) => {
    onJoinLiveSession(liveSes);
    setLiveJoinBanner(
      `Asistencia registrada automáticamente en ${course.code} al unirte a "${liveSes.title}".`
    );
    setTimeout(() => setLiveJoinBanner(null), 4000);
  };

  const getSafeMeetingUrl = (rawUrl: string): string | null => {
    const check = sanitizationService.validateStrictHttpsUrl(rawUrl, 'meeting');
    return check.valid ? check.normalizedUrl : null;
  };

  const getSafeRecordingUrl = (rawUrl?: string): string | null => {
    if (!rawUrl) return null;
    const check = sanitizationService.validateStrictHttpsUrl(rawUrl, 'recording');
    return check.valid ? check.normalizedUrl : null;
  };

  return (
    <div className="space-y-6">
      {/* Navegación de regreso y cabecera del curso */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#111827] transition-colors cursor-pointer mb-4"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver a Mis Cursos</span>
        </button>

        <section className="bg-[#111827] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border border-[#1F2937]">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#FACC15]">
              <span>{course.code}</span>
              <span aria-hidden="true">·</span>
              <span>{course.techStack}</span>
              <span aria-hidden="true">·</span>
              <span>{course.credits} créditos</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance leading-tight">
              {course.title}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">{course.overview}</p>
            <p className="text-xs text-slate-300 pt-1">
              {course.instructor} · {course.schedule} · Estado:{' '}
              <strong className="text-white">{course.status}</strong>
            </p>
          </div>

          <div className="lg:w-64 shrink-0 bg-white/10 border border-white/15 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="text-slate-200">Progreso del módulo</span>
              <span className="font-mono font-bold text-[#FACC15]">
                {course.progressPercent}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#F97316] transition-all"
                style={{ width: `${course.progressPercent}%` }}
              />
            </div>
            <p className="text-xs text-slate-300 tabular-nums">
              Nota parcial: <strong className="text-white font-mono">{course.currentGrade.toFixed(1)}</strong> ·{' '}
              {pendingCount} entrega{pendingCount === 1 ? '' : 's'} pendiente{pendingCount === 1 ? '' : 's'}
            </p>
            {onOpenInteractiveCourse && (
              <button
                type="button"
                onClick={() => onOpenInteractiveCourse(course.id)}
                className="w-full mt-1 py-2 px-3 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Abrir lección interactiva
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Tarjeta destacada al inicio del curso cuando hay clase en vivo o programada */}
      {featuredLiveSession && (
        <section className="bg-white rounded-2xl border border-[#EAB308]/50 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {featuredLiveSession.status === 'En vivo ahora' ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#DC2626]">
                  <Radio className="w-4 h-4" aria-hidden="true" />
                  <span>Clase en vivo ahora</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#EA580C]">
                  <CalendarClock className="w-4 h-4" aria-hidden="true" />
                  <span>Próxima clase programada</span>
                </span>
              )}
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-semibold text-[#111827]">
                {featuredLiveSession.platform}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-slate-600 tabular-nums">
                {liveClassesService.formatSessionSchedule(
                  featuredLiveSession.dateIso,
                  featuredLiveSession.startTime,
                  featuredLiveSession.durationMinutes
                )}
              </span>
            </div>

            <h3 className="font-display text-base sm:text-lg font-bold text-[#111827]">
              {featuredLiveSession.title}
            </h3>

            <p className="text-xs text-slate-600">
              {featuredLiveSession.instructorName}
              {featuredLiveSession.accessCode ? (
                <>
                  {' '}
                  · Código de acceso:{' '}
                  <strong className="font-mono text-[#111827]">
                    {featuredLiveSession.accessCode}
                  </strong>
                </>
              ) : null}
            </p>

            {!featuredLiveSession.isTrustedMeetingDomain && (
              <p className="text-xs font-medium text-[#9A3412] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-[#F97316] shrink-0" aria-hidden="true" />
                <span>
                  Alerta de dominio externo:{' '}
                  {liveClassesService.getHostname(featuredLiveSession.meetingUrl)} no pertenece a
                  Google Meet, Zoom o Microsoft Teams oficiales.
                </span>
              </p>
            )}

            {liveJoinBanner && (
              <p role="status" className="text-xs font-semibold text-emerald-700">
                {liveJoinBanner}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {getSafeMeetingUrl(featuredLiveSession.meetingUrl) ? (
              <a
                href={getSafeMeetingUrl(featuredLiveSession.meetingUrl) ?? '#'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleJoinCourseLive(featuredLiveSession)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Video className="w-4 h-4" aria-hidden="true" />
                <span>Unirse a la clase</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            ) : (
              <span className="text-xs font-semibold text-[#DC2626]">
                Enlace bloqueado por seguridad
              </span>
            )}

            <button
              type="button"
              onClick={() =>
                handleCopyLiveValue('course-live-url', featuredLiveSession.meetingUrl)
              }
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
            >
              {copiedLiveKey === 'course-live-url' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Enlace copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                  <span>Copiar enlace</span>
                </>
              )}
            </button>

            {featuredLiveSession.accessCode && (
              <button
                type="button"
                onClick={() =>
                  handleCopyLiveValue('course-live-code', featuredLiveSession.accessCode ?? '')
                }
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>
                  {copiedLiveKey === 'course-live-code' ? 'Código copiado' : 'Copiar código'}
                </span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Pestañas de navegación interna del curso */}
      <div
        role="tablist"
        aria-label="Secciones del curso"
        className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/75 w-full sm:w-fit max-w-full overflow-x-auto"
      >
        {[
          { id: 'temario', label: `Temario (${course.units.length})` },
          { id: 'clases', label: `Clases en vivo (${courseLiveSessions.length})` },
          { id: 'material', label: `Material (${course.materials.length})` },
          { id: 'foro', label: `Foro de dudas (${course.forumPosts.length})` },
          { id: 'entregas', label: `Entregas (${courseTasks.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id as CourseTab)}
            className={`px-3.5 sm:px-4 min-h-[40px] py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Contenido de cada pestaña */}
      {activeTab === 'temario' && (
        <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {course.units.map((unit) => {
            const isExpanded = expandedWeek === unit.weekNumber;

            return (
              <div key={unit.id} className="p-5 sm:px-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedWeek(isExpanded ? null : unit.weekNumber)
                    }
                    aria-expanded={isExpanded}
                    className="flex items-start gap-3 text-left cursor-pointer group flex-1 min-w-0"
                  >
                    <span className="font-mono text-xs font-bold text-[#EA580C] mt-0.5 shrink-0 tabular-nums">
                      Semana 0{unit.weekNumber}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-base font-bold text-[#111827] group-hover:text-[#EA580C] transition-colors">
                        {unit.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {unit.summary} · {unit.durationHours} h de estudio
                      </p>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleUnitCompleted(course.id, unit.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 self-start sm:self-center whitespace-nowrap ${
                      unit.completed
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{unit.completed ? 'Unidad completada' : 'Marcar completada'}</span>
                  </button>
                </div>

                {isExpanded && (
                  <ul className="mt-4 pt-4 border-t border-slate-100 space-y-2 pl-0 sm:pl-20">
                    {unit.topics.map((topic, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm text-slate-700"
                      >
                        <BookOpen
                          className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{topic}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}

      {activeTab === 'clases' && (
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            <div className="px-6 py-4 flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#111827]">
                Sesiones Sincrónicas Programadas y En Vivo ({activeOrUpcomingLiveSessions.length})
              </h3>
            </div>
            {activeOrUpcomingLiveSessions.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No hay sesiones programadas actualmente para este curso.
              </p>
            ) : (
              activeOrUpcomingLiveSessions.map((ses) => {
                const safeMeeting = getSafeMeetingUrl(ses.meetingUrl);
                const attended = ses.attendanceLog.some(
                  (a) => a.studentId === session.user.id
                );

                return (
                  <div
                    key={ses.id}
                    className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            ses.status === 'En vivo ahora'
                              ? 'text-[#DC2626]'
                              : 'text-[#EA580C]'
                          }`}
                        >
                          {ses.status}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-slate-600">{ses.platform}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-slate-500 tabular-nums">
                          {liveClassesService.formatSessionSchedule(
                            ses.dateIso,
                            ses.startTime,
                            ses.durationMinutes
                          )}
                        </span>
                      </div>
                      <h4 className="font-display text-base font-bold text-[#111827]">
                        {ses.title}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {ses.instructorName}
                        {ses.accessCode ? ` · Código: ${ses.accessCode}` : ''}
                        {attended ? ' · Asistencia registrada' : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {safeMeeting && (
                        <a
                          href={safeMeeting}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleJoinCourseLive(ses)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          <Video className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Unirse a la clase</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyLiveValue(`tab-url-${ses.id}`, ses.meetingUrl)}
                        className="px-3 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer"
                      >
                        {copiedLiveKey === `tab-url-${ses.id}` ? 'Copiado' : 'Copiar enlace'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            <div className="px-6 py-4">
              <h3 className="font-display text-base font-bold text-[#111827]">
                Historial de Clases Pasadas y Grabaciones ({pastLiveSessions.length})
              </h3>
            </div>
            {pastLiveSessions.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                Aún no hay sesiones finalizadas registradas en este módulo.
              </p>
            ) : (
              pastLiveSessions.map((ses) => {
                const safeRec = getSafeRecordingUrl(ses.recordingUrl);
                const att = ses.attendanceLog.find(
                  (a) => a.studentId === session.user.id
                );

                return (
                  <div
                    key={ses.id}
                    className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500 tabular-nums">
                        {ses.platform} ·{' '}
                        {liveClassesService.formatSessionSchedule(
                          ses.dateIso,
                          ses.startTime,
                          ses.durationMinutes
                        )}
                      </p>
                      <h4 className="font-display text-sm font-bold text-[#111827]">
                        {ses.title}
                      </h4>
                      <p className="text-xs">
                        {att ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Asistencia registrada · {att.joinedAtLabel}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">Sin registro de ingreso</span>
                        )}
                      </p>
                    </div>

                    {safeRec ? (
                      <a
                        href={safeRec}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors whitespace-nowrap self-start sm:self-center"
                      >
                        <Film className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                        <span>Ver grabación</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400 shrink-0">
                        Grabación pendiente
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      {activeTab === 'material' && (
        <div className="space-y-4">
          {downloadNotice && (
            <div
              role="status"
              className="rounded-xl border border-[#EAB308]/50 bg-[#FEF9C3]/60 px-4 py-3 text-xs font-semibold text-[#111827]"
            >
              {downloadNotice}
            </div>
          )}

          <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {course.materials.map((mat) => {
              const safeExternalHref =
                mat.kind === 'Enlace'
                  ? sanitizationService.validateSafeExternalUrl(mat.urlOrFileName)
                  : null;

              return (
                <div
                  key={mat.id}
                  className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#EA580C] tabular-nums">
                        Semana 0{mat.weekNumber}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-semibold text-slate-700">{mat.kind}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500">{mat.metaLabel}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#111827]">
                      {mat.title}
                    </h3>
                    <p className="text-xs text-slate-600">{mat.description}</p>
                  </div>

                  <div className="shrink-0">
                    {mat.kind === 'Enlace' ? (
                      safeExternalHref ? (
                        <a
                          href={safeExternalHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                          <span>Abrir enlace seguro</span>
                        </a>
                      ) : (
                        <span className="text-xs font-semibold text-[#DC2626]">
                          URL bloqueada por seguridad
                        </span>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          handleDownload(mat.title, mat.urlOrFileName, mat.description)
                        }
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {mat.kind === 'Guía PDF' ? (
                          <FileText className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                        ) : (
                          <Download className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                        )}
                        <span>Descargar recurso</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {activeTab === 'foro' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Formulario de nueva duda con validación estricta anti-XSS */}
          <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 self-start">
            <div className="flex items-center gap-2 mb-1">
              <MessageSquarePlus className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#111827]">
                Publicar Duda Rápida
              </h3>
            </div>
            <p className="text-xs text-slate-500 mb-4 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
              <span>Entradas validadas contra etiquetas HTML y scripts (XSS).</span>
            </p>

            <form onSubmit={handleCreatePost} className="space-y-4">
              <div>
                <label
                  htmlFor="forum-post-title"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Asunto de la consulta
                </label>
                <input
                  id="forum-post-title"
                  type="text"
                  maxLength={120}
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="Ej. Duda sobre retención en compra de servicios"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label
                  htmlFor="forum-post-body"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Detalle o pregunta para el docente
                </label>
                <textarea
                  id="forum-post-body"
                  rows={4}
                  maxLength={600}
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  placeholder="Describe el paso del ejercicio o taller donde tienes inquietud..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] resize-y"
                />
                <p className="text-[11px] text-slate-400 mt-1 text-right tabular-nums">
                  {postBody.length} / 600
                </p>
              </div>

              {postError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                >
                  {postError}
                </div>
              )}

              {postSuccess && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                >
                  Consulta publicada en el foro del módulo.
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Enviar consulta</span>
              </button>
            </form>
          </section>

          {/* Listado seguro de hilos del foro */}
          <section className="lg:col-span-7 space-y-4">
            {course.forumPosts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                <p className="font-display font-semibold text-[#111827]">
                  Aún no hay consultas publicadas en este módulo
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Usa el formulario para abrir la primera pregunta al docente o tus compañeros.
                </p>
              </div>
            ) : (
              course.forumPosts.map((post) => (
                <article
                  key={post.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#111827]">
                        {post.authorName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{post.authorRoleLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{post.createdAt}</span>
                    </div>
                    <h4 className="font-display text-base font-bold text-[#111827]">
                      {post.title}
                    </h4>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {post.body}
                    </p>
                  </div>

                  {post.replies.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      {post.replies.map((reply) => (
                        <div key={reply.id} className="pl-4 border-l border-slate-200 space-y-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-[#111827]">
                              {reply.authorName}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="font-medium text-[#EA580C]">
                              {reply.authorRoleLabel}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-400 tabular-nums">
                              {reply.createdAt}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed">
                            {reply.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => handleCreateReply(e, post.id)}
                    className="pt-3 border-t border-slate-100 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={400}
                        value={replyDrafts[post.id] ?? ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        placeholder="Escribe una respuesta o aclaración..."
                        aria-label={`Responder a ${post.title}`}
                        className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Responder
                      </button>
                    </div>
                    {replyErrors[post.id] && (
                      <p role="alert" className="text-xs font-medium text-[#DC2626]">
                        {replyErrors[post.id]}
                      </p>
                    )}
                  </form>
                </article>
              ))
            )}
          </section>
        </div>
      )}

      {activeTab === 'entregas' && (
        <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {courseTasks.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Este módulo no tiene entregas pendientes programadas.
            </div>
          ) : (
            courseTasks.map((task) => {
              const sub = submissions.find(
                (s) => s.taskId === task.id && s.studentId === session.user.id
              );
              const urgency = assignmentsService.getTaskStatusForStudent(task, sub);
              const isPending = !sub || sub.status === 'Pendiente';

              return (
                <div
                  key={task.id}
                  className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                      <Calendar className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                      <span>
                        Formatos: {task.allowedFormats.join(', ')} · Máx {task.maxFileSizeMb} MB
                      </span>
                      {((task.videoLinks?.length ?? 0) > 0 ||
                        (task.attachmentPdfs?.length ?? 0) > 0) && (
                        <span className="font-sans font-medium text-[#111827]">
                          · Con material de apoyo (
                          {[
                            (task.videoLinks?.length ?? 0) > 0
                              ? `${task.videoLinks!.length} video${task.videoLinks!.length === 1 ? '' : 's'}`
                              : '',
                            (task.attachmentPdfs?.length ?? 0) > 0
                              ? `${task.attachmentPdfs!.length} PDF`
                              : '',
                          ]
                            .filter(Boolean)
                            .join(', ')}
                          )
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#111827]">
                      {task.title}
                    </h3>
                    <p
                      className={`text-xs font-semibold tabular-nums ${
                        urgency.label === 'Vencido'
                          ? 'text-[#DC2626]'
                          : isPending && urgency.label === 'Urgente'
                            ? 'text-[#EA580C] inline-flex items-center gap-1'
                            : 'text-slate-600'
                      }`}
                    >
                      {isPending && urgency.label === 'Urgente' && (
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {urgency.label} · Límite:{' '}
                        {assignmentsService.formatDueDateLabel(task.dueAtIso)}
                      </span>
                    </p>
                  </div>

                  {isPending ? (
                    <button
                      type="button"
                      onClick={onGoToSubmissions}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap self-start sm:self-center"
                    >
                      <FileUp className="w-4 h-4" aria-hidden="true" />
                      <span>Ir al buzón de entrega</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 shrink-0 tabular-nums">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {sub.status}
                        {sub.score !== undefined
                          ? ` · ${sub.score.toFixed(1)}/${task.maxScore.toFixed(1)}`
                          : ''}
                      </span>
                    </span>
                  )}
                </div>
              );
            })
          )}
        </section>
      )}
    </div>
  );
}
