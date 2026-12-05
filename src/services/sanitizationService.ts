import { AllowedFileFormat } from '../types/classroom';

export interface ValidationOptions {
  fieldName: string;
  minLength: number;
  maxLength: number;
}

export type TextValidationResult =
  | { valid: true; sanitized: string }
  | { valid: false; error: string };

export type FileValidationResult =
  | {
      valid: true;
      format: AllowedFileFormat;
      safeFileName: string;
      sizeBytes: number;
    }
  | { valid: false; error: string };

const DANGEROUS_PATTERNS: RegExp[] = [
  /<\s*\/?\s*[a-z][^>]*>/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*(text\/html|image\/svg\+xml|application\/javascript)/i,
  /on[a-z]+\s*=/i,
  /expression\s*\(/i,
];

const BLOCKED_MIME_TYPES = new Set([
  'text/html',
  'application/javascript',
  'text/javascript',
  'application/x-msdownload',
  'application/x-sh',
  'application/x-executable',
]);

function stripControlCharacters(input: string): string {
  let result = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code === 10 || code === 9 || (code >= 32 && code !== 127)) {
      result += input[i];
    }
  }
  return result;
}

export const sanitizationService = {
  validateForumText(rawInput: string, options: ValidationOptions): TextValidationResult {
    const cleaned = stripControlCharacters(rawInput).replace(/[ \t]+/g, ' ').trim();

    if (cleaned.length < options.minLength) {
      return {
        valid: false,
        error: `${options.fieldName} debe tener al menos ${options.minLength} caracteres.`,
      };
    }

    if (cleaned.length > options.maxLength) {
      return {
        valid: false,
        error: `${options.fieldName} no puede superar los ${options.maxLength} caracteres.`,
      };
    }

    for (const pattern of DANGEROUS_PATTERNS) {
      if (pattern.test(rawInput) || pattern.test(cleaned)) {
        return {
          valid: false,
          error: `${options.fieldName} contiene etiquetas HTML, scripts o esquemas no permitidos.`,
        };
      }
    }

    const neutralized = cleaned.replace(/[<>]/g, '');

    return {
      valid: true,
      sanitized: neutralized,
    };
  },

  validateOptionalSafeText(
    rawInput: string,
    fieldName: string,
    maxLength: number
  ): TextValidationResult {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return { valid: true, sanitized: '' };
    }
    return this.validateForumText(trimmed, {
      fieldName,
      minLength: 1,
      maxLength,
    });
  },

  validateSafeExternalUrl(rawUrl: string): string | null {
    const check = this.validateStrictHttpsUrl(rawUrl, 'resource');
    return check.valid ? check.normalizedUrl : null;
  },

  validateStrictHttpsUrl(
    rawUrl: string,
    kind: 'meeting' | 'recording' | 'resource' = 'meeting'
  ):
    | {
        valid: true;
        normalizedUrl: string;
        hostname: string;
        isTrustedDomain: boolean;
        domainNotice: string;
      }
    | { valid: false; error: string } {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      return {
        valid: false,
        error:
          kind === 'meeting'
            ? 'Debes ingresar el enlace https:// de la videollamada.'
            : kind === 'recording'
              ? 'Debes ingresar el enlace https:// de la grabación.'
              : 'Debes ingresar el enlace https:// del recurso académico.',
      };
    }

    if (/[\s<>'"`]/.test(trimmed)) {
      return {
        valid: false,
        error: 'El enlace contiene espacios o caracteres inválidos.',
      };
    }

    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('javascript:') ||
      lower.startsWith('vbscript:') ||
      lower.startsWith('data:') ||
      lower.startsWith('file:')
    ) {
      return {
        valid: false,
        error: 'Esquema bloqueado por seguridad: no se permiten enlaces ejecutables.',
      };
    }

    if (lower.startsWith('http://')) {
      return {
        valid: false,
        error: 'Protocolo inseguro (http://). Solo se admiten enlaces cifrados https://.',
      };
    }

    if (!lower.startsWith('https://')) {
      return {
        valid: false,
        error: 'El enlace debe iniciar obligatoriamente con https://.',
      };
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return {
        valid: false,
        error: 'Formato de URL inválido. Verifica que el enlace esté completo.',
      };
    }

    if (parsed.protocol !== 'https:' || !parsed.hostname || !parsed.hostname.includes('.')) {
      return {
        valid: false,
        error: 'La URL debe contener un dominio web público válido bajo https://.',
      };
    }

    if (parsed.username || parsed.password) {
      return {
        valid: false,
        error: 'Por seguridad, no se permiten credenciales incrustadas en la URL.',
      };
    }

    const hostname = parsed.hostname.toLowerCase();
    const isPrivateOrLocal =
      hostname === 'localhost' ||
      hostname === '0.0.0.0' ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.startsWith('127.') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('169.254.') ||
      hostname.startsWith('192.168.') ||
      /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname) ||
      hostname === '[::1]' ||
      hostname === '[::]' ||
      hostname.startsWith('[fe80:') ||
      hostname.startsWith('[fc') ||
      hostname.startsWith('[fd');

    if (isPrivateOrLocal) {
      return {
        valid: false,
        error: 'No se permiten direcciones locales, privadas o de metadatos en los enlaces.',
      };
    }

    const trustedMeetingDomains = [
      'meet.google.com',
      'zoom.us',
      'teams.microsoft.com',
      'teams.live.com',
    ];
    const trustedRecordingDomains = [
      ...trustedMeetingDomains,
      'drive.google.com',
      'youtube.com',
      'www.youtube.com',
      'youtu.be',
      'vimeo.com',
      'player.vimeo.com',
      'onedrive.live.com',
      'sharepoint.com',
      'stream.microsoft.com',
      'web.microsoftstream.com',
    ];

    const trustedResourceDomains = [
      'dian.gov.co',
      'learn.microsoft.com',
      'powerbi.microsoft.com',
      'drive.google.com',
      'docs.google.com',
      'onedrive.live.com',
      'sharepoint.com',
      'github.com',
      'odoo.com',
      'siigo.com',
    ];

    const allowlist =
      kind === 'meeting'
        ? trustedMeetingDomains
        : kind === 'recording'
          ? trustedRecordingDomains
          : trustedResourceDomains;

    const isTrustedDomain = allowlist.some(
      (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
    );

    const domainNotice =
      kind === 'resource'
        ? isTrustedDomain
          ? `Dominio educativo/corporativo verificado (${hostname})`
          : `Enlace HTTPS externo válido (${hostname})`
        : isTrustedDomain
          ? `Dominio verificado (${hostname})`
          : `Alerta de dominio externo: "${hostname}" no corresponde a Google Meet, Zoom ni Microsoft Teams oficiales.`;

    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      hostname,
      isTrustedDomain,
      domainNotice,
    };
  },

  validateFileUpload(
    file: File,
    allowedFormats: AllowedFileFormat[],
    maxSizeMb = 10
  ): FileValidationResult {
    if (!file || !file.name) {
      return { valid: false, error: 'No se detectó ningún archivo válido.' };
    }

    if (file.name.includes('..') || file.name.includes('/') || file.name.includes('\\')) {
      return {
        valid: false,
        error: 'El nombre del archivo contiene caracteres de ruta no permitidos.',
      };
    }

    if (file.size <= 0) {
      return { valid: false, error: 'El archivo seleccionado está vacío (0 bytes).' };
    }

    const maxBytes = maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      const actualMb = (file.size / (1024 * 1024)).toFixed(2);
      return {
        valid: false,
        error: `El archivo pesa ${actualMb} MB y supera el límite máximo permitido de ${maxSizeMb} MB.`,
      };
    }

    if (file.type && BLOCKED_MIME_TYPES.has(file.type.toLowerCase())) {
      return {
        valid: false,
        error: 'Tipo de archivo ejecutable o HTML bloqueado por seguridad.',
      };
    }

    const parts = file.name.split('.');
    const ext = parts.length > 1 ? parts[parts.length - 1].toUpperCase() : '';
    const isAllowed = allowedFormats.includes(ext as AllowedFileFormat);

    if (!isAllowed) {
      return {
        valid: false,
        error: `Formato ".${ext || 'desconocido'}" no permitido. Solo se aceptan: ${allowedFormats.join(', ')}.`,
      };
    }

    const safeFileName = file.name.replace(/[<>:"|?*]/g, '_').trim();

    return {
      valid: true,
      format: ext as AllowedFileFormat,
      safeFileName,
      sizeBytes: file.size,
    };
  },

  validateResourceFileUpload(
    file: File,
    maxSizeMb = 10
  ):
    | { valid: true; safeFileName: string; sizeLabel: string }
    | { valid: false; error: string } {
    if (!file || !file.name) {
      return { valid: false, error: 'No se detectó ningún archivo válido.' };
    }
    if (file.name.includes('..') || file.name.includes('/') || file.name.includes('\\')) {
      return {
        valid: false,
        error: 'El nombre del archivo contiene caracteres de ruta no permitidos.',
      };
    }
    if (file.size <= 0) {
      return { valid: false, error: 'El archivo seleccionado está vacío (0 bytes).' };
    }
    if (file.size > maxSizeMb * 1024 * 1024) {
      return {
        valid: false,
        error: `El archivo supera el límite permitido de ${maxSizeMb} MB.`,
      };
    }
    if (file.type && BLOCKED_MIME_TYPES.has(file.type.toLowerCase())) {
      return {
        valid: false,
        error: 'Tipo de archivo ejecutable o HTML bloqueado por seguridad.',
      };
    }
    const allowedExt = new Set(['PDF', 'DOCX', 'XLSX', 'CSV', 'TXT', 'ZIP']);
    const parts = file.name.split('.');
    const ext = parts.length > 1 ? parts[parts.length - 1].toUpperCase() : '';
    if (!allowedExt.has(ext)) {
      return {
        valid: false,
        error: `Extensión ".${ext || 'desconocida'}" no permitida. Solo PDF, DOCX, XLSX, CSV, TXT o ZIP.`,
      };
    }
    const safeFileName = file.name.replace(/[<>:"|?*]/g, '_').trim();
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    return { valid: true, safeFileName, sizeLabel };
  },

  async validatePdfFileSignature(file: File): Promise<boolean> {
    try {
      if (!file || file.size < 5) return false;
      const headerBuffer = await file.slice(0, 5).arrayBuffer();
      const bytes = new Uint8Array(headerBuffer);
      // Firma mágica estándar "%PDF-" (0x25 0x50 0x44 0x46 0x2D)
      return (
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d
      );
    } catch {
      return false;
    }
  },
};
