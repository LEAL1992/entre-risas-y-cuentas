import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  COURSE_TEMPLATES,
  CourseTemplatePreset,
  CourseUnitDraft,
  coursesManagementService,
} from '../../services/coursesManagementService';
import { AuthSession, UserRole } from '../../types/auth';
import {
  CourseDetail,
  InstitutionalUserRecord,
  ModuleStatus,
} from '../../types/classroom';

interface CourseManagementModuleProps {
  session: AuthSession;
  courses: CourseDetail[];
  users: InstitutionalUserRecord[];
  searchQuery?: string;
  onClearSearch?: () => void;
  onCreateCourse: (
    course: CourseDetail,
    options: { enrollActiveStudents: boolean; initGradebook: boolean }
  ) => void;
  onUpdateCourse: (updatedCourse: CourseDetail) => void;
  onDeleteCourse: (courseId: string) => void;
  titleOverride?: string;
  subtitleOverride?: string;
}

const SCHEDULE_PRESETS = [
  'Lun y Mié · 18:30 – 20:30',
  'Mar y Jue · 18:30 – 20:30',
  'Vie · 18:00 – 21:00',
  'Sáb · 08:00 – 11:00',
];

function createEmptyUnitDraft(index: number): CourseUnitDraft {
  return {
    id: `unit-draft-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    title: '',
    summary: '',
    durationHours: 4,
    topicsText: '',
  };
}

export function CourseManagementModule({
  session,
  courses,
  users,
  searchQuery = '',
  onClearSearch,
  onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
  titleOverride,
  subtitleOverride,
}: CourseManagementModuleProps) {
  const isAdmin = coursesManagementService.canManageAllCourses(session);
  const canCreate = coursesManagementService.canCreateCourses(session);

  const activeTeachers = useMemo(
    () =>
      users.filter(
        (u) => u.role === UserRole.DOCENTE && u.status === 'Activo'
      ),
    [users]
  );

  const activeStudentsCount = useMemo(
    () =>
      users.filter(
        (u) => u.role === UserRole.ESTUDIANTE && u.status === 'Activo'
      ).length,
    [users]
  );

  const formRef = useRef<HTMLFormElement | null>(null);

  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todas' | ModuleStatus>('Todas');
  const [scopeFilter, setScopeFilter] = useState<'todas' | 'mias'>(
    isAdmin ? 'todas' : 'todas'
  );

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseDetail | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('blank');

  // Campos del formulario
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [instructorId, setInstructorId] = useState<string>(
    isAdmin ? activeTeachers[0]?.id ?? session.user.id : session.user.id
  );
  const [schedule, setSchedule] = useState(SCHEDULE_PRESETS[1]);
  const [techStack, setTechStack] = useState('');
  const [status, setStatus] = useState<ModuleStatus>('En curso');
  const [credits, setCredits] = useState<number>(3);
  const [nextSession, setNextSession] = useState('Próxima semana');
  const [overview, setOverview] = useState('');
  const [units, setUnits] = useState<CourseUnitDraft[]>([createEmptyUnitDraft(1)]);
  const [enrollActiveStudents, setEnrollActiveStudents] = useState(true);
  const [initGradebook, setInitGradebook] = useState(true);

  const [formError, setFormError] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [expandedSyllabusCourseId, setExpandedSyllabusCourseId] = useState<string | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const combinedQuery = (localSearch || searchQuery).trim().toLowerCase();

  const filteredCourses = useMemo(() => {
    return courses.filter((course) => {
      if (scopeFilter === 'mias' && course.instructorId !== session.user.id) {
        return false;
      }
      if (statusFilter !== 'Todas' && course.status !== statusFilter) {
        return false;
      }
      if (combinedQuery) {
        const haystack =
          `${course.code} ${course.title} ${course.instructor} ${course.techStack} ${course.overview}`.toLowerCase();
        if (!haystack.includes(combinedQuery)) return false;
      }
      return true;
    });
  }, [courses, scopeFilter, statusFilter, combinedQuery, session.user.id]);

  const totalUnits = courses.reduce((sum, c) => sum + c.units.length, 0);
  const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);
  const myCoursesCount = courses.filter(
    (c) => c.instructorId === session.user.id
  ).length;

  const scrollToForm = () => {
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const applyTemplate = (preset: CourseTemplatePreset) => {
    setSelectedTemplateId(preset.id);
    setCode(coursesManagementService.suggestNextCode(preset.codePrefix, courses));
    setTitle(preset.title);
    setTechStack(preset.techStack);
    setCredits(preset.credits);
    setSchedule(preset.schedule);
    setOverview(preset.overview);
    setUnits(
      preset.units.map((u, idx) => ({
        id: `unit-tpl-${Date.now()}-${idx}`,
        title: u.title,
        summary: u.summary,
        durationHours: u.durationHours,
        topicsText: u.topicsText,
      }))
    );
    setFormError(null);
  };

  const openCreateForm = () => {
    setEditingCourse(null);
    setInstructorId(
      isAdmin ? activeTeachers[0]?.id ?? session.user.id : session.user.id
    );
    setStatus('En curso');
    setNextSession('Próxima semana');
    setEnrollActiveStudents(true);
    setInitGradebook(true);
    applyTemplate(COURSE_TEMPLATES[0]);
    setIsFormOpen(true);
    setConfirmDeleteId(null);
    scrollToForm();
  };

  const openEditForm = (course: CourseDetail) => {
    setEditingCourse(course);
    setSelectedTemplateId('');
    setCode(course.code);
    setTitle(course.title);
    setInstructorId(course.instructorId);
    setSchedule(course.schedule);
    setTechStack(course.techStack);
    setStatus(course.status);
    setCredits(course.credits);
    setNextSession(course.nextSession);
    setOverview(course.overview);
    setUnits(
      course.units.length > 0
        ? course.units.map((u) => ({
            id: u.id,
            title: u.title,
            summary: u.summary,
            durationHours: u.durationHours,
            topicsText: u.topics.join('\n'),
            completed: u.completed,
          }))
        : [createEmptyUnitDraft(1)]
    );
    setFormError(null);
    setIsFormOpen(true);
    setConfirmDeleteId(null);
    scrollToForm();
  };

  const openDuplicateForm = (course: CourseDetail) => {
    setEditingCourse(null);
    setSelectedTemplateId('');
    const prefix = course.code.split('-')[0] || 'MATER';
    setCode(coursesManagementService.suggestNextCode(prefix, courses));
    setTitle(`${course.title} (Copia)`);
    setInstructorId(isAdmin ? course.instructorId : session.user.id);
    setSchedule(course.schedule);
    setTechStack(course.techStack);
    setStatus('En curso');
    setCredits(course.credits);
    setNextSession('Por confirmar en aula');
    setOverview(course.overview);
    setUnits(
      course.units.map((u, idx) => ({
        id: `unit-dup-${Date.now()}-${idx}`,
        title: u.title,
        summary: u.summary,
        durationHours: u.durationHours,
        topicsText: u.topics.join('\n'),
      }))
    );
    setEnrollActiveStudents(true);
    setInitGradebook(true);
    setFormError(null);
    setIsFormOpen(true);
    setConfirmDeleteId(null);
    scrollToForm();
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingCourse(null);
    setFormError(null);
  };

  const handleAddUnit = () => {
    setUnits((prev) => [...prev, createEmptyUnitDraft(prev.length + 1)]);
  };

  const handleRemoveUnit = (unitId: string) => {
    if (units.length <= 1) return;
    setUnits((prev) => prev.filter((u) => u.id !== unitId));
  };

  const handleMoveUnit = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= units.length) return;
    setUnits((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleUpdateUnitField = (
    unitId: string,
    field: keyof CourseUnitDraft,
    value: string | number
  ) => {
    setUnits((prev) =>
      prev.map((u) => (u.id === unitId ? { ...u, [field]: value } : u))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const res = coursesManagementService.validateAndBuildCourse(
      session,
      {
        code,
        title,
        instructorId,
        schedule,
        techStack,
        status,
        credits: Number(credits),
        nextSession,
        overview,
        units,
      },
      courses,
      users,
      editingCourse ?? undefined
    );

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    if (editingCourse) {
      onUpdateCourse(res.data);
      setFeedbackBanner(
        `Materia ${res.data.code} ("${res.data.title}") actualizada en toda la plataforma.`
      );
    } else {
      onCreateCourse(res.data, {
        enrollActiveStudents,
        initGradebook,
      });
      setFeedbackBanner(
        `Materia ${res.data.code} ("${res.data.title}") creada con ${res.data.units.length} semana(s) y sincronizada con cursos, tareas y clases en vivo.`
      );
    }

    setIsFormOpen(false);
    setEditingCourse(null);
    setTimeout(() => setFeedbackBanner(null), 5000);
  };

  const handleConfirmDelete = (course: CourseDetail) => {
    onDeleteCourse(course.id);
    setConfirmDeleteId(null);
    setFeedbackBanner(
      `Se eliminó la materia ${course.code} ("${course.title}") del catálogo activo.`
    );
    setTimeout(() => setFeedbackBanner(null), 5000);
  };

  const getEnrolledCountForCourse = (courseId: string) =>
    users.filter(
      (u) =>
        u.role === UserRole.ESTUDIANTE &&
        u.status === 'Activo' &&
        u.assignedCourseIds.includes(courseId)
    ).length;

  const getStatusIndicator = (courseStatus: ModuleStatus) => {
    if (courseStatus === 'Completado') {
      return {
        dot: 'bg-emerald-600',
        text: 'text-emerald-700',
      };
    }
    if (courseStatus === 'Evaluación próxima') {
      return {
        dot: 'bg-[#DC2626]',
        text: 'text-[#DC2626]',
      };
    }
    return {
      dot: 'bg-[#F97316]',
      text: 'text-[#EA580C]',
    };
  };

  return (
    <div className="space-y-6">
      {/* Cabecera principal */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            {titleOverride ??
              (isAdmin ? 'Gestión de Materias Académicas' : 'Mis Materias y Grupos')}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            {subtitleOverride ??
              'Crea materias nuevas en segundos, arma su temario semanal y sincronízalas automáticamente con aulas, tareas, notas y clases en vivo.'}
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => (isFormOpen ? handleCloseForm() : openCreateForm())}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isFormOpen && !editingCourse ? (
              <>
                <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Cerrar formulario</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Crear nueva materia</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Confirmación de acción */}
      {feedbackBanner && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 text-xs font-semibold text-emerald-900"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-emerald-800 hover:text-emerald-950 cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Métricas de resumen */}
      <section
        aria-label="Resumen de materias"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Materias Registradas</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 tabular-nums">
            {courses.length}
          </p>
          <p className="text-xs text-[#EA580C] font-medium mt-1">
            {isAdmin ? 'Oferta institucional activa' : `${myCoursesCount} asignada(s) a ti`}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Semanas de Temario</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 tabular-nums">
            {totalUnits}
          </p>
          <p className="text-xs text-slate-500 mt-1">Unidades temáticas activas</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Créditos Totales</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 tabular-nums">
            {totalCredits}
          </p>
          <p className="text-xs text-slate-500 mt-1">Carga académica acumulada</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Estudiantes Activos</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#F97316] mt-1.5 tabular-nums">
            {activeStudentsCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Disponibles para matrícula</p>
        </div>
      </section>

      {/* Formulario rápido e intuitivo de creación / edición */}
      {isFormOpen && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border-2 border-[#F97316]/40 p-5 sm:p-7 space-y-6 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs font-semibold text-[#EA580C]">
                {editingCourse
                  ? `Editando materia ${editingCourse.code}`
                  : 'Asistente rápido de nueva materia'}
              </p>
              <h3 className="font-display text-xl font-bold text-[#111827] mt-0.5">
                {editingCourse ? editingCourse.title : 'Configurar Nueva Materia'}
              </h3>
            </div>
            <button
              type="button"
              onClick={handleCloseForm}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Cancelar</span>
            </button>
          </div>

          {/* Plantillas de inicio rápido solo al crear */}
          {!editingCourse && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#111827]">
                <Sparkles className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                <span>Plantilla rápida opcional (puedes modificar cualquier campo)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {COURSE_TEMPLATES.map((tpl) => {
                  const isSelected = selectedTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#EA580C] bg-[#FFF7ED]'
                          : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300'
                      }`}
                    >
                      <p className="font-display text-xs font-bold text-[#111827]">
                        {tpl.label}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                        {tpl.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bloque 1: Datos generales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-3">
              <label
                htmlFor="course-code"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Código institucional
              </label>
              <div className="flex gap-1.5">
                <input
                  id="course-code"
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="CONT-305"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono uppercase rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                />
                {!editingCourse && (
                  <button
                    type="button"
                    onClick={() =>
                      setCode(
                        coursesManagementService.suggestNextCode(
                          code.split('-')[0] || 'MATER',
                          courses
                        )
                      )
                    }
                    className="px-3 min-h-[44px] rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                    title="Generar código disponible automáticamente"
                  >
                    Auto
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <label
                htmlFor="course-title"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nombre de la materia
              </label>
              <input
                id="course-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Auditoría Tributaria y Software Contable"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="course-credits"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Créditos
              </label>
              <select
                id="course-credits"
                value={credits}
                onChange={(e) => setCredits(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              >
                {[1, 2, 3, 4, 5, 6].map((c) => (
                  <option key={c} value={c}>
                    {c} {c === 1 ? 'crédito' : 'créditos'}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="course-status"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Estado
              </label>
              <select
                id="course-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ModuleStatus)}
                className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              >
                <option value="En curso">En curso</option>
                <option value="Evaluación próxima">Evaluación próxima</option>
                <option value="Completado">Completado</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-6">
              <label
                htmlFor="course-tech"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Herramientas y enfoque tecnológico
              </label>
              <input
                id="course-tech"
                type="text"
                required
                value={techStack}
                onChange={(e) => setTechStack(e.target.value)}
                placeholder="Ej. Odoo ERP · Power BI · Excel Avanzado"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-6">
              <label
                htmlFor="course-instructor"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Docente titular asignado
              </label>
              {isAdmin ? (
                <select
                  id="course-instructor"
                  value={instructorId}
                  onChange={(e) => setInstructorId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {activeTeachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.fullName} ({teacher.department})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="course-instructor"
                  type="text"
                  readOnly
                  value={`${session.user.fullName} (Docente titular)`}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-slate-100 text-slate-700"
                />
              )}
            </div>

            <div className="sm:col-span-2 lg:col-span-7 space-y-2">
              <label
                htmlFor="course-schedule"
                className="block text-xs font-semibold text-slate-700"
              >
                Horario de clases
              </label>
              <input
                id="course-schedule"
                type="text"
                required
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                placeholder="Ej. Mar y Jue · 18:30 – 20:30"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
              <div className="flex flex-wrap gap-1.5">
                {SCHEDULE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSchedule(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                      schedule === preset
                        ? 'border-[#EA580C] bg-[#FFF7ED] text-[#EA580C]'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-5">
              <label
                htmlFor="course-next-session"
                className="block text-xs font-semibold text-slate-700 mb-2"
              >
                Etiqueta de próxima sesión
              </label>
              <input
                id="course-next-session"
                type="text"
                value={nextSession}
                onChange={(e) => setNextSession(e.target.value)}
                placeholder="Ej. Martes, 18:30 h"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-12">
              <label
                htmlFor="course-overview"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Descripción y objetivo académico
              </label>
              <textarea
                id="course-overview"
                rows={2}
                required
                value={overview}
                onChange={(e) => setOverview(e.target.value)}
                placeholder="Describe qué competencias técnicas y administrativas desarrollará el estudiante en esta materia..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>
          </div>

          {/* Opciones de sincronización al crear */}
          {!editingCourse && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F8FAFC] rounded-xl border border-slate-200 p-4">
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enrollActiveStudents}
                  onChange={(e) => setEnrollActiveStudents(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#EA580C] focus:ring-[#EA580C]"
                />
                <span>
                  <strong className="block text-[#111827]">
                    Inscribir estudiantes activos ({activeStudentsCount})
                  </strong>
                  Vincula automáticamente a la cohorte estudiantil activa en esta nueva materia.
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={initGradebook}
                  onChange={(e) => setInitGradebook(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#EA580C] focus:ring-[#EA580C]"
                />
                <span>
                  <strong className="block text-[#111827]">
                    Habilitar en Sábana de Notas (2026-II)
                  </strong>
                  Prepara las filas de calificación para que el docente registre los cortes sin pasos extra.
                </span>
              </label>
            </div>
          )}

          {/* Bloque 2: Constructor visual del temario */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-base font-bold text-[#111827]">
                  Temario por Semanas ({units.length})
                </h4>
                <p className="text-xs text-slate-500">
                  Agrega, edita o reordena las unidades que verán los estudiantes en Mis Cursos.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddUnit}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border border-[#EA580C] text-[#EA580C] hover:bg-[#FFF7ED] text-xs font-semibold cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Agregar semana</span>
              </button>
            </div>

            <div className="space-y-3">
              {units.map((unit, index) => (
                <div
                  key={unit.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs font-bold text-[#111827]">
                      Semana {index + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveUnit(index, -1)}
                        disabled={index === 0}
                        aria-label={`Subir semana ${index + 1}`}
                        className="h-9 w-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:text-[#111827] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveUnit(index, 1)}
                        disabled={index === units.length - 1}
                        aria-label={`Bajar semana ${index + 1}`}
                        className="h-9 w-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:text-[#111827] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveUnit(unit.id)}
                        disabled={units.length <= 1}
                        aria-label={`Eliminar semana ${index + 1}`}
                        className="h-9 w-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-[#DC2626] hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-9">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Título de la unidad
                      </label>
                      <input
                        type="text"
                        required
                        value={unit.title}
                        onChange={(e) =>
                          handleUpdateUnitField(unit.id, 'title', e.target.value)
                        }
                        placeholder="Ej. Configuración de impuestos y retenciones"
                        className="w-full min-h-[40px] px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Horas
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        required
                        value={unit.durationHours}
                        onChange={(e) =>
                          handleUpdateUnitField(
                            unit.id,
                            'durationHours',
                            Number(e.target.value)
                          )
                        }
                        className="w-full min-h-[40px] px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                    <div className="sm:col-span-6">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Resumen breve
                      </label>
                      <input
                        type="text"
                        required
                        value={unit.summary}
                        onChange={(e) =>
                          handleUpdateUnitField(unit.id, 'summary', e.target.value)
                        }
                        placeholder="Resultado esperado de esta semana..."
                        className="w-full min-h-[40px] px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                    <div className="sm:col-span-6">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Temas clave (uno por línea)
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={unit.topicsText}
                        onChange={(e) =>
                          handleUpdateUnitField(unit.id, 'topicsText', e.target.value)
                        }
                        placeholder={'Tema 1\nTema 2'}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-[#DC2626]/40 bg-red-50 px-4 py-3 flex items-start gap-2.5 text-xs font-semibold text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleCloseForm}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {editingCourse ? 'Guardar cambios de la materia' : 'Crear y publicar materia'}
            </button>
          </div>
        </form>
      )}

      {/* Barra de búsqueda y filtros */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Buscar materia por código, nombre, docente o herramienta..."
            aria-label="Buscar materias"
            className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isAdmin && (
            <div
              role="group"
              aria-label="Filtrar alcance de materias"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100"
            >
              <button
                type="button"
                onClick={() => setScopeFilter('todas')}
                className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  scopeFilter === 'todas'
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-slate-600 hover:text-[#111827]'
                }`}
              >
                Todas ({courses.length})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('mias')}
                className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  scopeFilter === 'mias'
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-slate-600 hover:text-[#111827]'
                }`}
              >
                Mis materias ({myCoursesCount})
              </button>
            </div>
          )}

          <select
            aria-label="Filtrar por estado de materia"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'Todas' | ModuleStatus)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#111827] focus:outline-none focus:border-[#EA580C]"
          >
            <option value="Todas">Todos los estados</option>
            <option value="En curso">En curso</option>
            <option value="Evaluación próxima">Evaluación próxima</option>
            <option value="Completado">Completado</option>
          </select>

          {(localSearch || searchQuery || statusFilter !== 'Todas') && (
            <button
              type="button"
              onClick={() => {
                setLocalSearch('');
                setStatusFilter('Todas');
                setScopeFilter('todas');
                onClearSearch?.();
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
            >
              Limpiar
            </button>
          )}
        </div>
      </section>

      {/* Listado de materias */}
      {filteredCourses.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
          <p className="font-display text-base font-bold text-[#111827]">
            No se encontraron materias con ese criterio
          </p>
          <p className="text-xs text-slate-500">
            Ajusta los filtros de búsqueda o crea una nueva materia para empezar.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredCourses.map((course) => {
            const canEditThis = coursesManagementService.canEditCourse(session, course);
            const canDeleteThis = coursesManagementService.canDeleteCourse(session, course);
            const isExpanded = expandedSyllabusCourseId === course.id;
            const totalHours = course.units.reduce((s, u) => s + u.durationHours, 0);
            const enrolledCount = getEnrolledCountForCourse(course.id);
            const indicator = getStatusIndicator(course.status);

            return (
              <article
                key={course.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#EA580C]">
                          {course.code}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                          {course.credits} {course.credits === 1 ? 'crédito' : 'créditos'}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#111827] leading-snug mt-1">
                        {course.title}
                      </h3>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 ${indicator.text}`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${indicator.dot}`}
                        aria-hidden="true"
                      />
                      <span>{course.status}</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {course.overview}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-xs text-slate-600">
                    <p className="flex items-center gap-2 min-w-0">
                      <UserCheck
                        className="w-3.5 h-3.5 text-[#EA580C] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-[#111827]">
                        {course.instructor}
                      </span>
                    </p>
                    <p className="flex items-center gap-2 min-w-0">
                      <Calendar
                        className="w-3.5 h-3.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{course.schedule}</span>
                    </p>
                    <p className="flex items-center gap-2 min-w-0">
                      <Layers
                        className="w-3.5 h-3.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{course.techStack}</span>
                    </p>
                    <p className="flex items-center gap-2 min-w-0 tabular-nums">
                      <Users
                        className="w-3.5 h-3.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {enrolledCount} estudiante{enrolledCount === 1 ? '' : 's'} inscritos
                      </span>
                    </p>
                  </div>

                  {/* Vista rápida desplegable del temario */}
                  <div className="pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSyllabusCourseId(isExpanded ? null : course.id)
                      }
                      className="w-full flex items-center justify-between py-1.5 text-xs font-semibold text-[#111827] hover:text-[#EA580C] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#F97316]" aria-hidden="true" />
                        <span>
                          Temario: {course.units.length} semana
                          {course.units.length === 1 ? '' : 's'} · {totalHours} h
                        </span>
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="mt-2 space-y-2">
                        {course.units.map((u) => (
                          <div
                            key={u.id}
                            className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#111827]">
                                Semana {u.weekNumber}: {u.title}
                              </span>
                              <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                                {u.durationHours} h
                              </span>
                            </div>
                            <p className="text-slate-600 mt-1">{u.summary}</p>
                            {u.topics.length > 0 && (
                              <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-500 list-disc pl-4">
                                {u.topics.map((t, i) => (
                                  <li key={i}>{t}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Acciones de gestión */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  {confirmDeleteId === course.id ? (
                    <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                      <span className="text-xs font-semibold text-[#991B1B]">
                        ¿Eliminar {course.code}? Esta acción quita la materia del aula.
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] px-3 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(course)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirmar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        {canEditThis && (
                          <button
                            type="button"
                            onClick={() => openEditForm(course)}
                            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Editar</span>
                          </button>
                        )}
                        {canCreate && (
                          <button
                            type="button"
                            onClick={() => openDuplicateForm(course)}
                            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border border-slate-200 hover:border-[#EA580C] text-[#111827] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Duplicar</span>
                          </button>
                        )}
                      </div>

                      {canDeleteThis ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(course.id)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-slate-200 hover:border-[#DC2626] text-slate-600 hover:text-[#DC2626] text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Eliminar</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Solo lectura (titular asignado)
                        </span>
                      )}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
