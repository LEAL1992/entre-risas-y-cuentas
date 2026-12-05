import { useEffect } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  Compass,
  Cpu,
  FileCheck2,
  FolderKanban,
  GraduationCap,
  KeyRound,
  Layers,
  LayoutDashboard,
  Library,
  LogOut,
  MessageSquare,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
  ThumbsUp,
  UserCog,
  Users,
  Video,
  X,
} from 'lucide-react';
import { ROLE_DEFINITIONS } from '../../data/mockUsers';
import { AuthSession, UserRole } from '../../types/auth';
import { AppRoute, NavIconName } from '../../types/classroom';
import { authService } from '../../services/authService';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  session: AuthSession;
  activeRouteId: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (routeId: string) => void;
  onLogout: () => void;
}

const ICON_MAP: Record<NavIconName, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  BookOpen,
  ClipboardCheck,
  Award,
  Cpu,
  CalendarCheck,
  Users,
  FileCheck2,
  FolderKanban,
  BarChart3,
  Building2,
  UserCog,
  GraduationCap,
  ShieldCheck,
  Settings,
  Video,
  KeyRound,
  Library,
  Layers,
  Compass,
  MessageSquare,
  Star,
  ThumbsUp,
};

export function Sidebar({
  session,
  activeRouteId,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onLogout,
}: SidebarProps) {
  const visibleRoutes = authService.getVisibleRoutesForRole(session.user.role);
  const roleDef = ROLE_DEFINITIONS[session.user.role];

  // Agrupar rutas permitidas por sección manteniendo el orden original
  const groupedSections = visibleRoutes.reduce<Array<{ section: string; routes: AppRoute[] }>>(
    (acc, route) => {
      const existing = acc.find((item) => item.section === route.section);
      if (existing) {
        existing.routes.push(route);
      } else {
        acc.push({ section: route.section, routes: [route] });
      }
      return acc;
    },
    []
  );

  // Ruta externa al rol actual para que el usuario pueda verificar en vivo la guardia RBAC
  const forbiddenSampleRouteId =
    session.user.role === UserRole.ADMINISTRADOR ? 'est-entregas' : 'adm-seguridad';

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const handleSelectRoute = (routeId: string) => {
    onNavigate(routeId);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-[100dvh] bg-[#111827] text-white w-[264px] max-w-[85vw]">
      {/* Marca institucional */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
        <BrandLogo variant="dark" />
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Cerrar menú lateral"
          className="lg:hidden h-11 w-11 -mr-2 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Identificador estricto del rol activo */}
      <div className="px-5 py-4 border-b border-white/10">
        <p className="text-[11px] font-semibold text-[#FACC15] tracking-wide">
          Sesión autorizada
        </p>
        <p className="font-display text-sm font-bold text-white mt-0.5 truncate">
          Rol {roleDef.label}
        </p>
        <p className="text-xs text-slate-300 truncate mt-0.5 font-mono tabular-nums">
          {session.user.institutionalCode}
        </p>
      </div>

      {/* Navegación filtrada exclusivamente por rol */}
      <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {groupedSections.map((group) => (
          <div key={group.section}>
            <p className="px-3 mb-2 text-[11px] font-semibold text-slate-400 tracking-wide">
              {group.section}
            </p>
            <ul className="space-y-1">
              {group.routes.map((route) => {
                const Icon = ICON_MAP[route.icon];
                const isActive = activeRouteId === route.id;

                return (
                  <li key={route.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectRoute(route.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#FACC15] ${
                        isActive
                          ? 'bg-[#EA580C]/20 text-white border border-[#F97316]/60'
                          : 'text-slate-300 hover:text-white hover:bg-white/8 border border-transparent'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#FACC15]' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{route.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Pie del menú: prueba de guardia RBAC y cierre de sesión */}
      <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectRoute(forbiddenSampleRouteId)}
          className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap"
          title="Simula intentar abrir una ruta perteneciente a otro rol"
        >
          <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />
          <span className="truncate">Probar bloqueo de ruta</span>
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 text-[#F97316] shrink-0" aria-hidden="true" />
          <span>Cambiar rol / Salir</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Barra lateral fija en computador */}
      <aside className="no-print hidden lg:flex lg:shrink-0 lg:sticky lg:top-0 lg:h-[100dvh]">
        {sidebarContent}
      </aside>

      {/* Drawer deslizable en celular/tablet */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
          className="no-print fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-[100dvh] shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
