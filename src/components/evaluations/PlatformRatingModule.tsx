import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  MessageSquareHeart,
  Send,
  ShieldCheck,
  Star,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import {
  PLATFORM_RATING_CRITERIA,
  platformRatingService,
} from '../../services/platformRatingService';
import { AuthSession, UserRole } from '../../types/auth';
import {
  PlatformRatingCriterionKey,
  PlatformReviewRecord,
} from '../../types/classroom';

interface PlatformRatingModuleProps {
  session: AuthSession;
  ratings: PlatformReviewRecord[];
  onSaveRating: (record: PlatformReviewRecord, isUpdate: boolean) => void;
  onToggleVisibility?: (updatedRecord: PlatformReviewRecord) => void;
}

const DEFAULT_CRITERIA: Record<PlatformRatingCriterionKey, number> = {
  usability: 5,
  performance: 5,
  academicTools: 5,
  supportDesign: 5,
};

export function PlatformRatingModule({
  session,
  ratings,
  onSaveRating,
  onToggleVisibility,
}: PlatformRatingModuleProps) {
  const isAdmin = platformRatingService.canModerateRatings(session);

  const ownExisting = useMemo(
    () => ratings.find((r) => r.authorId === session.user.id),
    [ratings, session.user.id]
  );

  const [overallStars, setOverallStars] = useState<number>(
    ownExisting?.overallStars ?? 5
  );
  const [criteriaRatings, setCriteriaRatings] = useState<
    Record<PlatformRatingCriterionKey, number>
  >(ownExisting?.criteriaRatings ?? DEFAULT_CRITERIA);
  const [wouldRecommend, setWouldRecommend] = useState<boolean>(
    ownExisting?.wouldRecommend ?? true
  );
  const [headline, setHeadline] = useState<string>(ownExisting?.headline ?? '');
  const [comment, setComment] = useState<string>(ownExisting?.comment ?? '');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [formError, setFormError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    if (ownExisting) {
      setOverallStars(ownExisting.overallStars);
      setCriteriaRatings(ownExisting.criteriaRatings);
      setWouldRecommend(ownExisting.wouldRecommend);
      setHeadline(ownExisting.headline);
      setComment(ownExisting.comment);
    } else {
      setOverallStars(5);
      setCriteriaRatings(DEFAULT_CRITERIA);
      setWouldRecommend(true);
      setHeadline('');
      setComment('');
    }
    setFormError(null);
  }, [ownExisting?.id, session.user.id]);

  const summary = useMemo(
    () => platformRatingService.computeSummary(ratings, false),
    [ratings]
  );

  const filteredReviews = useMemo(() => {
    return ratings.filter((rev) => {
      if (roleFilter !== 'all' && rev.authorRole !== roleFilter) return false;
      if (!isAdmin && !rev.visibleInLanding && rev.authorId !== session.user.id) {
        return false;
      }
      return true;
    });
  }, [ratings, roleFilter, isAdmin, session.user.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessNotice(null);

    const res = platformRatingService.submitOrUpdateRating(session, ratings, {
      overallStars,
      criteriaRatings,
      wouldRecommend,
      headline,
      comment,
    });

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    onSaveRating(res.data.record, res.data.isUpdate);
    setSuccessNotice(
      res.data.isUpdate
        ? 'Tu calificación de la plataforma fue actualizada correctamente.'
        : 'Gracias por valorar la plataforma Entre Risas y Cuentas. Tu reseña ya suma al índice general.'
    );
    setTimeout(() => setSuccessNotice(null), 5000);
  };

  const handleAdminToggleVisibility = (rev: PlatformReviewRecord) => {
    if (!onToggleVisibility) return;
    const res = platformRatingService.toggleLandingVisibility(session, rev);
    if (res.ok) {
      onToggleVisibility(res.data);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Calificación de la Plataforma Virtual
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Evalúa la experiencia técnica, velocidad, diseño y herramientas de estudio de Entre Risas y Cuentas.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center gap-3 shrink-0">
          <Star className="w-5 h-5 text-[#FACC15] fill-[#FACC15] shrink-0" aria-hidden="true" />
          <div className="text-xs">
            <p className="font-semibold text-[#111827] tabular-nums">
              Índice actual: {summary.averageScore.toFixed(2)} / 5.00
            </p>
            <p className="text-slate-500 tabular-nums">
              {summary.totalReviews} valoraciones · {summary.recommendationRate}% la recomiendan
            </p>
          </div>
        </div>
      </div>

      {/* Resumen cuantitativo + distribución */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#111827] text-white rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#FACC15]">
                Satisfacción consolidada
              </p>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="font-display text-4xl sm:text-5xl font-bold tabular-nums">
                  {summary.averageScore.toFixed(1)}
                </span>
                <span className="text-sm text-slate-300 font-mono tabular-nums">/ 5.0</span>
              </div>
              <div className="flex items-center gap-1 mt-2" aria-label={`Promedio ${summary.averageScore} de 5`}>
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <Star
                    key={starVal}
                    className={`w-4 h-4 ${
                      starVal <= Math.round(summary.averageScore)
                        ? 'text-[#FACC15] fill-[#FACC15]'
                        : 'text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
            </div>

            <div className="text-right text-xs tabular-nums">
              <p className="text-slate-300">Recomendación</p>
              <p className="font-mono text-2xl font-bold text-[#F97316] mt-1">
                {summary.recommendationRate}%
              </p>
              <p className="text-slate-400 mt-0.5">{summary.totalReviews} opiniones</p>
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t border-white/10">
            {summary.distribution.map((row) => (
              <div key={row.stars} className="flex items-center gap-3 text-xs tabular-nums">
                <span className="w-8 font-mono text-slate-300 shrink-0">{row.stars} ★</span>
                <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#F97316]"
                    style={{ width: `${row.percentage}%` }}
                  />
                </div>
                <span className="w-10 text-right font-mono text-slate-300 shrink-0">
                  {row.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-5">
          <div>
            <h3 className="font-display text-base font-bold text-[#111827]">
              Desempeño por Dimensión Evaluada
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Promedios calculados a partir de las calificaciones verificadas de estudiantes, docentes y administración.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PLATFORM_RATING_CRITERIA.map((item) => {
              const avg = summary.criteriaAverages[item.key];
              const pct = Math.min(100, Math.round((avg / 5) * 100));
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#111827]">{item.label}</p>
                    <span className="font-mono text-xs font-bold text-[#EA580C] tabular-nums shrink-0">
                      {avg.toFixed(1)} / 5
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#EA580C]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {successNotice && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-xs font-semibold text-emerald-800 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successNotice}</span>
        </div>
      )}

      {/* Formulario interactivo para enviar o actualizar calificación propia */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
          <div className="pb-4 border-b border-slate-100 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#111827]">
                {ownExisting ? 'Actualizar mi calificación' : 'Calificar la plataforma'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {ownExisting
                  ? `Última opinión registrada el ${ownExisting.updatedAtLabel ?? ownExisting.createdAtLabel}.`
                  : 'Se registra una calificación verificada por usuario, editable en cualquier momento.'}
              </p>
            </div>
            <MessageSquareHeart className="w-5 h-5 text-[#EA580C] shrink-0" aria-hidden="true" />
          </div>

          <form onSubmit={handleSubmit} className="pt-5 space-y-5">
            {/* Estrellas globales */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#111827]">
                Valoración general ({overallStars} de 5 estrellas)
              </label>
              <div className="flex items-center gap-2" role="radiogroup" aria-label="Estrellas generales">
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const active = starVal <= overallStars;
                  return (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setOverallStars(starVal)}
                      aria-label={`${starVal} estrella${starVal === 1 ? '' : 's'}`}
                      className={`h-11 w-11 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#111827] border-[#111827]'
                          : 'bg-[#F8FAFC] border-slate-200 hover:border-[#EA580C]'
                      }`}
                    >
                      <Star
                        className={`w-5 h-5 ${
                          active
                            ? 'text-[#FACC15] fill-[#FACC15]'
                            : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Criterios específicos */}
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#111827]">
                Califica cada aspecto (1 = Bajo · 5 = Excelente)
              </p>
              {PLATFORM_RATING_CRITERIA.map((criterion) => {
                const currentVal = criteriaRatings[criterion.key];
                return (
                  <div
                    key={criterion.key}
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#111827]">{criterion.label}</span>
                      <span className="font-mono font-bold text-[#EA580C] tabular-nums">
                        {currentVal}/5
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((score) => (
                        <button
                          key={score}
                          type="button"
                          onClick={() =>
                            setCriteriaRatings((prev) => ({
                              ...prev,
                              [criterion.key]: score,
                            }))
                          }
                          className={`min-h-[38px] rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                            currentVal === score
                              ? 'bg-[#EA580C] text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:border-[#EA580C]'
                          }`}
                        >
                          {score}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Recomendación */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#111827]">
                ¿Recomendarías esta plataforma a otros estudiantes o docentes?
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setWouldRecommend(true)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    wouldRecommend
                      ? 'bg-[#111827] text-white border-[#111827]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#EA580C]'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                  <span>Sí, la recomiendo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWouldRecommend(false)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    !wouldRecommend
                      ? 'bg-[#DC2626] text-white border-[#DC2626]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#DC2626]'
                  }`}
                >
                  <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Requiere mejoras</span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="plat-rating-headline"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Título breve de tu valoración
              </label>
              <input
                id="plat-rating-headline"
                type="text"
                maxLength={90}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Ej. Plataforma rápida e intuitiva para estudiar"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div>
              <label
                htmlFor="plat-rating-comment"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Comentario o sugerencia (mínimo 10 caracteres)
              </label>
              <textarea
                id="plat-rating-comment"
                rows={4}
                maxLength={500}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Cuéntanos qué te funciona mejor o qué aspecto podemos optimizar..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
              <p className="text-[11px] text-slate-400 text-right mt-1 tabular-nums">
                {comment.length} / 500
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-4 py-2.5 text-xs font-semibold text-[#991B1B]"
              >
                {formError}
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {ownExisting ? 'Guardar actualización' : 'Publicar calificación'}
              </span>
            </button>
          </form>
        </section>

        {/* Opiniones registradas */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#111827]">
                Opiniones de la Comunidad ({filteredReviews.length})
              </h3>
              <p className="text-xs text-slate-500">
                {isAdmin
                  ? 'Como Administrador puedes mostrar u ocultar reseñas en la portada institucional.'
                  : 'Reseñas verificadas visibles dentro y fuera del campus virtual.'}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 overflow-x-auto max-w-full">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: UserRole.ESTUDIANTE, label: 'Estudiantes' },
                  { id: UserRole.DOCENTE, label: 'Docentes' },
                  { id: UserRole.ADMINISTRADOR, label: 'Admin' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRoleFilter(opt.id)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    roleFilter === opt.id
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-slate-600 hover:text-[#111827]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredReviews.map((rev) => {
              const isOwn = rev.authorId === session.user.id;
              return (
                <article key={rev.id} className="p-5 sm:px-6 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#111827]">{rev.authorName}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-[#EA580C] font-semibold">{rev.authorRoleLabel}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {rev.updatedAtLabel
                          ? `Editada ${rev.updatedAtLabel}`
                          : rev.createdAtLabel}
                      </span>
                      {isOwn && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-semibold text-emerald-700">Tu reseña</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1 tabular-nums">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= rev.overallStars
                              ? 'text-[#FACC15] fill-[#FACC15]'
                              : 'text-slate-200'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                      <span className="ml-1 font-mono text-xs font-bold text-[#111827]">
                        {rev.overallStars}.0
                      </span>
                    </div>
                  </div>

                  <h4 className="font-display text-sm font-bold text-[#111827]">
                    {rev.headline}
                  </h4>

                  <p className="text-xs text-slate-600 leading-relaxed">{rev.comment}</p>

                  <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500">
                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      <span>Usabilidad {rev.criteriaRatings.usability}/5</span>
                      <span aria-hidden="true">·</span>
                      <span>Velocidad {rev.criteriaRatings.performance}/5</span>
                      <span aria-hidden="true">·</span>
                      <span>Herramientas {rev.criteriaRatings.academicTools}/5</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          rev.wouldRecommend ? 'text-emerald-700' : 'text-[#DC2626]'
                        }`}
                      >
                        {rev.wouldRecommend ? 'Recomienda la plataforma' : 'Sugiere mejoras'}
                      </span>
                    </div>

                    {isAdmin && onToggleVisibility && (
                      <button
                        type="button"
                        onClick={() => handleAdminToggleVisibility(rev)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          rev.visibleInLanding
                            ? 'border-slate-200 text-slate-700 hover:border-[#DC2626] hover:text-[#DC2626]'
                            : 'border-[#EA580C]/40 bg-[#EA580C]/5 text-[#EA580C]'
                        }`}
                      >
                        {rev.visibleInLanding ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Ocultar en portada</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Mostrar en portada</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}

            {filteredReviews.length === 0 && (
              <div className="p-10 text-center space-y-2">
                <ShieldCheck className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="font-display text-sm font-bold text-[#111827]">
                  No hay calificaciones registradas para este filtro
                </p>
                <p className="text-xs text-slate-500">
                  Cambia el filtro por rol o publica la primera opinión desde el formulario.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
