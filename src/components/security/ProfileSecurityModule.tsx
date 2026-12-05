import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { ROLE_DEFINITIONS } from '../../data/mockUsers';
import { accountSecurityService } from '../../services/accountSecurityService';
import { AuthSession } from '../../types/auth';
import { CourseDetail, InstitutionalUserRecord } from '../../types/classroom';
import { SafeAvatar } from '../common/SafeAvatar';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

interface ProfileSecurityModuleProps {
  session: AuthSession;
  users: InstitutionalUserRecord[];
  courses: CourseDetail[];
  onPasswordChanged: (updatedUser: InstitutionalUserRecord) => void;
}

export function ProfileSecurityModule({
  session,
  users,
  courses,
  onPasswordChanged,
}: ProfileSecurityModuleProps) {
  const ownRecord = users.find((u) => u.id === session.user.id);
  const roleLabel = ROLE_DEFINITIONS[session.user.role].label;

  const assignedCourseIds =
    ownRecord?.assignedCourseIds ?? session.user.assignedCourseIds ?? [];
  const assignedCourses = courses.filter((c) => assignedCourseIds.includes(c.id));

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);
    setIsUpdating(true);

    try {
      const result = await accountSecurityService.changeOwnPassword(
        session,
        users,
        currentPassword,
        newPassword,
        confirmPassword
      );

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      onPasswordChanged(result.data);
      // Limpiar inmediatamente los campos sensibles de memoria del formulario
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setSuccessMsg(
        'Contraseña actualizada correctamente mediante hash criptográfico seguro. Tu cuenta ya cuenta con clave definitiva.'
      );
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#111827]">
          Mi Perfil y Seguridad de Cuenta
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Consulta tu información institucional verificada y actualiza tu contraseña de acceso de forma segura.
        </p>
      </div>

      {/* Aviso prioritario si ingresó con una contraseña temporal creada por Administración */}
      {ownRecord?.debeCambiarClave && (
        <section
          role="alert"
          className="bg-[#111827] text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <AlertTriangle className="w-6 h-6 text-[#FACC15] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#FACC15]">
                Aviso prioritario de seguridad · Clave temporal activa
              </p>
              <h3 className="font-display text-base font-bold">
                Actualiza tu contraseña temporal de inmediato
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Tu cuenta fue creada o restablecida con una clave temporal por Administración. Por seguridad, establece una contraseña personal definitiva usando el formulario de abajo.
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Columna izquierda: Datos institucionales de solo lectura (anti-escalada) */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-5 self-start">
          <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
            <SafeAvatar
              src={session.user.avatarUrl}
              alt={`Foto de ${session.user.fullName}`}
              fullName={session.user.fullName}
              sizeClass="h-16 w-16"
            />
            <div className="min-w-0">
              <p className="font-mono text-xs font-semibold text-[#EA580C]">
                {ownRecord?.code ?? session.user.institutionalCode}
              </p>
              <h3 className="font-display text-lg font-bold text-[#111827] truncate">
                {ownRecord?.fullName ?? session.user.fullName}
              </h3>
              <p className="text-xs text-slate-600 truncate">
                {roleLabel} · {ownRecord?.status ?? 'Activo'}
              </p>
            </div>
          </div>

          <dl className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-slate-500">Documento de identidad</dt>
              <dd className="font-mono font-semibold text-[#111827] tabular-nums">
                {ownRecord?.documentId ?? session.user.documentId ?? 'Registrado'}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-slate-500">Correo institucional</dt>
              <dd className="font-medium text-[#111827] break-all sm:text-right">
                {ownRecord?.email ?? session.user.email}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-slate-500">Programa / Unidad</dt>
              <dd className="font-medium text-[#111827] sm:text-right">
                {ownRecord?.department ?? session.user.programOrDepartment}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-slate-500">Último cambio de clave</dt>
              <dd className="font-medium text-slate-700">
                {ownRecord?.lastPasswordChangeAt ?? 'Verificado'}
              </dd>
            </div>
          </dl>

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <p className="text-xs font-semibold text-[#111827] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
              <span>Cursos asignados ({assignedCourses.length})</span>
            </p>
            {assignedCourses.length === 0 ? (
              <p className="text-xs text-slate-500">
                No tienes cursos vinculados todavía.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-slate-700">
                {assignedCourses.map((c) => (
                  <li key={c.id} className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#EA580C]">{c.code}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="truncate">{c.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 text-xs text-slate-600 flex items-start gap-2">
            <Lock className="w-4 h-4 text-[#111827] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Tu rol, asignaturas y datos de identificación son administrados exclusivamente por Dirección Académica para prevenir cambios no autorizados.
            </span>
          </div>
        </section>

        {/* Columna derecha: Cambio de contraseña con verificación actual + fortaleza */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#F97316]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[#111827]">
                Cambiar Contraseña de Acceso
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
              <span>
                Validación mediante hash SHA-256 con salt único. Nunca exponemos contraseñas en texto plano.
              </span>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="profile-current-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Contraseña actual (o clave temporal recibida)
              </label>
              <div className="relative">
                <input
                  id="profile-current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña actual"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  aria-label="Mostrar u ocultar contraseña actual"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Si olvidaste tu clave actual o ingresas desde el selector rápido de demostración, solicita al Administrador restablecer una clave temporal en Usuarios y Roles.
              </p>
            </div>

            <div>
              <label
                htmlFor="profile-new-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nueva contraseña
              </label>
              <div className="relative">
                <input
                  id="profile-new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Crea una contraseña diferente a la anterior"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label="Mostrar u ocultar nueva contraseña"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <PasswordStrengthMeter password={newPassword} />

            <div>
              <label
                htmlFor="profile-confirm-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Confirmar nueva contraseña
              </label>
              <div className="relative">
                <input
                  id="profile-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite exactamente la nueva contraseña"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label="Mostrar u ocultar confirmación"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#991B1B]"
              >
                {formError}
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <UserCheck className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                <span>Cuenta protegida: {session.user.institutionalCode}</span>
              </span>

              <button
                type="submit"
                disabled={isUpdating}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto"
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                <span>{isUpdating ? 'Verificando...' : 'Actualizar contraseña'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
