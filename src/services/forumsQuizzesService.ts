import { ROLE_DEFINITIONS } from '../data/mockUsers';
import { AuthSession, UserRole } from '../types/auth';
import {
  CourseDetail,
  ForumCategory,
  ForumThread,
  ForumThreadReply,
  QuizAttempt,
  QuizAttemptAnswer,
  QuizDefinition,
  QuizQuestion,
} from '../types/classroom';
import { authService } from './authService';
import { sanitizationService } from './sanitizationService';

const FORUMS_STORAGE_KEY = 'eryc_forums_threads_v2_clean';
const QUIZZES_STORAGE_KEY = 'eryc_quizzes_definitions_v2_clean';
const QUIZ_ATTEMPTS_STORAGE_KEY = 'eryc_quiz_attempts_v2_clean';

type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };

function createSecureSuffix(): string {
  const bytes = new Uint8Array(4);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const forumsQuizzesService = {
  loadForumThreads(fallback: ForumThread[]): ForumThread[] {
    try {
      const raw = localStorage.getItem(FORUMS_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ForumThread[]) : fallback;
    } catch {
      return fallback;
    }
  },

  saveForumThreads(threads: ForumThread[]): void {
    try {
      localStorage.setItem(FORUMS_STORAGE_KEY, JSON.stringify(threads));
    } catch {
      // Ignora error de cuota de almacenamiento
    }
  },

  loadQuizzes(fallback: QuizDefinition[]): QuizDefinition[] {
    try {
      const raw = localStorage.getItem(QUIZZES_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as QuizDefinition[]) : fallback;
    } catch {
      return fallback;
    }
  },

  saveQuizzes(quizzes: QuizDefinition[]): void {
    try {
      localStorage.setItem(QUIZZES_STORAGE_KEY, JSON.stringify(quizzes));
    } catch {
      // Ignora error de cuota de almacenamiento
    }
  },

  loadQuizAttempts(fallback: QuizAttempt[]): QuizAttempt[] {
    try {
      const raw = localStorage.getItem(QUIZ_ATTEMPTS_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as QuizAttempt[]) : fallback;
    } catch {
      return fallback;
    }
  },

  saveQuizAttempts(attempts: QuizAttempt[]): void {
    try {
      localStorage.setItem(QUIZ_ATTEMPTS_STORAGE_KEY, JSON.stringify(attempts));
    } catch {
      // Ignora error de cuota de almacenamiento
    }
  },

  canManageForumsAndQuizzes(session: AuthSession | null): boolean {
    if (!session) return false;
    return (
      (session.user.role === UserRole.DOCENTE &&
        authService.hasPermission(session, 'teacher:manage_forums_quizzes')) ||
      (session.user.role === UserRole.ADMINISTRADOR &&
        authService.hasPermission(session, 'admin:manage_forums_quizzes'))
    );
  },

  canParticipateInForums(session: AuthSession | null): boolean {
    if (!session) return false;
    return (
      this.canManageForumsAndQuizzes(session) ||
      (session.user.role === UserRole.ESTUDIANTE &&
        authService.hasPermission(session, 'student:participate_forums_quizzes'))
    );
  },

  canSubmitQuizAttempt(session: AuthSession | null): boolean {
    if (!session) return false;
    return (
      session.user.role === UserRole.ESTUDIANTE &&
      authService.hasPermission(session, 'student:participate_forums_quizzes')
    );
  },

  createForumThread(
    session: AuthSession,
    course: CourseDetail | undefined,
    category: ForumCategory,
    rawTitle: string,
    rawBody: string,
    pinned = false
  ): ServiceResult<ForumThread> {
    if (!this.canParticipateInForums(session)) {
      return {
        ok: false,
        error: 'Tu rol actual no tiene permisos para crear temas en los foros.',
      };
    }

    if (!course) {
      return {
        ok: false,
        error: 'Selecciona una materia válida para asociar el hilo del foro.',
      };
    }

    const titleCheck = sanitizationService.validateForumText(rawTitle, {
      fieldName: 'Título del foro',
      minLength: 5,
      maxLength: 140,
    });
    if (!titleCheck.valid) {
      return { ok: false, error: titleCheck.error };
    }

    const bodyCheck = sanitizationService.validateForumText(rawBody, {
      fieldName: 'Contenido del tema',
      minLength: 10,
      maxLength: 1200,
    });
    if (!bodyCheck.valid) {
      return { ok: false, error: bodyCheck.error };
    }

    const allowPinned = this.canManageForumsAndQuizzes(session) ? pinned : false;

    return {
      ok: true,
      data: {
        id: `ft-${Date.now()}-${createSecureSuffix()}`,
        courseId: course.id,
        courseCode: course.code,
        courseTitle: course.title,
        category,
        title: titleCheck.sanitized,
        body: bodyCheck.sanitized,
        authorId: session.user.id,
        authorName: session.user.fullName,
        authorRole: session.user.role,
        authorRoleLabel: ROLE_DEFINITIONS[session.user.role].label,
        createdAtLabel: 'Justo ahora',
        pinned: allowPinned,
        closed: false,
        replies: [],
      },
    };
  },

  createForumReply(
    session: AuthSession,
    thread: ForumThread,
    rawBody: string
  ): ServiceResult<ForumThreadReply> {
    if (!this.canParticipateInForums(session)) {
      return {
        ok: false,
        error: 'No tienes autorización para responder en este foro.',
      };
    }

    if (thread.closed && !this.canManageForumsAndQuizzes(session)) {
      return {
        ok: false,
        error: 'Este hilo fue cerrado por el docente o administración.',
      };
    }

    const bodyCheck = sanitizationService.validateForumText(rawBody, {
      fieldName: 'Respuesta',
      minLength: 4,
      maxLength: 800,
    });
    if (!bodyCheck.valid) {
      return { ok: false, error: bodyCheck.error };
    }

    return {
      ok: true,
      data: {
        id: `ftr-${Date.now()}-${createSecureSuffix()}`,
        authorId: session.user.id,
        authorName: session.user.fullName,
        authorRole: session.user.role,
        authorRoleLabel: ROLE_DEFINITIONS[session.user.role].label,
        createdAtLabel: 'Justo ahora',
        body: bodyCheck.sanitized,
      },
    };
  },

  createQuiz(
    session: AuthSession,
    course: CourseDetail | undefined,
    payload: {
      title: string;
      description: string;
      timeLimitMinutes: number;
      passingScore: number;
      maxAttempts: number;
      questions: Array<{
        prompt: string;
        options: string[];
        correctIndex: number;
        explanation?: string;
      }>;
    }
  ): ServiceResult<QuizDefinition> {
    if (!this.canManageForumsAndQuizzes(session)) {
      return {
        ok: false,
        error: 'Solo Docentes y Administradores pueden crear cuestionarios.',
      };
    }

    if (!course) {
      return {
        ok: false,
        error: 'Debes seleccionar una asignatura válida para el cuestionario.',
      };
    }

    const titleCheck = sanitizationService.validateForumText(payload.title, {
      fieldName: 'Título del cuestionario',
      minLength: 5,
      maxLength: 140,
    });
    if (!titleCheck.valid) {
      return { ok: false, error: titleCheck.error };
    }

    const descCheck = sanitizationService.validateForumText(payload.description, {
      fieldName: 'Descripción del cuestionario',
      minLength: 8,
      maxLength: 500,
    });
    if (!descCheck.valid) {
      return { ok: false, error: descCheck.error };
    }

    if (
      !Number.isFinite(payload.timeLimitMinutes) ||
      payload.timeLimitMinutes < 3 ||
      payload.timeLimitMinutes > 120
    ) {
      return {
        ok: false,
        error: 'El tiempo límite debe estar entre 3 y 120 minutos.',
      };
    }

    if (
      !Number.isFinite(payload.passingScore) ||
      payload.passingScore < 1.0 ||
      payload.passingScore > 5.0
    ) {
      return {
        ok: false,
        error: 'La nota mínima aprobatoria debe estar entre 1.0 y 5.0.',
      };
    }

    if (
      !Number.isFinite(payload.maxAttempts) ||
      payload.maxAttempts < 1 ||
      payload.maxAttempts > 10
    ) {
      return {
        ok: false,
        error: 'El número de intentos permitidos debe estar entre 1 y 10.',
      };
    }

    if (!payload.questions || payload.questions.length === 0) {
      return {
        ok: false,
        error: 'Agrega al menos 1 pregunta válida al cuestionario.',
      };
    }

    const sanitizedQuestions: QuizQuestion[] = [];
    for (let i = 0; i < payload.questions.length; i++) {
      const q = payload.questions[i];
      const promptCheck = sanitizationService.validateForumText(q.prompt, {
        fieldName: `Pregunta ${i + 1}`,
        minLength: 5,
        maxLength: 350,
      });
      if (!promptCheck.valid) {
        return { ok: false, error: promptCheck.error };
      }

      const cleanOptions: string[] = [];
      for (let j = 0; j < q.options.length; j++) {
        const optText = q.options[j]?.trim() ?? '';
        if (!optText) continue;
        const optCheck = sanitizationService.validateForumText(optText, {
          fieldName: `Opción ${j + 1} de la pregunta ${i + 1}`,
          minLength: 1,
          maxLength: 200,
        });
        if (!optCheck.valid) {
          return { ok: false, error: optCheck.error };
        }
        cleanOptions.push(optCheck.sanitized);
      }

      if (cleanOptions.length < 2) {
        return {
          ok: false,
          error: `La pregunta ${i + 1} debe tener al menos 2 opciones válidas.`,
        };
      }

      const boundedCorrectIndex =
        q.correctIndex >= 0 && q.correctIndex < cleanOptions.length ? q.correctIndex : 0;

      const explCheck = sanitizationService.validateOptionalSafeText(
        q.explanation ?? '',
        `Retroalimentación de la pregunta ${i + 1}`,
        300
      );
      if (!explCheck.valid) {
        return { ok: false, error: explCheck.error };
      }

      sanitizedQuestions.push({
        id: `q-${Date.now()}-${i}-${createSecureSuffix()}`,
        prompt: promptCheck.sanitized,
        options: cleanOptions,
        correctIndex: boundedCorrectIndex,
        explanation: explCheck.sanitized || undefined,
      });
    }

    return {
      ok: true,
      data: {
        id: `qz-${Date.now()}-${createSecureSuffix()}`,
        courseId: course.id,
        courseCode: course.code,
        courseTitle: course.title,
        title: titleCheck.sanitized,
        description: descCheck.sanitized,
        timeLimitMinutes: Math.round(payload.timeLimitMinutes),
        passingScore: Number(payload.passingScore.toFixed(1)),
        maxAttempts: Math.round(payload.maxAttempts),
        status: 'Activo',
        createdById: session.user.id,
        createdByName: session.user.fullName,
        createdAtLabel: 'Publicado ahora',
        questions: sanitizedQuestions,
      },
    };
  },

  evaluateQuizAttempt(
    session: AuthSession,
    quiz: QuizDefinition,
    existingAttempts: QuizAttempt[],
    selectedByQuestionId: Record<string, number>,
    elapsedSeconds: number
  ): ServiceResult<QuizAttempt> {
    if (!this.canSubmitQuizAttempt(session)) {
      return {
        ok: false,
        error: 'Solo los Estudiantes autenticados pueden enviar intentos de cuestionario.',
      };
    }

    if (quiz.status !== 'Activo') {
      return {
        ok: false,
        error: 'Este cuestionario se encuentra cerrado y ya no admite respuestas.',
      };
    }

    const priorStudentAttempts = existingAttempts.filter(
      (a) => a.quizId === quiz.id && a.studentId === session.user.id
    );
    if (priorStudentAttempts.length >= quiz.maxAttempts) {
      return {
        ok: false,
        error: `Ya completaste el máximo de ${quiz.maxAttempts} intento(s) permitidos.`,
      };
    }

    const answers: QuizAttemptAnswer[] = [];
    let correctCount = 0;

    for (const q of quiz.questions) {
      const selected = selectedByQuestionId[q.id];
      if (selected === undefined || selected < 0 || selected >= q.options.length) {
        return {
          ok: false,
          error: 'Debes responder todas las preguntas antes de enviar el cuestionario.',
        };
      }
      const isCorrect = selected === q.correctIndex;
      if (isCorrect) correctCount += 1;
      answers.push({
        questionId: q.id,
        selectedIndex: selected,
        isCorrect,
      });
    }

    const totalQuestions = Math.max(quiz.questions.length, 1);
    const percentage = Math.round((correctCount / totalQuestions) * 100);
    const score = Number(((correctCount / totalQuestions) * 5.0).toFixed(1));
    const passed = score >= quiz.passingScore;

    return {
      ok: true,
      data: {
        id: `qa-${Date.now()}-${createSecureSuffix()}`,
        quizId: quiz.id,
        courseId: quiz.courseId,
        studentId: session.user.id,
        studentName: session.user.fullName,
        studentCode: session.user.institutionalCode,
        score,
        percentage,
        correctCount,
        totalQuestions,
        passed,
        elapsedSeconds: Math.max(1, Math.round(elapsedSeconds)),
        submittedAtLabel: 'Enviado hace un momento',
        answers,
      },
    };
  },
};
