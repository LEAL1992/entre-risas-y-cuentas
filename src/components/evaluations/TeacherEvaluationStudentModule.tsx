import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Send,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { AuthSession } from '../../types/auth';
import {
  AcademicPeriod,
  CourseDetail,
  EvaluationCriterionKey,
  InstitutionalUserRecord,
  TeacherEvaluationRecord,
} from '../../types/classroom';
import {
  EvaluableTeacherOption,
  TEACHER_EVALUATION_CRITERIA,
  teacherEvaluationService,
} from '../../services/teacherEvaluationService';

interface TeacherEvaluationStudentModuleProps {
  session: AuthSession;
  courses: CourseDetail[];
  users: InstitutionalUserRecord[];
  evaluations: TeacherEvaluationRecord[];
  onSubmitEvaluation: (record: TeacherEvaluationRecord) => void;
}

const INITIAL_RATINGS: Record<EvaluationCriterionKey, number> = {
  clarity: 5,
  techTools: 5,
  feedback: 5,
  respect: 5,
  activities: 5,
};

export function TeacherEvaluationStudentModule({
  session,
  courses,
  users,
  evaluations,
  onSubmitEvaluation,
}: TeacherEvaluationStudentModuleProps) {
  const activePeriod: AcademicPeriod = '2026-II';

  const evaluableOptions = useMemo(
    () =>
      teacherEvaluationService.getEvaluableTeacherOptionsForStudent(
        session,
        courses,
        users
      ),
    [session, courses, users]
  );

  const submittedMap = useMemo(() => {
    const map = new Map<string, TeacherEvaluationRecord>();
    for (const ev of evaluations) {
      if (ev.studentId === session.user.id && ev.period === activePeriod) {
        map.set(`${ev.teacherId}::${ev.courseId}`, ev);
      }
    }
    return map;
  }, [evaluations, session.user.id]);

  const firstPending =
    evaluableOptions.find(
      (opt) => !submittedMap.has(`${opt.teacherId}::${opt.courseId}`)
    ) ?? evaluableOptions[0];

  const [selectedKey, setSelectedKey] = useState<string>(
    firstPending ? `${firstPending.teacherId}::${firstPending.courseId}` : ''
  );
  const [ratings, setRatings] = useState<Record<EvaluationCriterionKey, number>>(
    INITIAL_RATINGS
  );
  const [strengthsComment, setStrengthsComment] = useState('');
  const [improvementComment, setImprovementComment] = useState('');
  const [isConfidential, setIsConfidential] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const selectedOption: EvaluableTeacherOption | undefined =
    evaluableOptions.find(
      (opt) => `${opt.teacherId}::${opt.courseId}` === selectedKey
    ) ?? evaluableOptions[0];

  const currentExisting = selectedOption
    ? submittedMap.get(`${selectedOption.teacherId}::${selectedOption.courseId}`)
    : undefined;

  const liveAverage = useMemo(() => {
    const vals = Object.values(ratings);
    const total = vals.reduce((acc, v) => acc + v, 0);
    return Number((total / Math.max(vals.length, 1)).toFixed(2));
  }, [ratings]);

  const completedCount = evaluableOptions.filter((opt) =>
    submittedMap.has(`${opt.teacherId}::${opt.courseId}`)
  ).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessNotice(null);

    if (!selectedOption) {
      setFormError('No hay un docente seleccionado para evaluar.');
      return;
    }

    const res = teacherEvaluationService.submitTeacherEvaluation(
      session,
      evaluations,
      {
        period: activePeriod,
        option: selectedOption,
        isConfidential,
        ratings,
        strengthsComment,
        improvementComment,
      }
    );

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    onSubmitEvaluation(res.data);
    setStrengthsComment('');
    setImprovementComment('');
    setRatings(INITIAL_RATINGS);
    setSuccessNotice(
      `Evaluación de ${selectedOption.teacherName} (${selectedOption.courseCode}) enviada directa y exclusivamente a Administración.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Evaluación Docente Institucional
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Califica el desempeño de tus docentes en el período {activePeriod}. La información llega directa y exclusivamente al Administrador.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center gap-3 shrink-0">
          <Lock className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
          <div className="text-xs">
            <p className="font-semibold text-[#111827]">Canal directo a Rectoría / Admin</p>
            <p className="text-slate-500 tabular-nums">
              Completadas: {completedCount} de {evaluableOptions.length} materias
            </p>
          </div>
        </div>
      </div>

      {/* Aviso de privacidad exclusiva */}
      <section className="bg-[#111827] text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#FACC15] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-display text-sm font-bold">
              Privacidad y envío exclusivo al Administrador
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">
              Los docentes evaluados nunca tienen acceso a estas calificaciones ni a tus comentarios. Solo el Administrador institucional recibe este reporte para mejora académica.
            </p>
          </div>
        </div>
      </section>

      {successNotice && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 flex items-start gap-3 text-xs font-semibold text-emerald-800"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{successNotice}</span>
        </div>
      )}

      {evaluableOptions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="font-display font-bold text-[#111827]">
            No tienes asignaturas activas con docente asignado para evaluar
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Selector de docente / asignatura */}
          <section className="lg:col-span-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#111827]">
              Selecciona Docente y Materia
            </h3>
            <div className="space-y-2.5">
              {evaluableOptions.map((opt) => {
                const key = `${opt.teacherId}::${opt.courseId}`;
                const isSelected =
                  selectedOption &&
                  `${selectedOption.teacherId}::${selectedOption.courseId}` === key;
                const doneRecord = submittedMap.get(key);

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSelectedKey(key);
                      setFormError(null);
                      setSuccessNotice(null);
                    }}
                    className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer space-y-1 ${
                      isSelected
                        ? 'bg-[#111827] text-white border-[#111827]'
                        : 'bg-white text-[#111827] border-slate-200 hover:border-[#EA580C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-mono font-semibold ${
                          isSelected ? 'text-[#FACC15]' : 'text-[#EA580C]'
                        }`}
                      >
                        {opt.courseCode}
                      </span>
                      {doneRecord ? (
                        <span
                          className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                            isSelected ? 'text-emerald-300' : 'text-emerald-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Enviada ({doneRecord.overallScore.toFixed(1)})</span>
                        </span>
                      ) : (
                        <span
                          className={`font-semibold ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          Pendiente
                        </span>
                      )}
                    </div>
                    <p className="font-display text-sm font-bold leading-snug">
                      {opt.teacherName}
                    </p>
                    <p
                      className={`text-xs truncate ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {opt.courseTitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Formulario de evaluación */}
          <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
            {selectedOption && currentExisting ? (
              <div className="py-8 text-center space-y-4 max-w-lg mx-auto">
                <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-display text-lg font-bold text-[#111827]">
                    Evaluación ya enviada al Administrador
                  </h3>
                  <p className="text-sm text-slate-600">
                    Ya registraste tu valoración para{' '}
                    <strong>{selectedOption.teacherName}</strong> en{' '}
                    <strong>{selectedOption.courseTitle}</strong> ({activePeriod}).
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 text-xs text-slate-600 space-y-1 tabular-nums">
                  <p>
                    Promedio asignado:{' '}
                    <strong className="text-[#111827] font-mono">
                      {currentExisting.overallScore.toFixed(2)} / 5.00
                    </strong>
                  </p>
                  <p>
                    Modalidad:{' '}
                    <strong>
                      {currentExisting.isConfidential
                        ? 'Confidencial (identidad protegida ante el docente)'
                        : 'Identificada para Administración'}
                    </strong>
                  </p>
                  <p>Fecha de envío: {currentExisting.submittedAtLabel}</p>
                </div>
              </div>
            ) : (
              selectedOption && (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#EA580C]">
                        {selectedOption.courseCode} · {selectedOption.teacherCode}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#111827] mt-0.5">
                        Evaluar a {selectedOption.teacherName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {selectedOption.courseTitle}
                      </p>
                    </div>
                    <div className="text-left sm:text-right shrink-0 tabular-nums">
                      <p className="text-[11px] font-semibold text-slate-500">
                        Calificación general
                      </p>
                      <p className="font-display text-2xl font-bold text-[#EA580C]">
                        {liveAverage.toFixed(2)} / 5.0
                      </p>
                    </div>
                  </div>

                  {/* Rúbrica 1 a 5 estrellas */}
                  <div className="space-y-4">
                    {TEACHER_EVALUATION_CRITERIA.map((crit) => {
                      const val = ratings[crit.key];
                      return (
                        <div
                          key={crit.key}
                          className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-sm font-bold text-[#111827]">
                              {crit.label}
                            </p>
                            <p className="text-xs text-slate-500">{crit.description}</p>
                          </div>

                          <div
                            role="radiogroup"
                            aria-label={crit.label}
                            className="flex items-center gap-1.5 shrink-0"
                          >
                            {[1, 2, 3, 4, 5].map((score) => {
                              const active = score <= val;
                              return (
                                <button
                                  key={score}
                                  type="button"
                                  role="radio"
                                  aria-checked={val === score}
                                  aria-label={`${score} de 5`}
                                  onClick={() =>
                                    setRatings((prev) => ({
                                      ...prev,
                                      [crit.key]: score,
                                    }))
                                  }
                                  className={`h-10 w-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#EA580C] border-[#EA580C] text-white'
                                      : 'bg-white border-slate-200 text-slate-400 hover:border-[#EA580C]'
                                  }`}
                                >
                                  <Star
                                    className={`w-4 h-4 ${active ? 'fill-current' : ''}`}
                                    aria-hidden="true"
                                  />
                                </button>
                              );
                            })}
                            <span className="ml-2 font-mono text-xs font-bold text-[#111827] w-6 text-right tabular-nums">
                              {val}.0
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label
                        htmlFor="eval-strengths"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Aspectos destacados del desempeño docente (obligatorio)
                      </label>
                      <textarea
                        id="eval-strengths"
                        rows={3}
                        maxLength={600}
                        value={strengthsComment}
                        onChange={(e) => setStrengthsComment(e.target.value)}
                        placeholder="Describe qué estrategias, explicaciones o herramientas te aportaron más valor..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="eval-improvements"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Sugerencias constructivas de mejora (opcional)
                      </label>
                      <textarea
                        id="eval-improvements"
                        rows={2}
                        maxLength={600}
                        value={improvementComment}
                        onChange={(e) => setImprovementComment(e.target.value)}
                        placeholder="Ej. tiempos de entrega, materiales previos o sesiones de repaso..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold text-[#111827]">
                        Ocultar mi nombre en el reporte del Administrador (Envío confidencial)
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        En ambos casos, el docente evaluado jamás podrá ver esta evaluación.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={isConfidential}
                      onChange={(e) => setIsConfidential(e.target.checked)}
                      aria-label="Enviar de forma confidencial"
                      className="h-5 w-5 rounded border-slate-300 text-[#EA580C] focus:ring-[#EA580C] mt-0.5 shrink-0"
                    />
                  </div>

                  {formError && (
                    <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                      {formError}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>Enviar evaluación exclusiva al Administrador</span>
                    </button>
                  </div>
                </form>
              )
            )}
          </section>
        </div>
      )}
    </div>
  );
}
