import { ROLE_DEFINITIONS } from '../data/mockUsers';
import { AuthSession, UserRole } from '../types/auth';
import {
  PlatformRatingCriterionKey,
  PlatformReviewRecord,
} from '../types/classroom';
import { authService } from './authService';
import { sanitizationService } from './sanitizationService';

const PLATFORM_RATINGS_STORAGE_KEY = 'eryc_platform_ratings_v2_clean';

export interface PlatformRatingCriterionMeta {
  key: PlatformRatingCriterionKey;
  label: string;
  description: string;
}

export const PLATFORM_RATING_CRITERIA: PlatformRatingCriterionMeta[] = [
  {
    key: 'usability',
    label: 'Facilidad de uso y navegación',
    description: 'Claridad de menús, ubicación de tareas, cursos y herramientas.',
  },
  {
    key: 'performance',
    label: 'Velocidad y estabilidad',
    description: 'Fluidez de carga y respuesta en celular, tablet o computador.',
  },
  {
    key: 'academicTools',
    label: 'Utilidad académica y tecnológica',
    description: 'Valor de módulos interactivos, clases en vivo, foros y notas.',
  },
  {
    key: 'supportDesign',
    label: 'Diseño visual y claridad institucional',
    description: 'Contraste, legibilidad y experiencia visual general del campus.',
  },
];

export interface SubmitPlatformRatingInput {
  overallStars: number;
  criteriaRatings: Record<PlatformRatingCriterionKey, number>;
  wouldRecommend: boolean;
  headline: string;
  comment: string;
}

export interface PlatformRatingSummary {
  totalReviews: number;
  averageScore: number;
  recommendationRate: number;
  criteriaAverages: Record<PlatformRatingCriterionKey, number>;
  distribution: { stars: number; count: number; percentage: number }[];
}

export type PlatformRatingResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export const platformRatingService = {
  loadRatings(fallback: PlatformReviewRecord[]): PlatformReviewRecord[] {
    try {
      const raw = localStorage.getItem(PLATFORM_RATINGS_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as PlatformReviewRecord[];
      if (!Array.isArray(parsed)) return fallback;
      return parsed;
    } catch {
      return fallback;
    }
  },

  saveRatings(records: PlatformReviewRecord[]): void {
    try {
      localStorage.setItem(PLATFORM_RATINGS_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignora restricciones de almacenamiento local
    }
  },

  canRatePlatform(session: AuthSession | null): boolean {
    return Boolean(session && authService.hasPermission(session, 'platform:rate_app'));
  },

  canModerateRatings(session: AuthSession | null): boolean {
    return Boolean(
      session &&
        session.user.role === UserRole.ADMINISTRADOR &&
        authService.hasPermission(session, 'admin:manage_settings')
    );
  },

  submitOrUpdateRating(
    session: AuthSession | null,
    existingRatings: PlatformReviewRecord[],
    input: SubmitPlatformRatingInput
  ): PlatformRatingResult<{ record: PlatformReviewRecord; isUpdate: boolean }> {
    if (!session || !this.canRatePlatform(session)) {
      return {
        ok: false,
        error: 'No tienes permisos para calificar la plataforma en esta sesión.',
      };
    }

    if (
      !Number.isInteger(input.overallStars) ||
      input.overallStars < 1 ||
      input.overallStars > 5
    ) {
      return {
        ok: false,
        error: 'Selecciona una calificación general entre 1 y 5 estrellas.',
      };
    }

    for (const meta of PLATFORM_RATING_CRITERIA) {
      const val = input.criteriaRatings[meta.key];
      if (!Number.isInteger(val) || val < 1 || val > 5) {
        return {
          ok: false,
          error: `Califica el criterio "${meta.label}" con un valor de 1 a 5.`,
        };
      }
    }

    const headlineCheck = sanitizationService.validateForumText(input.headline, {
      fieldName: 'El título de tu opinión',
      minLength: 5,
      maxLength: 90,
    });
    if (!headlineCheck.valid) {
      return { ok: false, error: headlineCheck.error };
    }

    const commentCheck = sanitizationService.validateForumText(input.comment, {
      fieldName: 'Tu comentario sobre la plataforma',
      minLength: 10,
      maxLength: 500,
    });
    if (!commentCheck.valid) {
      return { ok: false, error: commentCheck.error };
    }

    const existing = existingRatings.find((r) => r.authorId === session.user.id);
    const dateLabel = new Date().toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const record: PlatformReviewRecord = {
      id: existing ? existing.id : `plat-rev-${session.user.id}-${Date.now()}`,
      authorId: session.user.id,
      authorName: session.user.fullName,
      authorCode: session.user.institutionalCode,
      authorRole: session.user.role,
      authorRoleLabel: ROLE_DEFINITIONS[session.user.role].label,
      overallStars: input.overallStars,
      criteriaRatings: {
        usability: input.criteriaRatings.usability,
        performance: input.criteriaRatings.performance,
        academicTools: input.criteriaRatings.academicTools,
        supportDesign: input.criteriaRatings.supportDesign,
      },
      wouldRecommend: Boolean(input.wouldRecommend),
      headline: headlineCheck.sanitized,
      comment: commentCheck.sanitized,
      createdAtLabel: existing ? existing.createdAtLabel : dateLabel,
      updatedAtLabel: existing ? dateLabel : undefined,
      visibleInLanding: existing ? existing.visibleInLanding : true,
    };

    return {
      ok: true,
      data: {
        record,
        isUpdate: Boolean(existing),
      },
    };
  },

  toggleLandingVisibility(
    session: AuthSession | null,
    record: PlatformReviewRecord
  ): PlatformRatingResult<PlatformReviewRecord> {
    if (!this.canModerateRatings(session)) {
      return {
        ok: false,
        error:
          'Solo el rol Administrador puede controlar la visibilidad de reseñas en la portada.',
      };
    }

    return {
      ok: true,
      data: {
        ...record,
        visibleInLanding: !record.visibleInLanding,
      },
    };
  },

  computeSummary(
    ratings: PlatformReviewRecord[],
    onlyVisible = false
  ): PlatformRatingSummary {
    const scope = onlyVisible
      ? ratings.filter((r) => r.visibleInLanding)
      : ratings;
    const totalReviews = scope.length;

    if (totalReviews === 0) {
      return {
        totalReviews: 0,
        averageScore: 0,
        recommendationRate: 0,
        criteriaAverages: {
          usability: 0,
          performance: 0,
          academicTools: 0,
          supportDesign: 0,
        },
        distribution: [5, 4, 3, 2, 1].map((stars) => ({
          stars,
          count: 0,
          percentage: 0,
        })),
      };
    }

    const totalStars = scope.reduce((acc, r) => acc + r.overallStars, 0);
    const recommendCount = scope.filter((r) => r.wouldRecommend).length;

    const criteriaAverages: Record<PlatformRatingCriterionKey, number> = {
      usability: Number(
        (
          scope.reduce((acc, r) => acc + r.criteriaRatings.usability, 0) /
          totalReviews
        ).toFixed(2)
      ),
      performance: Number(
        (
          scope.reduce((acc, r) => acc + r.criteriaRatings.performance, 0) /
          totalReviews
        ).toFixed(2)
      ),
      academicTools: Number(
        (
          scope.reduce((acc, r) => acc + r.criteriaRatings.academicTools, 0) /
          totalReviews
        ).toFixed(2)
      ),
      supportDesign: Number(
        (
          scope.reduce((acc, r) => acc + r.criteriaRatings.supportDesign, 0) /
          totalReviews
        ).toFixed(2)
      ),
    };

    const distribution = [5, 4, 3, 2, 1].map((stars) => {
      const count = scope.filter((r) => r.overallStars === stars).length;
      return {
        stars,
        count,
        percentage: Math.round((count / totalReviews) * 100),
      };
    });

    return {
      totalReviews,
      averageScore: Number((totalStars / totalReviews).toFixed(2)),
      recommendationRate: Math.round((recommendCount / totalReviews) * 100),
      criteriaAverages,
      distribution,
    };
  },
};
