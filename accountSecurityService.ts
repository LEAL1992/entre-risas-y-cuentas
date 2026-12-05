import { databaseConfig } from '../config/databaseConfig';
import { ROLE_DEFAULT_AVATARS, ROLE_DEFINITIONS } from '../data/mockUsers';
import { AuthSession, UserProfile, UserRole } from '../types/auth';
import { InstitutionalUserRecord } from '../types/classroom';
import { authService } from './authService';
import { sanitizationService } from './sanitizationService';

export const MAX_TEST_USERS_LIMIT = databaseConfig.maxTestUsers;

export interface UserQuotaStatus {
  total: number;
  limit: number;
  remaining: number;
  isAtLimit: boolean;
  byRole: {
    estudiante: number;
    docente: number;
    administrador: number;
  };
}

export interface PasswordStrengthReport {
  score: number;
  label: 'Muy débil' | 'Débil' | 'Media' | 'Fuerte' | 'Óptima';
  allValid: boolean;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
}

export interface CreateUserInput {
  fullName: string;
  documentId: string;
  email: string;
  role: UserRole.DOCENTE | UserRole.ESTUDIANTE;
  department: string;
  assignedCourseIds: string[];
  temporaryPassword: string;
}

export interface UpdateUserBasicInput {
  fullName: string;
  documentId: string;
  email: string;
  department: string;
}

export type SecurityServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Genera un salt aleatorio criptográficamente seguro.
 * PRODUCCIÓN: En servidor Node/Edge, reemplazar SHA-256 por bcrypt (cost >= 12)
 * o Argon2id, o delegar autenticación completa a Supabase Auth / Firebase Auth.
 */
function generateCryptoSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  throw new Error('Web Crypto API (CSPRNG) no disponible para generar salt seguro.');
}

function generateCryptoCodeSuffix(): string {
  const buf = new Uint32Array(1);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
    return String(1000 + (buf[0] % 9000));
  }
  throw new Error('Web Crypto API (CSPRNG) no disponible para generar código institucional.');
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

const USERS_STORAGE_KEY = 'eryc_institutional_users_v2_clean';

export const accountSecurityService = {
  loadStoredInstitutionalUsers(
    fallback: InstitutionalUserRecord[]
  ): InstitutionalUserRecord[] {
    try {
      const raw = localStorage.getItem(USERS_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as InstitutionalUserRecord[];
      if (!Array.isArray(parsed) || parsed.length === 0) return fallback;

      // Garantiza al menos una cuenta Administrativa activa y normaliza estados previos
      const normalized = parsed.map((u) => ({
        ...u,
        status:
          u.status === 'Activo'
            ? ('Activo' as const)
            : ('Bloqueado' as const),
      }));
      const hasActiveAdmin = normalized.some(
        (u) => u.role === UserRole.ADMINISTRADOR && u.status === 'Activo'
      );
      if (!hasActiveAdmin) {
        const fallbackAdmin = fallback.find(
          (u) => u.role === UserRole.ADMINISTRADOR
        );
        if (fallbackAdmin) {
          return [fallbackAdmin, ...normalized.filter((u) => u.id !== fallbackAdmin.id)];
        }
      }
      return normalized;
    } catch {
      return fallback;
    }
  },

  saveInstitutionalUsers(users: InstitutionalUserRecord[]): void {
    try {
      // Solo almacena hashes PBKDF2/SHA-256 con salt; jamás credenciales en texto plano
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    } catch {
      // Ignora restricciones de almacenamiento en contextos aislados
    }
  },
  evaluatePasswordStrength(password: string): PasswordStrengthReport {
    const checks = {
      minLength: password.length >= 8,
      hasUpper: /[A-Z]/.test(password),
      hasLower: /[a-z]/.test(password),
      hasNumber: /\d/.test(password),
      hasSpecial: /[^A-Za-z0-9\s]/.test(password),
    };

    const score = Object.values(checks).filter(Boolean).length;
    const allValid = score === 5;

    let label: PasswordStrengthReport['label'] = 'Muy débil';
    if (score === 2) label = 'Débil';
    else if (score === 3) label = 'Media';
    else if (score === 4) label = 'Fuerte';
    else if (score === 5) label = 'Óptima';

    return { score, label, allValid, checks };
  },

  /**
   * Simulación prototipo con Web Crypto API (PBKDF2-HMAC-SHA256 con 120.000 iteraciones + salt).
   * PRODUCCIÓN: Usar Argon2id o bcrypt/scrypt en backend o proveedor gestionado
   * (Supabase Auth / Firebase Auth) y jamás almacenar credenciales en el cliente.
   */
  async hashPasswordWithSalt(
    rawPassword: string,
    existingSalt?: string
  ): Promise<{ salt: string; hashHex: string }> {
    const salt = existingSalt ?? generateCryptoSalt();
    const iterations = 120000;

    if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
      const enc = new TextEncoder();
      const keyMaterial = await globalThis.crypto.subtle.importKey(
        'raw',
        enc.encode(rawPassword),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const derivedBits = await globalThis.crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: enc.encode(salt),
          iterations,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      const derivedHex = Array.from(new Uint8Array(derivedBits), (b) =>
        b.toString(16).padStart(2, '0')
      ).join('');
      return { salt, hashHex: `pbkdf2$${iterations}$${derivedHex}` };
    }

    throw new Error('Web Crypto API no disponible para cifrar credenciales.');
  },

  async verifyPassword(
    rawPassword: string,
    userRecord: InstitutionalUserRecord
  ): Promise<boolean> {
    if (!rawPassword || !userRecord.passwordSalt || !userRecord.passwordHash) {
      return false;
    }

    if (userRecord.passwordHash.startsWith('pbkdf2$')) {
      const parts = userRecord.passwordHash.split('$');
      const iterations = Number(parts[1]);
      if (!Number.isFinite(iterations) || iterations < 10000) return false;
      const enc = new TextEncoder();
      const keyMaterial = await globalThis.crypto.subtle.importKey(
        'raw',
        enc.encode(rawPassword),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const derivedBits = await globalThis.crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: enc.encode(userRecord.passwordSalt),
          iterations,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      const derivedHex = Array.from(new Uint8Array(derivedBits), (b) =>
        b.toString(16).padStart(2, '0')
      ).join('');
      return constantTimeEquals(`pbkdf2$${iterations}$${derivedHex}`, userRecord.passwordHash);
    }

    // Compatibilidad con registros iniciales sembrados con SHA-256 + salt
    const payload = new TextEncoder().encode(`${userRecord.passwordSalt}:${rawPassword}`);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', payload);
    const legacyHex = Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, '0')
    ).join('');
    return constantTimeEquals(legacyHex, userRecord.passwordHash);
  },

  isAdminAuthorized(session: AuthSession | null): boolean {
    return Boolean(
      session &&
        session.user.role === UserRole.ADMINISTRADOR &&
        authService.hasPermission(session, 'admin:manage_users')
    );
  },

  getUserQuotaStatus(users: InstitutionalUserRecord[]): UserQuotaStatus {
    const total = users.length;
    const limit = MAX_TEST_USERS_LIMIT;
    return {
      total,
      limit,
      remaining: Math.max(0, limit - total),
      isAtLimit: total >= limit,
      byRole: {
        estudiante: users.filter((u) => u.role === UserRole.ESTUDIANTE).length,
        docente: users.filter((u) => u.role === UserRole.DOCENTE).length,
        administrador: users.filter((u) => u.role === UserRole.ADMINISTRADOR).length,
      },
    };
  },

  async createInstitutionalUser(
    session: AuthSession | null,
    existingUsers: InstitutionalUserRecord[],
    input: CreateUserInput
  ): Promise<SecurityServiceResult<InstitutionalUserRecord>> {
    if (!this.isAdminAuthorized(session)) {
      return {
        ok: false,
        error:
          'Acción bloqueada: solo el rol Administrador puede crear nuevas cuentas institucionales.',
      };
    }

    if (input.role !== UserRole.DOCENTE && input.role !== UserRole.ESTUDIANTE) {
      return {
        ok: false,
        error: 'Solo se permite crear usuarios con rol Docente o Estudiante.',
      };
    }

    if (existingUsers.length >= MAX_TEST_USERS_LIMIT) {
      return {
        ok: false,
        error: `Límite de fase de pruebas alcanzado: máximo ${MAX_TEST_USERS_LIMIT} usuarios permitidos entre Docentes, Administrador y Estudiantes.`,
      };
    }

    const nameCheck = sanitizationService.validateForumText(input.fullName, {
      fieldName: 'El nombre completo',
      minLength: 5,
      maxLength: 90,
    });
    if (!nameCheck.valid) return { ok: false, error: nameCheck.error };

    const docCheck = sanitizationService.validateForumText(input.documentId, {
      fieldName: 'El número de identificación',
      minLength: 5,
      maxLength: 24,
    });
    if (!docCheck.valid) return { ok: false, error: docCheck.error };

    const normalizedEmail = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return { ok: false, error: 'Ingresa un correo institucional válido.' };
    }

    if (existingUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      return {
        ok: false,
        error: 'Ya existe una cuenta registrada con ese correo institucional.',
      };
    }

    if (existingUsers.some((u) => u.documentId === docCheck.sanitized)) {
      return {
        ok: false,
        error: 'Ya existe un usuario con ese número de identificación.',
      };
    }

    const deptCheck = sanitizationService.validateForumText(input.department, {
      fieldName: 'El programa o unidad académica',
      minLength: 4,
      maxLength: 80,
    });
    if (!deptCheck.valid) return { ok: false, error: deptCheck.error };

    const strength = this.evaluatePasswordStrength(input.temporaryPassword);
    if (!strength.allValid) {
      return {
        ok: false,
        error:
          'La contraseña temporal debe cumplir todos los requisitos de seguridad (mínimo 8 caracteres, mayúscula, minúscula, número y carácter especial).',
      };
    }

    // Hash inmediato de la clave temporal; nunca se persiste en texto plano
    const { salt, hashHex } = await this.hashPasswordWithSalt(input.temporaryPassword);

    const prefix = input.role === UserRole.DOCENTE ? 'DOC' : 'EST';
    const suffix = generateCryptoCodeSuffix();

    const newUser: InstitutionalUserRecord = {
      id: `usr-${input.role === UserRole.DOCENTE ? 'doc' : 'est'}-${Date.now()}`,
      fullName: nameCheck.sanitized,
      documentId: docCheck.sanitized,
      email: normalizedEmail,
      code: `${prefix}-2026-${suffix}`,
      role: input.role,
      department: deptCheck.sanitized,
      assignedCourseIds: [...new Set(input.assignedCourseIds)],
      status: 'Activo',
      createdByAdminName: session?.user.fullName ?? 'Administrador',
      lastAccess: 'Pendiente primer ingreso',
      passwordSalt: salt,
      passwordHash: hashHex,
      debeCambiarClave: true,
      lastPasswordChangeAt: 'Clave temporal inicial',
    };

    return { ok: true, data: newUser };
  },

  updateUserBasicDetails(
    session: AuthSession | null,
    existingUsers: InstitutionalUserRecord[],
    targetUserId: string,
    input: UpdateUserBasicInput
  ): SecurityServiceResult<InstitutionalUserRecord> {
    if (!this.isAdminAuthorized(session)) {
      return {
        ok: false,
        error: 'Acción bloqueada: solo el Administrador puede editar cuentas de usuarios.',
      };
    }

    const target = existingUsers.find((u) => u.id === targetUserId);
    if (!target) {
      return { ok: false, error: 'Usuario no encontrado en el directorio.' };
    }

    const nameCheck = sanitizationService.validateForumText(input.fullName, {
      fieldName: 'El nombre completo',
      minLength: 5,
      maxLength: 90,
    });
    if (!nameCheck.valid) return { ok: false, error: nameCheck.error };

    const docCheck = sanitizationService.validateForumText(input.documentId, {
      fieldName: 'El número de identificación',
      minLength: 5,
      maxLength: 24,
    });
    if (!docCheck.valid) return { ok: false, error: docCheck.error };

    const normalizedEmail = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return { ok: false, error: 'Ingresa un correo institucional válido.' };
    }

    if (
      existingUsers.some(
        (u) => u.id !== targetUserId && u.email.toLowerCase() === normalizedEmail
      )
    ) {
      return {
        ok: false,
        error: 'El correo ya pertenece a otro usuario registrado.',
      };
    }

    const deptCheck = sanitizationService.validateForumText(input.department, {
      fieldName: 'El programa o unidad',
      minLength: 4,
      maxLength: 80,
    });
    if (!deptCheck.valid) return { ok: false, error: deptCheck.error };

    return {
      ok: true,
      data: {
        ...target,
        fullName: nameCheck.sanitized,
        documentId: docCheck.sanitized,
        email: normalizedEmail,
        department: deptCheck.sanitized,
      },
    };
  },

  reassignUserCourses(
    session: AuthSession | null,
    targetUser: InstitutionalUserRecord | undefined,
    courseIds: string[]
  ): SecurityServiceResult<InstitutionalUserRecord> {
    if (!this.isAdminAuthorized(session)) {
      return {
        ok: false,
        error: 'Solo el Administrador puede reasignar cursos a las cuentas.',
      };
    }
    if (!targetUser) {
      return { ok: false, error: 'Usuario no encontrado.' };
    }

    return {
      ok: true,
      data: {
        ...targetUser,
        assignedCourseIds: [...new Set(courseIds)],
      },
    };
  },

  toggleUserAccountStatus(
    session: AuthSession | null,
    targetUser: InstitutionalUserRecord | undefined,
    rawReason?: string
  ): SecurityServiceResult<InstitutionalUserRecord> {
    if (!this.isAdminAuthorized(session)) {
      return {
        ok: false,
        error: 'Solo el Administrador puede bloquear o desbloquear cuentas.',
      };
    }
    if (!targetUser) {
      return { ok: false, error: 'Usuario no encontrado.' };
    }
    if (session && targetUser.id === session.user.id) {
      return {
        ok: false,
        error: 'Por seguridad no puedes bloquear tu propia cuenta de Administrador activa.',
      };
    }
    if (targetUser.role === UserRole.ADMINISTRADOR) {
      return {
        ok: false,
        error: 'Las cuentas de gobierno administrativo no pueden bloquearse desde este módulo.',
      };
    }

    const willBlock = targetUser.status === 'Activo';
    let safeReason: string | undefined;
    if (willBlock && rawReason?.trim()) {
      const check = sanitizationService.validateOptionalSafeText(
        rawReason,
        'El motivo de bloqueo',
        140
      );
      if (!check.valid) return { ok: false, error: check.error };
      safeReason = check.sanitized || undefined;
    }

    const nowLabel = new Date().toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    return {
      ok: true,
      data: {
        ...targetUser,
        status: willBlock ? 'Bloqueado' : 'Activo',
        blockedReason: willBlock
          ? safeReason ?? 'Bloqueo preventivo aplicado por Administración'
          : undefined,
        blockedAtLabel: willBlock ? nowLabel : undefined,
      },
    };
  },

  async resetTemporaryPassword(
    session: AuthSession | null,
    targetUser: InstitutionalUserRecord | undefined,
    rawTemporaryPassword: string
  ): Promise<SecurityServiceResult<InstitutionalUserRecord>> {
    if (!this.isAdminAuthorized(session)) {
      return {
        ok: false,
        error: 'Acción bloqueada: solo el Administrador puede restablecer contraseñas temporales.',
      };
    }
    if (!targetUser) {
      return { ok: false, error: 'Usuario no encontrado.' };
    }

    const strength = this.evaluatePasswordStrength(rawTemporaryPassword);
    if (!strength.allValid) {
      return {
        ok: false,
        error:
          'La clave temporal debe tener mínimo 8 caracteres, mayúscula, minúscula, número y carácter especial.',
      };
    }

    const { salt, hashHex } = await this.hashPasswordWithSalt(rawTemporaryPassword);

    return {
      ok: true,
      data: {
        ...targetUser,
        passwordSalt: salt,
        passwordHash: hashHex,
        debeCambiarClave: true,
        lastPasswordChangeAt: 'Restablecida por Administración (temporal)',
      },
    };
  },

  /**
   * Cambio de contraseña propia para Docentes y Estudiantes.
   * Bloquea escalada de privilegios: usa exclusivamente session.user.id,
   * nunca acepta userId externo ni modifica rol o cursos.
   */
  async changeOwnPassword(
    session: AuthSession | null,
    users: InstitutionalUserRecord[],
    currentPassword: string,
    newPassword: string,
    confirmPassword: string
  ): Promise<SecurityServiceResult<InstitutionalUserRecord>> {
    if (!session) {
      return { ok: false, error: 'Sesión no autenticada.' };
    }

    const hasProfilePermission =
      (session.user.role === UserRole.ESTUDIANTE &&
        authService.hasPermission(session, 'student:manage_own_profile')) ||
      (session.user.role === UserRole.DOCENTE &&
        authService.hasPermission(session, 'teacher:manage_own_profile'));

    if (!hasProfilePermission) {
      return {
        ok: false,
        error: 'Tu rol actual no tiene habilitado este formulario de autogestión.',
      };
    }

    const ownRecord = users.find((u) => u.id === session.user.id);
    if (!ownRecord) {
      return {
        ok: false,
        error: 'No se encontró tu registro institucional en el directorio.',
      };
    }

    if (ownRecord.status !== 'Activo') {
      return {
        ok: false,
        error: 'Tu cuenta se encuentra inactiva. Contacta al Administrador.',
      };
    }

    if (!currentPassword) {
      return { ok: false, error: 'Debes ingresar tu contraseña actual.' };
    }

    const matchesCurrent = await this.verifyPassword(currentPassword, ownRecord);
    if (!matchesCurrent) {
      return {
        ok: false,
        error: 'La contraseña actual no coincide con la registrada en tu cuenta.',
      };
    }

    if (newPassword === currentPassword) {
      return {
        ok: false,
        error: 'La nueva contraseña no puede ser igual a la contraseña actual.',
      };
    }

    const matchesHashSame = await this.verifyPassword(newPassword, ownRecord);
    if (matchesHashSame) {
      return {
        ok: false,
        error: 'La nueva contraseña debe ser diferente a la contraseña anterior.',
      };
    }

    if (newPassword !== confirmPassword) {
      return {
        ok: false,
        error: 'La confirmación de la nueva contraseña no coincide.',
      };
    }

    const strength = this.evaluatePasswordStrength(newPassword);
    if (!strength.allValid) {
      return {
        ok: false,
        error:
          'La nueva contraseña debe cumplir los 5 requisitos de fortaleza (8+ caracteres, mayúscula, minúscula, número y símbolo).',
      };
    }

    const { salt, hashHex } = await this.hashPasswordWithSalt(newPassword);

    return {
      ok: true,
      data: {
        ...ownRecord,
        passwordSalt: salt,
        passwordHash: hashHex,
        debeCambiarClave: false,
        lastPasswordChangeAt: 'Actualizada hace un momento',
      },
    };
  },

  async authenticateWithCredentials(
    identifier: string,
    rawPassword: string,
    users: InstitutionalUserRecord[]
  ): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
    const normalized = identifier.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!normalized || !rawPassword) {
      return {
        ok: false,
        error: 'Ingresa tu correo institucional o nombre de usuario y tu contraseña.',
      };
    }

    const foundByEmailOrCode = users.find(
      (u) =>
        u.email.toLowerCase() === normalized ||
        u.code.toLowerCase() === normalized
    );

    const exactNameMatches = users.filter(
      (u) => u.fullName.trim().toLowerCase().replace(/\s+/g, ' ') === normalized
    );
    const found =
      foundByEmailOrCode ??
      (exactNameMatches.length === 1 ? exactNameMatches[0] : undefined);

    if (!found) {
      return {
        ok: false,
        error: 'Credenciales inválidas. Verifica usuario/correo y contraseña.',
      };
    }

    if (found.status !== 'Activo') {
      return {
        ok: false,
        error: found.blockedReason
          ? `Cuenta bloqueada por Administración (${found.blockedReason}). Comunícate con el Administrador.`
          : 'Esta cuenta está bloqueada por Administración. Comunícate con el Administrador.',
      };
    }

    const valid = await this.verifyPassword(rawPassword, found);
    if (!valid) {
      return {
        ok: false,
        error: 'Credenciales inválidas. Verifica usuario/correo y contraseña.',
      };
    }

    const roleDef = ROLE_DEFINITIONS[found.role];

    const userProfile: UserProfile = {
      id: found.id,
      fullName: found.fullName,
      documentId: found.documentId,
      email: found.email,
      institutionalCode: found.code,
      role: found.role,
      roleTitle: roleDef.label,
      programOrDepartment: found.department,
      cohortOrUnit:
        found.role === UserRole.ESTUDIANTE
          ? 'Cohorte Activa · Periodo 2026-II'
          : found.role === UserRole.DOCENTE
            ? `${found.assignedCourseIds.length} cursos asignados`
            : 'Administración Institucional',
      assignedCourseIds: found.assignedCourseIds,
      avatarUrl: ROLE_DEFAULT_AVATARS[found.role],
      securityPinHint: '',
      verifiedPin: '',
    };

    const entropy = generateCryptoSalt();
    const session: AuthSession = {
      user: userProfile,
      sessionToken: `cred_${found.role}_${found.id}_${entropy}`,
      authenticatedAt: new Date().toISOString(),
      permissions: [...roleDef.permissions],
    };

    authService.persistSession(session);

    return { ok: true, session };
  },
};
