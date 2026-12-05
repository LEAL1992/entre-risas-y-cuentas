import { useEffect, useMemo, useState } from 'react';
import { LoginSelector } from './components/auth/LoginSelector';
import { AdminDashboard } from './components/dashboard/AdminDashboard';
import { StudentDashboard } from './components/dashboard/StudentDashboard';
import { TeacherDashboard } from './components/dashboard/TeacherDashboard';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { AccessDeniedView } from './components/security/AccessDeniedView';
import {
  INITIAL_AUDIT_LOG,
  INITIAL_INSTITUTIONAL_USERS,
  INITIAL_NOTIFICATIONS,
  TEACHER_GROUPS,
  TECHNICAL_PROGRAMS,
} from './data/mockClassroomData';
import { INITIAL_CATALOG_RESOURCES } from './data/mockCatalogResources';
import {
  INITIAL_FORUM_THREADS,
  INITIAL_QUIZZES,
  INITIAL_QUIZ_ATTEMPTS,
  INITIAL_TEACHER_EVALUATIONS,
} from './data/mockForumsQuizzesAndEvaluations';
import { INITIAL_GRADEBOOK_RECORDS } from './data/mockGradebook';
import {
  INITIAL_INTERACTIVE_MODULES,
  INITIAL_INTERACTIVE_PROGRESS,
} from './data/mockInteractiveCourses';
import { INITIAL_LIVE_CLASSES } from './data/mockLiveClasses';
import { INITIAL_PLATFORM_RATINGS } from './data/mockPlatformRatings';
import {
  INITIAL_TEACHER_REINFORCEMENTS,
  INITIAL_TUTORING_REQUESTS,
} from './data/mockReinforcements';
import {
  INITIAL_FOUNDATION_ANNOUNCEMENTS,
  INITIAL_STUDENT_COURSES,
  STUDENT_ATTENDANCE_SUMMARY,
} from './data/mockStudentCourses';
import {
  INITIAL_TASKS,
  INITIAL_TASK_SUBMISSIONS,
} from './data/mockTasksAndSubmissions';
import { ROLE_DEFINITIONS } from './data/mockUsers';
import {
  MAX_TEST_USERS_LIMIT,
  accountSecurityService,
} from './services/accountSecurityService';
import { authService } from './services/authService';
import { classroomService } from './services/classroomService';
import { coursesManagementService } from './services/coursesManagementService';
import { forumsQuizzesService } from './services/forumsQuizzesService';
import { gradesService } from './services/gradesService';
import { interactiveCoursesService } from './services/interactiveCoursesService';
import { liveClassesService } from './services/liveClassesService';
import { platformRatingService } from './services/platformRatingService';
import { reinforcementsService } from './services/reinforcementsService';
import { resourcesCatalogService } from './services/resourcesCatalogService';
import { teacherEvaluationService } from './services/teacherEvaluationService';
import { AuthSession, UserRole } from './types/auth';
import {
  AcademicReinforcement,
  CatalogResource,
  CourseAttendanceSummary,
  CourseDetail,
  CourseForumPost,
  CourseForumReply,
  ForumThread,
  ForumThreadReply,
  FoundationAnnouncement,
  GradeRecord,
  InstitutionalUserRecord,
  InteractiveCourseModule,
  InteractiveLessonProgress,
  LiveClassSession,
  LiveClassStatus,
  NotificationItem,
  PlatformReviewRecord,
  QuizAttempt,
  QuizDefinition,
  RbacAuditEntry,
  ReinforcementStatus,
  StudentTaskSubmission,
  TaskAssignment,
  TeacherEvaluationRecord,
  TutoringRequest,
} from './types/classroom';

export default function App() {
  const [institutionalUsers, setInstitutionalUsers] = useState<InstitutionalUserRecord[]>(
    () =>
      accountSecurityService.loadStoredInstitutionalUsers(
        INITIAL_INSTITUTIONAL_USERS
      )
  );
  const [session, setSession] = useState<AuthSession | null>(() => {
    const users = accountSecurityService.loadStoredInstitutionalUsers(
      INITIAL_INSTITUTIONAL_USERS
    );
    return authService.restoreSession(users);
  });
  const [activeRouteId, setActiveRouteId] = useState<string>(() => {
    const users = accountSecurityService.loadStoredInstitutionalUsers(
      INITIAL_INSTITUTIONAL_USERS
    );
    const restored = authService.restoreSession(users);
    return restored ? authService.getDefaultRouteId(restored.user.role) : '';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Estado interactivo de la Zona de Estudiantes
  const [studentCourses, setStudentCourses] = useState<CourseDetail[]>(
    INITIAL_STUDENT_COURSES
  );
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [announcements, setAnnouncements] = useState<FoundationAnnouncement[]>(
    INITIAL_FOUNDATION_ANNOUNCEMENTS
  );

  // Estado bidireccional sincronizado de Tareas, Entregas y Sábana de Notas
  const [tasks, setTasks] = useState<TaskAssignment[]>(INITIAL_TASKS);
  const [taskSubmissions, setTaskSubmissions] = useState<StudentTaskSubmission[]>(
    INITIAL_TASK_SUBMISSIONS
  );
  const [gradeRecords, setGradeRecords] = useState<GradeRecord[]>(
    INITIAL_GRADEBOOK_RECORDS
  );
  const [liveClasses, setLiveClasses] = useState<LiveClassSession[]>(INITIAL_LIVE_CLASSES);
  const [attendanceRecords, setAttendanceRecords] = useState<CourseAttendanceSummary[]>(
    STUDENT_ATTENDANCE_SUMMARY
  );

  // Estado interactivo general del aula virtual
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS
  );
  const [catalogResources, setCatalogResources] = useState<CatalogResource[]>(
    INITIAL_CATALOG_RESOURCES
  );
  const [interactiveModules] = useState<InteractiveCourseModule[]>(
    INITIAL_INTERACTIVE_MODULES
  );
  const [interactiveProgressByStudent, setInteractiveProgressByStudent] = useState<
    Record<string, InteractiveLessonProgress>
  >(INITIAL_INTERACTIVE_PROGRESS);
  const [storedReinforcements, setStoredReinforcements] = useState<
    AcademicReinforcement[]
  >(INITIAL_TEACHER_REINFORCEMENTS);
  const [autoReinforcementStatusOverrides, setAutoReinforcementStatusOverrides] =
    useState<Record<string, ReinforcementStatus>>({});
  const [tutoringRequests, setTutoringRequests] = useState<TutoringRequest[]>(
    INITIAL_TUTORING_REQUESTS
  );
  const [forumThreads, setForumThreads] = useState<ForumThread[]>(() =>
    forumsQuizzesService.loadForumThreads(INITIAL_FORUM_THREADS)
  );
  const [quizzes, setQuizzes] = useState<QuizDefinition[]>(() =>
    forumsQuizzesService.loadQuizzes(INITIAL_QUIZZES)
  );
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>(() =>
    forumsQuizzesService.loadQuizAttempts(INITIAL_QUIZ_ATTEMPTS)
  );
  const [teacherEvaluations, setTeacherEvaluations] = useState<TeacherEvaluationRecord[]>(
    () => teacherEvaluationService.loadEvaluations(INITIAL_TEACHER_EVALUATIONS)
  );
  const [platformRatings, setPlatformRatings] = useState<PlatformReviewRecord[]>(() =>
    platformRatingService.loadRatings(INITIAL_PLATFORM_RATINGS)
  );
  const [auditLog, setAuditLog] = useState<RbacAuditEntry[]>(INITIAL_AUDIT_LOG);
  const [switchNotice, setSwitchNotice] = useState<string | null>(null);
  const [loginForcedNotice, setLoginForcedNotice] = useState<string | null>(null);

  useEffect(() => {
    accountSecurityService.saveInstitutionalUsers(institutionalUsers);
  }, [institutionalUsers]);

  useEffect(() => {
    forumsQuizzesService.saveForumThreads(forumThreads);
  }, [forumThreads]);

  useEffect(() => {
    forumsQuizzesService.saveQuizzes(quizzes);
  }, [quizzes]);

  useEffect(() => {
    forumsQuizzesService.saveQuizAttempts(quizAttempts);
  }, [quizAttempts]);

  useEffect(() => {
    teacherEvaluationService.saveEvaluations(teacherEvaluations);
  }, [teacherEvaluations]);

  useEffect(() => {
    platformRatingService.saveRatings(platformRatings);
  }, [platformRatings]);

  useEffect(() => {
    if (!session) return;
    const activeRecord = institutionalUsers.find((u) => u.id === session.user.id);
    if (activeRecord && activeRecord.status !== 'Activo') {
      authService.logout();
      setSession(null);
      setActiveRouteId('');
      setLoginForcedNotice(
        activeRecord.blockedReason
          ? `Tu cuenta fue bloqueada por Administración (${activeRecord.blockedReason}).`
          : 'Tu cuenta fue bloqueada por Administración.'
      );
    }
  }, [institutionalUsers, session]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchQuery('');
    setSelectedCourseId(null);
  }, [session?.user.role, session?.user.id]);

  const appendAuditEntry = (
    currentSession: AuthSession,
    routeId: string,
    outcome: 'Permitido' | 'Bloqueado',
    detail: string
  ) => {
    const routeMeta = authService.getRouteById(routeId);
    const now = new Date();
    const timeStr = now.toTimeString().slice(0, 8);

    const entry: RbacAuditEntry = {
      id: `aud-${Date.now()}`,
      timestamp: timeStr,
      actorName: currentSession.user.fullName,
      actorRole: currentSession.user.role,
      attemptedRoute: routeMeta?.path ?? `/${routeId}`,
      outcome,
      detail,
    };
    setAuditLog((prev) => [entry, ...prev.slice(0, 14)]);
  };

  const pushStudentGradeNotification = (
    title: string,
    description: string,
    actionRouteId: string
  ) => {
    const randBytes = new Uint8Array(4);
    globalThis.crypto?.getRandomValues?.(randBytes);
    const suffix = Array.from(randBytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const newNotif: NotificationItem = {
      id: `notif-grade-${Date.now()}-${suffix}`,
      targetRoles: [UserRole.ESTUDIANTE],
      title,
      description,
      timestamp: 'Justo ahora',
      severity: 'info',
      read: false,
      actionRouteId,
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const handleAuthenticated = (newSession: AuthSession) => {
    const defaultRoute = authService.getDefaultRouteId(newSession.user.role);
    const accessLabel = new Date().toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setInstitutionalUsers((prev) => {
      const next = prev.map((u) =>
        u.id === newSession.user.id
          ? { ...u, lastAccess: `Activo hoy (${accessLabel})` }
          : u
      );
      accountSecurityService.saveInstitutionalUsers(next);
      return next;
    });
    setSession(newSession);
    setActiveRouteId(defaultRoute);
    setSelectedCourseId(null);
    setSwitchNotice(null);
    setLoginForcedNotice(null);
    appendAuditEntry(
      newSession,
      defaultRoute,
      'Permitido',
      'Inicio de sesión verificado con el directorio institucional.'
    );
  };

  const handleSwitchDirectoryUser = (targetUser: InstitutionalUserRecord) => {
    const res = accountSecurityService.authenticateDirectoryUserInMockMode(targetUser);
    if (!res.ok) {
      setSwitchNotice(res.error);
      return;
    }
    handleAuthenticated(res.session);
  };

  const handleLogout = () => {
    authService.logout();
    setSession(null);
    setActiveRouteId('');
    setSelectedCourseId(null);
    setMobileMenuOpen(false);
    setSearchQuery('');
    setSwitchNotice(null);
    setLoginForcedNotice(null);
  };

  const handleNavigate = (targetRouteId: string) => {
    if (!session) return;
    const guard = authService.canAccessRoute(session, targetRouteId);
    setActiveRouteId(targetRouteId);
    setSearchQuery('');
    setSwitchNotice(null);

    if (targetRouteId !== 'est-modulos') {
      setSelectedCourseId(null);
    }

    if (!guard.allowed) {
      appendAuditEntry(
        session,
        targetRouteId,
        'Bloqueado',
        guard.reason ?? 'Ruta bloqueada por falta de permiso de rol.'
      );
    }
  };

  const roleNotifications = useMemo(() => {
    if (!session) return [];
    return classroomService.getNotificationsForSession(session, notifications);
  }, [session, notifications]);

  const handleMarkNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleMarkAllNotificationsRead = () => {
    if (!session) return;
    setNotifications((prev) =>
      prev.map((n) =>
        n.targetRoles.includes(session.user.role) ? { ...n, read: true } : n
      )
    );
  };

  const handleCreateTask = (
    newTask: TaskAssignment,
    initialSubmissions: StudentTaskSubmission[]
  ) => {
    if (!session || !authService.hasPermission(session, 'teacher:grade_submissions')) {
      return;
    }
    const submissionsToAdd =
      initialSubmissions.length > 0
        ? initialSubmissions
        : institutionalUsers
            .filter(
              (u) =>
                u.role === UserRole.ESTUDIANTE &&
                u.status === 'Activo' &&
                (u.assignedCourseIds.length === 0 ||
                  u.assignedCourseIds.includes(newTask.courseId))
            )
            .map<StudentTaskSubmission>((student) => ({
              id: `sub-${newTask.id}-${student.id}`,
              taskId: newTask.id,
              studentId: student.id,
              studentName: student.fullName,
              studentCode: student.code,
              status: 'Pendiente',
            }));

    setTasks((prev) => [newTask, ...prev]);
    if (submissionsToAdd.length > 0) {
      setTaskSubmissions((prev) => [...submissionsToAdd, ...prev]);
    }
  };

  const handleToggleLateSubmission = (taskId: string) => {
    if (!session || !authService.hasPermission(session, 'teacher:grade_submissions')) {
      return;
    }
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, allowLateSubmission: !t.allowLateSubmission } : t
      )
    );
  };

  /**
   * Actualiza entrega calificada y sincroniza automáticamente el Corte 2
   * en la Sábana de Notas + envía notificación automática al estudiante.
   */
  const handleUpdateSubmission = (updatedSubmission: StudentTaskSubmission) => {
    if (!session) return;

    const isGradingAction = updatedSubmission.status === 'Calificado';
    if (isGradingAction) {
      if (
        session.user.role !== UserRole.DOCENTE ||
        !authService.hasPermission(session, 'teacher:grade_submissions')
      ) {
        appendAuditEntry(
          session,
          'doc-evaluacion',
          'Bloqueado',
          'Intento no autorizado de calificar una entrega académica.'
        );
        return;
      }
    } else {
      if (
        session.user.role !== UserRole.ESTUDIANTE ||
        !authService.hasPermission(session, 'student:submit_assignments') ||
        updatedSubmission.studentId !== session.user.id
      ) {
        appendAuditEntry(
          session,
          'est-entregas',
          'Bloqueado',
          'Intento no autorizado de modificar la entrega de otro estudiante.'
        );
        return;
      }
    }

    const sanitizedSubmission: StudentTaskSubmission = isGradingAction
      ? updatedSubmission
      : {
          ...updatedSubmission,
          status: 'Entregado',
          score: undefined,
          teacherFeedback: undefined,
          gradedAtLabel: undefined,
        };

    const nextSubmissions = taskSubmissions.some((s) => s.id === sanitizedSubmission.id)
      ? taskSubmissions.map((s) =>
          s.id === sanitizedSubmission.id ? sanitizedSubmission : s
        )
      : [sanitizedSubmission, ...taskSubmissions];

    setTaskSubmissions(nextSubmissions);

    if (
      isGradingAction &&
      sanitizedSubmission.status === 'Calificado' &&
      typeof sanitizedSubmission.score === 'number'
    ) {
      const task = tasks.find((t) => t.id === sanitizedSubmission.taskId);
      if (task) {
        // Escalar nota a base 5.0 si el docente configuró un puntaje distinto de 5.0
        const normalizedScore =
          task.maxScore > 0
            ? Math.min(5.0, Math.max(0.0, (sanitizedSubmission.score / task.maxScore) * 5.0))
            : sanitizedSubmission.score;

        const roundedCorte2 = Number(normalizedScore.toFixed(1));

        setGradeRecords((prev) =>
          prev.map((rec) => {
            if (
              rec.period === '2026-II' &&
              rec.courseCode === task.courseCode &&
              rec.studentId === sanitizedSubmission.studentId
            ) {
              const average = gradesService.calculateWeightedAverage(
                rec.corte1,
                roundedCorte2,
                rec.proyectoFinal
              );
              const status = gradesService.resolveAcademicStatus(average);
              return {
                ...rec,
                corte2: roundedCorte2,
                average,
                status,
                updatedAtLabel: 'Sincronizada desde entrega',
                publishedByTeacher: true,
              };
            }
            return rec;
          })
        );

        pushStudentGradeNotification(
          `Nueva nota publicada en ${task.courseCode}: ${sanitizedSubmission.score.toFixed(
            1
          )} / ${task.maxScore.toFixed(1)}`,
          `${task.createdBy} evaluó "${task.title}" y actualizó tu registro académico.`,
          'est-calificaciones'
        );
      }
    }
  };

  const handlePublishGradeRecord = (updatedRecord: GradeRecord) => {
    if (!session || !authService.hasPermission(session, 'teacher:grade_submissions')) {
      return;
    }

    setGradeRecords((prev) =>
      prev.map((rec) => (rec.id === updatedRecord.id ? updatedRecord : rec))
    );

    pushStudentGradeNotification(
      `Nota actualizada en ${updatedRecord.courseTitle} (${updatedRecord.period})`,
      `${session.user.fullName} publicó tu promedio acumulado: ${updatedRecord.average.toFixed(
        2
      )} / 5.0 (${updatedRecord.status}).`,
      'est-calificaciones'
    );
  };

  const handleToggleUnitCompleted = (courseId: string, unitId: string) => {
    if (!session || !authService.hasPermission(session, 'student:view_courses')) {
      return;
    }
    setStudentCourses((prev) =>
      prev.map((course) => {
        if (course.id !== courseId) return course;
        const updatedUnits = course.units.map((u) =>
          u.id === unitId ? { ...u, completed: !u.completed } : u
        );
        const completedCount = updatedUnits.filter((u) => u.completed).length;
        const progressPercent = Math.round(
          (completedCount / Math.max(updatedUnits.length, 1)) * 100
        );
        return {
          ...course,
          units: updatedUnits,
          progressPercent,
          status:
            progressPercent === 100
              ? 'Completado'
              : course.status === 'Completado'
                ? 'En curso'
                : course.status,
        };
      })
    );
  };

  const handleAddForumPost = (courseId: string, post: CourseForumPost) => {
    if (!session || !authService.hasPermission(session, 'student:view_courses')) {
      return;
    }
    setStudentCourses((prev) =>
      prev.map((course) =>
        course.id === courseId
          ? { ...course, forumPosts: [post, ...course.forumPosts] }
          : course
      )
    );
  };

  const handleAddForumReply = (
    courseId: string,
    postId: string,
    reply: CourseForumReply
  ) => {
    if (!session || !authService.hasPermission(session, 'student:view_courses')) {
      return;
    }
    setStudentCourses((prev) =>
      prev.map((course) =>
        course.id !== courseId
          ? course
          : {
              ...course,
              forumPosts: course.forumPosts.map((p) =>
                p.id === postId ? { ...p, replies: [...p.replies, reply] } : p
              ),
            }
      )
    );
  };

  const handleAcknowledgeAnnouncement = (announcementId: string) => {
    if (!session || !authService.hasPermission(session, 'student:view_courses')) {
      return;
    }
    setAnnouncements((prev) =>
      prev.map((ann) =>
        ann.id === announcementId ? { ...ann, acknowledged: true } : ann
      )
    );
  };

  const handleSaveCatalogResource = (resource: CatalogResource, isEdit: boolean) => {
    if (!session || !resourcesCatalogService.canManageResources(session)) {
      return;
    }
    setCatalogResources((prev) =>
      isEdit
        ? prev.map((r) => (r.id === resource.id ? resource : r))
        : [resource, ...prev]
    );
  };

  const handleToggleFavoriteResource = (resourceId: string) => {
    if (!session) return;
    setCatalogResources((prev) =>
      prev.map((r) =>
        r.id === resourceId
          ? resourcesCatalogService.toggleFavorite(r, session.user.id)
          : r
      )
    );
  };

  const handleIncrementResourceDownload = (resourceId: string) => {
    if (!session) return;
    setCatalogResources((prev) =>
      prev.map((r) =>
        r.id === resourceId ? { ...r, downloadsCount: r.downloadsCount + 1 } : r
      )
    );
  };

  const handleToggleInteractiveStep = (
    stepId: string,
    module: InteractiveCourseModule
  ) => {
    if (
      !session ||
      !authService.hasPermission(session, 'student:access_interactive_courses')
    ) {
      return;
    }
    const studentId = session.user.id;
    const current =
      interactiveProgressByStudent[studentId] ??
      interactiveCoursesService.getEmptyProgress(studentId);
    const exists = current.completedStepIds.includes(stepId);
    const nextProgress: InteractiveLessonProgress = {
      ...current,
      completedStepIds: exists
        ? current.completedStepIds.filter((id) => id !== stepId)
        : [...current.completedStepIds, stepId],
    };

    setInteractiveProgressByStudent((prev) => ({
      ...prev,
      [studentId]: nextProgress,
    }));

    setStudentCourses((prevCourses) =>
      interactiveCoursesService.syncCoursesWithInteractiveProgress(
        prevCourses,
        interactiveModules,
        nextProgress
      )
    );

    if (!exists) {
      const targetCourse = studentCourses.find((c) => c.id === module.courseId);
      if (targetCourse) {
        pushStudentGradeNotification(
          `Avance sincronizado en ${targetCourse.code}`,
          `Completaste una lección interactiva de "${module.title}" y tu progreso del curso se actualizó.`,
          'est-modulos'
        );
      }
    }
  };

  const handleToggleScenarioStep = (scenarioStepId: string) => {
    if (
      !session ||
      !authService.hasPermission(session, 'student:access_interactive_courses')
    ) {
      return;
    }
    const studentId = session.user.id;
    const current =
      interactiveProgressByStudent[studentId] ??
      interactiveCoursesService.getEmptyProgress(studentId);
    const exists = current.completedScenarioStepIds.includes(scenarioStepId);
    const nextProgress: InteractiveLessonProgress = {
      ...current,
      completedScenarioStepIds: exists
        ? current.completedScenarioStepIds.filter((id) => id !== scenarioStepId)
        : [...current.completedScenarioStepIds, scenarioStepId],
    };
    setInteractiveProgressByStudent((prev) => ({
      ...prev,
      [studentId]: nextProgress,
    }));
  };

  const handleAnswerInteractiveQuiz = (
    questionId: string,
    selectedIndex: number,
    isCorrect: boolean
  ) => {
    if (
      !session ||
      !authService.hasPermission(session, 'student:access_interactive_courses')
    ) {
      return;
    }
    const studentId = session.user.id;
    const current =
      interactiveProgressByStudent[studentId] ??
      interactiveCoursesService.getEmptyProgress(studentId);
    const nextProgress: InteractiveLessonProgress = {
      ...current,
      quizAnswers: {
        ...current.quizAnswers,
        [questionId]: { selectedIndex, isCorrect },
      },
    };
    setInteractiveProgressByStudent((prev) => ({
      ...prev,
      [studentId]: nextProgress,
    }));
  };

  const handleUpdateReinforcementStatus = (
    reinforcementId: string,
    nextStatus: ReinforcementStatus,
    isAutoDetected: boolean
  ) => {
    if (!session || !reinforcementsService.canStudentManageReinforcement(session)) {
      return;
    }
    const studentId = session.user.id;
    if (isAutoDetected) {
      setAutoReinforcementStatusOverrides((prev) => ({
        ...prev,
        [reinforcementId]: nextStatus,
      }));
    } else {
      setStoredReinforcements((prev) =>
        prev.map((r) =>
          r.id === reinforcementId
            ? {
                ...r,
                statusByStudentId: {
                  ...r.statusByStudentId,
                  [studentId]: nextStatus,
                },
              }
            : r
        )
      );
    }
  };

  const handleCreateTutoringRequest = (request: TutoringRequest) => {
    if (!session || !reinforcementsService.canStudentManageReinforcement(session)) {
      return;
    }
    setTutoringRequests((prev) => [request, ...prev]);

    const teacherNotif: NotificationItem = {
      id: `notif-tut-${Date.now()}`,
      targetRoles: [UserRole.DOCENTE],
      title: `Nueva solicitud de tutoría en ${request.courseCode}`,
      description: `${request.studentName}: "${request.subject}"`,
      timestamp: 'Justo ahora',
      severity: 'tech',
      read: false,
      actionRouteId: 'doc-refuerzos',
    };
    setNotifications((prev) => [teacherNotif, ...prev]);
  };

  const handleAssignReinforcement = (reinforcement: AcademicReinforcement) => {
    if (!session || !reinforcementsService.canTeacherManageReinforcement(session)) {
      return;
    }
    setStoredReinforcements((prev) => [reinforcement, ...prev]);

    pushStudentGradeNotification(
      `Nuevo refuerzo asignado en ${reinforcement.courseCode}`,
      `${session.user.fullName} te asignó: "${reinforcement.topic}".`,
      'est-refuerzos'
    );
  };

  const handleRespondTutoringRequest = (updatedRequest: TutoringRequest) => {
    if (!session || !reinforcementsService.canTeacherManageReinforcement(session)) {
      return;
    }
    setTutoringRequests((prev) =>
      prev.map((r) => (r.id === updatedRequest.id ? updatedRequest : r))
    );

    pushStudentGradeNotification(
      `Respuesta de tutoría en ${updatedRequest.courseCode}`,
      `${session.user.fullName} respondió tu solicitud "${updatedRequest.subject}".`,
      'est-refuerzos'
    );
  };

  const handleCreateInstitutionalUser = (newUser: InstitutionalUserRecord) => {
    if (!session || !accountSecurityService.isAdminAuthorized(session)) {
      return;
    }
    if (institutionalUsers.length >= MAX_TEST_USERS_LIMIT) {
      appendAuditEntry(
        session,
        'adm-usuarios',
        'Bloqueado',
        `Creación rechazada: cupo piloto máximo de ${MAX_TEST_USERS_LIMIT} usuarios alcanzado.`
      );
      return;
    }
    setInstitutionalUsers((prev) => {
      const next = [newUser, ...prev];
      accountSecurityService.saveInstitutionalUsers(next);
      return next;
    });
    appendAuditEntry(
      session,
      'adm-usuarios',
      'Permitido',
      `Nueva cuenta creada para ${newUser.code} (${ROLE_DEFINITIONS[newUser.role].label}) con clave temporal.`
    );
  };

  const handleUpdateInstitutionalUser = (
    updatedUser: InstitutionalUserRecord,
    auditNote: string
  ) => {
    if (!session || !accountSecurityService.isAdminAuthorized(session)) {
      return;
    }
    setInstitutionalUsers((prev) => {
      const next = prev.map((u) => (u.id === updatedUser.id ? updatedUser : u));
      accountSecurityService.saveInstitutionalUsers(next);
      return next;
    });
    appendAuditEntry(session, 'adm-usuarios', 'Permitido', auditNote);
  };

  const handleOwnPasswordChanged = (updatedUser: InstitutionalUserRecord) => {
    if (!session || updatedUser.id !== session.user.id) {
      return;
    }
    setInstitutionalUsers((prev) => {
      const next = prev.map((u) => (u.id === updatedUser.id ? updatedUser : u));
      accountSecurityService.saveInstitutionalUsers(next);
      return next;
    });
    appendAuditEntry(
      session,
      session.user.role === UserRole.DOCENTE ? 'doc-perfil' : 'est-perfil',
      'Permitido',
      'Contraseña propia actualizada mediante verificación criptográfica SHA-256.'
    );
  };

  const handleCreateCourse = (
    newCourse: CourseDetail,
    options: { enrollActiveStudents: boolean; initGradebook: boolean }
  ) => {
    if (!session || !coursesManagementService.canCreateCourses(session)) {
      return;
    }

    setStudentCourses((prev) => [newCourse, ...prev]);
    setAttendanceRecords((prev) => [
      ...prev,
      coursesManagementService.buildInitialAttendanceSummary(newCourse),
    ]);

    const activeStudents = options.enrollActiveStudents
      ? institutionalUsers.filter(
          (u) => u.role === UserRole.ESTUDIANTE && u.status === 'Activo'
        )
      : [];

    setInstitutionalUsers((prev) =>
      prev.map((u) => {
        const shouldAssignTeacher = u.id === newCourse.instructorId;
        const shouldEnrollStudent =
          options.enrollActiveStudents &&
          u.role === UserRole.ESTUDIANTE &&
          u.status === 'Activo';
        if (!shouldAssignTeacher && !shouldEnrollStudent) return u;
        if (u.assignedCourseIds.includes(newCourse.id)) return u;
        return {
          ...u,
          assignedCourseIds: [...u.assignedCourseIds, newCourse.id],
        };
      })
    );

    if (options.initGradebook && activeStudents.length > 0) {
      const initialGrades = coursesManagementService.buildInitialGradeRecords(
        newCourse,
        activeStudents
      );
      setGradeRecords((prev) => [...prev, ...initialGrades]);
    }

    pushStudentGradeNotification(
      `Nueva materia habilitada: ${newCourse.code} · ${newCourse.title}`,
      `${newCourse.instructor} publicó el temario (${newCourse.units.length} semana(s)) en horario ${newCourse.schedule}.`,
      'est-modulos'
    );

    appendAuditEntry(
      session,
      session.user.role === UserRole.ADMINISTRADOR ? 'adm-materias' : 'doc-grupos',
      'Permitido',
      `Materia ${newCourse.code} ("${newCourse.title}") creada y sincronizada.`
    );
  };

  const handleUpdateCourse = (updatedCourse: CourseDetail) => {
    if (!session) return;
    const existing = studentCourses.find((c) => c.id === updatedCourse.id);
    if (!existing || !coursesManagementService.canEditCourse(session, existing)) {
      appendAuditEntry(
        session,
        session.user.role === UserRole.ADMINISTRADOR ? 'adm-materias' : 'doc-grupos',
        'Bloqueado',
        `Intento no autorizado de editar la materia ${updatedCourse.code}.`
      );
      return;
    }

    setStudentCourses((prev) =>
      prev.map((c) => (c.id === updatedCourse.id ? updatedCourse : c))
    );

    setAttendanceRecords((prev) =>
      prev.map((rec) =>
        rec.courseId === updatedCourse.id
          ? {
              ...rec,
              courseCode: updatedCourse.code,
              courseTitle: updatedCourse.title,
            }
          : rec
      )
    );

    setGradeRecords((prev) =>
      prev.map((rec) =>
        rec.courseId === updatedCourse.id && rec.period === '2026-II'
          ? {
              ...rec,
              courseCode: updatedCourse.code,
              courseTitle: updatedCourse.title,
              credits: updatedCourse.credits,
              instructorName: updatedCourse.instructor,
            }
          : rec
      )
    );

    setTasks((prev) =>
      prev.map((t) =>
        t.courseId === updatedCourse.id
          ? {
              ...t,
              courseCode: updatedCourse.code,
              courseTitle: updatedCourse.title,
            }
          : t
      )
    );

    setLiveClasses((prev) =>
      prev.map((s) =>
        s.courseId === updatedCourse.id
          ? {
              ...s,
              courseCode: updatedCourse.code,
              courseTitle: updatedCourse.title,
              instructorId: updatedCourse.instructorId,
              instructorName: updatedCourse.instructor,
            }
          : s
      )
    );

    setCatalogResources((prev) =>
      prev.map((r) =>
        r.courseId === updatedCourse.id
          ? {
              ...r,
              courseCode: updatedCourse.code,
              courseTitle: updatedCourse.title,
            }
          : r
      )
    );

    if (existing.instructorId !== updatedCourse.instructorId) {
      setInstitutionalUsers((prev) =>
        prev.map((u) => {
          if (u.id === updatedCourse.instructorId) {
            return u.assignedCourseIds.includes(updatedCourse.id)
              ? u
              : {
                  ...u,
                  assignedCourseIds: [...u.assignedCourseIds, updatedCourse.id],
                };
          }
          if (u.id === existing.instructorId) {
            return {
              ...u,
              assignedCourseIds: u.assignedCourseIds.filter(
                (id) => id !== updatedCourse.id
              ),
            };
          }
          return u;
        })
      );
    }

    appendAuditEntry(
      session,
      session.user.role === UserRole.ADMINISTRADOR ? 'adm-materias' : 'doc-grupos',
      'Permitido',
      `Materia ${updatedCourse.code} ("${updatedCourse.title}") actualizada.`
    );
  };

  const handleDeleteCourse = (courseId: string) => {
    if (!session) return;
    const existing = studentCourses.find((c) => c.id === courseId);
    if (!existing || !coursesManagementService.canDeleteCourse(session, existing)) {
      appendAuditEntry(
        session,
        session.user.role === UserRole.ADMINISTRADOR ? 'adm-materias' : 'doc-grupos',
        'Bloqueado',
        `Intento no autorizado de eliminar la materia ${courseId}.`
      );
      return;
    }

    setStudentCourses((prev) => prev.filter((c) => c.id !== courseId));
    setAttendanceRecords((prev) => prev.filter((rec) => rec.courseId !== courseId));
    setGradeRecords((prev) =>
      prev.filter((rec) => !(rec.courseId === courseId && !rec.publishedByTeacher))
    );
    setInstitutionalUsers((prev) =>
      prev.map((u) => ({
        ...u,
        assignedCourseIds: u.assignedCourseIds.filter((id) => id !== courseId),
      }))
    );

    if (selectedCourseId === courseId) {
      setSelectedCourseId(null);
    }

    appendAuditEntry(
      session,
      session.user.role === UserRole.ADMINISTRADOR ? 'adm-materias' : 'doc-grupos',
      'Permitido',
      `Materia ${existing.code} ("${existing.title}") eliminada del catálogo activo.`
    );
  };

  const handleSaveLiveSession = (saved: LiveClassSession, isEdit: boolean) => {
    if (!session) return;
    const targetCourse = studentCourses.find((c) => c.id === saved.courseId);
    if (!liveClassesService.canManageCourseLiveClasses(session, targetCourse)) {
      return;
    }

    setLiveClasses((prev) =>
      isEdit ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev]
    );

    if (!isEdit) {
      pushStudentGradeNotification(
        `Nueva clase en vivo programada en ${saved.courseCode}`,
        `${saved.instructorName} programó "${saved.title}" (${saved.platform}).`,
        'est-clases-vivo'
      );
    }
  };

  const handleUpdateLiveStatus = (sessionId: string, nextStatus: LiveClassStatus) => {
    if (!session) return;
    const target = liveClasses.find((s) => s.id === sessionId);
    if (!target) return;
    const targetCourse = studentCourses.find((c) => c.id === target.courseId);
    const res = liveClassesService.updateSessionStatus(
      session,
      targetCourse,
      target,
      nextStatus
    );
    if (!res.ok) return;

    setLiveClasses((prev) =>
      prev.map((s) => (s.id === sessionId ? res.data : s))
    );

    if (nextStatus === 'En vivo ahora') {
      pushStudentGradeNotification(
        `Clase en vivo ahora: ${target.courseCode}`,
        `${target.instructorName} inició "${target.title}". Únete desde Clases en Vivo.`,
        'est-clases-vivo'
      );
    }
  };

  const handleAttachLiveRecording = (
    sessionId: string,
    recordingUrl: string,
    isTrusted: boolean
  ) => {
    if (!session) return;
    const target = liveClasses.find((s) => s.id === sessionId);
    if (!target) return;
    const targetCourse = studentCourses.find((c) => c.id === target.courseId);
    if (!liveClassesService.canManageCourseLiveClasses(session, targetCourse)) {
      return;
    }

    setLiveClasses((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              recordingUrl,
              isTrustedRecordingDomain: isTrusted,
            }
          : s
      )
    );
  };

  const handleDeleteLiveSession = (sessionId: string) => {
    if (!session) return;
    const target = liveClasses.find((s) => s.id === sessionId);
    if (!target) return;
    const targetCourse = studentCourses.find((c) => c.id === target.courseId);
    const res = liveClassesService.deleteSession(session, targetCourse, target);
    if (!res.ok) return;

    setLiveClasses((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleJoinLiveSession = (liveSession: LiveClassSession) => {
    if (!session || session.user.role !== UserRole.ESTUDIANTE) return;
    const { updatedSession, newlyRecorded } = liveClassesService.recordStudentJoin(
      session,
      liveSession
    );

    setLiveClasses((prev) =>
      prev.map((s) => (s.id === liveSession.id ? updatedSession : s))
    );

    if (newlyRecorded) {
      setAttendanceRecords((prev) =>
        prev.map((rec) => {
          if (rec.courseId !== liveSession.courseId) return rec;
          const nextAttended = rec.attendedSessions + 1;
          const nextTotal = rec.totalSessions + 1;
          const nextPercentage = Math.min(
            100,
            Math.round((nextAttended / Math.max(nextTotal, 1)) * 100)
          );
          return {
            ...rec,
            attendedSessions: nextAttended,
            totalSessions: nextTotal,
            percentage: nextPercentage,
            lastSessionDate: 'Hoy (En vivo)',
            lastSessionStatus: 'Presente',
          };
        })
      );
    }
  };

  const handleCreateForumThread = (thread: ForumThread) => {
    if (!session || !forumsQuizzesService.canParticipateInForums(session)) {
      return;
    }
    setForumThreads((prev) => [thread, ...prev]);
  };

  const handleAddZoneForumReply = (threadId: string, reply: ForumThreadReply) => {
    if (!session || !forumsQuizzesService.canParticipateInForums(session)) {
      return;
    }
    setForumThreads((prev) =>
      prev.map((t) =>
        t.id === threadId ? { ...t, replies: [...t.replies, reply] } : t
      )
    );
  };

  const handleToggleThreadPinned = (threadId: string) => {
    if (!session || !forumsQuizzesService.canManageForumsAndQuizzes(session)) {
      return;
    }
    setForumThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, pinned: !t.pinned } : t))
    );
  };

  const handleToggleThreadClosed = (threadId: string) => {
    if (!session || !forumsQuizzesService.canManageForumsAndQuizzes(session)) {
      return;
    }
    setForumThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, closed: !t.closed } : t))
    );
  };

  const handleCreateQuiz = (quiz: QuizDefinition) => {
    if (!session || !forumsQuizzesService.canManageForumsAndQuizzes(session)) {
      return;
    }
    setQuizzes((prev) => [quiz, ...prev]);
    pushStudentGradeNotification(
      `Nuevo cuestionario disponible en ${quiz.courseCode}`,
      `${quiz.createdByName} publicó "${quiz.title}" (${quiz.questions.length} preguntas).`,
      'est-foros-cuestionarios'
    );
  };

  const handleToggleQuizStatus = (quizId: string) => {
    if (!session || !forumsQuizzesService.canManageForumsAndQuizzes(session)) {
      return;
    }
    setQuizzes((prev) =>
      prev.map((q) =>
        q.id === quizId
          ? { ...q, status: q.status === 'Activo' ? 'Cerrado' : 'Activo' }
          : q
      )
    );
  };

  const handleSubmitQuizAttempt = (attempt: QuizAttempt) => {
    if (!session || !forumsQuizzesService.canSubmitQuizAttempt(session)) {
      return;
    }
    setQuizAttempts((prev) => [attempt, ...prev]);
  };

  const handleSubmitTeacherEvaluation = (record: TeacherEvaluationRecord) => {
    if (!session) return;
    if (!teacherEvaluationService.canStudentSubmitEvaluation(session)) {
      appendAuditEntry(
        session,
        'est-evaluacion-docente',
        'Bloqueado',
        'Intento no autorizado de enviar una evaluación docente.'
      );
      return;
    }

    setTeacherEvaluations((prev) => [record, ...prev]);

    // Notificación enviada directa y EXCLUSIVAMENTE al Administrador
    const adminExclusiveNotif: NotificationItem = {
      id: `notif-eval-adm-${Date.now()}`,
      targetRoles: [UserRole.ADMINISTRADOR],
      title: `Nueva evaluación docente recibida (${record.courseCode})`,
      description: `Valoración confidencial para ${record.teacherName}: ${record.overallScore.toFixed(
        2
      )}/5.0. Reporte exclusivo para Administración.`,
      timestamp: 'Justo ahora',
      severity: record.overallScore < 3.5 ? 'urgent' : 'info',
      read: false,
      actionRouteId: 'adm-evaluacion-docente',
    };
    setNotifications((prev) => [adminExclusiveNotif, ...prev]);

    appendAuditEntry(
      session,
      'est-evaluacion-docente',
      'Permitido',
      `Evaluación docente de ${record.courseCode} transmitida directa y exclusivamente a Administración.`
    );
  };

  const handleUpdateTeacherEvaluationFollowUp = (
    updated: TeacherEvaluationRecord
  ) => {
    if (!session || !teacherEvaluationService.canAdminReadEvaluations(session)) {
      return;
    }
    setTeacherEvaluations((prev) =>
      prev.map((ev) => (ev.id === updated.id ? updated : ev))
    );
    appendAuditEntry(
      session,
      'adm-evaluacion-docente',
      'Permitido',
      `Seguimiento administrativo actualizado (${updated.adminStatus}) para evaluación de ${updated.teacherName}.`
    );
  };

  const handleSavePlatformRating = (
    record: PlatformReviewRecord,
    isUpdate: boolean
  ) => {
    if (!session || !platformRatingService.canRatePlatform(session)) {
      return;
    }
    setPlatformRatings((prev) =>
      prev.some((r) => r.authorId === record.authorId)
        ? prev.map((r) => (r.authorId === record.authorId ? record : r))
        : [record, ...prev]
    );
    const routeId =
      session.user.role === UserRole.ADMINISTRADOR
        ? 'adm-calificar-plataforma'
        : session.user.role === UserRole.DOCENTE
          ? 'doc-calificar-plataforma'
          : 'est-calificar-plataforma';
    appendAuditEntry(
      session,
      routeId,
      'Permitido',
      isUpdate
        ? `Calificación de plataforma actualizada (${record.overallStars}/5 estrellas).`
        : `Nueva calificación de plataforma publicada (${record.overallStars}/5 estrellas).`
    );
  };

  const handleTogglePlatformRatingVisibility = (
    updatedRecord: PlatformReviewRecord
  ) => {
    if (!session || !platformRatingService.canModerateRatings(session)) {
      return;
    }
    setPlatformRatings((prev) =>
      prev.map((r) => (r.id === updatedRecord.id ? updatedRecord : r))
    );
    appendAuditEntry(
      session,
      'adm-calificar-plataforma',
      'Permitido',
      `Visibilidad en portada actualizada para reseña de ${updatedRecord.authorName}: ${
        updatedRecord.visibleInLanding ? 'Visible' : 'Oculta'
      }.`
    );
  };

  if (!session) {
    return (
      <LoginSelector
        institutionalUsers={institutionalUsers}
        platformRatings={platformRatings}
        forcedNotice={loginForcedNotice}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const guardResult = authService.canAccessRoute(session, activeRouteId);
  const currentRouteMeta = authService.getRouteById(activeRouteId);
  const defaultRouteForRole = authService.getDefaultRouteId(session.user.role);

  const selectedCourseObj =
    activeRouteId === 'est-modulos' && selectedCourseId
      ? studentCourses.find((c) => c.id === selectedCourseId)
      : undefined;

  const pageTitle = !guardResult.allowed
    ? 'Acceso Restringido'
    : selectedCourseObj
      ? selectedCourseObj.title
      : currentRouteMeta?.label ?? 'Panel Principal';

  const breadcrumb = !guardResult.allowed
    ? 'Seguridad / Guardia de Ruta RBAC'
    : selectedCourseObj
      ? `Estudiante / Mis Cursos / ${selectedCourseObj.code}`
      : currentRouteMeta?.breadcrumb ?? 'Aula Virtual';

  return (
    <div className="min-h-[100dvh] bg-[#F8FAFC] flex overflow-x-clip">
      <Sidebar
        session={session}
        activeRouteId={activeRouteId}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          session={session}
          pageTitle={pageTitle}
          breadcrumb={breadcrumb}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          notifications={roleNotifications}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          directoryUsers={institutionalUsers}
          onSwitchDirectoryUser={handleSwitchDirectoryUser}
        />

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {switchNotice && (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-[#DC2626]/40 bg-[#FEF2F2] px-4 py-3 flex items-center justify-between gap-4 text-xs font-semibold text-[#991B1B]"
            >
              <span>{switchNotice}</span>
              <button
                type="button"
                onClick={() => setSwitchNotice(null)}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 text-[#111827] border border-slate-200 cursor-pointer shrink-0"
              >
                Cerrar
              </button>
            </div>
          )}

          {!guardResult.allowed ? (
            <AccessDeniedView
              currentRole={session.user.role}
              attemptedRouteId={currentRouteMeta?.path ?? activeRouteId}
              guardResult={guardResult}
              onReturnHome={() => handleNavigate(defaultRouteForRole)}
            />
          ) : (
            <>
              {session.user.role === UserRole.ESTUDIANTE && (
                <StudentDashboard
                  session={session}
                  activeRouteId={activeRouteId}
                  searchQuery={searchQuery}
                  onClearSearch={() => setSearchQuery('')}
                  courses={studentCourses}
                  selectedCourseId={selectedCourseId}
                  tasks={tasks}
                  submissions={taskSubmissions}
                  gradeRecords={gradeRecords}
                  liveClasses={liveClasses}
                  attendanceRecords={attendanceRecords}
                  announcements={announcements}
                  users={institutionalUsers}
                  catalogResources={catalogResources}
                  interactiveModules={interactiveModules}
                  interactiveProgress={
                    interactiveProgressByStudent[session.user.id] ??
                    interactiveCoursesService.getEmptyProgress(session.user.id)
                  }
                  storedReinforcements={storedReinforcements}
                  autoReinforcementStatusOverrides={autoReinforcementStatusOverrides}
                  tutoringRequests={tutoringRequests}
                  forumThreads={forumThreads}
                  quizzes={quizzes}
                  quizAttempts={quizAttempts}
                  teacherEvaluations={teacherEvaluations.filter(
                    (ev) => ev.studentId === session.user.id
                  )}
                  platformRatings={platformRatings}
                  onSelectCourse={setSelectedCourseId}
                  onToggleUnitCompleted={handleToggleUnitCompleted}
                  onAddForumPost={handleAddForumPost}
                  onAddForumReply={handleAddForumReply}
                  onCreateForumThread={handleCreateForumThread}
                  onAddZoneForumReply={handleAddZoneForumReply}
                  onSubmitQuizAttempt={handleSubmitQuizAttempt}
                  onSubmitTeacherEvaluation={handleSubmitTeacherEvaluation}
                  onSavePlatformRating={handleSavePlatformRating}
                  onAcknowledgeAnnouncement={handleAcknowledgeAnnouncement}
                  onSubmissionUpdated={handleUpdateSubmission}
                  onJoinLiveSession={handleJoinLiveSession}
                  onPasswordChanged={handleOwnPasswordChanged}
                  onToggleFavoriteResource={handleToggleFavoriteResource}
                  onIncrementResourceDownload={handleIncrementResourceDownload}
                  onToggleInteractiveStep={handleToggleInteractiveStep}
                  onToggleScenarioStep={handleToggleScenarioStep}
                  onAnswerInteractiveQuiz={handleAnswerInteractiveQuiz}
                  onUpdateReinforcementStatus={handleUpdateReinforcementStatus}
                  onCreateTutoringRequest={handleCreateTutoringRequest}
                  onNavigate={handleNavigate}
                />
              )}

              {session.user.role === UserRole.DOCENTE && (
                <TeacherDashboard
                  session={session}
                  activeRouteId={activeRouteId}
                  searchQuery={searchQuery}
                  onClearSearch={() => setSearchQuery('')}
                  courses={studentCourses}
                  groups={TEACHER_GROUPS}
                  tasks={tasks}
                  submissions={taskSubmissions}
                  gradeRecords={gradeRecords}
                  liveClasses={liveClasses}
                  catalogResources={catalogResources}
                  storedReinforcements={storedReinforcements}
                  autoReinforcementStatusOverrides={autoReinforcementStatusOverrides}
                  tutoringRequests={tutoringRequests}
                  users={institutionalUsers}
                  forumThreads={forumThreads}
                  quizzes={quizzes}
                  quizAttempts={quizAttempts}
                  platformRatings={platformRatings}
                  onCreateTask={handleCreateTask}
                  onToggleLateSubmission={handleToggleLateSubmission}
                  onGradeSubmission={handleUpdateSubmission}
                  onPublishGradeRecord={handlePublishGradeRecord}
                  onSaveLiveSession={handleSaveLiveSession}
                  onUpdateLiveStatus={handleUpdateLiveStatus}
                  onAttachLiveRecording={handleAttachLiveRecording}
                  onDeleteLiveSession={handleDeleteLiveSession}
                  onSaveCatalogResource={handleSaveCatalogResource}
                  onToggleFavoriteResource={handleToggleFavoriteResource}
                  onIncrementResourceDownload={handleIncrementResourceDownload}
                  onAssignReinforcement={handleAssignReinforcement}
                  onRespondTutoringRequest={handleRespondTutoringRequest}
                  onPasswordChanged={handleOwnPasswordChanged}
                  onCreateCourse={handleCreateCourse}
                  onUpdateCourse={handleUpdateCourse}
                  onDeleteCourse={handleDeleteCourse}
                  onCreateForumThread={handleCreateForumThread}
                  onAddZoneForumReply={handleAddZoneForumReply}
                  onToggleThreadPinned={handleToggleThreadPinned}
                  onToggleThreadClosed={handleToggleThreadClosed}
                  onCreateQuiz={handleCreateQuiz}
                  onToggleQuizStatus={handleToggleQuizStatus}
                  onSavePlatformRating={handleSavePlatformRating}
                  onNavigate={handleNavigate}
                />
              )}

              {session.user.role === UserRole.ADMINISTRADOR && (
                <AdminDashboard
                  session={session}
                  activeRouteId={activeRouteId}
                  searchQuery={searchQuery}
                  onClearSearch={() => setSearchQuery('')}
                  courses={studentCourses}
                  liveClasses={liveClasses}
                  catalogResources={catalogResources}
                  users={institutionalUsers}
                  programs={TECHNICAL_PROGRAMS}
                  auditLog={auditLog}
                  forumThreads={forumThreads}
                  quizzes={quizzes}
                  quizAttempts={quizAttempts}
                  teacherEvaluations={teacherEvaluationService.getExclusiveAdminEvaluations(
                    session,
                    teacherEvaluations
                  )}
                  platformRatings={platformRatings}
                  onSaveLiveSession={handleSaveLiveSession}
                  onUpdateLiveStatus={handleUpdateLiveStatus}
                  onAttachLiveRecording={handleAttachLiveRecording}
                  onDeleteLiveSession={handleDeleteLiveSession}
                  onSaveCatalogResource={handleSaveCatalogResource}
                  onToggleFavoriteResource={handleToggleFavoriteResource}
                  onIncrementResourceDownload={handleIncrementResourceDownload}
                  onCreateUser={handleCreateInstitutionalUser}
                  onUpdateUser={handleUpdateInstitutionalUser}
                  onCreateCourse={handleCreateCourse}
                  onUpdateCourse={handleUpdateCourse}
                  onDeleteCourse={handleDeleteCourse}
                  onCreateForumThread={handleCreateForumThread}
                  onAddZoneForumReply={handleAddZoneForumReply}
                  onToggleThreadPinned={handleToggleThreadPinned}
                  onToggleThreadClosed={handleToggleThreadClosed}
                  onCreateQuiz={handleCreateQuiz}
                  onToggleQuizStatus={handleToggleQuizStatus}
                  onUpdateTeacherEvaluationFollowUp={
                    handleUpdateTeacherEvaluationFollowUp
                  }
                  onSavePlatformRating={handleSavePlatformRating}
                  onTogglePlatformRatingVisibility={handleTogglePlatformRatingVisibility}
                  onNavigate={handleNavigate}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
