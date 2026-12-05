import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Pencil,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  UserPlus,
} from 'lucide-react';
import { ROLE_DEFINITIONS } from '../../data/mockUsers';
import { accountSecurityService } from '../../services/accountSecurityService';
import { AuthSession, UserRole } from '../../types/auth';
import { CourseDetail, InstitutionalUserRecord } from '../../types/classroom';
import { AccessDeniedView } from '../security/AccessDeniedView';
import { PasswordStrengthMeter } from '../security/PasswordStrengthMeter';

interface AdminUsersModuleProps {
  session: AuthSession;
  users: InstitutionalUserRecord[];
  courses: CourseDetail[];
  searchQuery: string;
  onClearSearch: () => void;
  onCreateUser: (newUser: InstitutionalUserRecord) => void;
  onUpdateUser: (updatedUser: InstitutionalUserRecord, auditNote: string) => void;
  onReturnHome: () => void;
}

export function AdminUsersModule({
  session,
  users,
  courses,
  searchQuery,
  onClearSearch,
  onCreateUser,
  onUpdateUser,
  onReturnHome,
}: AdminUsersModuleProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Activo' | 'Bloqueado'>('all');

  // Formulario de creación de usuario
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newDocumentId, setNewDocumentId] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole.ESTUDIANTE | UserRole.DOCENTE>(
    UserRole.ESTUDIANTE
  );
  const [newDepartment, setNewDepartment] = useState('Téc. Contabilidad Digital');
  const [newCourseIds, setNewCourseIds] = useState<string[]>([]);
  const [newTempPassword, setNewTempPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);

  // Paneles de acciones administrativas por fila
  const [activeAction, setActiveAction] = useState<{
    userId: string;
    mode: 'edit' | 'courses' | 'reset' | 'block';
  } | null>(null);

  const [editFullName, setEditFullName] = useState('');
  const [editDocumentId, setEditDocumentId] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [reassignIds, setReassignIds] = useState<string[]>([]);
  const [resetTempPass, setResetTempPass] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [isApplyingReset, setIsApplyingReset] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const combinedQuery = (localSearch || searchQuery).trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (combinedQuery) {
        const courseCodes = u.assignedCourseIds
          .map((id) => courses.find((c) => c.id === id)?.code ?? '')
          .join(' ');
        const haystack =
          `${u.fullName} ${u.documentId} ${u.code} ${u.email} ${u.department} ${courseCodes}`.toLowerCase();
        if (!haystack.includes(combinedQuery)) return false;
      }
      return true;
    });
  }, [users, roleFilter, statusFilter, combinedQuery, courses]);

  // Defensa en profundidad contra escalada de privilegios en componente
  if (!accountSecurityService.isAdminAuthorized(session)) {
    return (
      <AccessDeniedView
        currentRole={session.user.role}
        attemptedRouteId="/administrador/usuarios"
        guardResult={{
          allowed: false,
          reason:
            'Solo el rol Administrador puede acceder al directorio y gestión de cuentas institucionales.',
        }}
        onReturnHome={onReturnHome}
      />
    );
  }

  const resetStrength = accountSecurityService.evaluatePasswordStrength(resetTempPass);
  const quota = accountSecurityService.getUserQuotaStatus(users);
  const activeCount = users.filter((u) => u.status === 'Activo').length;
  const blockedCount = users.filter((u) => u.status === 'Bloqueado').length;
  const pendingPasswordCount = users.filter((u) => u.debeCambiarClave).length;

  const toggleCourseSelection = (
    courseId: string,
    current: string[],
    setter: (next: string[]) => void
  ) => {
    if (current.includes(courseId)) {
      setter(current.filter((id) => id !== courseId));
    } else {
      setter([...current, courseId]);
    }
  };

  const resetCreateForm = () => {
    setNewFullName('');
    setNewDocumentId('');
    setNewEmail('');
    setNewRole(UserRole.ESTUDIANTE);
    setNewDepartment('Téc. Contabilidad Digital');
    setNewCourseIds([]);
    setNewTempPassword('');
    setShowNewPassword(false);
    setCreateError(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (quota.isAtLimit) {
      setCreateError(
        `Límite de fase de pruebas alcanzado: máximo ${quota.limit} usuarios permitidos entre Docentes, Administrador y Estudiantes.`
      );
      return;
    }

    setIsSubmittingCreate(true);

    try {
      const result = await accountSecurityService.createInstitutionalUser(session, users, {
        fullName: newFullName,
        documentId: newDocumentId,
        email: newEmail,
        role: newRole,
        department: newDepartment,
        assignedCourseIds: newCourseIds,
        temporaryPassword: newTempPassword,
      });

      if (!result.ok) {
        setCreateError(result.error);
        return;
      }

      onCreateUser(result.data);
      // Descartar contraseña temporal de inmediato de la memoria del componente
      resetCreateForm();
      setShowCreateForm(false);
      setFeedbackBanner(
        `Cuenta de ${ROLE_DEFINITIONS[result.data.role].label} creada para ${result.data.fullName} (${result.data.code}). Ya puede ingresar desde "Correo y clave" con su contraseña temporal.`
      );
      setTimeout(() => setFeedbackBanner(null), 6000);
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const openRowAction = (
    usr: InstitutionalUserRecord,
    mode: 'edit' | 'courses' | 'reset' | 'block'
  ) => {
    setActionError(null);
    if (activeAction?.userId === usr.id && activeAction.mode === mode) {
      setActiveAction(null);
      setResetTempPass('');
      setBlockReason('');
      return;
    }

    setActiveAction({ userId: usr.id, mode });
    if (mode === 'edit') {
      setEditFullName(usr.fullName);
      setEditDocumentId(usr.documentId);
      setEditEmail(usr.email);
      setEditDepartment(usr.department);
    } else if (mode === 'courses') {
      setReassignIds([...usr.assignedCourseIds]);
    } else if (mode === 'block') {
      setBlockReason('');
    } else {
      setResetTempPass('');
      setShowResetPass(false);
    }
  };

  const handleSaveEdit = (e: React.FormEvent, usr: InstitutionalUserRecord) => {
    e.preventDefault();
    setActionError(null);
    const res = accountSecurityService.updateUserBasicDetails(session, users, usr.id, {
      fullName: editFullName,
      documentId: editDocumentId,
      email: editEmail,
      department: editDepartment,
    });
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    onUpdateUser(res.data, `Datos básicos actualizados para ${res.data.code}.`);
    setActiveAction(null);
    setFeedbackBanner(`Datos actualizados para ${res.data.fullName}.`);
    setTimeout(() => setFeedbackBanner(null), 4000);
  };

  const handleSaveCourses = (usr: InstitutionalUserRecord) => {
    setActionError(null);
    const res = accountSecurityService.reassignUserCourses(session, usr, reassignIds);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    onUpdateUser(
      res.data,
      `Cursos reasignados a ${res.data.code} (${res.data.assignedCourseIds.length} cursos).`
    );
    setActiveAction(null);
    setFeedbackBanner(`Asignación de cursos actualizada para ${res.data.fullName}.`);
    setTimeout(() => setFeedbackBanner(null), 4000);
  };

  const handleResetPassword = async (
    e: React.FormEvent,
    usr: InstitutionalUserRecord
  ) => {
    e.preventDefault();
    setActionError(null);

    if (!resetStrength.allValid) {
      setActionError(
        'La clave temporal debe cumplir los 5 requisitos de fortaleza para poder aplicarse.'
      );
      return;
    }

    setIsApplyingReset(true);
    try {
      const res = await accountSecurityService.resetTemporaryPassword(
        session,
        usr,
        resetTempPass
      );
      if (!res.ok) {
        setActionError(res.error);
        return;
      }
      setResetTempPass('');
      setShowResetPass(false);
      onUpdateUser(
        res.data,
        `Contraseña temporal aplicada y guardada para ${res.data.code} (debeCambiarClave: true).`
      );
      setActiveAction(null);
      setFeedbackBanner(
        `Clave temporal aplicada y guardada para ${res.data.fullName} (${res.data.email}). Ya puede ingresar como ${ROLE_DEFINITIONS[res.data.role].label} y actualizarla en su primer ingreso.`
      );
      setTimeout(() => setFeedbackBanner(null), 6000);
    } catch {
      setActionError(
        'No se pudo cifrar y guardar la clave temporal. Verifica el formato e inténtalo de nuevo.'
      );
    } finally {
      setIsApplyingReset(false);
    }
  };

  const handleConfirmBlockToggle = (
    usr: InstitutionalUserRecord,
    reason?: string
  ) => {
    setActionError(null);
    const res = accountSecurityService.toggleUserAccountStatus(session, usr, reason);
    if (!res.ok) {
      setFeedbackBanner(null);
      setActionError(res.error);
      return;
    }
    const isNowBlocked = res.data.status === 'Bloqueado';
    onUpdateUser(
      res.data,
      isNowBlocked
        ? `Cuenta bloqueada para ${res.data.code} (${res.data.blockedReason ?? 'Administración'}).`
        : `Cuenta desbloqueada para ${res.data.code} (acceso restaurado).`
    );
    setActiveAction(null);
    setBlockReason('');
    setFeedbackBanner(
      isNowBlocked
        ? `Usuario ${res.data.fullName} bloqueado. Su acceso al aula quedó denegado y su historial académico permanece intacto.`
        : `Usuario ${res.data.fullName} desbloqueado. Ya puede ingresar nuevamente al aula virtual.`
    );
    setTimeout(() => setFeedbackBanner(null), 5000);
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Administración de Usuarios y Bloqueos de Acceso
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Único espacio autorizado para crear cuentas de Docentes y Estudiantes, asignar cursos y bloquear o desbloquear accesos al aula virtual.
          </p>
        </div>

        <button
          type="button"
          disabled={quota.isAtLimit && !showCreateForm}
          onClick={() => {
            if (showCreateForm) {
              resetCreateForm();
              setShowCreateForm(false);
            } else if (!quota.isAtLimit) {
              resetCreateForm();
              setShowCreateForm(true);
            }
          }}
          className={`inline-flex items-center justify-center gap-2 px-4 min-h-[44px] py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap w-full sm:w-auto lg:self-auto ${
            quota.isAtLimit && !showCreateForm
              ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
              : 'bg-[#F97316] hover:bg-[#EA580C] text-white cursor-pointer'
          }`}
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>
            {showCreateForm
              ? 'Cerrar formulario'
              : quota.isAtLimit
                ? `Cupo completo (${quota.total}/${quota.limit})`
                : 'Crear nuevo usuario'}
          </span>
        </button>
      </div>

      {/* Cupo máximo de entorno de pruebas (15 usuarios) */}
      <section className="bg-[#111827] text-white rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#FACC15]">
              Control de cupo piloto (Fase de pruebas)
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="font-mono font-bold text-white tabular-nums">
              {quota.total} / {quota.limit} usuarios registrados
            </span>
          </div>
          <p className="text-xs text-slate-300">
            {quota.isAtLimit
              ? 'Se alcanzó el tope máximo de 15 usuarios entre Docentes, Administrador y Estudiantes. No es posible registrar más cuentas.'
              : `Quedan ${quota.remaining} cupo${quota.remaining === 1 ? '' : 's'} disponible${quota.remaining === 1 ? '' : 's'} distribuidos entre Estudiantes (${quota.byRole.estudiante}), Docentes (${quota.byRole.docente}) y Administrador (${quota.byRole.administrador}).`}
          </p>
        </div>

        <div className="w-full md:w-56 space-y-1.5 shrink-0">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-300">
            <span>Ocupación del cupo</span>
            <span>{Math.min(100, Math.round((quota.total / quota.limit) * 100))}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                quota.isAtLimit ? 'bg-[#DC2626]' : 'bg-[#F97316]'
              }`}
              style={{ width: `${Math.min(100, Math.round((quota.total / quota.limit) * 100))}%` }}
            />
          </div>
        </div>
      </section>

      {/* Avisos de operación */}
      {feedbackBanner && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {actionError && !activeAction && (
        <div
          role="alert"
          className="rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#991B1B]"
        >
          {actionError}
        </div>
      )}

      {/* KPIs de cuentas */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Cuentas Totales (Máx. {quota.limit})</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#111827] mt-1.5 sm:mt-2 tabular-nums">
            {quota.total} / {quota.limit}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {quota.byRole.estudiante} est. · {quota.byRole.docente} doc. · {quota.byRole.administrador} adm.
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Cuentas Activas</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-emerald-700 mt-1.5 sm:mt-2 tabular-nums">
            {activeCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Acceso habilitado al aula</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Cuentas Bloqueadas</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#DC2626] mt-1.5 sm:mt-2 tabular-nums">
            {blockedCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Acceso denegado (historial intacto)</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Cambio de Clave Pendiente</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#F97316] mt-1.5 sm:mt-2 tabular-nums">
            {pendingPasswordCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Cuentas con clave temporal activa</p>
        </div>
      </section>

      {/* Formulario crear usuario (Docente o Estudiante) */}
      {showCreateForm && !quota.isAtLimit && (
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="pb-4 border-b border-slate-100">
            <h3 className="font-display text-lg font-bold text-[#111827]">
              Registrar Nueva Cuenta Institucional
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
              <span>
                La contraseña temporal se cifra inmediatamente con hash SHA-256 + salt y activa el cambio obligatorio en el primer ingreso.
              </span>
            </p>
          </div>

          <form onSubmit={handleCreateSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label
                htmlFor="create-fullname"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nombre completo
              </label>
              <input
                id="create-fullname"
                type="text"
                maxLength={90}
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="Ej. Andrés Felipe Ramírez"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="create-doc-id"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Número de identificación
              </label>
              <input
                id="create-doc-id"
                type="text"
                maxLength={24}
                value={newDocumentId}
                onChange={(e) => setNewDocumentId(e.target.value)}
                placeholder="Ej. 1029384756"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono tabular-nums"
              />
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="create-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Correo institucional
              </label>
              <input
                id="create-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="nombre@entrerisasycuentas.edu.co"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="create-role"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Rol autorizado
              </label>
              <select
                id="create-role"
                value={newRole}
                onChange={(e) =>
                  setNewRole(e.target.value as UserRole.ESTUDIANTE | UserRole.DOCENTE)
                }
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              >
                <option value={UserRole.ESTUDIANTE}>Estudiante</option>
                <option value={UserRole.DOCENTE}>Docente</option>
              </select>
            </div>

            <div className="md:col-span-8">
              <label
                htmlFor="create-department"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Programa técnico o unidad académica
              </label>
              <input
                id="create-department"
                type="text"
                maxLength={80}
                value={newDepartment}
                onChange={(e) => setNewDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="md:col-span-12">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Asignación inicial de cursos
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {courses.map((course) => {
                  const checked = newCourseIds.includes(course.id);
                  return (
                    <label
                      key={course.id}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#EA580C] bg-[#EA580C]/5 text-[#111827]'
                          : 'border-slate-200 bg-[#F8FAFC] text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          toggleCourseSelection(course.id, newCourseIds, setNewCourseIds)
                        }
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#111827] focus:ring-[#EA580C]"
                      />
                      <span>
                        <strong className="font-mono block text-[#EA580C]">
                          {course.code}
                        </strong>
                        <span className="font-medium">{course.title}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-12 space-y-3">
              <div>
                <label
                  htmlFor="create-temp-pass"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Contraseña temporal inicial (se guardará únicamente su hash)
                </label>
                <div className="relative max-w-md">
                  <input
                    id="create-temp-pass"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newTempPassword}
                    onChange={(e) => setNewTempPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres, mayús, minús, número y símbolo"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={
                      showNewPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showNewPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <PasswordStrengthMeter password={newTempPassword} />
            </div>

            {createError && (
              <div
                role="alert"
                className="md:col-span-12 rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#991B1B]"
              >
                {createError}
              </div>
            )}

            <div className="md:col-span-12 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  resetCreateForm();
                  setShowCreateForm(false);
                }}
                className="px-4 min-h-[44px] py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer w-full sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmittingCreate}
                className="px-5 min-h-[44px] py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer w-full sm:w-auto"
              >
                {isSubmittingCreate ? 'Cifrando credencial...' : 'Crear cuenta segura'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Barra de búsqueda y filtros por rol y estado */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 w-full lg:max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Buscar por nombre, documento, código, correo o curso..."
            aria-label="Filtrar directorio de usuarios"
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 w-full lg:w-auto">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 max-w-full overflow-x-auto">
            {[
              { id: 'all', label: 'Todos' },
              { id: UserRole.DOCENTE, label: 'Docentes' },
              { id: UserRole.ESTUDIANTE, label: 'Estudiantes' },
              { id: UserRole.ADMINISTRADOR, label: 'Admins' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id as 'all' | UserRole)}
                className={`px-3 min-h-[36px] py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  roleFilter === tab.id
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar por estado de cuenta"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'Activo' | 'Bloqueado')
            }
            className="w-full sm:w-auto px-3 min-h-[40px] py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-[#F8FAFC] focus:outline-none focus:border-[#EA580C]"
          >
            <option value="all">Estado: Todos</option>
            <option value="Activo">Solo Activos</option>
            <option value="Bloqueado">Solo Bloqueados</option>
          </select>
        </div>
      </section>

      {/* Tabla / Listado de usuarios */}
      {filteredUsers.length === 0 ? (
        <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <p className="font-display font-semibold text-[#111827]">
            No hay cuentas que coincidan con la búsqueda actual
          </p>
          <p className="text-xs text-slate-500">
            Limpia los filtros para visualizar todo el directorio de docentes y estudiantes.
          </p>
          <button
            type="button"
            onClick={() => {
              setLocalSearch('');
              setRoleFilter('all');
              setStatusFilter('all');
              onClearSearch();
            }}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#111827] hover:border-[#EA580C] cursor-pointer"
          >
            Restablecer filtros
          </button>
        </section>
      ) : (
        <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {filteredUsers.map((usr) => {
            const assignedCourseLabels = usr.assignedCourseIds
              .map((id) => courses.find((c) => c.id === id)?.code)
              .filter(Boolean);
            const isEditingRow = activeAction?.userId === usr.id;

            return (
              <div key={usr.id} className="p-5 sm:px-6 space-y-4">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#EA580C] tabular-nums">
                        {usr.code}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        Doc. {usr.documentId}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-semibold text-[#111827]">
                        {ROLE_DEFINITIONS[usr.role].label}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          usr.status === 'Activo' ? 'text-emerald-700' : 'text-[#DC2626]'
                        }`}
                      >
                        {usr.status === 'Bloqueado' && (
                          <Lock className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{usr.status}</span>
                      </span>
                      {usr.debeCambiarClave && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#F97316]">
                            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {usr.lastPasswordChangeAt?.startsWith('Clave temporal aplicada')
                                ? `${usr.lastPasswordChangeAt} (pendiente cambio usuario)`
                                : 'Clave temporal pendiente'}
                            </span>
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display text-base font-bold text-[#111827]">
                      {usr.fullName}
                    </h3>

                    <p className="text-xs text-slate-600">
                      {usr.email} · {usr.department}
                    </p>

                    <p className="text-xs text-slate-500">
                      Cursos asignados:{' '}
                      <strong className="font-mono text-[#111827]">
                        {assignedCourseLabels.length > 0
                          ? assignedCourseLabels.join(', ')
                          : 'Gobierno general / Sin asignaturas'}
                      </strong>{' '}
                      · Último acceso: <span className="tabular-nums">{usr.lastAccess}</span>
                      {usr.lastPasswordChangeAt && (
                        <>
                          {' '}
                          · Credencial:{' '}
                          <span className="font-medium text-slate-700">
                            {usr.lastPasswordChangeAt}
                          </span>
                        </>
                      )}
                    </p>

                    {usr.status === 'Bloqueado' && (
                      <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#DC2626]/30 rounded-lg px-3 py-1.5 inline-block">
                        <strong>Bloqueo activo:</strong>{' '}
                        {usr.blockedReason ?? 'Bloqueado por Administración'}
                        {usr.blockedAtLabel ? ` (${usr.blockedAtLabel})` : ''}
                      </p>
                    )}
                  </div>

                  {/* Botones de acciones administrativas */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openRowAction(usr, 'edit')}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[40px] py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                      <span>Editar</span>
                    </button>

                    {usr.role !== UserRole.ADMINISTRADOR && (
                      <button
                        type="button"
                        onClick={() => openRowAction(usr, 'courses')}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[40px] py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                        <span>Cursos</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openRowAction(usr, 'reset')}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[40px] py-2 rounded-xl border border-slate-200 hover:border-[#F97316] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#F97316]" aria-hidden="true" />
                      <span>Clave temporal</span>
                    </button>

                    {usr.role !== UserRole.ADMINISTRADOR && (
                      usr.status === 'Activo' ? (
                        <button
                          type="button"
                          onClick={() => openRowAction(usr, 'block')}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] py-2 rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] hover:bg-[#DC2626] text-[#DC2626] hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Bloquear</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleConfirmBlockToggle(usr)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Desbloquear</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Panel inline: Confirmar bloqueo de usuario con motivo */}
                {isEditingRow && activeAction?.mode === 'block' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleConfirmBlockToggle(usr, blockReason);
                    }}
                    className="rounded-xl bg-[#FEF2F2] border border-[#DC2626]/30 p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                      <div className="flex-1">
                        <label
                          htmlFor={`block-reason-${usr.id}`}
                          className="block text-xs font-semibold text-[#991B1B] mb-1"
                        >
                          Bloquear acceso a {usr.fullName} ({ROLE_DEFINITIONS[usr.role].label}) — Motivo opcional
                        </label>
                        <input
                          id={`block-reason-${usr.id}`}
                          type="text"
                          maxLength={140}
                          value={blockReason}
                          onChange={(e) => setBlockReason(e.target.value)}
                          placeholder="Ej. Suspensión preventiva, retiro de semestre o solicitud administrativa"
                          className="w-full min-h-[40px] px-3 py-2 text-xs rounded-lg border border-[#DC2626]/30 bg-white text-[#111827] focus:outline-none focus:border-[#DC2626]"
                        />
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAction(null);
                            setBlockReason('');
                          }}
                          className="min-h-[40px] px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Confirmar bloqueo
                        </button>
                      </div>
                    </div>
                    {actionError && (
                      <p role="alert" className="text-xs font-semibold text-[#991B1B]">
                        {actionError}
                      </p>
                    )}
                  </form>
                )}

                {/* Panel inline: Editar datos básicos */}
                {isEditingRow && activeAction?.mode === 'edit' && (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, usr)}
                    className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                  >
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Nombre completo
                      </label>
                      <input
                        type="text"
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Documento
                      </label>
                      <input
                        type="text"
                        value={editDocumentId}
                        onChange={(e) => setEditDocumentId(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Correo institucional
                      </label>
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Programa / Unidad
                      </label>
                      <input
                        type="text"
                        value={editDepartment}
                        onChange={(e) => setEditDepartment(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                    {actionError && (
                      <p role="alert" className="sm:col-span-2 lg:col-span-4 text-xs font-semibold text-[#9A3412]">
                        {actionError}
                      </p>
                    )}
                    <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveAction(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-lg bg-[#111827] text-white text-xs font-semibold cursor-pointer"
                      >
                        Guardar datos
                      </button>
                    </div>
                  </form>
                )}

                {/* Panel inline: Reasignar cursos */}
                {isEditingRow && activeAction?.mode === 'courses' && (
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-3">
                    <p className="text-xs font-semibold text-[#111827]">
                      Reasignar cursos para {usr.fullName} ({ROLE_DEFINITIONS[usr.role].label})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {courses.map((c) => (
                        <label
                          key={c.id}
                          className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-white text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={reassignIds.includes(c.id)}
                            onChange={() =>
                              toggleCourseSelection(c.id, reassignIds, setReassignIds)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#111827]"
                          />
                          <span>
                            <strong className="font-mono text-[#EA580C]">{c.code}</strong> ·{' '}
                            {c.title}
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveAction(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveCourses(usr)}
                        className="px-4 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                      >
                        Guardar asignación
                      </button>
                    </div>
                  </div>
                )}

                {/* Panel inline: Restablecer contraseña temporal */}
                {isEditingRow && activeAction?.mode === 'reset' && (
                  <form
                    onSubmit={(e) => handleResetPassword(e, usr)}
                    className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                      <div className="flex-1 max-w-md">
                        <label
                          htmlFor={`reset-pass-${usr.id}`}
                          className="block text-xs font-semibold text-[#111827] mb-1"
                        >
                          Nueva contraseña temporal para {usr.fullName}
                        </label>
                        <div className="relative">
                          <input
                            id={`reset-pass-${usr.id}`}
                            type={showResetPass ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={resetTempPass}
                            onChange={(e) => setResetTempPass(e.target.value)}
                            placeholder="Ingresa clave temporal segura"
                            className="w-full pl-3.5 pr-10 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#EA580C]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowResetPass((prev) => !prev)}
                            aria-label="Mostrar u ocultar clave temporal"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            {showResetPass ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAction(null);
                            setResetTempPass('');
                            setActionError(null);
                          }}
                          className="px-3 min-h-[40px] py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={!resetStrength.allValid || isApplyingReset}
                          className={`px-4 min-h-[40px] py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            resetStrength.allValid && !isApplyingReset
                              ? 'bg-[#F97316] hover:bg-[#EA580C] text-white cursor-pointer'
                              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isApplyingReset ? 'Aplicando clave...' : 'Aplicar clave temporal'}
                        </button>
                      </div>
                    </div>

                    <PasswordStrengthMeter password={resetTempPass} />

                    <p
                      className={`text-xs font-medium ${
                        resetStrength.allValid ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {resetStrength.allValid
                        ? 'Requisitos cumplidos (5/5). Haz clic en "Aplicar clave temporal" para guardar el hash y habilitar el acceso.'
                        : 'Completa los 5 criterios de fortaleza para habilitar el botón "Aplicar clave temporal".'}
                    </p>

                    {actionError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-[#DC2626]/40 bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B]"
                      >
                        {actionError}
                      </div>
                    )}
                  </form>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
