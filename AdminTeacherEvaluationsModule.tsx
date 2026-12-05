import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Printer,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { AuthSession, UserRole } from '../../types/auth';
import {
  EvaluationCriterionKey,
  TeacherEvaluationRecord,
  TeacherEvaluationStatus,
} from '../../types/classroom';
import {
  TEACHER_EVALUATION_CRITERIA,
  teacherEvaluationService,
} from '../../services/teacherEvaluationService';

interface AdminTeacherEvaluationsModuleProps {
  session: AuthSession;
  evaluations: TeacherEvaluationRecord[];
  searchQuery: string;
  onClearSearch: () => void;
  onUpdateFollowUp: (updated: TeacherEvaluationRecord) => void;
}

export function AdminTeacherEvaluationsModule({
  session,
  evaluations,
  searchQuery,
  onClearSearch,
  onUpdateFollowUp,
}: AdminTeacherEvaluationsModuleProps) {
  const isAdmin = teacherEvaluationService.canAdminReadEvaluations(session);
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TeacherEvaluationStatus>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<TeacherEvaluationStatus>('Revisada');
  const [draftNote, setDraftNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);

  const authorizedRecords = useMemo(
    () => teacherEvaluationService.getExclusiveAdminEvaluations(session, evaluations),
    [session, evaluations]
  );

  const teacherSummaries = useMemo(
    () => teacherEvaluationService.aggregateByTeacher(session, authorizedRecords),
    [session, authorizedRecords]
  );

  const combinedQuery = (localSearch || searchQuery).trim().toLowerCase();

  const filteredRecords = useMemo(() => {
    return authorizedRecords.filter((rec) => {
      if (teacherFilter !== 'all' && rec.teacherId !== teacherFilter) return false;
      if (statusFilter !== 'all' && rec.adminStatus !== statusFilter) return false;
      if (!combinedQuery) return true;
      return (
        rec.teacherName.toLowerCase().includes(combinedQuery) ||
        rec.courseCode.toLowerCase().includes(combinedQuery) ||
        rec.courseTitle.toLowerCase().includes(combinedQuery) ||
        rec.strengthsComment.toLowerCase().includes(combinedQuery) ||
        rec.improvementComment.toLowerCase().includes(combinedQuery)
      );
    });
  }, [authorizedRecords, teacherFilter, statusFilter, combinedQuery]);

  if (!isAdmin || session.user.role !== UserRole.ADMINISTRADOR) {
    return (
      <div className="bg-white rounded-2xl border border-[#DC2626] p-8 text-center space-y-2">
        <Lock className="w-8 h-8 text-[#DC2626] mx-auto" aria-hidden="true" />
        <h2 className="font-display text-lg font-bold text-[#111827]">
          Acceso Restringido Exclusivamente al Administrador
        </h2>
        <p className="text-xs text-slate-600">
          Las evaluaciones docentes son confidenciales y no están disponibles para otros roles.
        </p>
      </div>
    );
  }

  const institutionalAverage =
    authorizedRecords.length > 0
      ? Number(
          (
            authorizedRecords.reduce((acc, r) => acc + r.overallScore, 0) /
            authorizedRecords.length
          ).toFixed(2)
        )
      : 0;
  const newCount = authorizedRecords.filter((r) => r.adminStatus === 'Nueva').length;
  const alertsCount = teacherSummaries.filter(
    (s) => s.overallAverage < 3.5
  ).length;

  const handleOpenFollowUp = (rec: TeacherEvaluationRecord) => {
    setEditingNoteId(rec.id);
    setDraftStatus(rec.adminStatus);
    setDraftNote(rec.adminNote ?? '');
    setNoteError(null);
  };

  const handleSaveFollowUp = (rec: TeacherEvaluationRecord) => {
    setNoteError(null);
    const res = teacherEvaluationService.updateEvaluationFollowUp(
      session,
      rec,
      draftStatus,
      draftNote
    );
    if (!res.ok) {
      setNoteError(res.error);
      return;
    }
    onUpdateFollowUp(res.data);
    setEditingNoteId(null);
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#EA580C]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Reporte Directo y Exclusivo de Rectoría / Administración</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[#111827] mt-1">
            Resultados de Evaluación Docente
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Consolidado confidencial enviado directamente por los estudiantes. Oculto para docentes y terceros.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[42px] py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] bg-white text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Printer className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
          <span>Imprimir informe ejecutivo</span>
        </button>
      </div>

      {/* KPIs institucionales */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Evaluaciones Recibidas</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 tabular-nums">
            {authorizedRecords.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Período 2026-II</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Promedio Docente Global</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#EA580C] mt-1.5 tabular-nums">
            {institutionalAverage.toFixed(2)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Escala de 1.0 a 5.0</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Pendientes de Revisión</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#F97316] mt-1.5 tabular-nums">
            {newCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Recibidas sin gestión</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Alertas de Seguimiento</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#DC2626] mt-1.5 tabular-nums">
            {alertsCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Promedios debajo de 3.5</p>
        </div>
      </section>

      {/* Consolidado por Docente */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <h3 className="font-display text-base font-bold text-[#111827]">
            Desempeño Consolidado por Docente ({teacherSummaries.length})
          </h3>
        </div>

        {teacherSummaries.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Aún no se han recibido evaluaciones docentes en este período.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {teacherSummaries.map((sum) => (
              <div key={sum.teacherId} className="p-5 sm:px-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#EA580C]">
                        {sum.teacherCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{sum.coursesEvaluated.join(', ')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {sum.evaluationsCount} evaluación
                        {sum.evaluationsCount === 1 ? '' : 'es'}
                      </span>
                    </div>
                    <h4 className="font-display text-base font-bold text-[#111827] mt-0.5">
                      {sum.teacherName}
                    </h4>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span
                      className={`text-xs font-semibold inline-flex items-center gap-1 ${
                        sum.standingLabel === 'Sobresaliente'
                          ? 'text-emerald-700'
                          : sum.standingLabel === 'Satisfactorio'
                            ? 'text-[#EA580C]'
                            : 'text-[#DC2626]'
                      }`}
                    >
                      {sum.standingLabel === 'Requiere seguimiento' ? (
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{sum.standingLabel}</span>
                    </span>
                    <span className="font-mono text-xl font-bold text-[#111827] flex items-center gap-1">
                      <Star className="w-4 h-4 text-[#EA580C] fill-current" aria-hidden="true" />
                      <span>{sum.overallAverage.toFixed(2)}</span>
                    </span>
                  </div>
                </div>

                {/* Desglose por los 5 criterios */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {TEACHER_EVALUATION_CRITERIA.map((crit) => {
                    const val = sum.criteriaAverages[crit.key as EvaluationCriterionKey];
                    const widthPct = Math.round((val / 5) * 100);
                    return (
                      <div
                        key={crit.key}
                        className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-600 font-medium truncate">
                            {crit.label}
                          </span>
                          <span className="font-mono font-bold text-[#111827] tabular-nums shrink-0">
                            {val.toFixed(1)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#EA580C]"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Filtros y Bandeja individual exclusiva */}
      <section className="space-y-4">
        <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Buscar comentarios, docente o asignatura..."
              aria-label="Buscar en evaluaciones recibidas"
              className="w-full sm:w-72 px-3.5 min-h-[42px] py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
            />

            <select
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              aria-label="Filtrar por docente"
              className="w-full sm:w-auto px-3.5 min-h-[42px] py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
            >
              <option value="all">Todos los docentes</option>
              {teacherSummaries.map((s) => (
                <option key={s.teacherId} value={s.teacherId}>
                  {s.teacherName} ({s.overallAverage.toFixed(1)})
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | TeacherEvaluationStatus)
              }
              aria-label="Filtrar por estado administrativo"
              className="w-full sm:w-auto px-3.5 min-h-[42px] py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
            >
              <option value="all">Todos los estados</option>
              <option value="Nueva">Nueva</option>
              <option value="Revisada">Revisada</option>
              <option value="Plan de mejora">Plan de mejora</option>
            </select>
          </div>
        </div>

        <div className="space-y-4">
          {filteredRecords.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
              <p className="font-display font-bold text-[#111827]">
                No hay evaluaciones que coincidan con los filtros
              </p>
              <button
                type="button"
                onClick={() => {
                  setTeacherFilter('all');
                  setStatusFilter('all');
                  setLocalSearch('');
                  onClearSearch();
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#111827] cursor-pointer"
              >
                Limpiar filtros
              </button>
            </div>
          ) : (
            filteredRecords.map((rec) => {
              const isEditing = editingNoteId === rec.id;

              return (
                <article
                  key={rec.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#EA580C]">
                          {rec.courseCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{rec.courseTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{rec.submittedAtLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            rec.adminStatus === 'Nueva'
                              ? 'text-[#F97316]'
                              : rec.adminStatus === 'Plan de mejora'
                                ? 'text-[#DC2626]'
                                : 'text-emerald-700'
                          }`}
                        >
                          {rec.adminStatus}
                        </span>
                      </div>
                      <h4 className="font-display text-base font-bold text-[#111827]">
                        Docente: {rec.teacherName}
                      </h4>
                      <p className="text-xs text-slate-500">
                        Remitente: <strong className="text-slate-700">{rec.studentLabel}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      <span className="font-mono text-lg font-bold text-[#111827]">
                        {rec.overallScore.toFixed(2)} / 5.0
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          isEditing ? setEditingNoteId(null) : handleOpenFollowUp(rec)
                        }
                        className="no-print px-3 min-h-[36px] py-1.5 rounded-lg border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer"
                      >
                        {isEditing ? 'Cancelar' : 'Gestionar seguimiento'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
                    <div className="space-y-1">
                      <p className="font-semibold text-[#111827]">Fortalezas destacadas</p>
                      <p className="text-slate-600 leading-relaxed">{rec.strengthsComment}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="font-semibold text-[#111827]">Sugerencias de mejora</p>
                      <p className="text-slate-600 leading-relaxed">{rec.improvementComment}</p>
                    </div>
                  </div>

                  {rec.adminNote && !isEditing && (
                    <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 text-xs text-slate-700">
                      <strong className="text-[#111827]">Nota de Rectoría / Admin: </strong>
                      {rec.adminNote}
                    </div>
                  )}

                  {isEditing && (
                    <div className="no-print rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label
                            htmlFor={`eval-status-${rec.id}`}
                            className="block text-[11px] font-semibold text-slate-600 mb-1"
                          >
                            Estado interno
                          </label>
                          <select
                            id={`eval-status-${rec.id}`}
                            value={draftStatus}
                            onChange={(e) =>
                              setDraftStatus(e.target.value as TeacherEvaluationStatus)
                            }
                            className="w-full px-3 min-h-[40px] py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                          >
                            <option value="Nueva">Nueva</option>
                            <option value="Revisada">Revisada</option>
                            <option value="Plan de mejora">Plan de mejora</option>
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`eval-note-${rec.id}`}
                            className="block text-[11px] font-semibold text-slate-600 mb-1"
                          >
                            Observación interna de Administración
                          </label>
                          <input
                            id={`eval-note-${rec.id}`}
                            type="text"
                            maxLength={500}
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            placeholder="Ej. Programar acompañamiento pedagógico o reconocimiento..."
                            className="w-full px-3 min-h-[40px] py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                          />
                        </div>
                      </div>

                      {noteError && (
                        <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                          {noteError}
                        </p>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleSaveFollowUp(rec)}
                          className="px-4 min-h-[38px] py-1.5 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold cursor-pointer"
                        >
                          Guardar seguimiento
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
