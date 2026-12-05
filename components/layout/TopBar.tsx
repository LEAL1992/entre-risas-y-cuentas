import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  ChevronDown,
  Cpu,
  Info,
  KeyRound,
  LogOut,
  Menu,
  Search,
  Users,
  X,
} from 'lucide-react';
import { databaseConfig } from '../../config/databaseConfig';
import { ROLE_DEFINITIONS } from '../../data/mockUsers';
import { authService } from '../../services/authService';
import { AuthSession, UserRole } from '../../types/auth';
import { InstitutionalUserRecord, NotificationItem } from '../../types/classroom';
import { SafeAvatar } from '../common/SafeAvatar';

interface TopBarProps {
  session: AuthSession;
  pageTitle: string;
  breadcrumb: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onNavigate: (routeId: string) => void;
  onLogout: () => void;
  onOpenMobileMenu: () => void;
  directoryUsers?: InstitutionalUserRecord[];
  onSwitchDirectoryUser?: (user: InstitutionalUserRecord) => void;
}

export function TopBar({
  session,
  pageTitle,
  breadcrumb,
  searchQuery,
  onSearchChange,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNavigate,
  onLogout,
  onOpenMobileMenu,
  directoryUsers,
  onSwitchDirectoryUser,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visibleRoutes = authService.getVisibleRoutesForRole(session.user.role);
  const trimmedSearch = searchQuery.trim().toLowerCase();
  const matchingRoutes = trimmedSearch
    ? visibleRoutes.filter(
        (r) =>
          r.label.toLowerCase().includes(trimmedSearch) ||
          r.section.toLowerCase().includes(trimmedSearch) ||
          r.path.toLowerCase().includes(trimmedSearch)
      )
    : [];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (mobileSearchRef.current && !mobileSearchRef.current.contains(target)) {
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const renderSeverityIcon = (severity: NotificationItem['severity']) => {
    if (severity === 'urgent') {
      return <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />;
    }
    if (severity === 'tech') {
      return <Cpu className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />;
    }
    return <Info className="w-4 h-4 text-[#111827] shrink-0 mt-0.5" aria-hidden="true" />;
  };

  return (
    <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
      {/* Zona 1: Botón menú móvil + Contexto de ruta */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú lateral"
          className="lg:hidden h-11 w-11 -ml-1.5 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <p className="text-[11px] font-medium text-slate-500 truncate hidden sm:block">
            {breadcrumb}
          </p>
          <h1 className="font-display text-sm sm:text-lg font-bold text-[#111827] truncate">
            {pageTitle}
          </h1>
        </div>
      </div>

      {/* Zona 2: Buscador global rápido (Tablet/PC) */}
      <div className="hidden md:flex flex-1 max-w-sm mx-4" ref={searchRef}>
        <div className="relative w-full">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setSearchFocused(true);
            }}
            placeholder="Buscador rápido: cursos, notas, entregas..."
            aria-label="Buscador global rápido"
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] text-[#111827] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/20 transition-colors"
          />

          {searchFocused && matchingRoutes.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden z-40">
              <p className="px-3.5 py-2 text-[11px] font-semibold text-slate-400 border-b border-slate-100">
                Accesos rápidos permitidos
              </p>
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {matchingRoutes.map((route) => (
                  <button
                    key={route.id}
                    type="button"
                    onClick={() => {
                      onNavigate(route.id);
                      setSearchFocused(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-xs cursor-pointer"
                  >
                    <span className="font-semibold text-[#111827] truncate">{route.label}</span>
                    <span className="font-mono text-[11px] text-[#EA580C] shrink-0">
                      {route.section}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Zona 3: Buscador móvil + Notificaciones + Perfil de usuario */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Buscador expandible para celulares */}
        <div className="md:hidden relative" ref={mobileSearchRef}>
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((prev) => !prev);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            aria-label="Abrir buscador rápido"
            aria-expanded={mobileSearchOpen}
            className={`relative h-11 w-11 rounded-xl border flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C] ${
              mobileSearchOpen || searchQuery.trim()
                ? 'border-[#EA580C] bg-[#EA580C]/10 text-[#EA580C]'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-[#111827]'
            }`}
          >
            <Search className="w-5 h-5" />
          </button>

          {mobileSearchOpen && (
            <div
              role="region"
              aria-label="Buscador global móvil"
              className="fixed inset-x-3 top-[4.25rem] bg-white rounded-2xl border border-slate-200 shadow-lg p-3 space-y-2.5 z-40"
            >
              <div className="relative flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Buscar cursos, notas, entregas..."
                    aria-label="Buscador global móvil"
                    className="w-full min-h-[44px] pl-9 pr-9 py-2 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] text-[#111827] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#EA580C]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      aria-label="Limpiar búsqueda"
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-[#111827]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSearchOpen(false)}
                  aria-label="Cerrar buscador"
                  className="h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
                >
                  Cerrar
                </button>
              </div>

              {matchingRoutes.length > 0 && (
                <div className="rounded-xl border border-slate-100 divide-y divide-slate-100 max-h-52 overflow-y-auto">
                  {matchingRoutes.map((route) => (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => {
                        onNavigate(route.id);
                        setMobileSearchOpen(false);
                      }}
                      className="w-full min-h-[44px] text-left px-3 py-2 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <span className="font-semibold text-[#111827] truncate">{route.label}</span>
                      <span className="font-mono text-[11px] text-[#EA580C] shrink-0">
                        {route.section}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Centro de notificaciones */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setProfileOpen(false);
              setMobileSearchOpen(false);
            }}
            aria-label={`Notificaciones (${unreadCount} sin leer)`}
            aria-expanded={notifOpen}
            className="relative h-11 w-11 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-[#111827] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C]"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-md bg-[#DC2626] text-white font-mono text-[11px] font-semibold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              role="region"
              aria-label="Panel de notificaciones"
              className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-auto sm:right-0 sm:mt-2 sm:w-96 max-h-[calc(100dvh-5.5rem)] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden z-40"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-[#111827]">
                    Notificaciones
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {unreadCount} pendientes para {ROLE_DEFINITIONS[session.user.role].label}
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer whitespace-nowrap"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Marcar leídas</span>
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-slate-500">
                    No tienes notificaciones activas.
                  </p>
                ) : (
                  notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onMarkNotificationRead(item.id);
                        if (item.actionRouteId) {
                          onNavigate(item.actionRouteId);
                          setNotifOpen(false);
                        }
                      }}
                      className={`w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3 ${
                        item.read ? 'bg-white opacity-75' : 'bg-[#F8FAFC]'
                      }`}
                    >
                      {renderSeverityIcon(item.severity)}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-[#111827] leading-snug">
                            {item.title}
                          </p>
                          {!item.read && (
                            <span className="text-[10px] font-semibold text-[#DC2626] shrink-0">
                              Nueva
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {item.description}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                          {item.timestamp}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Menú de perfil y cambio rápido de rol */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
              setMobileSearchOpen(false);
            }}
            aria-expanded={profileOpen}
            className="h-11 flex items-center gap-2 pl-1.5 pr-2.5 sm:pr-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C]"
          >
            <SafeAvatar
              src={session.user.avatarUrl}
              alt={session.user.fullName}
              fullName={session.user.fullName}
              sizeClass="h-8 w-8"
            />
            <div className="hidden sm:block text-left max-w-[160px]">
              <p className="text-xs font-bold text-[#111827] truncate">
                {session.user.fullName}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {ROLE_DEFINITIONS[session.user.role].label}
              </p>
            </div>
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          </button>

          {profileOpen && (
            <div className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-auto sm:right-0 sm:mt-2 sm:w-72 max-h-[calc(100dvh-5.5rem)] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-lg z-40">
              <div className="p-4 border-b border-slate-100 bg-[#F8FAFC]">
                <p className="font-display text-sm font-bold text-[#111827]">
                  {session.user.fullName}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  {session.user.email}
                </p>
                <p className="font-mono text-[11px] text-slate-500 mt-1 tabular-nums">
                  {session.user.roleTitle} · {session.user.institutionalCode}
                </p>
              </div>

              {databaseConfig.provider === 'mock' &&
                directoryUsers &&
                directoryUsers.length > 0 &&
                onSwitchDirectoryUser && (
                  <div className="p-2 border-b border-slate-100 space-y-1">
                    <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
                      <Users className="w-3 h-3 text-[#EA580C]" aria-hidden="true" />
                      <span>Cambiar cuenta / rol (Directorio)</span>
                    </p>
                    <div className="max-h-48 overflow-y-auto space-y-0.5">
                      {directoryUsers.map((usr) => {
                        const isCurrent = usr.id === session.user.id;
                        const isBlocked = usr.status !== 'Activo';
                        return (
                          <button
                            key={usr.id}
                            type="button"
                            disabled={isCurrent || isBlocked}
                            onClick={() => {
                              setProfileOpen(false);
                              onSwitchDirectoryUser(usr);
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 ${
                              isCurrent
                                ? 'bg-[#EA580C]/10 text-[#EA580C] font-semibold cursor-default'
                                : isBlocked
                                  ? 'text-slate-400 cursor-not-allowed'
                                  : 'text-[#111827] hover:bg-slate-50 cursor-pointer'
                            }`}
                          >
                            <span className="min-w-0 truncate">
                              <span className="block font-semibold truncate">
                                {usr.fullName}
                              </span>
                              <span className="block text-[10px] text-slate-500 truncate">
                                {ROLE_DEFINITIONS[usr.role].label} · {usr.code}
                              </span>
                            </span>
                            <span className="text-[10px] font-semibold shrink-0">
                              {isCurrent ? 'Actual' : isBlocked ? 'Bloqueado' : 'Entrar'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              <div className="p-2 space-y-1">
                {session.user.role !== UserRole.ADMINISTRADOR && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate(
                        session.user.role === UserRole.DOCENTE
                          ? 'doc-perfil'
                          : 'est-perfil'
                      );
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#111827] hover:bg-[#FEF9C3] transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                    <span>Mi Perfil y Seguridad</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#DC2626] hover:bg-[#DC2626]/10 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
