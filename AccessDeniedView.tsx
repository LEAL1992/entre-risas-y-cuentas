import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { ROLE_DEFINITIONS } from '../../data/mockUsers';
import { RouteGuardResult, UserRole } from '../../types/auth';

interface AccessDeniedViewProps {
  currentRole: UserRole;
  attemptedRouteId: string;
  guardResult: RouteGuardResult;
  onReturnHome: () => void;
}

export function AccessDeniedView({
  currentRole,
  attemptedRouteId,
  guardResult,
  onReturnHome,
}: AccessDeniedViewProps) {
  const currentRoleLabel = ROLE_DEFINITIONS[currentRole].label;
  const requiredRoleLabels =
    guardResult.requiredRoles?.map((r) => ROLE_DEFINITIONS[r].label).join(', ') ??
    'Rol superior autorizado';

  return (
    <div className="max-w-2xl mx-auto my-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
      <div className="flex items-start gap-4">
        <div className="h-12 w-12 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-6 h-6 text-[#DC2626]" aria-hidden="true" />
        </div>
        <div>
          <p className="text-xs font-semibold text-[#DC2626]">
            Control de Acceso Basado en Roles (RBAC)
          </p>
          <h2 className="font-display text-2xl font-bold text-[#111827] mt-1">
            Acceso Restringido a esta Ruta
          </h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            {guardResult.reason ??
              'No cuentas con los permisos necesarios para visualizar este módulo.'}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <p className="text-slate-500">Ruta solicitada</p>
          <p className="font-mono font-semibold text-[#111827] mt-1">{attemptedRouteId}</p>
        </div>
        <div>
          <p className="text-slate-500">Tu rol actual</p>
          <p className="font-semibold text-[#111827] mt-1">{currentRoleLabel}</p>
        </div>
        <div>
          <p className="text-slate-500">Roles permitidos</p>
          <p className="font-semibold text-[#111827] mt-1">{requiredRoleLabels}</p>
        </div>
        <div>
          <p className="text-slate-500">Permiso requerido</p>
          <p className="font-mono text-[#111827] mt-1">
            {guardResult.requiredPermission ?? 'No especificado'}
          </p>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onReturnHome}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver a mi Panel Autorizado</span>
        </button>
      </div>
    </div>
  );
}
