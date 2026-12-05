import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Save,
  XCircle,
} from 'lucide-react';
import { AuthSession } from '../../types/auth';
import {
  AcademicPeriod,
  AcademicStatus,
  CourseDetail,
  GradeRecord,
  StudentTaskSubmission,
  TaskAssignment,
} from '../../types/classroom';
import { gradesService } from '../../services/gradesService';

interface TeacherGradebookModuleProps {
  session: AuthSession;
  courses: CourseDetail[];
  gradeRecords: GradeRecord[];
  tasks: TaskAssignment[];
  submissions: StudentTaskSubmission[];
  searchQuery: string;
  onClearSearch: () => void;
  onPublishGradeRecord: (updated: GradeRecord) => void;
}

interface RowDraft {
  corte1: string;
  corte2: string;
  proyectoFinal: string;
}

export function TeacherGradebookModule({
  session,
  courses,
  gradeRecords,
  tasks,
  submissions,
  searchQuery,
  onClearSearch,
  onPublishGradeRecord,
}: TeacherGradebookModuleProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<AcademicPeriod>('2026-II');
  const [selectedCourseCode, setSelectedCourseCode] = useState<string>(
    courses[0]?.code ?? 'CONT-301'
  );
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);

  const query = searchQuery.trim().toLowerCase();

  const courseRecords = gradeRecords.filter((rec) => {
    if (rec.period !== selectedPeriod) return false;
    if (selectedCourseCode !== 'Todos' && rec.courseCode !== selectedCourseCode) {
      return false;
    }
    if (
      query &&
      !rec.studentName.toLowerCase().includes(query) &&
      !rec.studentCode.toLowerCase().includes(query) &&
      !rec.courseTitle.toLowerCase().includes(query) &&
      !rec.status.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });

  const getDraft = (rec: GradeRecord): RowDraft =>
    drafts[rec.id] ?? {
      corte1: rec.corte1.toFixed(1),
      corte2: rec.corte2.toFixed(1),
      proyectoFinal: rec.proyectoFinal.toFixed(1),
    };

  const updateDraftField = (
    rec: GradeRecord,
    field: keyof RowDraft,
    value: string
  ) => {
    const current = getDraft(rec);
    setDrafts((prev) => ({
      ...prev,
      [rec.id]: {
        ...current,
        [field]: value,
      },
    }));
    setRowErrors((prev) => ({ ...prev, [rec.id]: '' }));
  };

  const computeLivePreview = (
    draft: RowDraft
  ): { average: number | null; status: AcademicStatus | null } => {
    const c1 = gradesService.validateGradeValue(draft.corte1);
    const c2 = gradesService.validateGradeValue(draft.corte2);
    const pf = gradesService.validateGradeValue(draft.proyectoFinal);

    if (!c1.ok || !c2.ok || !pf.ok) {
      return { average: null, status: null };
    }
    const avg = gradesService.calculateWeightedAverage(c1.value, c2.value, pf.value);
    return { average: avg, status: gradesService.resolveAcademicStatus(avg) };
  };

  const handleSyncFromSubmissions = (rec: GradeRecord, avgFromTasks: number) => {
    updateDraftField(rec, 'corte2', avgFromTasks.toFixed(1));
  };

  const handleSaveRow = (rec: GradeRecord) => {
    const draft = getDraft(rec);
    const res = gradesService.updateGradeRecord(
      session,
      rec,
      draft.corte1,
      draft.corte2,
      draft.proyectoFinal
    );

    if (!res.ok) {
      setRowErrors((prev) => ({ ...prev, [rec.id]: res.error }));
      return;
    }

    onPublishGradeRecord(res.data);
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[rec.id];
      return next;
    });
    setRowErrors((prev) => ({ ...prev, [rec.id]: '' }));
    setSavedNoticeId(rec.id);
    setTimeout(() => setSavedNoticeId((curr) => (curr === rec.id ? null : curr)), 3000);
  };

  const renderStatus = (status: AcademicStatus | null) => {
    if (!status) {
      return <span className="text-xs text-[#DC2626] font-semibold">Rango inválido</span>;
    }
    if (status === 'Aprobado') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Aprobado</span>
        </span>
      );
    }
    if (status === 'En riesgo') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C]">
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>En riesgo</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Reprobado</span>
      </span>
    );
  };

  const groupAverage =
    courseRecords.length > 0
      ? (
          courseRecords.reduce((sum, r) => sum + r.average, 0) / courseRecords.length
        ).toFixed(2)
      : '0.00';

  return (
    <div className="space-y-6">
      {/* Cabecera y selectores de curso y período */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Sábana de Calificaciones Editable
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Edita cortes entre 0.0 y 5.0. Al publicar una nota se notifica automáticamente al estudiante.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Seleccionar período académico"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/75"
          >
            {(['2026-II', '2026-I'] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setSelectedPeriod(period)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedPeriod === period
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {period}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar sábana por curso"
            value={selectedCourseCode}
            onChange={(e) => setSelectedCourseCode(e.target.value)}
            className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#111827] focus:outline-none focus:border-[#EA580C]"
          >
            <option value="Todos">Todos los cursos</option>
            {courses.map((c) => (
              <option key={c.id} value={c.code}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Barra resumen del curso seleccionado */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Registros en Sábana</p>
          <p className="font-display text-2xl font-bold text-[#111827] mt-1 tabular-nums">
            {courseRecords.length}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Promedio de la Selección</p>
          <p className="font-display text-2xl font-bold text-[#EA580C] mt-1 font-mono tabular-nums">
            {groupAverage}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Rango Permitido</p>
          <p className="font-display text-2xl font-bold text-[#111827] mt-1 font-mono tabular-nums">
            0.0 – 5.0
          </p>
        </div>
      </section>

      {/* Tabla editable de calificaciones */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {courseRecords.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="font-display text-base font-bold text-[#111827]">
              No hay estudiantes en esta vista de sábana
            </p>
            <p className="text-xs text-slate-500">
              Cambia el curso o el período académico seleccionado, o limpia el buscador.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCourseCode('Todos');
                setSelectedPeriod('2026-II');
                onClearSearch();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ver todos los registros</span>
            </button>
          </div>
        ) : (
          <>
            {/* Tarjetas editables en celulares y tablets pequeñas */}
            <div className="lg:hidden divide-y divide-slate-100">
              {courseRecords.map((rec) => {
                const draft = getDraft(rec);
                const preview = computeLivePreview(draft);
                const subSummary = gradesService.getEvaluatedSubmissionsSummaryForCourse(
                  rec.courseCode,
                  rec.studentId,
                  tasks,
                  submissions
                );
                const errMsg = rowErrors[rec.id];
                const isSaved = savedNoticeId === rec.id;

                return (
                  <article key={rec.id} className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#111827]">{rec.studentName}</p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {rec.studentCode} · {rec.courseCode}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-lg font-bold text-[#111827] tabular-nums">
                          {preview.average !== null ? preview.average.toFixed(2) : '—'}
                        </p>
                        <div>{renderStatus(preview.status)}</div>
                      </div>
                    </div>

                    {subSummary.count > 0 && subSummary.averageScore !== null && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] border border-slate-200 px-3 py-2 text-xs tabular-nums">
                        <span className="font-mono text-slate-700">
                          Entregas eval.: {subSummary.count} ({subSummary.averageScore.toFixed(1)})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleSyncFromSubmissions(
                              rec,
                              subSummary.averageScore ?? rec.corte2
                            )
                          }
                          className="inline-flex items-center gap-1.5 font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer whitespace-nowrap min-h-[36px]"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Aplicar a C2</span>
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label
                          htmlFor={`mob-c1-${rec.id}`}
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Corte 1
                        </label>
                        <input
                          id={`mob-c1-${rec.id}`}
                          type="number"
                          step="0.1"
                          min="0"
                          max="5"
                          value={draft.corte1}
                          onChange={(e) => updateDraftField(rec, 'corte1', e.target.value)}
                          className="w-full min-h-[44px] px-2.5 py-2 text-center rounded-xl border border-slate-200 bg-white font-mono tabular-nums focus:outline-none focus:border-[#EA580C]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`mob-c2-${rec.id}`}
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Corte 2
                        </label>
                        <input
                          id={`mob-c2-${rec.id}`}
                          type="number"
                          step="0.1"
                          min="0"
                          max="5"
                          value={draft.corte2}
                          onChange={(e) => updateDraftField(rec, 'corte2', e.target.value)}
                          className="w-full min-h-[44px] px-2.5 py-2 text-center rounded-xl border border-slate-200 bg-white font-mono tabular-nums focus:outline-none focus:border-[#EA580C]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`mob-pf-${rec.id}`}
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Proyecto
                        </label>
                        <input
                          id={`mob-pf-${rec.id}`}
                          type="number"
                          step="0.1"
                          min="0"
                          max="5"
                          value={draft.proyectoFinal}
                          onChange={(e) =>
                            updateDraftField(rec, 'proyectoFinal', e.target.value)
                          }
                          className="w-full min-h-[44px] px-2.5 py-2 text-center rounded-xl border border-slate-200 bg-white font-mono tabular-nums focus:outline-none focus:border-[#EA580C]"
                        />
                      </div>
                    </div>

                    {errMsg && (
                      <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                        {errMsg}
                      </p>
                    )}
                    {isSaved && (
                      <p role="status" className="text-xs font-semibold text-emerald-700">
                        Nota publicada y estudiante notificado.
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => handleSaveRow(rec)}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      <span>Publicar calificación</span>
                    </button>
                  </article>
                );
              })}
            </div>

            {/* Tabla editable completa en PC */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-5">Estudiante / Curso</th>
                    <th className="py-3.5 px-3">Entregas Eval.</th>
                    <th className="py-3.5 px-3 text-right">Corte 1 (30%)</th>
                    <th className="py-3.5 px-3 text-right">Corte 2 (30%)</th>
                    <th className="py-3.5 px-3 text-right">Proyecto (40%)</th>
                    <th className="py-3.5 px-3 text-right">Promedio</th>
                    <th className="py-3.5 px-3">Estado</th>
                    <th className="py-3.5 px-5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {courseRecords.map((rec) => {
                    const draft = getDraft(rec);
                    const preview = computeLivePreview(draft);
                    const subSummary = gradesService.getEvaluatedSubmissionsSummaryForCourse(
                      rec.courseCode,
                      rec.studentId,
                      tasks,
                      submissions
                    );
                    const errMsg = rowErrors[rec.id];
                    const isSaved = savedNoticeId === rec.id;

                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-4 px-5">
                          <p className="font-semibold text-[#111827]">{rec.studentName}</p>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {rec.studentCode} · {rec.courseCode}
                          </p>
                          {errMsg && (
                            <p role="alert" className="text-xs font-semibold text-[#DC2626] mt-1">
                              {errMsg}
                            </p>
                          )}
                          {isSaved && (
                            <p role="status" className="text-xs font-semibold text-emerald-700 mt-1">
                              Nota publicada y estudiante notificado.
                            </p>
                          )}
                        </td>

                        <td className="py-4 px-3 text-xs tabular-nums">
                          {subSummary.count > 0 && subSummary.averageScore !== null ? (
                            <div className="space-y-1">
                              <p className="font-mono font-semibold text-[#111827]">
                                {subSummary.count} eval. ({subSummary.averageScore.toFixed(1)})
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  handleSyncFromSubmissions(
                                    rec,
                                    subSummary.averageScore ?? rec.corte2
                                  )
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer whitespace-nowrap"
                                title="Copiar promedio de entregas evaluadas al Corte 2"
                              >
                                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                                <span>Aplicar a C2</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400">Sin entregas eval.</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="5"
                            aria-label={`Corte 1 de ${rec.studentName}`}
                            value={draft.corte1}
                            onChange={(e) =>
                              updateDraftField(rec, 'corte1', e.target.value)
                            }
                            className="w-20 px-2.5 py-1.5 text-right text-sm rounded-lg border border-slate-200 bg-white font-mono tabular-nums focus:outline-none focus:border-[#EA580C]"
                          />
                        </td>

                        <td className="py-3.5 px-3 text-right">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="5"
                            aria-label={`Corte 2 de ${rec.studentName}`}
                            value={draft.corte2}
                            onChange={(e) =>
                              updateDraftField(rec, 'corte2', e.target.value)
                            }
                            className="w-20 px-2.5 py-1.5 text-right text-sm rounded-lg border border-slate-200 bg-white font-mono tabular-nums focus:outline-none focus:border-[#EA580C]"
                          />
                        </td>

                        <td className="py-3.5 px-3 text-right">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="5"
                            aria-label={`Proyecto final de ${rec.studentName}`}
                            value={draft.proyectoFinal}
                            onChange={(e) =>
                              updateDraftField(rec, 'proyectoFinal', e.target.value)
                            }
                            className="w-20 px-2.5 py-1.5 text-right text-sm rounded-lg border border-slate-200 bg-white font-mono tabular-nums focus:outline-none focus:border-[#EA580C]"
                          />
                        </td>

                        <td className="py-4 px-3 text-right font-mono font-bold text-[#111827] tabular-nums">
                          {preview.average !== null ? preview.average.toFixed(2) : '—'}
                        </td>

                        <td className="py-4 px-3 whitespace-nowrap">
                          {renderStatus(preview.status)}
                        </td>

                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => handleSaveRow(rec)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Save className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Publicar</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
