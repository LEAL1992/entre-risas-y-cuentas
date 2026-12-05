import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { databaseConfig } from '../../config/databaseConfig';
import { ROLE_DEFINITIONS } from '../../data/mockUsers';
import {
  MAX_TEST_USERS_LIMIT,
  accountSecurityService,
} from '../../services/accountSecurityService';
import {
  PLATFORM_RATING_CRITERIA,
  platformRatingService,
} from '../../services/platformRatingService';
import { AuthSession, UserRole } from '../../types/auth';
import {
  InstitutionalUserRecord,
  PlatformReviewRecord,
} from '../../types/classroom';
import { BrandLogo } from '../layout/BrandLogo';

interface LoginSelectorProps {
  institutionalUsers: InstitutionalUserRecord[];
  platformRatings: PlatformReviewRecord[];
  forcedNotice?: string | null;
  onAuthenticated: (session: AuthSession) => void;
}

export function LoginSelector({
  institutionalUsers,
  platformRatings,
  forcedNotice,
  onAuthenticated,
}: LoginSelectorProps) {
  const isMockMode = databaseConfig.provider === 'mock';
  const [accessMode, setAccessMode] = useState<'credentials' | 'directory'>('credentials');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [heroImgError, setHeroImgError] = useState(false);
  const [digitalImgError, setDigitalImgError] = useState(false);
  const [collabImgError, setCollabImgError] = useState(false);
  const [mgmtImgError, setMgmtImgError] = useState(false);
  const [accessBgError, setAccessBgError] = useState(false);

  const visiblePlatformReviews = platformRatings.filter((r) => r.visibleInLanding);
  const platformSummary = platformRatingService.computeSummary(platformRatings, true);

  const scrollToAccess = () => {
    const el = document.getElementById('portada-acceso');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsVerifying(true);
    try {
      const res = await accountSecurityService.authenticateWithCredentials(
        emailInput,
        passwordInput,
        institutionalUsers
      );
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setPasswordInput('');
      onAuthenticated(res.session);
    } catch {
      setErrorMsg('No fue posible verificar las credenciales en este navegador. Intenta de nuevo.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleDirectoryQuickEnter = (targetUser: InstitutionalUserRecord) => {
    setErrorMsg(null);
    const res = accountSecurityService.authenticateDirectoryUserInMockMode(targetUser);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    onAuthenticated(res.session);
  };

  return (
    <div className="min-h-[100dvh] bg-[#F8FAFC] text-[#111827] flex flex-col overflow-x-clip">
      {/* Barra superior institucional — Contrato de 3 zonas */}
      <header className="w-full sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-3 sm:gap-8">
          <a href="#portada-inicio" className="whitespace-nowrap shrink-0 min-w-0">
            <BrandLogo variant="light" />
          </a>

          <nav
            aria-label="Navegación de portada"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-700"
          >
            <a
              href="#portada-inicio"
              className="hover:text-[#EA580C] transition-colors whitespace-nowrap shrink-0"
            >
              Inicio
            </a>
            <a
              href="#portada-ejes"
              className="hover:text-[#EA580C] transition-colors whitespace-nowrap shrink-0"
            >
              Ejes formativos
            </a>
            <a
              href="#portada-tecnologia"
              className="hover:text-[#EA580C] transition-colors whitespace-nowrap shrink-0"
            >
              Gestión y analítica
            </a>
            <a
              href="#portada-calificacion"
              className="hover:text-[#EA580C] transition-colors whitespace-nowrap shrink-0"
            >
              Calificación
            </a>
            <a
              href="#portada-acceso"
              className="hover:text-[#EA580C] transition-colors whitespace-nowrap shrink-0"
            >
              Acceso seguro
            </a>
          </nav>

          <button
            type="button"
            onClick={scrollToAccess}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-display font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
          >
            Ingresar al aula
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* 1. HERO PORTADA con imagen de fondo educativa + overlay oscuro de alto contraste */}
        <section
          id="portada-inicio"
          className="relative bg-[#111827] text-white overflow-hidden border-b border-slate-200"
        >
          {/* Imagen educativa de fondo con respaldo cromático limpio */}
          <div className="absolute inset-0">
            {!heroImgError ? (
              <img
                src="/src/assets/images/edu_hero_campus_1795911342974.jpg"
                alt="Estudiantes y docente en aula técnica administrativa con herramientas digitales"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div
                aria-hidden="true"
                className="w-full h-full bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#9A3412]"
              />
            )}
            {/* Overlay semitransparente oscuro que garantiza lectura nítida */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#111827]/95 via-[#111827]/84 to-[#111827]/60"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#111827] via-transparent to-[#111827]/35"
            />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-20 lg:py-24">
            <div className="max-w-3xl space-y-4 sm:space-y-5">
              <p className="text-xs sm:text-sm font-semibold text-[#FACC15] tracking-wide">
                Fundación Universitaria · Estudios Técnicos Administrativos
              </p>

              <h1
                className="font-display font-bold text-white leading-[1.08] tracking-tight text-balance"
                style={{ fontSize: 'clamp(1.75rem, 4.2vw, 3.5rem)' }}
              >
                Formación técnica administrativa impulsada por nuevas tecnologías
              </h1>

              <p className="text-sm sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
                Plataforma académica de <strong className="text-white font-semibold">Entre Risas y Cuentas</strong> para dominar gestión contable digital, automatización de procesos, analítica gerencial y trabajo colaborativo con control de acceso institucional.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={scrollToAccess}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                >
                  <span>Ingresar al Aula Virtual</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <a
                  href="#portada-ejes"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>Explorar ejes formativos</span>
                </a>
              </div>
            </div>

            {/* Franja cuantitativa institucional debajo del titular */}
            <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 pt-8 border-t border-white/15">
              <div className="rounded-xl bg-[#111827]/75 border border-white/15 p-4">
                <p className="font-display text-2xl font-bold text-[#FACC15] tabular-nums">
                  4 Áreas
                </p>
                <p className="text-xs text-slate-200 mt-1">
                  Contabilidad digital, RPA, nube y analítica administrativa
                </p>
              </div>
              <div className="rounded-xl bg-[#111827]/75 border border-white/15 p-4">
                <p className="font-display text-2xl font-bold text-[#F97316] tabular-nums">
                  3 Roles
                </p>
                <p className="text-xs text-slate-200 mt-1">
                  Entornos aislados para Estudiante, Docente y Administrador
                </p>
              </div>
              <div className="rounded-xl bg-[#111827]/75 border border-white/15 p-4">
                <p className="font-display text-2xl font-bold text-white tabular-nums">
                  100% En Vivo
                </p>
                <p className="text-xs text-slate-200 mt-1">
                  Salas síncronas HTTPS con registro automático de asistencia
                </p>
              </div>
              <div className="rounded-xl bg-[#111827]/75 border border-white/15 p-4">
                <p className="font-display text-2xl font-bold text-[#FACC15] tabular-nums">
                  SHA-256
                </p>
                <p className="text-xs text-slate-200 mt-1">
                  Validación cifrada de credenciales y control de entregas
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. EJES FORMATIVOS con imágenes educativas de fondo y overlays contrastados */}
        <section
          id="portada-ejes"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#EA580C] tracking-wide">
                Modelo pedagógico aplicado
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1 text-balance">
                Entornos diseñados para estudiar, colaborar y gestionar con rigor
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md">
              Cada módulo combina fundamentación administrativa, práctica en herramientas en la nube y evaluación trazable.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Tarjeta 1: Aprendizaje Digital (Overlay oscuro sobre foto educativa) */}
            <article className="lg:col-span-7 relative min-h-[320px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-slate-200 bg-[#111827] flex flex-col justify-end">
              {!digitalImgError ? (
                <img
                  src="/src/assets/images/edu_digital_learning_1795911342888.jpg"
                  alt="Estudiantes universitarios aprendiendo contabilidad digital y software en la nube"
                  referrerPolicy="no-referrer"
                  onError={() => setDigitalImgError(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#EA580C]/45 flex items-center justify-center"
                >
                  <BookOpen className="w-14 h-14 text-[#FACC15]/40" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#111827]/95 via-[#111827]/70 to-[#111827]/25"
              />
              <div className="relative z-10 p-6 sm:p-8 space-y-2.5 max-w-xl">
                <p className="text-xs font-semibold text-[#FACC15]">
                  01 · Entornos Académicos y Aprendizaje Digital
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                  Gestión Contable Digital, ERP y Automatización
                </h3>
                <p className="text-sm text-slate-200 leading-relaxed">
                  Temarios por unidades semanales, guías prácticas descargables, laboratorios técnicos y control de entregas con validación de formatos y fechas límite.
                </p>
              </div>
            </article>

            {/* Tarjeta 2: Trabajo Colaborativo (Overlay oscuro sobre foto colaborativa) */}
            <article className="lg:col-span-5 relative min-h-[320px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-slate-200 bg-[#111827] flex flex-col justify-end">
              {!collabImgError ? (
                <img
                  src="/src/assets/images/edu_collaborative_team_1795911343490.jpg"
                  alt="Equipo de estudiantes técnicos y docente trabajando colaborativamente en proyectos"
                  referrerPolicy="no-referrer"
                  onError={() => setCollabImgError(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-br from-[#111827] via-[#292524] to-[#DC2626]/45 flex items-center justify-center"
                >
                  <Users className="w-14 h-14 text-[#F97316]/45" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#111827]/95 via-[#111827]/72 to-[#111827]/30"
              />
              <div className="relative z-10 p-6 sm:p-8 space-y-2.5">
                <p className="text-xs font-semibold text-[#F97316]">
                  02 · Trabajo Colaborativo y Clases Síncronas
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                  Tutorías en Vivo y Foros Seguros
                </h3>
                <p className="text-sm text-slate-200 leading-relaxed">
                  Salas en Google Meet, Zoom y Teams verificadas bajo HTTPS, historial de grabaciones y foros de dudas con protección contra scripts.
                </p>
              </div>
            </article>

            {/* Tarjeta 3: Gestión y Tecnología (Overlay claro semitransparente para resaltar contraste negro/naranja/rojo/amarillo) */}
            <article
              id="portada-tecnologia"
              className="lg:col-span-12 relative rounded-2xl overflow-hidden border border-[#EAB308]/50 bg-white"
            >
              {!mgmtImgError ? (
                <img
                  src="/src/assets/images/edu_analytics_management_1795911343814.jpg"
                  alt="Estación de trabajo administrativa con tableros analíticos financieros y reportes"
                  referrerPolicy="no-referrer"
                  onError={() => setMgmtImgError(true)}
                  className="absolute inset-0 w-full h-full object-cover object-right"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-[#F8FAFC] via-white to-[#FEF9C3]"
                />
              )}
              {/* Overlay claro semitransparente con degradado nítido hacia la izquierda */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-white via-white/94 to-white/65"
              />

              <div className="relative z-10 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="text-[#EA580C]">03 · Gestión y Tecnología Aplicada</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-[#DC2626]">Sábana de Notas y Alertas Tempranas</span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#111827] leading-snug">
                    Analítica académica, calificaciones y control administrativo integral
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed max-w-2xl">
                    Los docentes publican notas por corte con cálculo ponderado automático en escala de 0.0 a 5.0; los estudiantes descargan su resumen académico listo para impresión y el área administrativa gestiona cuentas y permisos desde un único panel auditado.
                  </p>
                </div>

                <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-center gap-3">
                  <div className="rounded-xl bg-white/95 border border-slate-200 px-4 py-3 flex items-center gap-3">
                    <BarChart3 className="w-5 h-5 text-[#EA580C] shrink-0" aria-hidden="true" />
                    <div className="text-xs">
                      <p className="font-bold text-[#111827]">Evaluación conectada</p>
                      <p className="text-slate-600">Entregas, notas y notificaciones en tiempo real</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={scrollToAccess}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Probar entorno por rol</span>
                    <ArrowRight className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* 2.5. ÁREA DE CALIFICACIÓN PÚBLICA DE LA PLATAFORMA */}
        <section
          id="portada-calificacion"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 lg:pb-16 space-y-6"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#EA580C] tracking-wide">
                Experiencia verificada en campus digital
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1 text-balance">
                Calificación de la Plataforma por nuestra comunidad
              </h2>
            </div>

            <button
              type="button"
              onClick={scrollToAccess}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap self-start md:self-auto"
            >
              <Star className="w-4 h-4 text-[#FACC15] fill-[#FACC15]" aria-hidden="true" />
              <span>Calificar la plataforma</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Tarjeta consolidada oscura */}
            <div className="lg:col-span-5 bg-[#111827] text-white rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#FACC15]">
                    Índice general de satisfacción
                  </p>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="font-display text-4xl sm:text-5xl font-bold tabular-nums">
                      {platformSummary.averageScore.toFixed(1)}
                    </span>
                    <span className="font-mono text-sm text-slate-300 tabular-nums">/ 5.0</span>
                  </div>
                  <div className="flex items-center gap-1 mt-2">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <Star
                        key={starVal}
                        className={`w-4 h-4 ${
                          starVal <= Math.round(platformSummary.averageScore)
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
                    {platformSummary.recommendationRate}%
                  </p>
                  <p className="text-slate-400 mt-0.5">
                    {platformSummary.totalReviews} opiniones visibles
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-4 border-t border-white/10">
                {platformSummary.distribution.map((row) => (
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

              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10 text-xs">
                {PLATFORM_RATING_CRITERIA.map((criterion) => (
                  <div key={criterion.key} className="rounded-xl bg-white/5 px-3 py-2.5">
                    <p className="text-[11px] text-slate-300 truncate">{criterion.label}</p>
                    <p className="font-mono text-sm font-bold text-[#FACC15] tabular-nums mt-0.5">
                      {platformSummary.criteriaAverages[criterion.key].toFixed(1)} / 5.0
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Reseñas públicas */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {visiblePlatformReviews.slice(0, 4).map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#EA580C]">
                        {rev.authorRoleLabel}
                      </span>
                      <div className="flex items-center gap-0.5 tabular-nums">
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
                      </div>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#111827] leading-snug">
                      {rev.headline}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {rev.comment}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-semibold text-[#111827] truncate">
                      {rev.authorName}
                    </span>
                    <span className="font-mono shrink-0 tabular-nums">
                      {rev.updatedAtLabel ?? rev.createdAtLabel}
                    </span>
                  </div>
                </article>
              ))}
              {visiblePlatformReviews.length === 0 && (
                <div className="sm:col-span-2 bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                  Inicia sesión en el aula virtual para publicar la primera calificación de la plataforma.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 3. PORTAL DE ACCESO INSTITUCIONAL SEGURO */}
        <section
          id="portada-acceso"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 lg:pb-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Columna izquierda: Bloque oscuro serio con imagen de fondo educativa sutil */}
            <section className="lg:col-span-5 relative bg-[#111827] text-white rounded-2xl overflow-hidden flex flex-col justify-between border border-[#111827]">
              <div className="relative h-52 sm:h-60 w-full bg-[#1F2937] overflow-hidden">
                {!accessBgError ? (
                  <img
                    src="/src/assets/images/campus_tech_banner_1795358961861.jpg"
                    alt="Laboratorio tecnológico y financiero de la Fundación Universitaria Entre Risas y Cuentas"
                    referrerPolicy="no-referrer"
                    onError={() => setAccessBgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#EA580C]/35 px-6 text-center">
                    <GraduationCap className="w-10 h-10 text-[#FACC15]" />
                    <p className="font-display font-semibold text-sm text-white">
                      Campus Digital Técnico-Administrativo
                    </p>
                  </div>
                )}
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#111827] via-[#111827]/55 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute bottom-4 left-6 right-6">
                  <p className="text-xs font-semibold text-[#FACC15] tracking-wide">
                    Acceso Institucional Verificado
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-1 text-balance leading-tight">
                    Ingresa según tu perfil académico o administrativo
                  </h2>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6 flex-1 flex flex-col justify-between">
                <p className="text-sm text-slate-200 leading-relaxed">
                  Bienvenido al aula virtual de <strong className="text-white font-semibold">Entre Risas y Cuentas</strong>. Ingresa con tu usuario o correo institucional y contraseña cifrada para acceder a las herramientas de tu rol.
                </p>

                <div className="space-y-3 pt-4 border-t border-white/10">
                  <p className="text-xs font-semibold text-[#FACC15] tracking-wide">
                    Garantías activas de seguridad
                  </p>
                  <ul className="space-y-2.5 text-sm text-slate-200">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Menú lateral y rutas filtradas por rol estricto.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Guardia de navegación y bloqueo a cuentas inactivas.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Validación de contraseñas con hash SHA-256 y salt único.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            {/* Columna derecha: Formulario de Inicio de Sesión + Cambio rápido por directorio en modo mock */}
            <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between">
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#111827] tracking-tight">
                      Acceso Institucional Seguro
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      Ingresa con tu correo, código, documento o nombre y contraseña, o cambia de rol desde el directorio activo.
                    </p>
                  </div>
                  <div className="text-xs font-mono font-semibold text-[#111827] bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-2 tabular-nums shrink-0 self-start sm:self-auto">
                    {institutionalUsers.length} / {MAX_TEST_USERS_LIMIT} usuarios
                  </div>
                </div>

                {isMockMode && (
                  <div
                    role="tablist"
                    aria-label="Modo de acceso al aula"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-xl bg-slate-100"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={accessMode === 'credentials'}
                      onClick={() => {
                        setAccessMode('credentials');
                        setErrorMsg(null);
                      }}
                      className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        accessMode === 'credentials'
                          ? 'bg-white text-[#111827] shadow-xs'
                          : 'text-slate-600 hover:text-[#111827]'
                      }`}
                    >
                      Correo y contraseña
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={accessMode === 'directory'}
                      onClick={() => {
                        setAccessMode('directory');
                        setErrorMsg(null);
                      }}
                      className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        accessMode === 'directory'
                          ? 'bg-white text-[#111827] shadow-xs'
                          : 'text-slate-600 hover:text-[#111827]'
                      }`}
                    >
                      Cambio de rol / Directorio ({institutionalUsers.length})
                    </button>
                  </div>
                )}

                {forcedNotice && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#991B1B] flex items-center gap-2"
                  >
                    <Lock className="w-4 h-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
                    <span>{forcedNotice}</span>
                  </div>
                )}

                {accessMode === 'credentials' || !isMockMode ? (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="rounded-xl border border-[#EAB308]/45 bg-[#FEF9C3]/40 p-4 text-xs text-[#111827] leading-relaxed">
                      Todos los Docentes y Estudiantes se crean y bloquean exclusivamente desde{' '}
                      <strong className="font-semibold">Administrador → Usuarios y Roles</strong>{' '}
                      (máximo <span className="font-mono font-semibold tabular-nums">{MAX_TEST_USERS_LIMIT}</span> cuentas piloto). Si acabas de crear una cuenta o aplicar una clave temporal, puedes ingresar aquí con su correo y clave temporal.
                    </div>

                    <div>
                      <label
                        htmlFor="login-email-input"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Correo institucional, código, documento o usuario
                      </label>
                      <div className="relative">
                        <Mail
                          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                        <input
                          id="login-email-input"
                          type="text"
                          autoComplete="username"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="correo@entrerisasycuentas.edu.co, código o nombre"
                          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-[#111827] focus:outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="login-password-input"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Contraseña o clave temporal asignada
                      </label>
                      <div className="relative">
                        <KeyRound
                          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                        <input
                          id="login-password-input"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="Ingresa tu contraseña personal o temporal"
                          className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-[#111827] focus:outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label="Mostrar u ocultar contraseña"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {errorMsg && (
                      <div
                        role="alert"
                        className="rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#991B1B] flex items-center gap-2"
                      >
                        <Lock className="w-4 h-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <p className="text-xs text-slate-500">
                        Si ingresas con clave temporal creada por Administración, verás el aviso de primer ingreso para actualizarla en tu perfil.
                      </p>
                      <button
                        type="submit"
                        disabled={isVerifying}
                        className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>{isVerifying ? 'Verificando hash...' : 'Iniciar sesión'}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#EA580C]/30 bg-[#EA580C]/5 p-4 text-xs text-[#111827] leading-relaxed">
                      <strong className="font-semibold">Selector directo del directorio (modo pruebas):</strong>{' '}
                      reconoce automáticamente todas las cuentas activas creadas por Administración (Estudiantes, Docentes y Administrador) para probar sus paneles y el flujo de primer ingreso.
                    </div>

                    {errorMsg && (
                      <div
                        role="alert"
                        className="rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#991B1B] flex items-center gap-2"
                      >
                        <Lock className="w-4 h-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 max-h-80 overflow-y-auto">
                      {institutionalUsers.map((usr) => {
                        const isBlocked = usr.status !== 'Activo';
                        const roleLabel = ROLE_DEFINITIONS[usr.role].label;
                        const roleAccent =
                          usr.role === UserRole.ESTUDIANTE
                            ? 'text-[#EA580C]'
                            : usr.role === UserRole.DOCENTE
                              ? 'text-[#111827]'
                              : 'text-[#B45309]';

                        return (
                          <div
                            key={usr.id}
                            className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC]"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className={`font-semibold ${roleAccent}`}>{roleLabel}</span>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="font-mono text-slate-500">{usr.code}</span>
                                {usr.debeCambiarClave && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-300">·</span>
                                    <span className="font-semibold text-[#F97316]">
                                      Primer ingreso / clave temporal
                                    </span>
                                  </>
                                )}
                                {isBlocked && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-300">·</span>
                                    <span className="font-semibold text-[#DC2626]">Bloqueado</span>
                                  </>
                                )}
                              </div>
                              <p className="font-display text-sm font-bold text-[#111827] truncate">
                                {usr.fullName}
                              </p>
                              <p className="text-xs text-slate-500 truncate">{usr.email}</p>
                            </div>

                            <button
                              type="button"
                              disabled={isBlocked}
                              onClick={() => handleDirectoryQuickEnter(usr)}
                              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 ${
                                isBlocked
                                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                  : 'bg-[#EA580C] hover:bg-[#C2410C] text-white cursor-pointer'
                              }`}
                            >
                              <span>Entrar como {roleLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {institutionalUsers.length === 1 && (
                      <p className="text-xs text-slate-500">
                        Aún no hay Estudiantes ni Docentes registrados. Ingresa como Administrador y créalos en <strong className="text-[#111827]">Usuarios y Roles</strong> para verlos aquí.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                  <p className="font-display font-bold text-[#111827]">Administrador</p>
                  <p className="text-slate-600 mt-1">
                    Crea y bloquea Docentes y Estudiantes, materias y auditoría.
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                  <p className="font-display font-bold text-[#111827]">Docente</p>
                  <p className="text-slate-600 mt-1">
                    Publica actividades, califica entregas, foros, cuestionarios y notas.
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                  <p className="font-display font-bold text-[#111827]">Estudiante</p>
                  <p className="text-slate-600 mt-1">
                    Estudia módulos, sube entregas, consulta notas y evalúa docentes.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </section>
      </main>

      {/* Pie institucional sobrio */}
      <footer className="bg-[#111827] text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <BrandLogo variant="dark" />
            <p className="text-xs text-slate-400 pt-1">
              Fundación Universitaria de Estudios Técnicos Administrativos · Aula Virtual
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300">
            <a href="#portada-inicio" className="hover:text-[#FACC15] transition-colors">
              Inicio
            </a>
            <a href="#portada-ejes" className="hover:text-[#FACC15] transition-colors">
              Ejes formativos
            </a>
            <a href="#portada-tecnologia" className="hover:text-[#FACC15] transition-colors">
              Gestión y analítica
            </a>
            <a href="#portada-calificacion" className="hover:text-[#FACC15] transition-colors">
              Calificación
            </a>
            <a href="#portada-acceso" className="hover:text-[#FACC15] transition-colors">
              Acceso al aula
            </a>
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
              <span>Control RBAC activo</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
