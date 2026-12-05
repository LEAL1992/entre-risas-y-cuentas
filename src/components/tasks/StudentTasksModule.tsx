import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileUp,
  Link2,
  Lock,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Video,
} from 'lucide-react';
import { AuthSession } from '../../types/auth';
import {
  StudentTaskSubmission,
  TaskAssignment,
} from '../../types/classroom';
import {
  assignmentsService,
  TaskUrgencyStatus,
} from '../../services/assignmentsService';
import { sanitizationService } from '../../services/sanitizationService';

interface StudentTasksModuleProps {
  session: AuthSession;
  tasks: TaskAssignment[];
  submissions: StudentTaskSubmission[];
  searchQuery: string;
  onSubmissionUpdated: (submission: StudentTaskSubmission) => void;
}

type StudentTaskFilter = 'all' | 'pending' | 'submitted' | 'expired' | 'graded';

export function StudentTasksModule({
  session,
  tasks,
  submissions,
  searchQuery,
  onSubmissionUpdated,
}: StudentTasksModuleProps) {
  const [filter, setFilter] = useState<StudentTaskFilter>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Estado de carga drag & drop o enlace
  const [submitMode, setSubmitMode] = useState<'file' | 'link'>('file');
  const [isDragging, setIsDragging] = useState(false);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [stagedFileMeta, setStagedFileMeta] = useState<{
    safeFileName: string;
    format: string;
    sizeBytes: number;
    previewObjectUrl?: string;
  } | null>(null);
  const [externalLinkInput, setExternalLinkInput] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [openSupportPdfId, setOpenSupportPdfId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const query = searchQuery.trim().toLowerCase();

  const getMySubmission = (taskId: string) =>
    submissions.find(
      (s) => s.taskId === taskId && s.studentId === session.user.id
    );

  const enrichedTasks = tasks.map((task) => {
    const submission = getMySubmission(task.id);
    const urgency = assignmentsService.getTaskStatusForStudent(task, submission);
    return { task, submission, urgency };
  });

  const filteredTasks = enrichedTasks.filter(({ task, urgency }) => {
    const matchesSearch =
      !query ||
      task.title.toLowerCase().includes(query) ||
      task.courseCode.toLowerCase().includes(query) ||
      task.courseTitle.toLowerCase().includes(query);
    if (!matchesSearch) return false;

    if (filter === 'pending') {
      return urgency.label === 'Urgente' || urgency.label === 'Próximo';
    }
    if (filter === 'submitted') return urgency.label === 'Entregado';
    if (filter === 'expired') return urgency.label === 'Vencido';
    if (filter === 'graded') return urgency.label === 'Calificado';
    return true;
  });

  const activeEntry = enrichedTasks.find((e) => e.task.id === selectedTaskId);

  const resetStaging = () => {
    if (stagedFileMeta?.previewObjectUrl) {
      URL.revokeObjectURL(stagedFileMeta.previewObjectUrl);
    }
    setStagedFile(null);
    setStagedFileMeta(null);
    setExternalLinkInput('');
    setCommentInput('');
    setSubmitError(null);
    setSubmitSuccess(null);
    setOpenSupportPdfId(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleOpenTask = (taskId: string) => {
    resetStaging();
    setSelectedTaskId(taskId);
  };

  const handleFileCandidate = async (
    file: File | undefined,
    task: TaskAssignment
  ) => {
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!file) return;

    const validation = sanitizationService.validateFileUpload(
      file,
      task.allowedFormats,
      task.maxFileSizeMb
    );

    if (!validation.valid) {
      setStagedFile(null);
      setStagedFileMeta(null);
      setSubmitError(validation.error);
      return;
    }

    if (validation.format === 'PDF') {
      const isValidPdf = await sanitizationService.validatePdfFileSignature(file);
      if (!isValidPdf) {
        setStagedFile(null);
        setStagedFileMeta(null);
        setSubmitError(
          'El archivo seleccionado no tiene una cabecera binaria PDF válida (%PDF-).'
        );
        return;
      }
    }

    if (stagedFileMeta?.previewObjectUrl) {
      URL.revokeObjectURL(stagedFileMeta.previewObjectUrl);
    }

    const previewObjectUrl =
      validation.format === 'PDF'
        ? URL.createObjectURL(new Blob([file], { type: 'application/pdf' }))
        : undefined;

    setStagedFile(file);
    setStagedFileMeta({
      safeFileName: validation.safeFileName,
      format: validation.format,
      sizeBytes: validation.sizeBytes,
      previewObjectUrl,
    });
  };

  const handleConfirmSubmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEntry) return;

    setSubmitError(null);
    setSubmitSuccess(null);

    const res = assignmentsService.submitStudentWork(
      session,
      activeEntry.task,
      activeEntry.submission,
      {
        mode: submitMode,
        file: stagedFile,
        externalLink: externalLinkInput,
        comment: commentInput,
      }
    );

    if (!res.ok) {
      setSubmitError(res.error);
      return;
    }

    onSubmissionUpdated(res.data);
    setStagedFile(null);
    setStagedFileMeta(null);
    setExternalLinkInput('');
    setCommentInput('');
    setSubmitSuccess(
      `Entrega confirmada para "${activeEntry.task.title}". El docente ya puede revisarla.`
    );
  };

  const renderUrgencyLabel = (label: TaskUrgencyStatus) => {
    if (label === 'Vencido') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Vencido</span>
        </span>
      );
    }
    if (label === 'Urgente') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C]">
          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Urgente</span>
        </span>
      );
    }
    if (label === 'Próximo') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#854D0E]">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Pendiente</span>
        </span>
      );
    }
    if (label === 'Entregado') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Entregado</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Calificado</span>
      </span>
    );
  };

  // Vista detallada de envío de tarea (Drag & Drop + Enlace + Vista Previa)
  if (activeEntry) {
    const { task, submission, urgency } = activeEntry;
    const isLockedByExpiration = urgency.expired && !task.allowLateSubmission;
    const safeSubmittedUrl = submission?.externalLink
      ? sanitizationService.validateSafeExternalUrl(submission.externalLink)
      : null;

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => {
            resetStaging();
            setSelectedTaskId(null);
          }}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#111827] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver a Talleres y Entregas</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Detalles de la actividad y calificación si existe */}
          <section className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#EA580C]">
                  {task.courseCode} · {task.courseTitle}
                </span>
                {renderUrgencyLabel(urgency.label)}
              </div>

              <h2 className="font-display text-xl font-bold text-[#111827]">
                {task.title}
              </h2>

              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {task.instructions}
              </p>

              <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600 tabular-nums">
                <p className="flex items-center justify-between">
                  <span>Fecha límite</span>
                  <strong className="text-[#111827]">
                    {assignmentsService.formatDueDateLabel(task.dueAtIso)}
                  </strong>
                </p>
                <p className="flex items-center justify-between">
                  <span>Puntaje máximo</span>
                  <strong className="font-mono text-[#111827]">
                    {task.maxScore.toFixed(1)}
                  </strong>
                </p>
                <p className="flex items-center justify-between">
                  <span>Formatos aceptados</span>
                  <strong className="font-mono text-[#111827]">
                    {task.allowedFormats.join(', ')}
                  </strong>
                </p>
                <p className="flex items-center justify-between">
                  <span>Tamaño máximo</span>
                  <strong className="font-mono text-[#111827]">
                    {task.maxFileSizeMb} MB
                  </strong>
                </p>
              </div>
            </div>

            {/* Material de apoyo adjuntado por el docente (videos y PDFs) */}
            {((task.videoLinks?.length ?? 0) > 0 ||
              (task.attachmentPdfs?.length ?? 0) > 0) && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3.5">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Material de Apoyo del Docente
                </p>

                {task.videoLinks && task.videoLinks.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Videos explicativos
                    </p>
                    <ul className="space-y-2">
                      {task.videoLinks.map((video) => {
                        const urlCheck = sanitizationService.validateStrictHttpsUrl(
                          video.url,
                          'recording'
                        );
                        if (!urlCheck.valid) return null;
                        return (
                          <li key={video.id}>
                            <a
                              href={urlCheck.normalizedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:border-[#EA580C] px-3.5 py-2.5 text-xs font-semibold text-[#111827] transition-colors"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <Video
                                  className="w-4 h-4 text-[#EA580C] shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="truncate">{video.title}</span>
                              </span>
                              <ExternalLink
                                className="w-3.5 h-3.5 text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {task.attachmentPdfs && task.attachmentPdfs.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Guías y documentos PDF
                    </p>
                    <ul className="space-y-2">
                      {task.attachmentPdfs.map((pdf) => (
                        <li
                          key={pdf.id}
                          className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText
                                className="w-4 h-4 text-[#EA580C] shrink-0"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-semibold text-[#111827] truncate">
                                  {pdf.fileName}
                                </p>
                                <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                                  PDF · {assignmentsService.formatBytes(pdf.sizeBytes)}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                              {pdf.objectUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenSupportPdfId((prev) =>
                                      prev === pdf.id ? null : pdf.id
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 min-h-[36px] py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#111827] text-xs font-semibold text-[#111827] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    {openSupportPdfId === pdf.id ? 'Ocultar' : 'Ver'}
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  assignmentsService.triggerTaskPdfDownload(pdf, task)
                                }
                                className="inline-flex items-center gap-1 px-2.5 min-h-[36px] py-1.5 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Download
                                  className="w-3.5 h-3.5 text-[#FACC15]"
                                  aria-hidden="true"
                                />
                                <span>Descargar</span>
                              </button>
                            </div>
                          </div>

                          {openSupportPdfId === pdf.id && pdf.objectUrl && (
                            <div className="rounded-lg overflow-hidden border border-slate-200 bg-white">
                              <iframe
                                src={pdf.objectUrl}
                                title={`Vista previa de ${pdf.fileName}`}
                                className="w-full h-48 sm:h-56"
                              />
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Estado actual de la entrega o calificación */}
            {submission && submission.status !== 'Pendiente' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                <p className="font-display text-sm font-bold text-[#111827]">
                  Registro de tu última entrega
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {submission.submittedAtLabel}
                  {submission.isLate ? ' · Marcada como entrega tardía' : ''}
                </p>

                {submission.submissionType === 'file' ? (
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 flex items-center justify-between gap-3">
                    <span className="font-mono text-xs font-semibold text-[#111827] truncate">
                      {submission.fileName}
                    </span>
                    <span className="font-mono text-xs text-slate-500 shrink-0 tabular-nums">
                      {assignmentsService.formatBytes(submission.fileSizeBytes)}
                    </span>
                  </div>
                ) : (
                  safeSubmittedUrl && (
                    <a
                      href={safeSubmittedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] break-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{safeSubmittedUrl}</span>
                    </a>
                  )
                )}

                {submission.status === 'Calificado' && (
                  <div className="pt-3 border-t border-slate-100 space-y-1.5">
                    <p className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                      Nota obtenida: {submission.score?.toFixed(1)} / {task.maxScore.toFixed(1)}
                    </p>
                    {submission.teacherFeedback && (
                      <p className="text-xs text-slate-700 leading-relaxed">
                        <strong>Retroalimentación docente:</strong> {submission.teacherFeedback}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Zona interactiva de envío */}
          <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="font-display text-lg font-bold text-[#111827]">
                  Buzón de Entrega Segura
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                  <span>
                    Validación automática de extensión, tamaño (≤ {task.maxFileSizeMb} MB) y plazo.
                  </span>
                </p>
              </div>

              {!isLockedByExpiration && (
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 self-start">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitMode('file');
                      setSubmitError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      submitMode === 'file'
                        ? 'bg-white text-[#111827] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Archivo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitMode('link');
                      setSubmitError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      submitMode === 'link'
                        ? 'bg-white text-[#111827] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Enlace HTTPS</span>
                  </button>
                </div>
              )}
            </div>

            {isLockedByExpiration ? (
              <div
                role="alert"
                className="rounded-2xl border border-[#DC2626]/30 bg-[#FEF2F2] p-6 space-y-2"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#991B1B]">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                  <span>Entrega bloqueada por vencimiento de plazo</span>
                </div>
                <p className="text-xs text-[#991B1B] leading-relaxed">
                  La fecha límite ({assignmentsService.formatDueDateLabel(task.dueAtIso)}) expiró y el docente no ha habilitado entregas tardías para esta actividad.
                </p>
              </div>
            ) : (
              <form onSubmit={handleConfirmSubmission} className="space-y-5">
                {urgency.expired && task.allowLateSubmission && (
                  <div className="rounded-xl border border-[#EAB308]/60 bg-[#FEF9C3]/60 px-4 py-3 text-xs font-medium text-[#111827]">
                    El plazo regular finalizó, pero el docente habilitó entregas tardías para esta actividad.
                  </div>
                )}

                {submitMode === 'file' ? (
                  <div className="space-y-4">
                    {/* Zona Drag & Drop */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        const droppedFile = e.dataTransfer.files?.[0];
                        handleFileCandidate(droppedFile, task);
                      }}
                      className={`rounded-2xl border-2 border-dashed p-5 sm:p-8 text-center transition-colors ${
                        isDragging
                          ? 'border-[#EA580C] bg-[#EA580C]/8'
                          : 'border-slate-300 bg-[#F8FAFC] hover:border-[#EA580C]'
                      }`}
                    >
                      <UploadCloud
                        className="w-9 h-9 text-[#EA580C] mx-auto mb-3"
                        aria-hidden="true"
                      />
                      <p className="font-display text-sm font-bold text-[#111827]">
                        Arrastra y suelta tu archivo aquí
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Formatos permitidos: {task.allowedFormats.join(', ')} · Tamaño máximo:{' '}
                        {task.maxFileSizeMb} MB
                      </p>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={task.allowedFormats.map((f) => `.${f.toLowerCase()}`).join(',')}
                        onChange={(e) =>
                          handleFileCandidate(e.target.files?.[0], task)
                        }
                        className="sr-only"
                        id="student-file-upload"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <FileUp className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                        <span>Seleccionar desde el equipo</span>
                      </button>
                    </div>

                    {/* Vista previa del archivo adjunto */}
                    {stagedFileMeta && (
                      <div className="rounded-xl border border-[#EAB308]/50 bg-[#FEF9C3]/35 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                              <FileText
                                className="w-5 h-5 text-[#111827]"
                                aria-hidden="true"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-bold text-[#111827] truncate">
                                {stagedFileMeta.safeFileName}
                              </p>
                              <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                                Vista previa verificada · Formato {stagedFileMeta.format} ·{' '}
                                {assignmentsService.formatBytes(stagedFileMeta.sizeBytes)}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={resetStaging}
                            aria-label="Quitar archivo adjunto"
                            className="p-2 rounded-lg text-slate-500 hover:text-[#DC2626] hover:bg-white transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {stagedFileMeta.previewObjectUrl && (
                          <div className="rounded-lg overflow-hidden border border-slate-200 bg-white">
                            <iframe
                              src={stagedFileMeta.previewObjectUrl}
                              title={`Vista previa de ${stagedFileMeta.safeFileName}`}
                              className="w-full h-48 sm:h-56"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="student-link-input"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Enlace del repositorio, documento en la nube o tablero Power BI
                    </label>
                    <input
                      id="student-link-input"
                      type="url"
                      value={externalLinkInput}
                      onChange={(e) => setExternalLinkInput(e.target.value)}
                      placeholder="https://drive.google.com/... o https://app.powerbi.com/..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="student-comment-input"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Comentario opcional para el docente
                  </label>
                  <textarea
                    id="student-comment-input"
                    rows={2}
                    maxLength={400}
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder="Añade aclaraciones sobre fórmulas, supuestos contables o versión..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]"
                  >
                    {submitError}
                  </div>
                )}

                {submitSuccess && (
                  <div
                    role="status"
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
                  >
                    {submitSuccess}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] py-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Confirmar y enviar trabajo</span>
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    );
  }

  // Lista general de tareas del estudiante
  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Talleres y Entregas Académicas
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Consulta tus actividades asignadas, sube archivos por arrastrar y soltar y revisa tu retroalimentación.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/75 w-full lg:w-auto max-w-full overflow-x-auto self-start">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'pending', label: 'Pendientes' },
            { id: 'submitted', label: 'Entregados' },
            { id: 'expired', label: 'Vencidos' },
            { id: 'graded', label: 'Calificados' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as StudentTaskFilter)}
              className={`px-3 min-h-[38px] py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No hay trabajos registrados en esta categoría.
          </div>
        ) : (
          filteredTasks.map(({ task, submission, urgency }) => {
            const isLocked = urgency.expired && !task.allowLateSubmission;

            return (
              <div
                key={task.id}
                className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#EA580C]">
                      {task.courseCode}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-500">{task.courseTitle}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    {renderUrgencyLabel(urgency.label)}
                  </div>

                  <h3 className="font-display text-base font-bold text-[#111827]">
                    {task.title}
                  </h3>

                  <p className="text-xs text-slate-600 line-clamp-2">{task.instructions}</p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 tabular-nums pt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                      <span>
                        Límite: {assignmentsService.formatDueDateLabel(task.dueAtIso)}
                      </span>
                    </span>
                    <span className="font-mono">
                      Formatos: {task.allowedFormats.join(', ')} · Máx {task.maxFileSizeMb} MB
                    </span>
                    {((task.videoLinks?.length ?? 0) > 0 ||
                      (task.attachmentPdfs?.length ?? 0) > 0) && (
                      <span className="font-medium text-[#111827]">
                        {(task.videoLinks?.length ?? 0) > 0
                          ? `${task.videoLinks!.length} video${task.videoLinks!.length === 1 ? '' : 's'}`
                          : ''}
                        {(task.videoLinks?.length ?? 0) > 0 &&
                        (task.attachmentPdfs?.length ?? 0) > 0
                          ? ' · '
                          : ''}
                        {(task.attachmentPdfs?.length ?? 0) > 0
                          ? `${task.attachmentPdfs!.length} PDF`
                          : ''}
                      </span>
                    )}
                  </div>

                  {submission?.status === 'Calificado' && submission.teacherFeedback && (
                    <p className="text-xs text-emerald-800 pt-1">
                      <strong>Nota {submission.score?.toFixed(1)}/{task.maxScore.toFixed(1)}:</strong>{' '}
                      {submission.teacherFeedback}
                    </p>
                  )}
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenTask(task.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isLocked
                        ? 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                        : submission?.status && submission.status !== 'Pendiente'
                          ? 'border border-slate-200 bg-white text-[#111827] hover:border-[#EA580C]'
                          : 'bg-[#EA580C] hover:bg-[#C2410C] text-white'
                    }`}
                  >
                    {isLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Plazo cerrado</span>
                      </>
                    ) : submission?.status && submission.status !== 'Pendiente' ? (
                      <span>Ver entrega</span>
                    ) : (
                      <>
                        <FileUp className="w-4 h-4" aria-hidden="true" />
                        <span>Subir trabajo</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
