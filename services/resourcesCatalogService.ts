import { AuthSession, UserRole } from '../types/auth';
import {
  CatalogResource,
  CourseDetail,
  ResourceCategory,
  ResourceFormat,
} from '../types/classroom';
import { authService } from './authService';
import { sanitizationService } from './sanitizationService';

export interface ResourceCatalogFilters {
  searchQuery: string;
  category: 'Todas' | ResourceCategory;
  courseId: 'Todos' | string;
  format: 'Todos' | ResourceFormat;
  onlyFavorites: boolean;
  studentId: string;
}

export interface SaveCatalogResourceInput {
  title: string;
  summary: string;
  category: ResourceCategory;
  courseId: string;
  format: ResourceFormat;
  sourceType: 'url' | 'file';
  resourceUrl: string;
  fileName: string;
  fileSizeLabel: string;
}

export const RESOURCE_CATEGORIES: ResourceCategory[] = [
  'Contabilidad Digital',
  'Automatización',
  'Analítica y BI',
  'Normativa y NIIF',
  'Herramientas Cloud',
];

export const RESOURCE_FORMATS: ResourceFormat[] = [
  'Guía',
  'Plantilla',
  'Caso Práctico',
  'Recurso Web',
];

export const resourcesCatalogService = {
  canManageResources(session: AuthSession): boolean {
    if (session.user.role === UserRole.DOCENTE) {
      return authService.hasPermission(session, 'teacher:manage_materials');
    }
    if (session.user.role === UserRole.ADMINISTRADOR) {
      return authService.hasPermission(session, 'admin:manage_resources');
    }
    return false;
  },

  filterResources(
    resources: CatalogResource[],
    filters: ResourceCatalogFilters
  ): CatalogResource[] {
    const q = filters.searchQuery.trim().toLowerCase();

    return resources.filter((res) => {
      if (filters.category !== 'Todas' && res.category !== filters.category) {
        return false;
      }
      if (filters.courseId !== 'Todos' && res.courseId !== filters.courseId) {
        return false;
      }
      if (filters.format !== 'Todos' && res.format !== filters.format) {
        return false;
      }
      if (
        filters.onlyFavorites &&
        !res.favoritedByStudentIds.includes(filters.studentId)
      ) {
        return false;
      }
      if (!q) return true;

      return (
        res.title.toLowerCase().includes(q) ||
        res.summary.toLowerCase().includes(q) ||
        res.category.toLowerCase().includes(q) ||
        res.courseCode.toLowerCase().includes(q) ||
        res.courseTitle.toLowerCase().includes(q) ||
        res.format.toLowerCase().includes(q)
      );
    });
  },

  saveResource(
    session: AuthSession,
    existingResource: CatalogResource | null,
    input: SaveCatalogResourceInput,
    courses: CourseDetail[]
  ): { ok: true; data: CatalogResource; isEdit: boolean } | { ok: false; error: string } {
    if (!this.canManageResources(session)) {
      return {
        ok: false,
        error:
          'Permiso denegado: solo Docentes y Administradores pueden crear o actualizar recursos del catálogo.',
      };
    }

    const titleCheck = sanitizationService.validateForumText(input.title, {
      fieldName: 'El título del recurso',
      minLength: 5,
      maxLength: 140,
    });
    if (!titleCheck.valid) {
      return { ok: false, error: titleCheck.error };
    }

    const summaryCheck = sanitizationService.validateForumText(input.summary, {
      fieldName: 'El resumen descriptivo',
      minLength: 12,
      maxLength: 420,
    });
    if (!summaryCheck.valid) {
      return { ok: false, error: summaryCheck.error };
    }

    const course = courses.find((c) => c.id === input.courseId);
    if (!course) {
      return { ok: false, error: 'Selecciona una asignatura válida del plan de estudios.' };
    }

    let normalizedUrl: string | undefined;
    let isTrustedDomain: boolean | undefined;
    let safeFileName: string | undefined;
    let fileSizeLabel: string | undefined;

    if (input.sourceType === 'url') {
      const urlCheck = sanitizationService.validateStrictHttpsUrl(
        input.resourceUrl,
        'resource'
      );
      if (!urlCheck.valid) {
        return { ok: false, error: urlCheck.error };
      }
      normalizedUrl = urlCheck.normalizedUrl;
      isTrustedDomain = urlCheck.isTrustedDomain;
    } else {
      const trimmedFile = input.fileName.trim().replace(/[<>:"|?*]/g, '_');
      if (!trimmedFile || trimmedFile.includes('..') || trimmedFile.includes('/')) {
        return {
          ok: false,
          error: 'Adjunta o indica un nombre de archivo válido (ej. Guia_NIIF.pdf).',
        };
      }
      const ext = trimmedFile.split('.').pop()?.toUpperCase() ?? '';
      if (!['PDF', 'DOCX', 'XLSX', 'CSV', 'TXT', 'ZIP'].includes(ext)) {
        return {
          ok: false,
          error: 'Formato de archivo no permitido. Usa PDF, DOCX, XLSX, CSV, TXT o ZIP.',
        };
      }
      safeFileName = trimmedFile;
      fileSizeLabel = input.fileSizeLabel.trim() || '1.0 MB';
    }

    const saved: CatalogResource = {
      id: existingResource ? existingResource.id : `cat-res-${Date.now()}`,
      title: titleCheck.sanitized,
      summary: summaryCheck.sanitized,
      category: input.category,
      courseId: course.id,
      courseCode: course.code,
      courseTitle: course.title,
      format: input.format,
      sourceType: input.sourceType,
      resourceUrl: normalizedUrl,
      isTrustedDomain,
      fileName: safeFileName,
      fileSizeLabel,
      fileContentPreview:
        existingResource?.fileContentPreview ??
        `Recurso académico verificado: ${titleCheck.sanitized}\nAsignatura: ${course.code} - ${course.title}\nResumen: ${summaryCheck.sanitized}`,
      createdBy: existingResource ? existingResource.createdBy : session.user.fullName,
      createdByRole: existingResource ? existingResource.createdByRole : session.user.role,
      updatedAtLabel: 'Actualizado ahora',
      downloadsCount: existingResource ? existingResource.downloadsCount : 0,
      favoritedByStudentIds: existingResource ? existingResource.favoritedByStudentIds : [],
    };

    return { ok: true, data: saved, isEdit: Boolean(existingResource) };
  },

  toggleFavorite(resource: CatalogResource, userId: string): CatalogResource {
    const exists = resource.favoritedByStudentIds.includes(userId);
    return {
      ...resource,
      favoritedByStudentIds: exists
        ? resource.favoritedByStudentIds.filter((id) => id !== userId)
        : [...resource.favoritedByStudentIds, userId],
    };
  },

  triggerSafeDownload(resource: CatalogResource): string {
    const downloadName = resource.fileName || `${resource.courseCode}_${resource.id}.txt`;
    const body = [
      `FUNDACIÓN UNIVERSITARIA ENTRE RISAS Y CUENTAS`,
      `CATÁLOGO DE RECURSOS ACADÉMICOS`,
      `==================================================`,
      `Título: ${resource.title}`,
      `Asignatura: ${resource.courseCode} · ${resource.courseTitle}`,
      `Categoría: ${resource.category} | Formato: ${resource.format}`,
      `Autor: ${resource.createdBy}`,
      `--------------------------------------------------`,
      `Resumen:`,
      resource.summary,
      ``,
      resource.fileContentPreview
        ? `Contenido de muestra / plantilla:\n${resource.fileContentPreview}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = downloadName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(objectUrl);

    return downloadName;
  },
};
