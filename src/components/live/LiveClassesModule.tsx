import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Film,
  KeyRound,
  Lock,
  Pencil,
  PlayCircle,
  Plus,
  Radio,
  ShieldCheck,
  Square,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { AuthSession, UserRole } from '../../types/auth';
import {
  CourseDetail,
  LiveClassPlatform,
  LiveClassSession,
  LiveClassStatus,
} from '../../types/classroom';
import { liveClassesService } from '../../services/liveClassesService';
import { sanitizationService } from '../../services/sanitizationService';

interface LiveClassesModuleProps {
  session: AuthSession;
  courses: CourseDetail[];
  liveClasses: LiveClassSession[];
  searchQuery: string;
  onClearSearch: () => void;
  onSaveSession: (saved: LiveClassSession, isEdit: boolean) => void;
  onUpdateStatus: (sessionId: string, nextStatus: LiveClassStatus) => void;
  onAttachRecording: (sessionId: string, recordingUrl: string, isTrusted: boolean) => void;
  onDeleteSession: (sessionId: string) => void;
  onJoinSession: (liveSession: LiveClassSession) => void;
  onOpenCourse?: (courseId: string) => void;
}

const PLATFORMS: LiveClassPlatform[] = ['Google Meet', 'Zoom', 'Microsoft Teams'];

export function LiveClassesModule({
  session,
  courses,
  liveClasses,
  searchQuery,
  onClearSearch,
  onSaveSession,
  onUpdateStatus,
  onAttachRecording,
  onDeleteSession,
  onJoinSession,
  onOpenCourse,
}: LiveClassesModuleProps) {
  const isManager = liveClassesService.canManageAnyLiveClass(session);
  const isStudent = session.user.role === UserRole.ESTUDIANTE;

  const manageableCourses = useMemo(
    () =>
      courses.filter((course) =>
        liveClassesService.canManageCourseLiveClasses(session, course)
      ),
    [courses, session]
  );

  // Filtros
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | LiveClassStatus>('ALL');

  // Formulario docente / administrador
  const [showForm, setShowForm] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [formCourseId, setFormCourseId] = useState<string>(
    manageableCourses[0]?.id ?? courses[0]?.id ?? ''
  );
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState('2026-11-25');
  const [formStartTime, setFormStartTime] = useState('18:30');
  const [formDuration, setFormDuration] = useState(90);
  const [formPlatform, setFormPlatform] = useState<LiveClassPlatform>('Google Meet');
  const [formMeetingUrl, setFormMeetingUrl] = useState('');
  const [formAccessCode, setFormAccessCode] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  // Grabaciones, asistencia y confirmaciones inline
  const [recordingDrafts, setRecordingDrafts] = useState<Record<string, string>>({});
  const [recordingErrors, setRecordingErrors] = useState<Record<string, string>>({});
  const [recordingEditingId, setRecordingEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedAttendanceId, setExpandedAttendanceId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [joinNotice, setJoinNotice] = useState<string | null>(null);

  // Evaluación en tiempo real de la URL ingresada en el formulario
  const liveUrlPreview = useMemo(() => {
    if (!formMeetingUrl.trim()) return null;
    return sanitizationService.validateStrictHttpsUrl(formMeetingUrl, 'meeting');
  }, [formMeetingUrl]);

  const query = searchQuery.trim().toLowerCase();

  const sortedSessions = useMemo(() => {
    const rank: Record<LiveClassStatus, number> = {
      'En vivo ahora': 0,
      Programada: 1,
      Finalizada: 2,
    };

    return [...liveClasses].sort((a, b) => {
      if (rank[a.status] !== rank[b.status]) {
        return rank[a.status] - rank[b.status];
      }
      return `${b.dateIso}T${b.startTime}`.localeCompare(`${a.dateIso}T${a.startTime}`);
    });
  }, [liveClasses]);

  const filteredSessions = useMemo(() => {
    return sortedSessions.filter((ses) => {
      if (courseFilter !== 'ALL' && ses.courseId !== courseFilter) return false;
      if (statusFilter !== 'ALL' && ses.status !== statusFilter) return false;
      if (query) {
        const haystack =
          `${ses.title} ${ses.courseCode} ${ses.courseTitle} ${ses.instructorName} ${ses.platform}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [sortedSessions, courseFilter, statusFilter, query]);

  // Sesión destacada para estudiante (En vivo ahora primero, sino Programada más próxima)
  const featuredStudentSession = useMemo(() => {
    const liveNow = sortedSessions.find((s) => s.status === 'En vivo ahora');
    if (liveNow) return liveNow;
    return sortedSessions.find((s) => s.status === 'Programada') ?? null;
  }, [sortedSessions]);

  const pastSessions = useMemo(
    () => filteredSessions.filter((s) => s.status === 'Finalizada'),
    [filteredSessions]
  );

  const activeOrUpcomingSessions = useMemo(
    () => filteredSessions.filter((s) => s.status !== 'Finalizada'),
    [filteredSessions]
  );

  const liveCount = liveClasses.filter((s) => s.status === 'En vivo ahora').length;
  const scheduledCount = liveClasses.filter((s) => s.status === 'Programada').length;
  const recordedCount = liveClasses.filter(
    (s) => s.status === 'Finalizada' && Boolean(s.recordingUrl)
  ).length;
  const totalAttendanceEvents = liveClasses.reduce(
    (acc, s) => acc + s.attendanceLog.length,
    0
  );

  const handleCopy = async (key: string, value: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
      }
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    }
  };

  const resetForm = () => {
    setEditingSessionId(null);
    setFormCourseId(manageableCourses[0]?.id ?? '');
    setFormTitle('');
    setFormDate('2026-11-25');
    setFormStartTime('18:30');
    setFormDuration(90);
    setFormPlatform('Google Meet');
    setFormMeetingUrl('');
    setFormAccessCode('');
    setFormError(null);
  };

  const handleStartEdit = (target: LiveClassSession) => {
    const course = courses.find((c) => c.id === target.courseId);
    if (!liveClassesService.canManageCourseLiveClasses(session, course)) {
      setFormError(
        'Solo el docente titular asignado a este curso o un administrador puede editar esta sesión.'
      );
      return;
    }

    setEditingSessionId(target.id);
    setFormCourseId(target.courseId);
    setFormTitle(target.title);
    setFormDate(target.dateIso);
    setFormStartTime(target.startTime);
    setFormDuration(target.durationMinutes);
    setFormPlatform(target.platform);
    setFormMeetingUrl(target.meetingUrl);
    setFormAccessCode(target.accessCode ?? '');
    setFormError(null);
    setFormNotice(null);
    setShowForm(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormNotice(null);

    const targetCourse = courses.find((c) => c.id === formCourseId);
    const existing = editingSessionId
      ? liveClasses.find((s) => s.id === editingSessionId)
      : undefined;

    const result = liveClassesService.createOrUpdateSession(
      session,
      targetCourse,
      {
        courseId: formCourseId,
        title: formTitle,
        dateIso: formDate,
        startTime: formStartTime,
        durationMinutes: Number(formDuration),
        platform: formPlatform,
        meetingUrl: formMeetingUrl,
        accessCode: formAccessCode,
      },
      existing
    );

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    onSaveSession(result.data, Boolean(existing));
    setFormNotice(
      existing
        ? `Sesión "${result.data.title}" actualizada correctamente.`
        : `Clase "${result.data.title}" programada para ${result.data.courseCode}.`
    );
    resetForm();
    setShowForm(false);
    setTimeout(() => setFormNotice(null), 4000);
  };

  const handleSaveRecording = (ses: LiveClassSession) => {
    const course = courses.find((c) => c.id === ses.courseId);
    const draft = recordingDrafts[ses.id] ?? ses.recordingUrl ?? '';
    const res = liveClassesService.attachRecordingUrl(session, course, ses, draft);

    if (!res.ok) {
      setRecordingErrors((prev) => ({ ...prev, [ses.id]: res.error }));
      return;
    }

    setRecordingErrors((prev) => ({ ...prev, [ses.id]: '' }));
    onAttachRecording(
      ses.id,
      res.data.recordingUrl ?? '',
      Boolean(res.data.isTrustedRecordingDomain)
    );
    setRecordingEditingId(null);
  };

  const handleStudentJoinClick = (ses: LiveClassSession) => {
    onJoinSession(ses);
    setJoinNotice(
      `Asistencia registrada automáticamente en ${ses.courseCode} ("${ses.title}").`
    );
    setTimeout(() => setJoinNotice(null), 4000);
  };

  const getSafeHref = (rawUrl?: string): string | null => {
    if (!rawUrl) return null;
    const check = sanitizationService.validateStrictHttpsUrl(rawUrl, 'recording');
    return check.valid ? check.normalizedUrl : null;
  };

  const getSafeMeetingHref = (rawUrl?: string): string | null => {
    if (!rawUrl) return null;
    const check = sanitizationService.validateStrictHttpsUrl(rawUrl, 'meeting');
    return check.valid ? check.normalizedUrl : null;
  };

  return (
    <div className="space-y-6">
      {/* Encabezado y acción principal */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Clases en Vivo y Reuniones Sincrónicas
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            {isManager
              ? 'Programa encuentros sincrónicos verificados por HTTPS, activa sesiones en vivo y consulta la asistencia automática.'
              : 'Únete a tus encuentros en vivo con un clic, copia el código de acceso y consulta grabaciones pasadas.'}
          </p>
        </div>

        {isManager && (
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetForm();
                setShowForm(false);
              } else {
                resetForm();
                setShowForm(true);
              }
            }}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto lg:self-auto"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{showForm ? 'Cerrar formulario' : 'Programar clase en vivo'}</span>
          </button>
        )}
      </div>

      {/* Avisos de estado */}
      {formNotice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{formNotice}</span>
        </div>
      )}

      {joinNotice && (
        <div
          role="status"
          className="rounded-xl border border-[#EAB308]/50 bg-[#FEF9C3]/60 px-4 py-3 text-xs font-semibold text-[#111827] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
          <span>{joinNotice}</span>
        </div>
      )}

      {/* KPIs de sesiones sincrónicas */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">En Vivo Ahora</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#DC2626] mt-1.5 sm:mt-2 tabular-nums">
            {liveCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Salas activas en este momento</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Próximas Programadas</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 sm:mt-2 tabular-nums">
            {scheduledCount}
          </p>
          <p className="text-xs text-[#EA580C] font-medium mt-1">Agenda semanal verificada</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Grabaciones Disponibles</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 sm:mt-2 tabular-nums">
            {recordedCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Historial con acceso HTTPS</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Asistencias Registradas</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#EA580C] mt-1.5 sm:mt-2 tabular-nums">
            {totalAttendanceEvents}
          </p>
          <p className="text-xs text-slate-500 mt-1">Ingresos vinculados al aula</p>
        </div>
      </section>

      {/* Tarjeta destacada para Estudiante cuando hay sesión En vivo ahora o Programada */}
      {isStudent && featuredStudentSession && (
        <section className="bg-[#111827] text-white rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border border-[#1F2937]">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {featuredStudentSession.status === 'En vivo ahora' ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#F97316]">
                  <Radio className="w-4 h-4" aria-hidden="true" />
                  <span>En vivo ahora</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#FACC15]">
                  <CalendarClock className="w-4 h-4" aria-hidden="true" />
                  <span>Próxima clase programada</span>
                </span>
              )}
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="font-mono text-[#FACC15]">
                {featuredStudentSession.courseCode}
              </span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="text-slate-200">{featuredStudentSession.platform}</span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="text-slate-300 tabular-nums">
                {liveClassesService.formatSessionSchedule(
                  featuredStudentSession.dateIso,
                  featuredStudentSession.startTime,
                  featuredStudentSession.durationMinutes
                )}
              </span>
            </div>

            <h3 className="font-display text-xl sm:text-2xl font-bold text-balance leading-snug">
              {featuredStudentSession.title}
            </h3>

            <p className="text-xs text-slate-300">
              {featuredStudentSession.courseTitle} · {featuredStudentSession.instructorName}
              {featuredStudentSession.accessCode ? (
                <>
                  {' '}
                  · Código de acceso:{' '}
                  <strong className="font-mono text-white">
                    {featuredStudentSession.accessCode}
                  </strong>
                </>
              ) : null}
            </p>

            {!featuredStudentSession.isTrustedMeetingDomain && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/50 bg-[#DC2626]/15 px-3.5 py-2 text-xs text-red-100 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
                <span>
                  Alerta de dominio externo:{' '}
                  {liveClassesService.getHostname(featuredStudentSession.meetingUrl)} no
                  corresponde a Google Meet, Zoom ni Microsoft Teams oficiales.
                </span>
              </div>
            )}

            {featuredStudentSession.attendanceLog.some(
              (a) => a.studentId === session.user.id
            ) && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Tu asistencia ya quedó registrada al unirte a esta sesión</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full lg:w-auto">
            {getSafeMeetingHref(featuredStudentSession.meetingUrl) ? (
              <a
                href={getSafeMeetingHref(featuredStudentSession.meetingUrl) ?? '#'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleStudentJoinClick(featuredStudentSession)}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] py-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-display text-sm font-semibold transition-colors whitespace-nowrap w-full sm:w-auto"
              >
                <Video className="w-4 h-4" aria-hidden="true" />
                <span>Unirse a la clase</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            ) : (
              <span className="text-xs font-semibold text-[#F97316]">
                Enlace bloqueado por seguridad
              </span>
            )}

            <button
              type="button"
              onClick={() =>
                handleCopy(`feat-url-${featuredStudentSession.id}`, featuredStudentSession.meetingUrl)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedKey === `feat-url-${featuredStudentSession.id}` ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                  <span>Enlace copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                  <span>Copiar enlace</span>
                </>
              )}
            </button>

            {featuredStudentSession.accessCode && (
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    `feat-code-${featuredStudentSession.id}`,
                    featuredStudentSession.accessCode ?? ''
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedKey === `feat-code-${featuredStudentSession.id}` ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                    <span>Código copiado</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                    <span>Copiar código</span>
                  </>
                )}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Formulario Docente / Administrador para programar o actualizar sesión */}
      {isManager && showForm && (
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111827]">
                {editingSessionId
                  ? 'Actualizar Sesión Sincrónica'
                  : 'Programar Nueva Clase en Vivo'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                <span>
                  Solo acepta enlaces cifrados https://.{' '}
                  {session.user.role === UserRole.DOCENTE
                    ? 'Restringido a tus cursos asignados como titular.'
                    : 'Acceso de administración habilitado para todos los cursos.'}
                </span>
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmitForm} className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label
                htmlFor="live-course-select"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Curso / Asignatura
              </label>
              <select
                id="live-course-select"
                value={formCourseId}
                onChange={(e) => setFormCourseId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              >
                {manageableCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-7">
              <label
                htmlFor="live-title-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Título de la clase sincrónica
              </label>
              <input
                id="live-title-input"
                type="text"
                maxLength={140}
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ej. Taller Práctico de Conciliación Bancaria Automatizada"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="live-date-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Fecha
              </label>
              <input
                id="live-date-input"
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono tabular-nums"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="live-time-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Hora de inicio
              </label>
              <input
                id="live-time-input"
                type="time"
                value={formStartTime}
                onChange={(e) => setFormStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono tabular-nums"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="live-duration-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Duración (minutos)
              </label>
              <input
                id="live-duration-input"
                type="number"
                min={15}
                max={360}
                step={15}
                value={formDuration}
                onChange={(e) => setFormDuration(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono tabular-nums"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="live-platform-select"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Plataforma
              </label>
              <select
                id="live-platform-select"
                value={formPlatform}
                onChange={(e) => setFormPlatform(e.target.value as LiveClassPlatform)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-8">
              <label
                htmlFor="live-url-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Enlace de la reunión (obligatorio https://)
              </label>
              <input
                id="live-url-input"
                type="url"
                value={formMeetingUrl}
                onChange={(e) => setFormMeetingUrl(e.target.value)}
                placeholder="https://meet.google.com/abc-defg-hij"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono"
              />
              {liveUrlPreview && (
                <p
                  className={`mt-1.5 text-xs font-medium flex items-center gap-1.5 ${
                    !liveUrlPreview.valid
                      ? 'text-[#DC2626]'
                      : liveUrlPreview.isTrustedDomain
                        ? 'text-emerald-700'
                        : 'text-[#EA580C]'
                  }`}
                >
                  {!liveUrlPreview.valid ? (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{liveUrlPreview.error}</span>
                    </>
                  ) : liveUrlPreview.isTrustedDomain ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{liveUrlPreview.domainNotice}</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{liveUrlPreview.domainNotice}</span>
                    </>
                  )}
                </p>
              )}
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="live-code-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Código / clave de acceso (opcional)
              </label>
              <input
                id="live-code-input"
                type="text"
                maxLength={40}
                value={formAccessCode}
                onChange={(e) => setFormAccessCode(e.target.value)}
                placeholder="Ej. CONT-301-NIIF"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono"
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="md:col-span-12 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#991B1B]"
              >
                {formError}
              </div>
            )}

            <div className="md:col-span-12 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(false);
                }}
                className="px-4 min-h-[44px] py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer w-full sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 min-h-[44px] py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors cursor-pointer w-full sm:w-auto"
              >
                {editingSessionId ? 'Guardar cambios' : 'Publicar sesión en vivo'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Barra de filtros por curso y estado */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
          <label htmlFor="live-filter-course" className="text-xs font-semibold text-slate-600 shrink-0">
            Curso:
          </label>
          <select
            id="live-filter-course"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="w-full sm:w-auto px-3 min-h-[40px] py-2 text-xs font-medium rounded-xl border border-slate-200 bg-[#F8FAFC] focus:outline-none focus:border-[#EA580C]"
          >
            <option value="ALL">Todas las asignaturas</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 w-full md:w-auto max-w-full overflow-x-auto self-start md:self-auto">
          {(['ALL', 'En vivo ahora', 'Programada', 'Finalizada'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 min-h-[36px] py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'ALL' ? 'Todas' : st}
            </button>
          ))}
        </div>
      </section>

      {/* Estado vacío cuando los filtros no arrojan resultados */}
      {filteredSessions.length === 0 ? (
        <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <p className="font-display font-semibold text-[#111827]">
            No hay sesiones sincrónicas que coincidan con los filtros
          </p>
          <p className="text-xs text-slate-500">
            Cambia el curso, el estado seleccionado o limpia la búsqueda global.
          </p>
          <button
            type="button"
            onClick={() => {
              setCourseFilter('ALL');
              setStatusFilter('ALL');
              onClearSearch();
            }}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#111827] hover:border-[#EA580C] cursor-pointer"
          >
            Restablecer filtros
          </button>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Sesiones activas o programadas */}
          {activeOrUpcomingSessions.length > 0 && (
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#111827]">
                Sesiones Activas y Próximas ({activeOrUpcomingSessions.length})
              </h3>
              <div className="grid grid-cols-1 gap-4">
                {activeOrUpcomingSessions.map((ses) => {
                  const course = courses.find((c) => c.id === ses.courseId);
                  const canManageThis = liveClassesService.canManageCourseLiveClasses(
                    session,
                    course
                  );
                  const safeMeetingHref = getSafeMeetingHref(ses.meetingUrl);
                  const studentAttended = ses.attendanceLog.some(
                    (a) => a.studentId === session.user.id
                  );

                  return (
                    <article
                      key={ses.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {ses.status === 'En vivo ahora' ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                                <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>En vivo ahora</span>
                              </span>
                            ) : (
                              <span className="font-semibold text-[#EA580C]">Programada</span>
                            )}
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="font-mono font-semibold text-[#111827]">
                              {ses.courseCode}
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

                          <h4 className="font-display text-lg font-bold text-[#111827]">
                            {ses.title}
                          </h4>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                            {onOpenCourse ? (
                              <button
                                type="button"
                                onClick={() => onOpenCourse(ses.courseId)}
                                className="font-semibold text-[#111827] hover:text-[#EA580C] cursor-pointer"
                              >
                                {ses.courseTitle}
                              </button>
                            ) : (
                              <span className="font-semibold text-[#111827]">
                                {ses.courseTitle}
                              </span>
                            )}
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span>{ses.instructorName}</span>
                            {ses.accessCode && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="font-mono">
                                  Código: <strong>{ses.accessCode}</strong>
                                </span>
                              </>
                            )}
                          </div>

                          {!ses.isTrustedMeetingDomain && (
                            <p className="text-xs font-medium text-[#991B1B] flex items-center gap-1.5 pt-1">
                              <AlertTriangle
                                className="w-3.5 h-3.5 text-[#DC2626] shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                Alerta de dominio externo:{' '}
                                {liveClassesService.getHostname(ses.meetingUrl)} no pertenece a
                                Google Meet, Zoom o Microsoft Teams.
                              </span>
                            </p>
                          )}
                        </div>

                        {/* Acciones por rol */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {safeMeetingHref ? (
                            <a
                              href={safeMeetingHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => isStudent && handleStudentJoinClick(ses)}
                              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                                ses.status === 'En vivo ahora'
                                  ? 'bg-[#EA580C] hover:bg-[#C2410C] text-white'
                                  : 'bg-[#111827] hover:bg-[#1F2937] text-white'
                              }`}
                            >
                              <Video className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {isStudent ? 'Unirse a la clase' : 'Abrir sala'}
                              </span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="text-xs font-semibold text-[#DC2626]">
                              URL bloqueada
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCopy(`url-${ses.id}`, ses.meetingUrl)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                          >
                            {copiedKey === `url-${ses.id}` ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[#EA580C]" />
                                <span>Copiar enlace</span>
                              </>
                            )}
                          </button>

                          {ses.accessCode && (
                            <button
                              type="button"
                              onClick={() => handleCopy(`code-${ses.id}`, ses.accessCode ?? '')}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-[#EA580C]" />
                              <span>
                                {copiedKey === `code-${ses.id}`
                                  ? 'Código copiado'
                                  : 'Copiar código'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Pie de tarjeta: asistencia y controles de docente/admin */}
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-3">
                          {isStudent ? (
                            studentAttended ? (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                <span>Asistencia registrada automáticamente</span>
                              </span>
                            ) : (
                              <span className="text-slate-500">
                                Al hacer clic en &ldquo;Unirse a la clase&rdquo; se registrará tu asistencia.
                              </span>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAttendanceId(
                                  expandedAttendanceId === ses.id ? null : ses.id
                                )
                              }
                              className="inline-flex items-center gap-1.5 font-semibold text-[#111827] hover:text-[#EA580C] cursor-pointer tabular-nums"
                            >
                              <Users className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                              <span>
                                Asistencia automática: {ses.attendanceLog.length} estudiante
                                {ses.attendanceLog.length === 1 ? '' : 's'}
                              </span>
                            </button>
                          )}
                        </div>

                        {isManager && (
                          <div className="flex flex-wrap items-center gap-2">
                            {canManageThis ? (
                              <>
                                {ses.status === 'Programada' ? (
                                  <button
                                    type="button"
                                    onClick={() => onUpdateStatus(ses.id, 'En vivo ahora')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FEF9C3]/70 hover:bg-[#FEF9C3] border border-[#EAB308]/50 text-[#111827] font-semibold cursor-pointer"
                                  >
                                    <PlayCircle className="w-3.5 h-3.5 text-[#EA580C]" />
                                    <span>Activar En vivo ahora</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onUpdateStatus(ses.id, 'Finalizada')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#111827] font-semibold cursor-pointer"
                                  >
                                    <Square className="w-3.5 h-3.5 text-[#DC2626]" />
                                    <span>Finalizar clase</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(ses)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#EA580C] text-slate-700 font-semibold cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Editar</span>
                                </button>

                                {confirmDeleteId === ses.id ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteSession(ses.id);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(ses.id)}
                                    aria-label={`Eliminar sesión ${ses.title}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-red-300 text-slate-600 hover:text-red-700 font-semibold cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Eliminar</span>
                                  </button>
                                )}
                              </>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-slate-400 font-medium">
                                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Solo lectura · Curso asignado a {ses.instructorName}</span>
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Lista de asistencia automática desplegable para docente/admin */}
                      {isManager && expandedAttendanceId === ses.id && (
                        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2">
                          <p className="text-xs font-semibold text-[#111827]">
                            Registro automático de ingreso estudiantil
                          </p>
                          {ses.attendanceLog.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Aún ningún estudiante ha registrado ingreso a esta sala.
                            </p>
                          ) : (
                            <ul className="divide-y divide-slate-200/70 text-xs">
                              {ses.attendanceLog.map((att) => (
                                <li
                                  key={att.studentId}
                                  className="py-1.5 flex flex-wrap items-center justify-between gap-2"
                                >
                                  <span className="font-medium text-[#111827]">
                                    {att.studentName}{' '}
                                    <span className="font-mono text-slate-500">
                                      ({att.studentCode})
                                    </span>
                                  </span>
                                  <span className="font-mono text-emerald-700 font-semibold tabular-nums">
                                    Ingresó {att.joinedAtLabel}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Historial de clases pasadas con grabaciones y registro de asistencia */}
          {pastSessions.length > 0 && (
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#111827]">
                Historial de Clases Pasadas y Grabaciones ({pastSessions.length})
              </h3>
              <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                {pastSessions.map((ses) => {
                  const course = courses.find((c) => c.id === ses.courseId);
                  const canManageThis = liveClassesService.canManageCourseLiveClasses(
                    session,
                    course
                  );
                  const safeRecHref = getSafeHref(ses.recordingUrl);
                  const studentEntry = ses.attendanceLog.find(
                    (a) => a.studentId === session.user.id
                  );

                  return (
                    <div key={ses.id} className="p-5 sm:p-6 space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-slate-700">Finalizada</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold text-[#EA580C]">
                              {ses.courseCode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{ses.platform}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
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
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            <span className="text-slate-500">{ses.instructorName}</span>
                            {isStudent ? (
                              studentEntry ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 tabular-nums">
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Asistencia registrada · {studentEntry.joinedAtLabel}</span>
                                </span>
                              ) : (
                                <span className="text-slate-400">
                                  Sin registro de ingreso en vivo
                                </span>
                              )
                            ) : (
                              <span className="font-mono text-slate-600 tabular-nums">
                                {ses.attendanceLog.length} asistente
                                {ses.attendanceLog.length === 1 ? '' : 's'} registrado
                                {ses.attendanceLog.length === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {safeRecHref ? (
                            <a
                              href={safeRecHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              <Film className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                              <span>Ver grabación</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">
                              Grabación pendiente de publicar
                            </span>
                          )}

                          {isManager && canManageThis && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setRecordingEditingId(
                                    recordingEditingId === ses.id ? null : ses.id
                                  );
                                  setRecordingDrafts((prev) => ({
                                    ...prev,
                                    [ses.id]: ses.recordingUrl ?? '',
                                  }));
                                }}
                                className="px-3 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                              >
                                {ses.recordingUrl ? 'Actualizar grabación' : 'Pegar grabación'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(ses.id, 'Programada')}
                                className="px-3 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-slate-600 cursor-pointer whitespace-nowrap"
                              >
                                Reprogramar
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {ses.recordingUrl && ses.isTrustedRecordingDomain === false && (
                        <p className="text-xs font-medium text-[#991B1B] flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" aria-hidden="true" />
                          <span>
                            Alerta de dominio externo en grabación:{' '}
                            {liveClassesService.getHostname(ses.recordingUrl)}
                          </span>
                        </p>
                      )}

                      {isManager && canManageThis && recordingEditingId === ses.id && (
                        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2">
                          <label
                            htmlFor={`rec-input-${ses.id}`}
                            className="block text-xs font-semibold text-[#111827]"
                          >
                            Enlace HTTPS de la grabación de clase
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              id={`rec-input-${ses.id}`}
                              type="url"
                              value={recordingDrafts[ses.id] ?? ''}
                              onChange={(e) =>
                                setRecordingDrafts((prev) => ({
                                  ...prev,
                                  [ses.id]: e.target.value,
                                }))
                              }
                              placeholder="https://drive.google.com/file/d/..."
                              className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C] font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveRecording(ses)}
                              className="px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Guardar grabación
                            </button>
                          </div>
                          {recordingErrors[ses.id] && (
                            <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                              {recordingErrors[ses.id]}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
