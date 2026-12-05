import { APP_ROUTES } from '../data/mockRoutes';
import { ROLE_DEFAULT_AVATARS, ROLE_DEFINITIONS } from '../data/mockUsers';
import { AuthSession, Permission, RouteGuardResult, UserProfile, UserRole } from '../types/auth';
import { AppRoute, InstitutionalUserRecord } from '../types/classroom';

const SESSION_STORAGE_KEY = 'eryc_aula_session_v2_clean';

export const authService = {
  getRoleDefinitions() {
    return ROLE_DEFINITIONS;
  },

  persistSession(session: AuthSession): void {
    try {
      sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({
          role: session.user.role,
          userId: session.user.id,
          userProfile: session.user,
          sessionToken: session.sessionToken,
          authenticatedAt: session.authenticatedAt,
        })
      );
    } catch {
      // Ignora restricciones de almacenamiento en contextos aislados
    }
  },

  restoreSession(institutionalUsers?: InstitutionalUserRecord[]): AuthSession | null {
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;

      const parsed = JSON.parse(raw) as {
        role?: UserRole;
        userId?: string;
        userProfile?: UserProfile;
        sessionToken?: string;
        authenticatedAt?: string;
      };

      if (
        !parsed.role ||
        !Object.values(UserRole).includes(parsed.role) ||
        !parsed.sessionToken ||
        !parsed.userId
      ) {
        return null;
      }

      const roleDef = ROLE_DEFINITIONS[parsed.role];
      const matchedDirectoryUser = institutionalUsers?.find(
        (u) => u.id === parsed.userId && u.role === parsed.role
      );

      // Si el usuario no existe en el directorio o está bloqueado, invalidar la sesión inmediatamente
      if (!matchedDirectoryUser || matchedDirectoryUser.status !== 'Activo') {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        return null;
      }

      const restoredUser: UserProfile = {
        id: matchedDirectoryUser.id,
        fullName: matchedDirectoryUser.fullName,
        documentId: matchedDirectoryUser.documentId,
        email: matchedDirectoryUser.email,
        institutionalCode: matchedDirectoryUser.code,
        role: matchedDirectoryUser.role,
        roleTitle: roleDef.label,
        programOrDepartment: matchedDirectoryUser.department,
        cohortOrUnit:
          matchedDirectoryUser.role === UserRole.ESTUDIANTE
            ? 'Cohorte Activa · Periodo 2026-II'
            : matchedDirectoryUser.role === UserRole.DOCENTE
              ? `${matchedDirectoryUser.assignedCourseIds.length} cursos asignados`
              : 'Administración Institucional',
        assignedCourseIds: matchedDirectoryUser.assignedCourseIds,
        avatarUrl:
          parsed.userProfile?.avatarUrl || ROLE_DEFAULT_AVATARS[matchedDirectoryUser.role],
        securityPinHint: '',
        verifiedPin: '',
      };

      return {
        user: restoredUser,
        sessionToken: parsed.sessionToken,
        authenticatedAt: parsed.authenticatedAt ?? new Date().toISOString(),
        permissions: [...roleDef.permissions],
      };
    } catch {
      return null;
    }
  },

  logout(): void {
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Sin efecto si sessionStorage no está disponible
    }
  },

  hasPermission(session: AuthSession | null, permission: Permission): boolean {
    if (!session) return false;
    const authoritativePermissions = ROLE_DEFINITIONS[session.user.role]?.permissions ?? [];
    return authoritativePermissions.includes(permission);
  },

  getDefaultRouteId(role: UserRole): string {
    return ROLE_DEFINITIONS[role].defaultRouteId;
  },

  getVisibleRoutesForRole(role: UserRole): AppRoute[] {
    const rolePermissions = ROLE_DEFINITIONS[role]?.permissions ?? [];
    return APP_ROUTES.filter(
      (route) =>
        route.allowedRoles.includes(role) && rolePermissions.includes(route.requiredPermission)
    );
  },

  getRouteById(routeId: string): AppRoute | undefined {
    return APP_ROUTES.find((route) => route.id === routeId);
  },

  getAllRoutesCatalog(): AppRoute[] {
    return APP_ROUTES;
  },

  canAccessRoute(session: AuthSession | null, routeId: string): RouteGuardResult {
    if (!session) {
      return {
        allowed: false,
        reason: 'Sesión no autenticada. Inicia sesión para acceder al aula virtual.',
      };
    }

    const route = APP_ROUTES.find((r) => r.id === routeId);
    if (!route) {
      return {
        allowed: false,
        reason: `La ruta solicitada ("${routeId}") no existe en el registro académico.`,
      };
    }

    const roleAllowed = route.allowedRoles.includes(session.user.role);
    const permAllowed = this.hasPermission(session, route.requiredPermission);

    if (!roleAllowed || !permAllowed) {
      return {
        allowed: false,
        reason: `El rol ${ROLE_DEFINITIONS[session.user.role].label} no posee el permiso "${route.requiredPermission}" requerido para esta vista.`,
        requiredRoles: route.allowedRoles,
        requiredPermission: route.requiredPermission,
      };
    }

    return { allowed: true };
  },
};
