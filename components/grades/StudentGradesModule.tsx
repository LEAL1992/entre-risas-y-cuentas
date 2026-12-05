import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { AuthSession } from '../../types/auth';
import {
  AcademicPeriod,
  AcademicStatus,
  GradeRecord,
  StudentTaskSubmission,
  TaskAssignment,
} from '../../types/classroom';
import { gradesService } from '../../services/gradesService';

interface StudentGradesModuleProps {
  session: AuthSession;
  gradeRecords: GradeRecord[];
  tasks: TaskAssignment[];
  submissions: StudentTaskSubmission[];
  searchQuery: string;
  onClearSearch: () => void;
  onOpenCourse: (courseId: string) => void;
}

export function StudentGradesModule({
  session,
  gradeRecords,
  tasks,
  submissions,
  searchQuery,
  onClearSearch,
  onOpenCourse,
}: StudentGradesModuleProps) {
  const [periodFilter, setPeriodFilter] = useState<'Todos' | AcademicPeriod>('2026-II');
  const [showPrintView, setShowPrintView] = useState(false);

  const periodGrades = gradesService.getStudentGrades(
    session,
    gradeRecords,
    periodFilter
  );

  const query = searchQuery.trim().toLowerCase();
  const filteredGrades = periodGrades.filter(
    (rec) =>
      !query ||
      rec.courseCode.toLowerCase().includes(query) ||
      rec.courseTitle.toLowerCase().includes(query) ||
      rec.status.toLowerCase().includes(query) ||
      rec.instructorName.toLowerCase().includes(query)
  );

  const cumulativeGpa = gradesService.calculateCumulativeGpa(filteredGrades);
  const approvedCount = filteredGrades.filter((g) => g.status === 'Aprobado').length;
  const atRiskOrFailedCount = filteredGrades.filter((g) => g.status !== 'Aprobado').length;
  const totalCredits = filteredGrades.reduce((sum, g) => sum + g.credits, 0);

  const renderStatusBadge = (status: AcademicStatus) => {
    if (status === 'Aprobado') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Aprobado</span>
        </span>
      );
    }
    if (status === 'En riesgo') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C]">
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>En riesgo</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Reprobado</span>
      </span>
    );
  };

  const handleDownloadTextSummary = () => {
    const lines = [
      'FUNDACIÓN UNIVERSITARIA ENTRE RISAS Y CUENTAS',
      'RESUMEN ACADÉMICO OFICIAL DE CALIFICACIONES',
      `Estudiante: ${session.user.fullName} (${session.user.institutionalCode})`,
      `Programa: ${session.user.programOrDepartment}`,
      `Período consultado: ${periodFilter}`,
      `Promedio acumulado ponderado: ${cumulativeGpa.toFixed(2)} / 5.00`,
      '------------------------------------------------------------------------',
      ...filteredGrades.map(
        (g) =>
          `${g.courseCode} | ${g.courseTitle} | Período ${g.period} | C1: ${g.corte1.toFixed(
            1
          )} | C2: ${g.corte2.toFixed(1)} | PF: ${g.proyectoFinal.toFixed(
            1
          )} | Prom: ${g.average.toFixed(2)} | ${g.status}`
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Resumen_Academico_${session.user.institutionalCode}_${periodFilter}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Vista limpia de impresión del resumen académico
  if (showPrintView) {
    return (
      <div className="space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setShowPrintView(false)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#111827] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver al historial de notas</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadTextSummary}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <span>Descargar resumen (.txt)</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Imprimir / Guardar PDF</span>
            </button>
          </div>
        </div>

        <section className="print-only-sheet bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 lg:p-10 max-w-4xl mx-auto space-y-6">
          <header className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-semibold text-[#EA580C]">
                FUNDACIÓN UNIVERSITARIA ENTRE RISAS Y CUENTAS
              </p>
              <h2 className="font-display text-2xl font-bold text-[#111827] mt-1">
                Resumen Académico de Calificaciones
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Estudios Técnicos Administrativos con Énfasis en Nuevas Tecnologías
              </p>
            </div>
            <div className="text-left sm:text-right text-xs text-slate-600 tabular-nums">
              <p className="font-mono font-semibold text-[#111827]">
                Período: {periodFilter}
              </p>
              <p>Escala evaluativa: 0.0 a 5.0</p>
              <p>Emitido: 22 Nov 2026</p>
            </div>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 text-xs">
            <div>
              <p className="text-slate-500">Estudiante</p>
              <p className="font-bold text-[#111827] mt-0.5">{session.user.fullName}</p>
              <p className="font-mono text-slate-500 tabular-nums">
                {session.user.institutionalCode}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Programa Técnico</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {session.user.programOrDepartment}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Promedio Acumulado</p>
              <p className="font-mono text-xl font-bold text-[#111827] mt-0.5 tabular-nums">
                {cumulativeGpa.toFixed(2)} / 5.00
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-xs font-semibold text-slate-700">
                  <th className="py-3 pr-3">Código</th>
                  <th className="py-3 px-3">Asignatura</th>
                  <th className="py-3 px-2 text-right">C1 (30%)</th>
                  <th className="py-3 px-2 text-right">C2 (30%)</th>
                  <th className="py-3 px-2 text-right">Proy. (40%)</th>
                  <th className="py-3 px-2 text-right">Prom.</th>
                  <th className="py-3 pl-3 text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredGrades.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-3 pr-3 font-mono font-semibold text-slate-800">
                      {rec.courseCode}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900">
                      {rec.courseTitle}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">
                      {rec.corte1.toFixed(1)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">
                      {rec.corte2.toFixed(1)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">
                      {rec.proyectoFinal.toFixed(1)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono font-bold text-[#111827] tabular-nums">
                      {rec.average.toFixed(2)}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold text-slate-800">
                      {rec.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>Documento informativo generado desde el Aula Virtual Entre Risas y Cuentas.</span>
            <span className="font-mono tabular-nums">Créditos evaluados: {totalCredits}</span>
          </footer>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabecera con filtro de período y botón de impresión */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Notas y Rendimiento Académico
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Escala 0.0 a 5.0 · Ponderación: Corte 1 (30%) + Corte 2 (30%) + Proyecto Final (40%).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filtrar por período académico"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/75"
          >
            {(['2026-II', '2026-I', 'Todos'] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setPeriodFilter(period)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  periodFilter === period
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {period}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowPrintView(true)}
            disabled={filteredGrades.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Resumen de Impresión</span>
          </button>
        </div>
      </div>

      {/* KPIs de rendimiento */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#111827] text-white rounded-2xl p-4 sm:p-5 border border-[#1F2937]">
          <p className="text-xs font-medium text-[#FACC15]">Promedio Acumulado</p>
          <p className="font-display text-2xl sm:text-3xl font-bold mt-2 tabular-nums">
            {cumulativeGpa.toFixed(2)}
          </p>
          <p className="text-xs text-slate-300 mt-1">
            Ponderado por créditos ({totalCredits})
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Asignaturas Aprobadas</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-emerald-700 mt-2 tabular-nums">
            {approvedCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Promedio ≥ 3.5</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">En Riesgo / Reprobadas</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#DC2626] mt-2 tabular-nums">
            {atRiskOrFailedCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Requieren seguimiento</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Período Visualizado</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-2 font-mono">
            {periodFilter}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {filteredGrades.length} asignaturas listadas
          </p>
        </div>
      </section>

      {/* Tabla detallada de notas conectada a entregas */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {filteredGrades.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="font-display text-base font-bold text-[#111827]">
              No hay registros académicos para este filtro
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              No se encontraron materias con la búsqueda "{searchQuery}" en el período {periodFilter}.
            </p>
            <button
              type="button"
              onClick={() => {
                setPeriodFilter('Todos');
                onClearSearch();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restablecer filtros</span>
            </button>
          </div>
        ) : (
          <>
            {/* Tarjetas de notas en celulares */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredGrades.map((rec) => {
                const subSummary = gradesService.getEvaluatedSubmissionsSummaryForCourse(
                  rec.courseCode,
                  session.user.id,
                  tasks,
                  submissions
                );

                return (
                  <article key={rec.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-semibold text-[#EA580C]">
                          {rec.courseCode} · {rec.period} · {rec.credits} créd.
                        </p>
                        {rec.period === '2026-II' ? (
                          <button
                            type="button"
                            onClick={() => onOpenCourse(rec.courseId)}
                            className="font-display text-sm font-bold text-[#111827] hover:text-[#EA580C] text-left cursor-pointer mt-0.5"
                          >
                            {rec.courseTitle}
                          </button>
                        ) : (
                          <p className="font-display text-sm font-bold text-[#111827] mt-0.5">
                            {rec.courseTitle}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-500">{rec.instructorName}</p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-mono text-xl font-bold text-[#111827] tabular-nums">
                          {rec.average.toFixed(2)}
                        </p>
                        <div className="mt-0.5">{renderStatusBadge(rec.status)}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 rounded-xl bg-[#F8FAFC] border border-slate-200 p-2.5 text-center text-xs tabular-nums">
                      <div>
                        <p className="text-[10px] text-slate-500">Corte 1</p>
                        <p className="font-mono font-semibold text-[#111827] mt-0.5">
                          {rec.corte1.toFixed(1)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500">Corte 2</p>
                        <p className="font-mono font-semibold text-[#111827] mt-0.5">
                          {rec.corte2.toFixed(1)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500">Proy.</p>
                        <p className="font-mono font-semibold text-[#111827] mt-0.5">
                          {rec.proyectoFinal.toFixed(1)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500">Entregas</p>
                        <p className="font-mono font-semibold text-slate-700 mt-0.5">
                          {subSummary.count > 0 && subSummary.averageScore !== null
                            ? `${subSummary.count} (${subSummary.averageScore.toFixed(1)})`
                            : '—'}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Tabla completa en tablets y computadores */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-5">Asignatura</th>
                    <th className="py-3.5 px-4">Período</th>
                    <th className="py-3.5 px-4 text-right">Corte 1 (30%)</th>
                    <th className="py-3.5 px-4 text-right">Corte 2 (30%)</th>
                    <th className="py-3.5 px-4 text-right">Proyecto (40%)</th>
                    <th className="py-3.5 px-4 text-right">Entregas Eval.</th>
                    <th className="py-3.5 px-4 text-right">Promedio</th>
                    <th className="py-3.5 px-5 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredGrades.map((rec) => {
                    const subSummary = gradesService.getEvaluatedSubmissionsSummaryForCourse(
                      rec.courseCode,
                      session.user.id,
                      tasks,
                      submissions
                    );

                    return (
                      <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-4 px-5">
                          <p className="font-mono text-xs font-semibold text-[#EA580C]">
                            {rec.courseCode} · {rec.credits} créd.
                          </p>
                          {rec.period === '2026-II' ? (
                            <button
                              type="button"
                              onClick={() => onOpenCourse(rec.courseId)}
                              className="font-display font-bold text-[#111827] hover:text-[#EA580C] transition-colors text-left cursor-pointer"
                            >
                              {rec.courseTitle}
                            </button>
                          ) : (
                            <p className="font-display font-bold text-[#111827]">
                              {rec.courseTitle}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-500">{rec.instructorName}</p>
                        </td>
                        <td className="py-4 px-4 font-mono text-xs text-slate-600 tabular-nums">
                          {rec.period}
                        </td>
                        <td className="py-4 px-4 text-right font-mono text-slate-700 tabular-nums">
                          {rec.corte1.toFixed(1)}
                        </td>
                        <td className="py-4 px-4 text-right font-mono text-slate-700 tabular-nums">
                          {rec.corte2.toFixed(1)}
                        </td>
                        <td className="py-4 px-4 text-right font-mono text-slate-700 tabular-nums">
                          {rec.proyectoFinal.toFixed(1)}
                        </td>
                        <td className="py-4 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {subSummary.count > 0 && subSummary.averageScore !== null
                            ? `${subSummary.count} (${subSummary.averageScore.toFixed(1)})`
                            : '—'}
                        </td>
                        <td className="py-4 px-4 text-right font-mono text-base font-bold text-[#111827] tabular-nums">
                          {rec.average.toFixed(2)}
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          {renderStatusBadge(rec.status)}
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
