import {
  CourseDetail,
  InteractiveCourseModule,
  InteractiveLessonProgress,
  InteractiveLessonQuizQuestion,
} from '../types/classroom';

export const interactiveCoursesService = {
  getEmptyProgress(studentId: string): InteractiveLessonProgress {
    return {
      studentId,
      completedStepIds: [],
      completedScenarioStepIds: [],
      quizAnswers: {},
    };
  },

  getModuleProgressStats(
    module: InteractiveCourseModule,
    progress: InteractiveLessonProgress
  ): {
    completedSteps: number;
    totalSteps: number;
    percent: number;
    isModuleCompleted: boolean;
  } {
    const totalSteps = module.steps.length;
    const completedSteps = module.steps.filter((s) =>
      progress.completedStepIds.includes(s.id)
    ).length;
    const percent =
      totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

    return {
      completedSteps,
      totalSteps,
      percent,
      isModuleCompleted: totalSteps > 0 && completedSteps === totalSteps,
    };
  },

  getOverallInteractiveProgress(
    modules: InteractiveCourseModule[],
    progress: InteractiveLessonProgress
  ): { completedSteps: number; totalSteps: number; percent: number } {
    const totalSteps = modules.reduce((sum, m) => sum + m.steps.length, 0);
    const completedSteps = modules.reduce(
      (sum, m) =>
        sum +
        m.steps.filter((s) => progress.completedStepIds.includes(s.id)).length,
      0
    );
    const percent =
      totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;
    return { completedSteps, totalSteps, percent };
  },

  evaluateQuizAnswer(
    question: InteractiveLessonQuizQuestion,
    selectedIndex: number
  ): { isCorrect: boolean; feedback: string } {
    const isCorrect = selectedIndex === question.correctIndex;
    return {
      isCorrect,
      feedback: question.explanation,
    };
  },

  /**
   * Sincroniza el avance de las lecciones interactivas con el progreso oficial del curso:
   * - Cuando un módulo interactivo vinculado (`linkedUnitId`) completa todos sus pasos,
   *   marca automáticamente la unidad correspondiente del temario como completada.
   * - Calcula el porcentaje combinado entre unidades del temario y pasos interactivos del curso.
   */
  syncCoursesWithInteractiveProgress(
    courses: CourseDetail[],
    modules: InteractiveCourseModule[],
    progress: InteractiveLessonProgress
  ): CourseDetail[] {
    return courses.map((course) => {
      const courseModules = modules.filter((m) => m.courseId === course.id);
      if (courseModules.length === 0) return course;

      const updatedUnits = course.units.map((unit) => {
        const linkedModule = courseModules.find((m) => m.linkedUnitId === unit.id);
        if (!linkedModule) return unit;
        const stats = this.getModuleProgressStats(linkedModule, progress);
        if (stats.isModuleCompleted && !unit.completed) {
          return { ...unit, completed: true };
        }
        return unit;
      });

      const completedUnitsCount = updatedUnits.filter((u) => u.completed).length;
      const totalCourseInteractiveSteps = courseModules.reduce(
        (sum, m) => sum + m.steps.length,
        0
      );
      const completedCourseInteractiveSteps = courseModules.reduce(
        (sum, m) =>
          sum +
          m.steps.filter((s) => progress.completedStepIds.includes(s.id)).length,
        0
      );

      const totalItems = updatedUnits.length + totalCourseInteractiveSteps;
      const completedItems = completedUnitsCount + completedCourseInteractiveSteps;
      const progressPercent =
        totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : course.progressPercent;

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
    });
  },
};
