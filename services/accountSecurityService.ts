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

/**
 * Respaldo estándar FIPS 180-4 SHA-256 + RFC 2898 PBKDF2-HMAC-SHA256
 * exclusivamente para contextos sin HTTPS donde `crypto.subtle` no está expuesto.
 */
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256Bytes(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3);
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function hmacSha256Bytes(key: Uint8Array, msg: Uint8Array): Uint8Array {
  const blockSize = 64;
  const k = key.length > blockSize ? sha256Bytes(key) : key;
  const ipad = new Uint8Array(blockSize + msg.length);
  const opad = new Uint8Array(blockSize + 32);
  for (let i = 0; i < blockSize; i++) {
    const kb = i < k.length ? k[i] : 0;
    ipad[i] = kb ^ 0x36;
    opad[i] = kb ^ 0x5c;
  }
  ipad.set(msg, blockSize);
  const inner = sha256Bytes(ipad);
  opad.set(inner, blockSize);
  return sha256Bytes(opad);
}

function pbkdf2Sha256HexFallback(
  rawPassword: string,
  salt: string,
  iterations: number
): string {
  const enc = new TextEncoder();
  const keyBytes = enc.encode(rawPassword);
  const saltBytes = enc.encode(salt);
  const block1Input = new Uint8Array(saltBytes.length + 4);
  block1Input.set(saltBytes);
  block1Input[saltBytes.length] = 0;
  block1Input[saltBytes.length + 1] = 0;
  block1Input[saltBytes.length + 2] = 0;
  block1Input[saltBytes.length + 3] = 1;

  let u = hmacSha256Bytes(keyBytes, block1Input);
  const t = new Uint8Array(u);
  for (let i = 1; i < iterations; i++) {
    u = hmacSha256Bytes(keyBytes, u);
    for (let j = 0; j < 32; j++) {
      t[j] ^= u[j];
    }
  }
  return Array.from(t, (b) => b.toString(16).padStart(2, '0')).join('');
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
   * Simulación prototipo con Web Crypto API (PBKDF2-HMAC-SHA256 con 120.000 iteraciones + salt)
   * y respaldo compatible FIPS 180-4 / RFC 2898 si el contexto no expone `crypto.subtle`.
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

    const fallbackHex = pbkdf2Sha256HexFallback(rawPassword, salt, iterations);
    return { salt, hashHex: `pbkdf2$${iterations}$${fallbackHex}` };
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

      const fallbackHex = pbkdf2Sha256HexFallback(
        rawPassword,
        userRecord.passwordSalt,
        iterations
      );
      return constantTimeEquals(`pbkdf2$${iterations}$${fallbackHex}`, userRecord.passwordHash);
    }

    // Compatibilidad con registros iniciales sembrados con SHA-256 + salt
    const payload = new TextEncoder().encode(`${userRecord.passwordSalt}:${rawPassword}`);
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
      const digest = await globalThis.crypto.subtle.digest('SHA-256', payload);
      const legacyHex = Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, '0')
      ).join('');
      return constantTimeEquals(legacyHex, userRecord.passwordHash);
    }
    const legacyFallbackHex = Array.from(sha256Bytes(payload), (b) =>
      b.toString(16).padStart(2, '0')
    ).join('');
    return constantTimeEquals(legacyFallbackHex, userRecord.passwordHash);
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
    const timeLabel = new Date().toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
    });

    return {
      ok: true,
      data: {
        ...targetUser,
        passwordSalt: salt,
        passwordHash: hashHex,
        debeCambiarClave: true,
        lastPasswordChangeAt: `Clave temporal aplicada (${timeLabel})`,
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

    const foundByIdentifier = users.find(
      (u) =>
        u.email.trim().toLowerCase() === normalized ||
        u.code.trim().toLowerCase() === normalized ||
        u.documentId.trim().toLowerCase() === normalized
    );

    const exactNameMatches = users.filter(
      (u) => u.fullName.trim().toLowerCase().replace(/\s+/g, ' ') === normalized
    );
    const found =
      foundByIdentifier ??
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

    const session = this.buildSessionForUser(found, 'cred');
    authService.persistSession(session);

    return { ok: true, session };
  },

  buildSessionForUser(
    found: InstitutionalUserRecord,
    prefix: 'cred' | 'mock_dir' = 'cred'
  ): AuthSession {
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
    return {
      user: userProfile,
      sessionToken: `${prefix}_${found.role}_${found.id}_${entropy}`,
      authenticatedAt: new Date().toISOString(),
      permissions: [...roleDef.permissions],
    };
  },

  authenticateDirectoryUserInMockMode(
    targetUser: InstitutionalUserRecord | undefined
  ): { ok: true; session: AuthSession } | { ok: false; error: string } {
    if (databaseConfig.provider !== 'mock') {
      return {
        ok: false,
        error: 'El cambio rápido por directorio solo está habilitado en modo pruebas (mock).',
      };
    }
    if (!targetUser) {
      return {
        ok: false,
        error: 'La cuenta seleccionada no existe en el directorio institucional.',
      };
    }
    if (targetUser.status !== 'Activo') {
      return {
        ok: false,
        error: targetUser.blockedReason
          ? `Cuenta bloqueada por Administración (${targetUser.blockedReason}).`
          : 'Esta cuenta está bloqueada por Administración.',
      };
    }

    const session = this.buildSessionForUser(targetUser, 'mock_dir');
    authService.persistSession(session);
    return { ok: true, session };
  },
};
