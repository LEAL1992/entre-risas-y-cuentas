import { useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Link2,
  Lock,
  PlusCircle,
  Send,
  Trash2,
  Unlock,
  UploadCloud,
  Video,
} from 'lucide-react';
import { AuthSession } from '../../types/auth';
import {
  AllowedFileFormat,
  CourseDetail,
  StudentTaskSubmission,
  TaskAssignment,
} from '../../types/classroom';
import { assignmentsService } from '../../services/assignmentsService';
import { sanitizationService } from '../../services/sanitizationService';

interface TeacherTasksModuleProps {
  session: AuthSession;
  courses: CourseDetail[];
  tasks: TaskAssignment[];
  submissions: StudentTaskSubmission[];
  searchQuery: string;
  onCreateTask: (
    task: TaskAssignment,
    initialSubmissions: StudentTaskSubmission[]
  ) => void;
  onToggleLateSubmission: (taskId: string) => void;
  onGradeSubmission: (updatedSubmission: StudentTaskSubmission) => void;
}

const ALL_FORMATS: AllowedFileFormat[] = ['PDF', 'DOCX', 'XLSX', 'ZIP'];

export function TeacherTasksModule({
  session,
  courses,
  tasks,
  submissions,
  searchQuery,
  onCreateTask,
  onToggleLateSubmission,
  onGradeSubmission,
}: TeacherTasksModuleProps) {
  const [activeMode, setActiveMode] = useState<'review' | 'create'>('review');
  const [selectedTaskId, setSelectedTaskId] = useState<string>(tasks[0]?.id ?? '');
  const [submissionFilter, setSubmissionFilter] = useState<
    'all' | 'pending' | 'submitted' | 'graded'
  >('all');

  // Estado del formulario de creación de actividad
  const [courseId, setCourseId] = useState<string>(courses[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDateTime, setDueDateTime] = useState('2026-11-28T23:59');
  const [maxScore, setMaxScore] = useState('5.0');
  const [allowedFormats, setAllowedFormats] = useState<AllowedFileFormat[]>(['PDF', 'XLSX']);
  const [allowLate, setAllowLate] = useState(false);
  const [videoLinksDraft, setVideoLinksDraft] = useState<Array<{ title: string; url: string }>>([]);
  const [draftVideoTitle, setDraftVideoTitle] = useState('');
  const [draftVideoUrl, setDraftVideoUrl] = useState('');
  const [videoInputError, setVideoInputError] = useState<string | null>(null);
  const [pdfFilesDraft, setPdfFilesDraft] = useState<File[]>([]);
  const [pdfDragging, setPdfDragging] = useState(false);
  const [pdfInputError, setPdfInputError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);
  const [previewPdfId, setPreviewPdfId] = useState<string | null>(null);

  const pdfInputRef = useRef<HTMLInputElement>(null);

  // Estado por entrega para calificación y retroalimentación
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, string>>({});
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [gradeErrors, setGradeErrors] = useState<Record<string, string>>({});

  const query = searchQuery.trim().toLowerCase();

  const filteredTasks = tasks.filter(
    (t) =>
      !query ||
      t.title.toLowerCase().includes(query) ||
      t.courseCode.toLowerCase().includes(query) ||
      t.courseTitle.toLowerCase().includes(query)
  );

  const activeTask =
    filteredTasks.find((t) => t.id === selectedTaskId) ??
    filteredTasks[0] ??
    tasks[0];

  const taskSubmissions = activeTask
    ? submissions.filter((s) => s.taskId === activeTask.id)
    : [];

  const filteredSubmissions = taskSubmissions.filter((sub) => {
    const matchesSearch =
      !query ||
      sub.studentName.toLowerCase().includes(query) ||
      sub.studentCode.toLowerCase().includes(query) ||
      (sub.fileName ?? '').toLowerCase().includes(query);
    if (!matchesSearch) return false;
    if (submissionFilter === 'pending') return sub.status === 'Pendiente';
    if (submissionFilter === 'submitted') return sub.status === 'Entregado';
    if (submissionFilter === 'graded') return sub.status === 'Calificado';
    return true;
  });

  const handleToggleFormat = (fmt: AllowedFileFormat) => {
    setAllowedFormats((prev) =>
      prev.includes(fmt) ? prev.filter((item) => item !== fmt) : [...prev, fmt]
    );
  };

  const handleAddVideoLink = () => {
    setVideoInputError(null);
    if (!draftVideoUrl.trim()) {
      setVideoInputError('Ingresa la URL del video con protocolo https://.');
      return;
    }

    const urlCheck = sanitizationService.validateStrictHttpsUrl(draftVideoUrl, 'recording');
    if (!urlCheck.valid) {
      setVideoInputError(urlCheck.error);
      return;
    }

    const titleCheck = sanitizationService.validateOptionalSafeText(
      draftVideoTitle,
      'El título del video',
      120
    );
    if (!titleCheck.valid) {
      setVideoInputError(titleCheck.error);
      return;
    }

    if (videoLinksDraft.some((v) => v.url === urlCheck.normalizedUrl)) {
      setVideoInputError('Este enlace de video ya fue agregado a la actividad.');
      return;
    }

    setVideoLinksDraft((prev) => [
      ...prev,
      {
        title: titleCheck.sanitized || `Video explicativo #${prev.length + 1}`,
        url: urlCheck.normalizedUrl,
      },
    ]);
    setDraftVideoTitle('');
    setDraftVideoUrl('');
  };

  const handleRemoveVideoLink = (idx: number) => {
    setVideoLinksDraft((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePdfFilesSelected = async (fileList: FileList | null) => {
    setPdfInputError(null);
    if (!fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList);
    const accepted: File[] = [];
    let firstError: string | null = null;

    for (const file of incoming) {
      const check = sanitizationService.validateFileUpload(file, ['PDF'], 10);
      if (!check.valid) {
        if (!firstError) firstError = `${file.name}: ${check.error}`;
        continue;
      }
      const hasValidPdfHeader = await sanitizationService.validatePdfFileSignature(file);
      if (!hasValidPdfHeader) {
        if (!firstError) {
          firstError = `${file.name}: El contenido binario no corresponde a un documento PDF válido (%PDF-).`;
        }
        continue;
      }
      const alreadyAdded =
        pdfFilesDraft.some((f) => f.name === file.name && f.size === file.size) ||
        accepted.some((f) => f.name === file.name && f.size === file.size);
      if (!alreadyAdded) {
        accepted.push(file);
      }
    }

    if (accepted.length > 0) {
      setPdfFilesDraft((prev) => [...prev, ...accepted]);
    }
    if (firstError) {
      setPdfInputError(firstError);
    }
    if (pdfInputRef.current) {
      pdfInputRef.current.value = '';
    }
  };

  const handleRemovePdfDraft = (idx: number) => {
    setPdfFilesDraft((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateSuccess(null);

    const combinedVideos = [...videoLinksDraft];
    if (draftVideoUrl.trim()) {
      combinedVideos.push({
        title: draftVideoTitle.trim(),
        url: draftVideoUrl.trim(),
      });
    }

    const res = assignmentsService.createTask(
      session,
      {
        courseId,
        title,
        instructions,
        dueDateTimeLocal: dueDateTime,
        maxScore: Number(maxScore),
        allowedFormats,
        allowLateSubmission: allowLate,
        videoLinks: combinedVideos,
        pdfFiles: pdfFilesDraft,
      },
      courses
    );

    if (!res.ok) {
      setCreateError(res.error);
      return;
    }

    onCreateTask(res.data.task, res.data.initialSubmissions);
    setSelectedTaskId(res.data.task.id);
    setTitle('');
    setInstructions('');
    setAllowLate(false);
    setVideoLinksDraft([]);
    setDraftVideoTitle('');
    setDraftVideoUrl('');
    setVideoInputError(null);
    setPdfFilesDraft([]);
    setPdfInputError(null);
    if (pdfInputRef.current) {
      pdfInputRef.current.value = '';
    }
    setCreateSuccess(`Actividad "${res.data.task.title}" publicada para el grupo.`);
    setActiveMode('review');
  };

  const handleGradeSubmit = (e: React.FormEvent, submission: StudentTaskSubmission) => {
    e.preventDefault();
    if (!activeTask) return;

    setGradeErrors((prev) => ({ ...prev, [submission.id]: '' }));

    const rawScore =
      scoreDrafts[submission.id] ??
      (submission.score !== undefined ? String(submission.score) : '');
    const rawFeedback =
      feedbackDrafts[submission.id] ?? submission.teacherFeedback ?? '';

    const res = assignmentsService.gradeSubmission(
      session,
      activeTask,
      submission,
      rawScore,
      rawFeedback
    );

    if (!res.ok) {
      setGradeErrors((prev) => ({ ...prev, [submission.id]: res.error }));
      return;
    }

    onGradeSubmission(res.data);
  };

  return (
    <div className="space-y-6">
      {/* Cabecera con selector de modo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Gestión de Tareas, Entregas y Calificaciones
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Crea actividades evaluativas con límites estrictos y califica los envíos estudiantiles.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/75 self-start">
          <button
            type="button"
            onClick={() => setActiveMode('review')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === 'review'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
            <span>Panel de Revisión</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveMode('create');
              setCreateError(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === 'create'
                ? 'bg-[#EA580C] text-white shadow-xs'
                : 'text-slate-700 hover:text-[#111827]'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Crear Actividad</span>
          </button>
        </div>
      </div>

      {createSuccess && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center justify-between gap-4"
        >
          <span>{createSuccess}</span>
          <button
            type="button"
            onClick={() => setCreateSuccess(null)}
            className="underline cursor-pointer"
          >
            Ocultar
          </button>
        </div>
      )}

      {activeMode === 'create' ? (
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 max-w-3xl">
          <div className="pb-5 border-b border-slate-100 mb-6">
            <h3 className="font-display text-lg font-bold text-[#111827]">
              Nueva Actividad Evaluativa
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Los textos se validan contra etiquetas HTML/scripts y se asignan automáticamente al grupo seleccionado.
            </p>
          </div>

          <form onSubmit={handleCreateSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="task-course"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Materia Técnica
                </label>
                <select
                  id="task-course"
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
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
                <label
                  htmlFor="task-max-score"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Puntaje Máximo
                </label>
                <input
                  id="task-max-score"
                  type="number"
                  step="0.5"
                  min="1"
                  max="100"
                  value={maxScore}
                  onChange={(e) => setMaxScore(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="task-title"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Título de la Actividad
              </label>
              <input
                id="task-title"
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Automatización de Reporte de Retención Mensual"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div>
              <label
                htmlFor="task-instructions"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Instrucciones y Criterios de Entrega
              </label>
              <textarea
                id="task-instructions"
                rows={4}
                maxLength={1000}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Describe paso a paso lo que debe construir y adjuntar el estudiante..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="task-due"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Fecha y Hora Límite
                </label>
                <input
                  id="task-due"
                  type="datetime-local"
                  value={dueDateTime}
                  onChange={(e) => setDueDateTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono tabular-nums"
                />
              </div>

              <div>
                <p className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Formatos Permitidos (Máx. 10 MB)
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {ALL_FORMATS.map((fmt) => {
                    const checked = allowedFormats.includes(fmt);
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => handleToggleFormat(fmt)}
                        aria-pressed={checked}
                        className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-semibold transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#111827] border-[#111827] text-[#FACC15]'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {fmt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Material de apoyo de la actividad: enlaces de video y archivos PDF */}
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5 space-y-5">
              <div className="border-b border-slate-200/80 pb-3">
                <h4 className="font-display text-sm font-bold text-[#111827]">
                  Material de Apoyo de la Actividad (Opcional)
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Adjunta enlaces de video explicativos (https://) y guías o talleres en formato PDF (máx. 10 MB cada uno).
                </p>
              </div>

              {/* Subir links de video */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                  <span>Enlaces de video explicativo</span>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-4">
                    <label htmlFor="task-video-title" className="sr-only">
                      Título del video
                    </label>
                    <input
                      id="task-video-title"
                      type="text"
                      maxLength={120}
                      value={draftVideoTitle}
                      onChange={(e) => setDraftVideoTitle(e.target.value)}
                      placeholder="Título (ej. Tutorial paso a paso)"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label htmlFor="task-video-url" className="sr-only">
                      Enlace del video
                    </label>
                    <input
                      id="task-video-url"
                      type="url"
                      value={draftVideoUrl}
                      onChange={(e) => setDraftVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... o https://drive.google.com/..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C] font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddVideoLink}
                      className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Agregar video
                    </button>
                  </div>
                </div>

                {videoInputError && (
                  <p role="alert" className="text-xs font-medium text-[#DC2626]">
                    {videoInputError}
                  </p>
                )}

                {videoLinksDraft.length > 0 && (
                  <ul className="space-y-2">
                    {videoLinksDraft.map((video, idx) => (
                      <li
                        key={`${video.url}-${idx}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#111827] truncate flex items-center gap-1.5">
                            <Link2 className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                            <span className="truncate">{video.title}</span>
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                            {video.url}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveVideoLink(idx)}
                          aria-label={`Quitar video ${video.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Subir PDFs de la actividad */}
              <div className="space-y-3 pt-2 border-t border-slate-200/80">
                <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                  <span>Documentos PDF de la actividad</span>
                </p>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setPdfDragging(true);
                  }}
                  onDragLeave={() => setPdfDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setPdfDragging(false);
                    handlePdfFilesSelected(e.dataTransfer.files);
                  }}
                  className={`rounded-xl border-2 border-dashed p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    pdfDragging
                      ? 'border-[#EA580C] bg-[#EA580C]/8'
                      : 'border-slate-300 bg-white hover:border-[#EA580C]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-center shrink-0">
                      <UploadCloud className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111827]">
                        Arrastra guías, rúbricas o talleres en PDF aquí
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Solo archivos .pdf · Máximo 10 MB por archivo
                      </p>
                    </div>
                  </div>

                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    multiple
                    onChange={(e) => handlePdfFilesSelected(e.target.files)}
                    className="sr-only"
                    id="teacher-activity-pdf-upload"
                  />
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="px-3.5 min-h-[42px] py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap w-full sm:w-auto"
                  >
                    Seleccionar PDF
                  </button>
                </div>

                {pdfInputError && (
                  <p role="alert" className="text-xs font-medium text-[#DC2626]">
                    {pdfInputError}
                  </p>
                )}

                {pdfFilesDraft.length > 0 && (
                  <ul className="space-y-2">
                    {pdfFilesDraft.map((pdfFile, idx) => (
                      <li
                        key={`${pdfFile.name}-${pdfFile.size}-${idx}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
                          <span className="font-mono text-xs font-semibold text-[#111827] truncate">
                            {pdfFile.name}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                            {assignmentsService.formatBytes(pdfFile.size)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemovePdfDraft(idx)}
                          aria-label={`Quitar PDF ${pdfFile.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <label className="flex items-center gap-3 p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] cursor-pointer">
              <input
                type="checkbox"
                checked={allowLate}
                onChange={(e) => setAllowLate(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#EA580C] focus:ring-[#EA580C]"
              />
              <div>
                <p className="text-xs font-semibold text-[#111827]">
                  Permitir entrega tardía después de la fecha límite
                </p>
                <p className="text-[11px] text-slate-500">
                  Si está desactivado, la plataforma bloqueará envíos cuando expire el plazo.
                </p>
              </div>
            </label>

            {createError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]"
              >
                {createError}
              </div>
            )}

            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveMode('review')}
                className="px-4 min-h-[44px] py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer w-full sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors cursor-pointer w-full sm:w-auto"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Publicar Actividad</span>
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Columna izquierda: selector de actividades */}
          <aside className="lg:col-span-4 space-y-3">
            <p className="text-xs font-semibold text-slate-500 px-1">
              Actividades publicadas ({filteredTasks.length})
            </p>
            {filteredTasks.map((task) => {
              const subs = submissions.filter((s) => s.taskId === task.id);
              const deliveredCount = subs.filter((s) => s.status !== 'Pendiente').length;
              const isSelected = activeTask?.id === task.id;
              const expired = assignmentsService.isExpired(task);

              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => setSelectedTaskId(task.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#111827] text-white border-[#111827]'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-[#EA580C]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-mono font-semibold ${
                        isSelected ? 'text-[#FACC15]' : 'text-[#EA580C]'
                      }`}
                    >
                      {task.courseCode}
                    </span>
                    <span
                      className={`font-mono tabular-nums ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {deliveredCount}/{subs.length} entregas
                    </span>
                  </div>
                  <p className="font-display text-sm font-bold mt-1 leading-snug">
                    {task.title}
                  </p>
                  <div
                    className={`flex items-center justify-between gap-2 text-[11px] mt-2 tabular-nums ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    <span>
                      Límite: {assignmentsService.formatDueDateLabel(task.dueAtIso)}
                      {(task.videoLinks?.length ?? 0) > 0
                        ? ` · ${task.videoLinks!.length} video${task.videoLinks!.length === 1 ? '' : 's'}`
                        : ''}
                      {(task.attachmentPdfs?.length ?? 0) > 0
                        ? ` · ${task.attachmentPdfs!.length} PDF`
                        : ''}
                    </span>
                    {expired && (
                      <span
                        className={`font-semibold ${
                          isSelected ? 'text-[#F97316]' : 'text-[#DC2626]'
                        }`}
                      >
                        Expirada
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Columna derecha: panel de revisión por estudiante */}
          {activeTask && (
            <section className="lg:col-span-8 space-y-5">
              {/* Detalle de actividad y control de entrega tardía */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-mono text-xs font-semibold text-[#EA580C]">
                      {activeTask.courseCode} · {activeTask.courseTitle}
                    </p>
                    <h3 className="font-display text-xl font-bold text-[#111827]">
                      {activeTask.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleLateSubmission(activeTask.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                      activeTask.allowLateSubmission
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-[#F97316]'
                    }`}
                  >
                    {activeTask.allowLateSubmission ? (
                      <>
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Entrega tardía habilitada</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-[#F97316]" aria-hidden="true" />
                        <span>Habilitar entrega tardía</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">
                  {activeTask.instructions}
                </p>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                    <span>
                      Límite: {assignmentsService.formatDueDateLabel(activeTask.dueAtIso)}
                    </span>
                  </span>
                  <span>Puntaje máx.: {activeTask.maxScore.toFixed(1)}</span>
                  <span className="font-mono">
                    Formatos: {activeTask.allowedFormats.join(', ')} (≤ {activeTask.maxFileSizeMb} MB)
                  </span>
                </div>

                {((activeTask.videoLinks?.length ?? 0) > 0 ||
                  (activeTask.attachmentPdfs?.length ?? 0) > 0) && (
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <p className="text-xs font-semibold text-[#111827]">
                      Material de apoyo publicado en la actividad
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {activeTask.videoLinks?.map((video) => {
                        const urlCheck = sanitizationService.validateStrictHttpsUrl(
                          video.url,
                          'recording'
                        );
                        if (!urlCheck.valid) return null;
                        return (
                          <a
                            key={video.id}
                            href={urlCheck.normalizedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:border-[#EA580C] text-xs font-semibold text-[#111827] transition-colors"
                          >
                            <Video className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                            <span>{video.title}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                          </a>
                        );
                      })}

                      {activeTask.attachmentPdfs?.map((pdf) => (
                        <div
                          key={pdf.id}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] pl-3 pr-1.5 py-1.5"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                          <span className="font-mono text-xs font-semibold text-[#111827]">
                            {pdf.fileName}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            ({assignmentsService.formatBytes(pdf.sizeBytes)})
                          </span>
                          {pdf.objectUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPdfId((prev) => (prev === pdf.id ? null : pdf.id))
                              }
                              aria-label={`Vista previa de ${pdf.fileName}`}
                              className="p-1.5 rounded-lg text-slate-600 hover:text-[#111827] hover:bg-white transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              assignmentsService.triggerTaskPdfDownload(pdf, activeTask)
                            }
                            aria-label={`Descargar ${pdf.fileName}`}
                            className="p-1.5 rounded-lg text-[#EA580C] hover:bg-white transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {previewPdfId &&
                      activeTask.attachmentPdfs?.some(
                        (p) => p.id === previewPdfId && p.objectUrl
                      ) && (
                        <div className="rounded-xl overflow-hidden border border-slate-200 bg-white mt-2">
                          <iframe
                            src={
                              activeTask.attachmentPdfs.find((p) => p.id === previewPdfId)
                                ?.objectUrl
                            }
                            title="Vista previa del PDF adjunto"
                            className="w-full h-52 sm:h-64"
                          />
                        </div>
                      )}
                  </div>
                )}
              </div>

              {/* Filtros de estudiantes */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/75 max-w-full overflow-x-auto">
                  {[
                    { id: 'all', label: `Todos (${taskSubmissions.length})` },
                    {
                      id: 'submitted',
                      label: `Por calificar (${
                        taskSubmissions.filter((s) => s.status === 'Entregado').length
                      })`,
                    },
                    {
                      id: 'pending',
                      label: `Pendientes (${
                        taskSubmissions.filter((s) => s.status === 'Pendiente').length
                      })`,
                    },
                    {
                      id: 'graded',
                      label: `Calificados (${
                        taskSubmissions.filter((s) => s.status === 'Calificado').length
                      })`,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() =>
                        setSubmissionFilter(
                          tab.id as 'all' | 'pending' | 'submitted' | 'graded'
                        )
                      }
                      className={`px-3 min-h-[38px] py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        submissionFilter === tab.id
                          ? 'bg-white text-[#111827] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lista de entregas de estudiantes */}
              <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                {filteredSubmissions.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    No hay estudiantes en este filtro.
                  </p>
                ) : (
                  filteredSubmissions.map((sub) => {
                    const safeExternalUrl = sub.externalLink
                      ? sanitizationService.validateSafeExternalUrl(sub.externalLink)
                      : null;

                    const scoreValue =
                      scoreDrafts[sub.id] ??
                      (sub.score !== undefined ? String(sub.score) : '');
                    const feedbackValue =
                      feedbackDrafts[sub.id] ?? sub.teacherFeedback ?? '';

                    return (
                      <div key={sub.id} className="p-5 sm:p-6 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono text-slate-500 tabular-nums">
                                {sub.studentCode}
                              </span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="font-semibold text-[#111827]">
                                {sub.studentName}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 text-xs shrink-0">
                            {sub.status === 'Pendiente' && (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-[#DC2626]">
                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Pendiente de entrega</span>
                              </span>
                            )}
                            {sub.status === 'Entregado' && (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-[#EA580C]">
                                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  Entregado{sub.isLate ? ' (Tardío)' : ''} · {sub.submittedAtLabel}
                                </span>
                              </span>
                            )}
                            {sub.status === 'Calificado' && (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 tabular-nums">
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                <span>
                                  Calificado: {sub.score?.toFixed(1)} / {activeTask.maxScore.toFixed(1)}
                                </span>
                              </span>
                            )}
                          </div>
                        </div>

                        {sub.status !== 'Pendiente' && (
                          <>
                            {/* Evidencia adjunta */}
                            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2">
                              {sub.submissionType === 'file' ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <FileText
                                      className="w-4 h-4 text-[#EA580C] shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="font-mono text-xs font-semibold text-[#111827] truncate">
                                      {sub.fileName}
                                    </span>
                                  </div>
                                  <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                                    {sub.fileFormat} ·{' '}
                                    {assignmentsService.formatBytes(sub.fileSizeBytes)}
                                  </span>
                                </div>
                              ) : safeExternalUrl ? (
                                <a
                                  href={safeExternalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] break-all"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>{safeExternalUrl}</span>
                                </a>
                              ) : (
                                <p className="text-xs text-slate-500">
                                  Enlace adjunto no verificable.
                                </p>
                              )}

                              {sub.studentComment && (
                                <p className="text-xs text-slate-600 pt-1 border-t border-slate-200/70">
                                  Nota del estudiante: {sub.studentComment}
                                </p>
                              )}
                            </div>

                            {/* Formulario de nota y retroalimentación escrita */}
                            <form
                              onSubmit={(e) => handleGradeSubmit(e, sub)}
                              className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start"
                            >
                              <div className="sm:col-span-3">
                                <label
                                  htmlFor={`score-${sub.id}`}
                                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                                >
                                  Nota (0 – {activeTask.maxScore.toFixed(1)})
                                </label>
                                <input
                                  id={`score-${sub.id}`}
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  max={activeTask.maxScore}
                                  value={scoreValue}
                                  onChange={(e) =>
                                    setScoreDrafts((prev) => ({
                                      ...prev,
                                      [sub.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="4.5"
                                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white font-mono tabular-nums focus:outline-none focus:border-[#EA580C]"
                                />
                              </div>

                              <div className="sm:col-span-6">
                                <label
                                  htmlFor={`fb-${sub.id}`}
                                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                                >
                                  Retroalimentación escrita
                                </label>
                                <input
                                  id={`fb-${sub.id}`}
                                  type="text"
                                  maxLength={600}
                                  value={feedbackValue}
                                  onChange={(e) =>
                                    setFeedbackDrafts((prev) => ({
                                      ...prev,
                                      [sub.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Observaciones técnicas sobre la entrega..."
                                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                                />
                              </div>

                              <div className="sm:col-span-3 sm:pt-5">
                                <button
                                  type="submit"
                                  className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  {sub.status === 'Calificado'
                                    ? 'Actualizar nota'
                                    : 'Guardar nota'}
                                </button>
                              </div>

                              {gradeErrors[sub.id] && (
                                <p
                                  role="alert"
                                  className="sm:col-span-12 text-xs font-medium text-[#DC2626]"
                                >
                                  {gradeErrors[sub.id]}
                                </p>
                              )}
                            </form>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
