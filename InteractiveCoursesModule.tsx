import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  HelpCircle,
  Layers,
  ListChecks,
  XCircle,
} from 'lucide-react';
import {
  CourseDetail,
  InteractiveCourseModule,
  InteractiveLessonProgress,
} from '../../types/classroom';
import { interactiveCoursesService } from '../../services/interactiveCoursesService';

interface InteractiveCoursesModuleProps {
  courses: CourseDetail[];
  modules: InteractiveCourseModule[];
  progress: InteractiveLessonProgress;
  initialCourseId?: string | null;
  onToggleStepCompleted: (stepId: string, module: InteractiveCourseModule) => void;
  onToggleScenarioStep: (scenarioStepId: string) => void;
  onAnswerQuiz: (
    questionId: string,
    selectedIndex: number,
    isCorrect: boolean
  ) => void;
  onOpenCourseDetail: (courseId: string) => void;
}

export function InteractiveCoursesModule({
  courses,
  modules,
  progress,
  initialCourseId,
  onToggleStepCompleted,
  onToggleScenarioStep,
  onAnswerQuiz,
  onOpenCourseDetail,
}: InteractiveCoursesModuleProps) {
  const defaultModule =
    (initialCourseId
      ? modules.find((m) => m.courseId === initialCourseId)
      : undefined) ?? modules[0];

  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    defaultModule?.id ?? ''
  );
  const activeModule =
    modules.find((m) => m.id === selectedModuleId) ?? modules[0];

  const [selectedStepId, setSelectedStepId] = useState<string>(
    activeModule?.steps[0]?.id ?? ''
  );
  const [activeBlockIndex, setActiveBlockIndex] = useState(0);
  const [expandedAccordionId, setExpandedAccordionId] = useState<string | null>(
    activeModule?.steps[0]?.blocks[0]?.id ?? null
  );
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!activeModule) return;
    const stepExists = activeModule.steps.some((s) => s.id === selectedStepId);
    if (!stepExists) {
      const firstStep = activeModule.steps[0];
      setSelectedStepId(firstStep?.id ?? '');
      setActiveBlockIndex(0);
      setExpandedAccordionId(firstStep?.blocks[0]?.id ?? null);
    }
  }, [activeModule, selectedStepId]);

  if (!activeModule) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
        <p className="font-display font-bold text-[#111827]">
          No hay lecciones interactivas registradas aún
        </p>
      </div>
    );
  }

  const activeStep =
    activeModule.steps.find((s) => s.id === selectedStepId) ??
    activeModule.steps[0];

  const overallStats = interactiveCoursesService.getOverallInteractiveProgress(
    modules,
    progress
  );
  const activeModuleStats = interactiveCoursesService.getModuleProgressStats(
    activeModule,
    progress
  );
  const linkedCourse = courses.find((c) => c.id === activeModule.courseId);
  const isStepCompleted = activeStep
    ? progress.completedStepIds.includes(activeStep.id)
    : false;

  const handleSelectModule = (mod: InteractiveCourseModule) => {
    setSelectedModuleId(mod.id);
    const firstStep = mod.steps[0];
    setSelectedStepId(firstStep?.id ?? '');
    setActiveBlockIndex(0);
    setExpandedAccordionId(firstStep?.blocks[0]?.id ?? null);
    setSyncFeedback(null);
  };

  const handleSelectStep = (stepId: string) => {
    setSelectedStepId(stepId);
    setActiveBlockIndex(0);
    const found = activeModule.steps.find((s) => s.id === stepId);
    setExpandedAccordionId(found?.blocks[0]?.id ?? null);
  };

  const handleCompleteStep = () => {
    if (!activeStep) return;
    onToggleStepCompleted(activeStep.id, activeModule);
    const nextAction = isStepCompleted
      ? `Paso marcado como pendiente en ${activeModule.courseCode}.`
      : `Avance registrado y sincronizado con el progreso de ${activeModule.courseCode}.`;
    setSyncFeedback(nextAction);
    setTimeout(() => setSyncFeedback(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Cabecera de progreso general */}
      <section className="bg-[#111827] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#FACC15]">
            Aprendizaje Activo · Escenarios y Autoevaluación
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance leading-tight">
            Cursos Interactivos por Pasos
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Avanza módulo por módulo con bloques teóricos interactivos, escenarios administrativos reales y autoevaluación con retroalimentación inmediata.
          </p>
        </div>

        <div className="lg:w-72 shrink-0 bg-white/10 border border-white/15 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="text-slate-200">Progreso interactivo global</span>
            <span className="font-mono font-bold text-[#FACC15]">
              {overallStats.percent}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#F97316] transition-all"
              style={{ width: `${overallStats.percent}%` }}
            />
          </div>
          <p className="text-xs text-slate-300 tabular-nums">
            {overallStats.completedSteps} de {overallStats.totalSteps} lecciones completadas
          </p>
        </div>
      </section>

      {/* Selector de módulos interactivos */}
      <section aria-label="Módulos interactivos disponibles" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {modules.map((mod) => {
          const stats = interactiveCoursesService.getModuleProgressStats(mod, progress);
          const isSelected = mod.id === activeModule.id;

          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => handleSelectModule(mod)}
              className={`text-left rounded-2xl border p-5 transition-all cursor-pointer space-y-3 ${
                isSelected
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-white text-[#111827] border-slate-200 hover:border-[#EA580C]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-semibold text-[#F97316]">
                  {mod.courseCode}
                </span>
                <span
                  className={`inline-flex items-center gap-1 tabular-nums ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{mod.estimatedMinutes} min</span>
                </span>
              </div>

              <div>
                <h3 className="font-display text-sm font-bold leading-snug">
                  {mod.title}
                </h3>
                <p
                  className={`text-xs mt-1 line-clamp-2 ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {mod.description}
                </p>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span className={isSelected ? 'text-slate-300' : 'text-slate-500'}>
                    {stats.completedSteps}/{stats.totalSteps} pasos
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      isSelected ? 'text-[#FACC15]' : 'text-[#EA580C]'
                    }`}
                  >
                    {stats.percent}%
                  </span>
                </div>
                <div
                  className={`h-1.5 w-full rounded-full overflow-hidden ${
                    isSelected ? 'bg-white/15' : 'bg-slate-100'
                  }`}
                >
                  <div
                    className="h-full rounded-full bg-[#F97316] transition-all"
                    style={{ width: `${stats.percent}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Zona de trabajo de la lección activa (2 columnas) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna izquierda: pasos del módulo + estado del curso vinculado */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#111827]">
                  Pasos del Módulo
                </h3>
              </div>
              <span className="font-mono text-xs font-bold text-[#EA580C] tabular-nums">
                {activeModuleStats.percent}%
              </span>
            </div>

            <div className="space-y-2">
              {activeModule.steps.map((step) => {
                const done = progress.completedStepIds.includes(step.id);
                const current = step.id === activeStep?.id;

                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleSelectStep(step.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                      current
                        ? 'bg-[#EA580C]/8 border-[#EA580C]'
                        : 'bg-[#F8FAFC] border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        done
                          ? 'text-emerald-600'
                          : current
                            ? 'text-[#EA580C]'
                            : 'text-slate-300'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111827] leading-snug">
                        {step.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {done ? 'Completado' : 'Pendiente por completar'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {linkedCourse && (
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-slate-600">
                    Avance en <strong>{linkedCourse.code}</strong>
                  </span>
                  <span className="font-mono font-bold text-[#111827]">
                    {linkedCourse.progressPercent}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#111827] transition-all"
                    style={{ width: `${linkedCourse.progressPercent}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCourseDetail(linkedCourse.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer pt-1"
                >
                  <span>Ir a vista del curso</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Columna derecha: Bloques interactivos + Escenario + Quiz */}
        {activeStep && (
          <div className="lg:col-span-8 space-y-6">
            {syncFeedback && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{syncFeedback}</span>
              </div>
            )}

            {/* 1. Contenido en pestañas + desplegables */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="space-y-1">
                <p className="font-mono text-xs font-semibold text-[#EA580C]">
                  {activeModule.courseCode} · {activeModule.courseTitle}
                </p>
                <h3 className="font-display text-xl font-bold text-[#111827]">
                  {activeStep.title}
                </h3>
                <p className="text-sm text-slate-600">{activeStep.summary}</p>
              </div>

              {/* Pestañas de contenido */}
              <div
                role="tablist"
                aria-label="Bloques teóricos de la lección"
                className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 w-full sm:w-fit max-w-full overflow-x-auto"
              >
                {activeStep.blocks.map((blk, idx) => (
                  <button
                    key={blk.id}
                    type="button"
                    role="tab"
                    aria-selected={activeBlockIndex === idx}
                    onClick={() => {
                      setActiveBlockIndex(idx);
                      setExpandedAccordionId(blk.id);
                    }}
                    className={`px-3.5 min-h-[38px] py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      activeBlockIndex === idx
                        ? 'bg-white text-[#111827] shadow-xs'
                        : 'text-slate-600 hover:text-[#111827]'
                    }`}
                  >
                    {blk.tabLabel}
                  </button>
                ))}
              </div>

              {/* Acordeón desplegable sincronizado */}
              <div className="space-y-2.5">
                {activeStep.blocks.map((blk, idx) => {
                  const isOpen = expandedAccordionId === blk.id;
                  return (
                    <div
                      key={blk.id}
                      className="rounded-xl border border-slate-200 overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => {
                          setExpandedAccordionId(isOpen ? null : blk.id);
                          setActiveBlockIndex(idx);
                        }}
                        className="w-full px-4 py-3.5 bg-[#F8FAFC] hover:bg-slate-100/80 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div>
                          <span className="text-[11px] font-mono font-semibold text-[#EA580C]">
                            {blk.tabLabel}
                          </span>
                          <p className="font-display text-sm font-bold text-[#111827]">
                            {blk.heading}
                          </p>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="p-4 bg-white space-y-3 border-t border-slate-100">
                          <p className="text-sm text-slate-700 leading-relaxed">
                            {blk.body}
                          </p>
                          <div className="rounded-xl border border-[#EAB308]/50 bg-[#FEF9C3]/50 px-3.5 py-2.5 text-xs text-[#111827]">
                            <strong className="font-semibold">Idea clave: </strong>
                            {blk.keyTakeaway}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 2. Escenario práctico paso a paso */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <ListChecks
                  className="w-5 h-5 text-[#EA580C] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <h4 className="font-display text-base font-bold text-[#111827]">
                    {activeStep.scenario.title}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {activeStep.scenario.context}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {activeStep.scenario.steps.map((scStep, idx) => {
                  const isChecked = progress.completedScenarioStepIds.includes(
                    scStep.id
                  );

                  return (
                    <div
                      key={scStep.id}
                      className={`rounded-xl border p-4 space-y-2 transition-colors ${
                        isChecked
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-slate-200 bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <p className="font-display text-sm font-bold text-[#111827]">
                          Paso {idx + 1}: {scStep.stepTitle}
                        </p>
                        <button
                          type="button"
                          onClick={() => onToggleScenarioStep(scStep.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap self-start sm:self-auto ${
                            isChecked
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-white border border-slate-200 text-[#111827] hover:border-[#EA580C]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {isChecked ? 'Ejecutado' : 'Marcar paso ejecutado'}
                          </span>
                        </button>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {scStep.instruction}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        <strong className="text-[#111827]">Recomendación:</strong>{' '}
                        {scStep.tip} ·{' '}
                        <strong className="text-[#111827]">Resultado esperado:</strong>{' '}
                        {scStep.deliverableHint}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 3. Autoevaluación con retroalimentación inmediata */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="flex items-center gap-2.5">
                <HelpCircle className="w-5 h-5 text-[#F97316]" aria-hidden="true" />
                <div>
                  <h4 className="font-display text-base font-bold text-[#111827]">
                    Autoevaluación con Retroalimentación Inmediata
                  </h4>
                  <p className="text-xs text-slate-500">
                    Selecciona una respuesta para comprobar tu criterio técnico al instante.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {activeStep.questions.map((question, qIndex) => {
                  const userAnswer = progress.quizAnswers[question.id];

                  return (
                    <div
                      key={question.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-3"
                    >
                      <p className="text-sm font-semibold text-[#111827]">
                        {qIndex + 1}. {question.prompt}
                      </p>

                      <div className="space-y-2">
                        {question.options.map((opt, optIdx) => {
                          const isSelected = userAnswer?.selectedIndex === optIdx;
                          const isCorrectOption = optIdx === question.correctIndex;

                          let buttonStyle =
                            'border-slate-200 bg-[#F8FAFC] hover:border-[#EA580C] text-slate-800';
                          if (userAnswer) {
                            if (isCorrectOption) {
                              buttonStyle =
                                'border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold';
                            } else if (isSelected && !userAnswer.isCorrect) {
                              buttonStyle =
                                'border-[#DC2626]/50 bg-[#FEF2F2] text-[#991B1B] font-semibold';
                            } else {
                              buttonStyle = 'border-slate-200 bg-white text-slate-500';
                            }
                          }

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() => {
                                const evalRes =
                                  interactiveCoursesService.evaluateQuizAnswer(
                                    question,
                                    optIdx
                                  );
                                onAnswerQuiz(
                                  question.id,
                                  optIdx,
                                  evalRes.isCorrect
                                );
                              }}
                              className={`w-full text-left px-4 min-h-[44px] py-2.5 rounded-xl border text-xs transition-colors cursor-pointer flex items-center justify-between gap-3 ${buttonStyle}`}
                            >
                              <span>{opt}</span>
                              {userAnswer && isCorrectOption && (
                                <CheckCircle2
                                  className="w-4 h-4 text-emerald-700 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              {userAnswer && isSelected && !userAnswer.isCorrect && (
                                <XCircle
                                  className="w-4 h-4 text-[#DC2626] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {userAnswer && (
                        <div
                          role="status"
                          className={`rounded-xl px-4 py-3 text-xs leading-relaxed border ${
                            userAnswer.isCorrect
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                              : 'border-[#DC2626]/30 bg-[#FEF2F2] text-[#991B1B]'
                          }`}
                        >
                          <p className="font-bold mb-0.5">
                            {userAnswer.isCorrect
                              ? 'Respuesta correcta'
                              : 'Revisa el criterio técnico'}
                          </p>
                          <p>{question.explanation}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Al completar este paso, el porcentaje de avance de{' '}
                  <strong className="text-[#111827]">{activeModule.courseCode}</strong>{' '}
                  se actualiza automáticamente.
                </p>
                <button
                  type="button"
                  onClick={handleCompleteStep}
                  className={`inline-flex items-center justify-center gap-2 px-5 min-h-[44px] py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto ${
                    isStepCompleted
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      : 'bg-[#EA580C] hover:bg-[#C2410C] text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isStepCompleted
                      ? 'Lección completada (clic para reabrir)'
                      : 'Completar lección y actualizar curso'}
                  </span>
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
