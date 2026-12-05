import { useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Megaphone,
} from 'lucide-react';
import {
  AnnouncementCategory,
  CourseAttendanceSummary,
  FoundationAnnouncement,
} from '../../types/classroom';
import { studentCoursesService } from '../../services/studentCoursesService';

interface AttendanceAnnouncementsViewProps {
  attendanceRecords: CourseAttendanceSummary[];
  announcements: FoundationAnnouncement[];
  searchQuery: string;
  onAcknowledgeAnnouncement: (announcementId: string) => void;
  onOpenCourse: (courseId: string) => void;
}

export function AttendanceAnnouncementsView({
  attendanceRecords,
  announcements,
  searchQuery,
  onAcknowledgeAnnouncement,
  onOpenCourse,
}: AttendanceAnnouncementsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'Todos' | AnnouncementCategory>('Todos');

  const overall = studentCoursesService.calculateOverallAttendance(attendanceRecords);
  const query = searchQuery.trim().toLowerCase();

  const filteredAnnouncements = announcements.filter((item) => {
    const matchesSearch =
      !query ||
      item.title.toLowerCase().includes(query) ||
      item.summary.toLowerCase().includes(query) ||
      item.issuer.toLowerCase().includes(query);
    if (!matchesSearch) return false;
    if (categoryFilter !== 'Todos') return item.category === categoryFilter;
    return true;
  });

  const unreadAnnouncements = announcements.filter((a) => !a.acknowledged).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#111827]">
          Asistencia y Tablero de Anuncios
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Seguimiento de asistencia por módulo técnico y comunicados oficiales de la Fundación Universitaria.
        </p>
      </div>

      {/* Resumen KPI de asistencia y avisos */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#111827] text-white rounded-2xl p-5 border border-[#1F2937]">
          <p className="text-xs font-medium text-[#FACC15]">Asistencia General Acumulada</p>
          <p className="font-display text-3xl font-bold mt-2 tabular-nums">
            {overall.percentage}%
          </p>
          <p className="text-xs text-slate-300 mt-1 tabular-nums">
            {overall.attended} de {overall.total} sesiones registradas
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Mínimo Aprobatorio Institucional</p>
          <p className="font-display text-3xl font-bold text-[#111827] mt-2 tabular-nums">
            80%
          </p>
          <p className="text-xs text-emerald-700 font-semibold mt-1">
            Cumplimiento óptimo en todos los cursos
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Avisos Pendientes de Lectura</p>
          <p className="font-display text-3xl font-bold text-[#DC2626] mt-2 tabular-nums">
            {unreadAnnouncements}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            De {announcements.length} comunicados vigentes
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Resumen de asistencia por materia */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden self-start">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <CalendarCheck className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#111827]">
              Asistencia por Materia Técnica
            </h3>
          </div>

          <div className="divide-y divide-slate-100">
            {attendanceRecords.map((rec) => (
              <div key={rec.courseId} className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-[#EA580C]">
                      {rec.courseCode}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenCourse(rec.courseId)}
                      className="font-display text-sm font-bold text-[#111827] hover:text-[#EA580C] transition-colors text-left cursor-pointer"
                    >
                      {rec.courseTitle}
                    </button>
                  </div>
                  <span className="font-mono text-base font-bold text-[#111827] tabular-nums shrink-0">
                    {rec.percentage}%
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#F97316]"
                    style={{ width: `${rec.percentage}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500 tabular-nums">
                  <span>
                    {rec.attendedSessions} / {rec.totalSessions} clases asistidas
                  </span>
                  <span>
                    Última ({rec.lastSessionDate}):{' '}
                    <strong className="text-slate-700">{rec.lastSessionStatus}</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Tablero de anuncios de la Fundación */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Megaphone className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#111827]">
                Tablero de Avisos de la Fundación
              </h3>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 w-full sm:w-auto max-w-full overflow-x-auto self-start">
              {(['Todos', 'Académico', 'Tecnología', 'Institucional'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 min-h-[36px] py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      categoryFilter === cat
                        ? 'bg-white text-[#111827] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredAnnouncements.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No hay anuncios en esta categoría.
              </p>
            ) : (
              filteredAnnouncements.map((ann) => (
                <article key={ann.id} className="p-5 sm:px-6 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-slate-500">
                      <span className="font-semibold text-[#EA580C]">{ann.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ann.issuer}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{ann.publishedAt}</span>
                    </div>

                    {ann.priority === 'alta' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Aviso prioritario</span>
                      </span>
                    )}
                  </div>

                  <h4 className="font-display text-base font-bold text-[#111827]">
                    {ann.title}
                  </h4>
                  <p className="text-sm text-slate-600 leading-relaxed">{ann.summary}</p>

                  <div className="pt-1 flex justify-end">
                    {ann.acknowledged ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Lectura confirmada</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAcknowledgeAnnouncement(ann.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Confirmar lectura
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
