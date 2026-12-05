import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  HelpCircle,
  Lock,
  MessageSquare,
  MessageSquarePlus,
  Pin,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  XCircle,
} from 'lucide-react';
import { AuthSession, UserRole } from '../../types/auth';
import {
  CourseDetail,
  ForumCategory,
  ForumThread,
  ForumThreadReply,
  QuizAttempt,
  QuizDefinition,
} from '../../types/classroom';
import { forumsQuizzesService } from '../../services/forumsQuizzesService';

interface ForumsAndQuizzesModuleProps {
  session: AuthSession;
  courses: CourseDetail[];
  forumThreads: ForumThread[];
  quizzes: QuizDefinition[];
  quizAttempts: QuizAttempt[];
  searchQuery: string;
  onClearSearch: () => void;
  onCreateForumThread: (thread: ForumThread) => void;
  onAddForumReply: (threadId: string, reply: ForumThreadReply) => void;
  onToggleThreadPinned: (threadId: string) => void;
  onToggleThreadClosed: (threadId: string) => void;
  onCreateQuiz: (quiz: QuizDefinition) => void;
  onToggleQuizStatus: (quizId: string) => void;
  onSubmitQuizAttempt: (attempt: QuizAttempt) => void;
}

type ActiveZoneTab = 'foros' | 'cuestionarios';

interface DraftQuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const FORUM_CATEGORIES: ForumCategory[] = [
  'Debate Académico',
  'Resolución de Casos',
  'Dudas Técnicas',
  'Anuncio Participativo',
];

function formatDurationSeconds(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function ForumsAndQuizzesModule({
  session,
  courses,
  forumThreads,
  quizzes,
  quizAttempts,
  searchQuery,
  onClearSearch,
  onCreateForumThread,
  onAddForumReply,
  onToggleThreadPinned,
  onToggleThreadClosed,
  onCreateQuiz,
  onToggleQuizStatus,
  onSubmitQuizAttempt,
}: ForumsAndQuizzesModuleProps) {
  const canManage = forumsQuizzesService.canManageForumsAndQuizzes(session);
  const canSubmitQuiz = forumsQuizzesService.canSubmitQuizAttempt(session);

  const [activeTab, setActiveTab] = useState<ActiveZoneTab>('foros');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ForumCategory>('all');
  const [localSearch, setLocalSearch] = useState('');

  // Estado creación de tema de foro
  const [showNewThreadForm, setShowNewThreadForm] = useState(false);
  const [threadCourseId, setThreadCourseId] = useState(courses[0]?.id ?? '');
  const [threadCategory, setThreadCategory] = useState<ForumCategory>('Debate Académico');
  const [threadTitle, setThreadTitle] = useState('');
  const [threadBody, setThreadBody] = useState('');
  const [threadPinned, setThreadPinned] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [threadBanner, setThreadBanner] = useState<string | null>(null);

  // Estado respuestas en foros
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyErrors, setReplyErrors] = useState<Record<string, string>>({});

  // Estado creación de cuestionario (Docente / Admin)
  const [showNewQuizForm, setShowNewQuizForm] = useState(false);
  const [quizCourseId, setQuizCourseId] = useState(courses[0]?.id ?? '');
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDescription, setQuizDescription] = useState('');
  const [quizTimeLimit, setQuizTimeLimit] = useState(15);
  const [quizPassingScore, setQuizPassingScore] = useState(3.0);
  const [quizMaxAttempts, setQuizMaxAttempts] = useState(2);
  const [draftQuestions, setDraftQuestions] = useState<DraftQuizQuestion[]>([
    {
      prompt: '',
      options: ['', '', ''],
      correctIndex: 0,
      explanation: '',
    },
  ]);
  const [quizFormError, setQuizFormError] = useState<string | null>(null);
  const [quizBanner, setQuizBanner] = useState<string | null>(null);

  // Estado ejecución de cuestionario (Estudiante) y revisión de resultados
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [attemptError, setAttemptError] = useState<string | null>(null);
  const [latestAttemptReview, setLatestAttemptReview] = useState<QuizAttempt | null>(null);
  const [inspectResultsQuizId, setInspectResultsQuizId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeQuizId) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuizId]);

  const combinedQuery = (localSearch || searchQuery).trim().toLowerCase();

  const sortedFilteredThreads = useMemo(() => {
    return [...forumThreads]
      .filter((thread) => {
        if (courseFilter !== 'all' && thread.courseId !== courseFilter) return false;
        if (categoryFilter !== 'all' && thread.category !== categoryFilter) return false;
        if (!combinedQuery) return true;
        return (
          thread.title.toLowerCase().includes(combinedQuery) ||
          thread.body.toLowerCase().includes(combinedQuery) ||
          thread.courseCode.toLowerCase().includes(combinedQuery) ||
          thread.authorName.toLowerCase().includes(combinedQuery)
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [forumThreads, courseFilter, categoryFilter, combinedQuery]);

  const filteredQuizzes = useMemo(() => {
    return quizzes.filter((qz) => {
      if (courseFilter !== 'all' && qz.courseId !== courseFilter) return false;
      if (!combinedQuery) return true;
      return (
        qz.title.toLowerCase().includes(combinedQuery) ||
        qz.description.toLowerCase().includes(combinedQuery) ||
        qz.courseCode.toLowerCase().includes(combinedQuery) ||
        qz.createdByName.toLowerCase().includes(combinedQuery)
      );
    });
  }, [quizzes, courseFilter, combinedQuery]);

  const activeQuiz = quizzes.find((q) => q.id === activeQuizId) ?? null;

  const handleSubmitNewThread = (e: React.FormEvent) => {
    e.preventDefault();
    setThreadError(null);
    const targetCourse = courses.find((c) => c.id === threadCourseId) ?? courses[0];
    const res = forumsQuizzesService.createForumThread(
      session,
      targetCourse,
      threadCategory,
      threadTitle,
      threadBody,
      threadPinned
    );
    if (!res.ok) {
      setThreadError(res.error);
      return;
    }

    onCreateForumThread(res.data);
    setThreadTitle('');
    setThreadBody('');
    setThreadPinned(false);
    setShowNewThreadForm(false);
    setThreadBanner(`Tema publicado en el foro de ${res.data.courseCode}.`);
    window.setTimeout(() => setThreadBanner(null), 3500);
  };

  const handleSubmitReply = (e: React.FormEvent, thread: ForumThread) => {
    e.preventDefault();
    setReplyErrors((prev) => ({ ...prev, [thread.id]: '' }));
    const res = forumsQuizzesService.createForumReply(
      session,
      thread,
      replyDrafts[thread.id] ?? ''
    );
    if (!res.ok) {
      setReplyErrors((prev) => ({ ...prev, [thread.id]: res.error }));
      return;
    }
    onAddForumReply(thread.id, res.data);
    setReplyDrafts((prev) => ({ ...prev, [thread.id]: '' }));
  };

  const handleAddDraftQuestion = () => {
    setDraftQuestions((prev) => [
      ...prev,
      { prompt: '', options: ['', '', ''], correctIndex: 0, explanation: '' },
    ]);
  };

  const handleRemoveDraftQuestion = (idx: number) => {
    if (draftQuestions.length <= 1) return;
    setDraftQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateDraftQuestion = (
    idx: number,
    patch: Partial<DraftQuizQuestion>
  ) => {
    setDraftQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  };

  const handleSubmitNewQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    setQuizFormError(null);
    const targetCourse = courses.find((c) => c.id === quizCourseId) ?? courses[0];
    const res = forumsQuizzesService.createQuiz(session, targetCourse, {
      title: quizTitle,
      description: quizDescription,
      timeLimitMinutes: quizTimeLimit,
      passingScore: quizPassingScore,
      maxAttempts: quizMaxAttempts,
      questions: draftQuestions,
    });
    if (!res.ok) {
      setQuizFormError(res.error);
      return;
    }

    onCreateQuiz(res.data);
    setQuizTitle('');
    setQuizDescription('');
    setDraftQuestions([
      { prompt: '', options: ['', '', ''], correctIndex: 0, explanation: '' },
    ]);
    setShowNewQuizForm(false);
    setQuizBanner(
      `Cuestionario "${res.data.title}" publicado con ${res.data.questions.length} pregunta(s).`
    );
    window.setTimeout(() => setQuizBanner(null), 4000);
  };

  const handleStartQuiz = (quiz: QuizDefinition) => {
    setAttemptError(null);
    setLatestAttemptReview(null);
    setSelectedAnswers({});
    setElapsedSeconds(0);
    setActiveQuizId(quiz.id);
  };

  const handleSubmitQuizAttempt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuiz) return;
    setAttemptError(null);

    const res = forumsQuizzesService.evaluateQuizAttempt(
      session,
      activeQuiz,
      quizAttempts,
      selectedAnswers,
      elapsedSeconds
    );
    if (!res.ok) {
      setAttemptError(res.error);
      return;
    }

    onSubmitQuizAttempt(res.data);
    setLatestAttemptReview(res.data);
    setActiveQuizId(null);
  };

  return (
    <div className="space-y-6">
      {/* Cabecera del módulo */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Zona de Foros y Cuestionarios
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Debate colaborativo por asignatura y evaluaciones en línea con calificación inmediata.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Cambiar entre Foros y Cuestionarios"
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/75 w-full sm:w-fit"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'foros'}
            onClick={() => {
              setActiveTab('foros');
              setActiveQuizId(null);
            }}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 min-h-[40px] py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'foros'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-slate-600 hover:text-[#111827]'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
            <span>Foros ({forumThreads.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cuestionarios'}
            onClick={() => setActiveTab('cuestionarios')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 min-h-[40px] py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'cuestionarios'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-slate-600 hover:text-[#111827]'
            }`}
          >
            <HelpCircle className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
            <span>Cuestionarios ({quizzes.length})</span>
          </button>
        </div>
      </div>

      {/* Barra de filtros compartida */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder={
              activeTab === 'foros'
                ? 'Buscar hilos por tema, código o autor...'
                : 'Buscar cuestionarios por título o asignatura...'
            }
            aria-label="Buscar en foros y cuestionarios"
            className="w-full sm:w-72 px-3.5 min-h-[42px] py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
          />

          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            aria-label="Filtrar por asignatura"
            className="w-full sm:w-auto px-3.5 min-h-[42px] py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
          >
            <option value="all">Todas las asignaturas</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>

          {activeTab === 'foros' && (
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | ForumCategory)
              }
              aria-label="Filtrar por categoría de foro"
              className="w-full sm:w-auto px-3.5 min-h-[42px] py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
            >
              <option value="all">Todas las categorías</option>
              {FORUM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeTab === 'foros' && (
            <button
              type="button"
              onClick={() => setShowNewThreadForm((v) => !v)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[42px] py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageSquarePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{showNewThreadForm ? 'Ocultar formulario' : 'Crear tema de foro'}</span>
            </button>
          )}

          {activeTab === 'cuestionarios' && canManage && (
            <button
              type="button"
              onClick={() => {
                setShowNewQuizForm((v) => !v);
                setActiveQuizId(null);
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[42px] py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {showNewQuizForm ? 'Cerrar creador' : 'Crear cuestionario'}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* ==================== PESTAÑA FOROS ==================== */}
      {activeTab === 'foros' && (
        <div className="space-y-6">
          {threadBanner && (
            <div
              role="status"
              className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
            >
              {threadBanner}
            </div>
          )}

          {showNewThreadForm && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-display text-base font-bold text-[#111827]">
                    Abrir Nuevo Hilo en el Foro
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                    <span>Validación anti-XSS activa para todos los aportes.</span>
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmitNewThread} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="new-thread-course"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Asignatura
                    </label>
                    <select
                      id="new-thread-course"
                      value={threadCourseId}
                      onChange={(e) => setThreadCourseId(e.target.value)}
                      className="w-full px-3.5 min-h-[42px] py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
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
                      htmlFor="new-thread-cat"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Categoría del foro
                    </label>
                    <select
                      id="new-thread-cat"
                      value={threadCategory}
                      onChange={(e) => setThreadCategory(e.target.value as ForumCategory)}
                      className="w-full px-3.5 min-h-[42px] py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                    >
                      {FORUM_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="new-thread-title"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Título del tema o pregunta
                  </label>
                  <input
                    id="new-thread-title"
                    type="text"
                    maxLength={140}
                    value={threadTitle}
                    onChange={(e) => setThreadTitle(e.target.value)}
                    placeholder="Ej. Dudas sobre causación de retenciones en Odoo v17"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-thread-body"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Desarrollo del debate o consulta
                  </label>
                  <textarea
                    id="new-thread-body"
                    rows={4}
                    maxLength={1200}
                    value={threadBody}
                    onChange={(e) => setThreadBody(e.target.value)}
                    placeholder="Describe el caso, duda técnica o pregunta orientadora para la cohorte..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] resize-y"
                  />
                </div>

                {canManage && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={threadPinned}
                      onChange={(e) => setThreadPinned(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#EA580C] focus:ring-[#EA580C]"
                    />
                    <span>Fijar este hilo al inicio del foro</span>
                  </label>
                )}

                {threadError && (
                  <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                    {threadError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewThreadForm(false)}
                    className="px-4 min-h-[42px] py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:border-slate-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 min-h-[42px] py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Publicar tema</span>
                  </button>
                </div>
              </form>
            </section>
          )}

          {sortedFilteredThreads.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
              <p className="font-display font-bold text-[#111827]">
                No hay temas en el foro que coincidan con tu búsqueda
              </p>
              <p className="text-xs text-slate-500">
                Ajusta los filtros o abre una nueva discusión académica.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCourseFilter('all');
                  setCategoryFilter('all');
                  setLocalSearch('');
                  onClearSearch();
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer"
              >
                Restablecer filtros
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {sortedFilteredThreads.map((thread) => (
                <article
                  key={thread.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#EA580C]">
                          {thread.courseCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#111827]">{thread.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{thread.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{thread.authorRoleLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{thread.createdAtLabel}</span>
                        {thread.pinned && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#EA580C]">
                              <Pin className="w-3 h-3" aria-hidden="true" />
                              <span>Fijado</span>
                            </span>
                          </>
                        )}
                        {thread.closed && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              <span>Cerrado</span>
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="font-display text-lg font-bold text-[#111827] leading-snug">
                        {thread.title}
                      </h3>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleThreadPinned(thread.id)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] py-1.5 rounded-lg border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                        >
                          <Pin className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                          <span>{thread.pinned ? 'Desfijar' : 'Fijar'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleThreadClosed(thread.id)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] py-1.5 rounded-lg border border-slate-200 hover:border-[#DC2626] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                        >
                          {thread.closed ? (
                            <>
                              <Unlock className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                              <span>Reabrir</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5 text-[#DC2626]" aria-hidden="true" />
                              <span>Cerrar hilo</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {thread.body}
                  </p>

                  {thread.replies.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <p className="text-xs font-semibold text-slate-500 tabular-nums">
                        {thread.replies.length} respuesta{thread.replies.length === 1 ? '' : 's'}
                      </p>
                      {thread.replies.map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 space-y-1"
                        >
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#111827]">
                              {rep.authorName}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span
                              className={`font-semibold ${
                                rep.authorRole === UserRole.DOCENTE
                                  ? 'text-[#EA580C]'
                                  : rep.authorRole === UserRole.ADMINISTRADOR
                                    ? 'text-[#DC2626]'
                                    : 'text-slate-600'
                              }`}
                            >
                              {rep.authorRoleLabel}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-400 tabular-nums">
                              {rep.createdAtLabel}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                            {rep.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {(!thread.closed || canManage) && (
                    <form
                      onSubmit={(e) => handleSubmitReply(e, thread)}
                      className="pt-3 border-t border-slate-100 space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="text"
                          maxLength={800}
                          value={replyDrafts[thread.id] ?? ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [thread.id]: e.target.value,
                            }))
                          }
                          placeholder="Aporta tu respuesta o punto de vista al foro..."
                          aria-label={`Responder a ${thread.title}`}
                          className="flex-1 px-3.5 min-h-[42px] py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Responder</span>
                        </button>
                      </div>
                      {replyErrors[thread.id] && (
                        <p role="alert" className="text-xs font-medium text-[#DC2626]">
                          {replyErrors[thread.id]}
                        </p>
                      )}
                    </form>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== PESTAÑA CUESTIONARIOS ==================== */}
      {activeTab === 'cuestionarios' && (
        <div className="space-y-6">
          {quizBanner && (
            <div
              role="status"
              className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
            >
              {quizBanner}
            </div>
          )}

          {/* Revisión inmediata tras enviar intento */}
          {latestAttemptReview && (
            <section className="bg-white rounded-2xl border border-[#EA580C]/50 p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs font-semibold text-[#EA580C]">
                    Resultado inmediato del cuestionario
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#111827] mt-0.5">
                    {quizzes.find((q) => q.id === latestAttemptReview.quizId)?.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    Aciertos: {latestAttemptReview.correctCount} de{' '}
                    {latestAttemptReview.totalQuestions} ({latestAttemptReview.percentage}%) · Tiempo:{' '}
                    {formatDurationSeconds(latestAttemptReview.elapsedSeconds)}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right tabular-nums">
                    <p className="font-display text-3xl font-bold text-[#111827]">
                      {latestAttemptReview.score.toFixed(1)}
                    </p>
                    <p
                      className={`text-xs font-semibold ${
                        latestAttemptReview.passed ? 'text-emerald-700' : 'text-[#DC2626]'
                      }`}
                    >
                      {latestAttemptReview.passed ? 'Aprobado' : 'No superado'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLatestAttemptReview(null)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#111827] hover:border-[#EA580C] cursor-pointer"
                  >
                    Cerrar revisión
                  </button>
                </div>
              </div>

              {(() => {
                const quizObj = quizzes.find((q) => q.id === latestAttemptReview.quizId);
                if (!quizObj) return null;
                return (
                  <div className="space-y-3">
                    {quizObj.questions.map((q, idx) => {
                      const ans = latestAttemptReview.answers.find(
                        (a) => a.questionId === q.id
                      );
                      return (
                        <div
                          key={q.id}
                          className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-semibold text-[#111827]">
                              {idx + 1}. {q.prompt}
                            </p>
                            {ans?.isCorrect ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                <span>Correcta</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] shrink-0">
                                <XCircle className="w-4 h-4" aria-hidden="true" />
                                <span>Incorrecta</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600">
                            Tu respuesta:{' '}
                            <strong className="text-[#111827]">
                              {ans !== undefined ? q.options[ans.selectedIndex] : 'Sin responder'}
                            </strong>
                          </p>
                          {!ans?.isCorrect && (
                            <p className="text-xs text-emerald-700 font-medium">
                              Respuesta esperada: {q.options[q.correctIndex]}
                            </p>
                          )}
                          {q.explanation && (
                            <p className="text-xs text-slate-500 pt-1">{q.explanation}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </section>
          )}

          {/* Creador de cuestionario para Docentes y Administrador */}
          {showNewQuizForm && canManage && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
              <div className="pb-3 border-b border-slate-100">
                <h3 className="font-display text-lg font-bold text-[#111827]">
                  Crear Nuevo Cuestionario Evaluativo
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configura preguntas de selección múltiple con calificación automática sobre escala 5.0.
                </p>
              </div>

              <form onSubmit={handleSubmitNewQuiz} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="quiz-course-select"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Asignatura asociada
                    </label>
                    <select
                      id="quiz-course-select"
                      value={quizCourseId}
                      onChange={(e) => setQuizCourseId(e.target.value)}
                      className="w-full px-3.5 min-h-[42px] py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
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
                      htmlFor="quiz-title-input"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Título del cuestionario
                    </label>
                    <input
                      id="quiz-title-input"
                      type="text"
                      maxLength={140}
                      value={quizTitle}
                      onChange={(e) => setQuizTitle(e.target.value)}
                      placeholder="Ej. Control de Lectura: Liquidación de Nómina"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="quiz-desc-input"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Indicaciones para el estudiante
                  </label>
                  <textarea
                    id="quiz-desc-input"
                    rows={2}
                    maxLength={500}
                    value={quizDescription}
                    onChange={(e) => setQuizDescription(e.target.value)}
                    placeholder="Describe los temas evaluados y criterios de presentación..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="quiz-time-limit"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Tiempo sugerido (min)
                    </label>
                    <input
                      id="quiz-time-limit"
                      type="number"
                      min={3}
                      max={120}
                      value={quizTimeLimit}
                      onChange={(e) => setQuizTimeLimit(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="quiz-passing-score"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nota aprobatoria (1.0 - 5.0)
                    </label>
                    <input
                      id="quiz-passing-score"
                      type="number"
                      step="0.1"
                      min={1}
                      max={5}
                      value={quizPassingScore}
                      onChange={(e) => setQuizPassingScore(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="quiz-max-attempts"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Intentos permitidos
                    </label>
                    <input
                      id="quiz-max-attempts"
                      type="number"
                      min={1}
                      max={10}
                      value={quizMaxAttempts}
                      onChange={(e) => setQuizMaxAttempts(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] tabular-nums"
                    />
                  </div>
                </div>

                {/* Preguntas dinámicas */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-bold text-[#111827]">
                      Banco de Preguntas ({draftQuestions.length})
                    </h4>
                    <button
                      type="button"
                      onClick={handleAddDraftQuestion}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                      <span>Agregar pregunta</span>
                    </button>
                  </div>

                  {draftQuestions.map((dq, qIdx) => (
                    <div
                      key={qIdx}
                      className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#EA580C]">
                          Pregunta {qIdx + 1}
                        </span>
                        {draftQuestions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftQuestion(qIdx)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Quitar</span>
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        maxLength={350}
                        value={dq.prompt}
                        onChange={(e) =>
                          handleUpdateDraftQuestion(qIdx, { prompt: e.target.value })
                        }
                        placeholder="Escribe el enunciado de la pregunta..."
                        className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                      />

                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold text-slate-600">
                          Opciones de respuesta (marca la respuesta correcta)
                        </p>
                        {dq.options.map((optVal, optIdx) => (
                          <div key={optIdx} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`correct-${qIdx}`}
                              checked={dq.correctIndex === optIdx}
                              onChange={() =>
                                handleUpdateDraftQuestion(qIdx, {
                                  correctIndex: optIdx,
                                })
                              }
                              aria-label={`Marcar opción ${optIdx + 1} como correcta`}
                              className="h-4 w-4 text-[#EA580C] focus:ring-[#EA580C]"
                            />
                            <input
                              type="text"
                              maxLength={200}
                              value={optVal}
                              onChange={(e) => {
                                const nextOpts = dq.options.map((o, k) =>
                                  k === optIdx ? e.target.value : o
                                );
                                handleUpdateDraftQuestion(qIdx, { options: nextOpts });
                              }}
                              placeholder={`Opción ${optIdx + 1}`}
                              className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                            />
                          </div>
                        ))}
                      </div>

                      <input
                        type="text"
                        maxLength={300}
                        value={dq.explanation}
                        onChange={(e) =>
                          handleUpdateDraftQuestion(qIdx, { explanation: e.target.value })
                        }
                        placeholder="Retroalimentación opcional tras responder (ej. explicación normativa)"
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                  ))}
                </div>

                {quizFormError && (
                  <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                    {quizFormError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewQuizForm(false)}
                    className="px-4 min-h-[42px] py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 min-h-[42px] py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                  >
                    Publicar cuestionario
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Ejecutor de cuestionario activo para Estudiante */}
          {activeQuiz && canSubmitQuiz && (
            <section className="bg-white rounded-2xl border border-[#111827] p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <p className="font-mono text-xs font-semibold text-[#EA580C]">
                    {activeQuiz.courseCode} · En presentación
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#111827] mt-0.5">
                    {activeQuiz.title}
                  </h3>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#111827] bg-[#F8FAFC] border border-slate-200 px-3 py-1.5 rounded-lg tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                    <span>{formatDurationSeconds(elapsedSeconds)}</span>
                    <span className="text-slate-400">/ {activeQuiz.timeLimitMinutes}:00</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveQuizId(null)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:text-[#111827] cursor-pointer"
                  >
                    Salir
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmitQuizAttempt} className="space-y-5">
                {activeQuiz.questions.map((q, idx) => (
                  <fieldset
                    key={q.id}
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5 space-y-3"
                  >
                    <legend className="text-sm font-bold text-[#111827] px-1">
                      {idx + 1}. {q.prompt}
                    </legend>
                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const checked = selectedAnswers[q.id] === optIdx;
                        return (
                          <label
                            key={optIdx}
                            className={`flex items-center gap-3 p-3 min-h-[44px] rounded-xl border text-xs sm:text-sm cursor-pointer transition-colors ${
                              checked
                                ? 'bg-white border-[#EA580C] text-[#111827] font-semibold'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`quiz-q-${q.id}`}
                              checked={checked}
                              onChange={() =>
                                setSelectedAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: optIdx,
                                }))
                              }
                              className="h-4 w-4 text-[#EA580C] focus:ring-[#EA580C] shrink-0"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}

                {attemptError && (
                  <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                    {attemptError}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <span className="text-xs text-slate-500 tabular-nums">
                    Respondidas: {Object.keys(selectedAnswers).length} de{' '}
                    {activeQuiz.questions.length}
                  </span>
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-6 min-h-[44px] py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Enviar y calificar ahora
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Lista de cuestionarios */}
          {!activeQuiz && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredQuizzes.length === 0 ? (
                <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
                  <p className="font-display font-bold text-[#111827]">
                    No hay cuestionarios disponibles para este filtro
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCourseFilter('all');
                      setLocalSearch('');
                      onClearSearch();
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#111827] cursor-pointer"
                  >
                    Limpiar filtros
                  </button>
                </div>
              ) : (
                filteredQuizzes.map((quiz) => {
                  const studentAttempts = quizAttempts.filter(
                    (a) => a.quizId === quiz.id && a.studentId === session.user.id
                  );
                  const allQuizAttempts = quizAttempts.filter((a) => a.quizId === quiz.id);
                  const bestStudentScore =
                    studentAttempts.length > 0
                      ? Math.max(...studentAttempts.map((a) => a.score))
                      : null;
                  const attemptsExhausted =
                    studentAttempts.length >= quiz.maxAttempts;
                  const isInspecting = inspectResultsQuizId === quiz.id;

                  return (
                    <article
                      key={quiz.id}
                      className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold text-[#EA580C]">
                            {quiz.courseCode} · {quiz.questions.length} pregunta
                            {quiz.questions.length === 1 ? '' : 's'}
                          </span>
                          <span
                            className={`font-semibold ${
                              quiz.status === 'Activo'
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {quiz.status}
                          </span>
                        </div>

                        <h3 className="font-display text-lg font-bold text-[#111827] leading-snug">
                          {quiz.title}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {quiz.description}
                        </p>

                        <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                          <span>Tiempo: {quiz.timeLimitMinutes} min</span>
                          <span aria-hidden="true">·</span>
                          <span>Mínima: {quiz.passingScore.toFixed(1)}</span>
                          <span aria-hidden="true">·</span>
                          <span>Máx. intentos: {quiz.maxAttempts}</span>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 space-y-3">
                        {canSubmitQuiz ? (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="text-xs tabular-nums">
                              {bestStudentScore !== null ? (
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#111827]">
                                  <Award className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                                  <span>
                                    Mejor nota: {bestStudentScore.toFixed(1)} / 5.0 (
                                    {studentAttempts.length}/{quiz.maxAttempts} intentos)
                                  </span>
                                </span>
                              ) : (
                                <span className="text-slate-500">
                                  Sin intentos registrados (0/{quiz.maxAttempts})
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={quiz.status !== 'Activo' || attemptsExhausted}
                              onClick={() => handleStartQuiz(quiz)}
                              className="w-full sm:w-auto px-4 min-h-[40px] py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              {quiz.status !== 'Activo'
                                ? 'Cuestionario cerrado'
                                : attemptsExhausted
                                  ? 'Intentos agotados'
                                  : studentAttempts.length > 0
                                    ? 'Volver a intentar'
                                    : 'Responder cuestionario'}
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="text-slate-600 tabular-nums">
                                Participaciones registradas:{' '}
                                <strong className="text-[#111827]">
                                  {allQuizAttempts.length}
                                </strong>
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setInspectResultsQuizId(isInspecting ? null : quiz.id)
                                  }
                                  className="px-3 min-h-[36px] py-1.5 rounded-lg border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer"
                                >
                                  {isInspecting ? 'Ocultar notas' : 'Ver resultados'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onToggleQuizStatus(quiz.id)}
                                  className="px-3 min-h-[36px] py-1.5 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold cursor-pointer"
                                >
                                  {quiz.status === 'Activo' ? 'Cerrar' : 'Activar'}
                                </button>
                              </div>
                            </div>

                            {isInspecting && (
                              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2">
                                {allQuizAttempts.length === 0 ? (
                                  <p className="text-xs text-slate-500">
                                    Ningún estudiante ha enviado respuestas todavía.
                                  </p>
                                ) : (
                                  allQuizAttempts.map((att) => (
                                    <div
                                      key={att.id}
                                      className="flex items-center justify-between gap-2 text-xs py-1.5 border-b last:border-b-0 border-slate-200/70"
                                    >
                                      <div className="min-w-0">
                                        <p className="font-semibold text-[#111827] truncate">
                                          {att.studentName}
                                        </p>
                                        <p className="text-[11px] text-slate-500 tabular-nums">
                                          {att.studentCode} · {att.submittedAtLabel}
                                        </p>
                                      </div>
                                      <div className="text-right shrink-0 tabular-nums">
                                        <p className="font-mono font-bold text-[#111827]">
                                          {att.score.toFixed(1)} / 5.0
                                        </p>
                                        <p
                                          className={`text-[11px] font-semibold ${
                                            att.passed
                                              ? 'text-emerald-700'
                                              : 'text-[#DC2626]'
                                          }`}
                                        >
                                          {att.passed ? 'Aprobado' : 'Bajo mínimo'}
                                        </p>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
