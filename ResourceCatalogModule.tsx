import { useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderPlus,
  Link2,
  Pencil,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { AuthSession } from '../../types/auth';
import {
  CatalogResource,
  CourseDetail,
  ResourceCategory,
  ResourceFormat,
} from '../../types/classroom';
import {
  RESOURCE_CATEGORIES,
  RESOURCE_FORMATS,
  resourcesCatalogService,
} from '../../services/resourcesCatalogService';
import { sanitizationService } from '../../services/sanitizationService';

interface ResourceCatalogModuleProps {
  session: AuthSession;
  courses: CourseDetail[];
  resources: CatalogResource[];
  searchQuery: string;
  onClearSearch: () => void;
  onSaveResource: (resource: CatalogResource, isEdit: boolean) => void;
  onToggleFavorite: (resourceId: string) => void;
  onIncrementDownload: (resourceId: string) => void;
}

export function ResourceCatalogModule({
  session,
  courses,
  resources,
  searchQuery,
  onClearSearch,
  onSaveResource,
  onToggleFavorite,
  onIncrementDownload,
}: ResourceCatalogModuleProps) {
  const canManage = resourcesCatalogService.canManageResources(session);

  const [localSearch, setLocalSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Todas' | ResourceCategory>('Todas');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('Todos');
  const [selectedFormat, setSelectedFormat] = useState<'Todos' | ResourceFormat>('Todos');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [expandedPreviewId, setExpandedPreviewId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Estado del formulario (exclusivo Docente y Administrador)
  const [formOpen, setFormOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<CatalogResource | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [category, setCategory] = useState<ResourceCategory>('Contabilidad Digital');
  const [courseId, setCourseId] = useState<string>(courses[0]?.id ?? '');
  const [format, setFormat] = useState<ResourceFormat>('Guía');
  const [sourceType, setSourceType] = useState<'url' | 'file'>('url');
  const [resourceUrl, setResourceUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSizeLabel, setFileSizeLabel] = useState('1.0 MB');
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveQuery = (localSearch || searchQuery).trim();

  const filteredResources = useMemo(
    () =>
      resourcesCatalogService.filterResources(resources, {
        searchQuery: effectiveQuery,
        category: selectedCategory,
        courseId: selectedCourseId,
        format: selectedFormat,
        onlyFavorites,
        studentId: session.user.id,
      }),
    [
      resources,
      effectiveQuery,
      selectedCategory,
      selectedCourseId,
      selectedFormat,
      onlyFavorites,
      session.user.id,
    ]
  );

  const favoritesCount = useMemo(
    () =>
      resources.filter((r) => r.favoritedByStudentIds.includes(session.user.id)).length,
    [resources, session.user.id]
  );

  const resetForm = () => {
    setEditingResource(null);
    setTitle('');
    setSummary('');
    setCategory('Contabilidad Digital');
    setCourseId(courses[0]?.id ?? '');
    setFormat('Guía');
    setSourceType('url');
    setResourceUrl('');
    setFileName('');
    setFileSizeLabel('1.0 MB');
    setFormError(null);
  };

  const openCreateForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (res: CatalogResource) => {
    setEditingResource(res);
    setTitle(res.title);
    setSummary(res.summary);
    setCategory(res.category);
    setCourseId(res.courseId);
    setFormat(res.format);
    setSourceType(res.sourceType);
    setResourceUrl(res.resourceUrl ?? '');
    setFileName(res.fileName ?? '');
    setFileSizeLabel(res.fileSizeLabel ?? '1.0 MB');
    setFormError(null);
    setFormOpen(true);
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = sanitizationService.validateResourceFileUpload(file, 10);
    if (!validation.valid) {
      setFormError(validation.error);
      return;
    }
    setFormError(null);
    setFileName(validation.safeFileName);
    setFileSizeLabel(validation.sizeLabel);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const result = resourcesCatalogService.saveResource(
      session,
      editingResource,
      {
        title,
        summary,
        category,
        courseId,
        format,
        sourceType,
        resourceUrl,
        fileName,
        fileSizeLabel,
      },
      courses
    );

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    onSaveResource(result.data, result.isEdit);
    setFormOpen(false);
    resetForm();
    setActionFeedback(
      result.isEdit
        ? `Recurso "${result.data.title}" actualizado en el catálogo.`
        : `Recurso "${result.data.title}" publicado correctamente.`
    );
    setTimeout(() => setActionFeedback(null), 3500);
  };

  const handleDownloadResource = (res: CatalogResource) => {
    const downloadedName = resourcesCatalogService.triggerSafeDownload(res);
    onIncrementDownload(res.id);
    setActionFeedback(`Descarga segura iniciada: ${downloadedName}`);
    setTimeout(() => setActionFeedback(null), 3000);
  };

  const clearAllFilters = () => {
    setLocalSearch('');
    setSelectedCategory('Todas');
    setSelectedCourseId('Todos');
    setSelectedFormat('Todos');
    setOnlyFavorites(false);
    onClearSearch();
  };

  return (
    <div className="space-y-6">
      {/* Cabecera institucional */}
      <section className="bg-[#111827] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#FACC15]">
            Biblioteca Técnica y Administrativa · {resources.length} recursos verificados
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance leading-tight">
            Catálogo de Recursos Académicos
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            {canManage
              ? 'Publica, actualiza y organiza guías técnicas, plantillas contables, casos prácticos y enlaces seguros para tus asignaturas.'
              : 'Explora guías, plantillas descargables, casos prácticos y enlaces verificados por asignatura; guarda tus favoritos para consultarlos rápido.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setOnlyFavorites((prev) => !prev)}
            className={`inline-flex items-center justify-center gap-2 px-4 min-h-[42px] py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border flex-1 sm:flex-initial ${
              onlyFavorites
                ? 'bg-[#FACC15] text-[#111827] border-[#FACC15]'
                : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
            }`}
          >
            <Bookmark className="w-4 h-4" aria-hidden="true" />
            <span className="tabular-nums">Favoritos ({favoritesCount})</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => (formOpen ? setFormOpen(false) : openCreateForm())}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex-1 sm:flex-initial"
            >
              <FolderPlus className="w-4 h-4" aria-hidden="true" />
              <span>{formOpen ? 'Cerrar formulario' : 'Agregar recurso'}</span>
            </button>
          )}
        </div>
      </section>

      {actionFeedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {/* Formulario exclusivo para Docente y Administrador */}
      {canManage && formOpen && (
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111827]">
                {editingResource
                  ? 'Actualizar Recurso del Catálogo'
                  : 'Publicar Nuevo Recurso Académico'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>
                  Textos sanitizados contra XSS y validación estricta de enlaces https:// o archivos seguros.
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              aria-label="Cerrar formulario"
              className="p-2 rounded-lg text-slate-400 hover:text-[#111827] hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmitForm} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Título del recurso
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Guía de Retención en la Fuente y Autorretención"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Asignatura relacionada
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Resumen técnico y alcance del material
              </label>
              <textarea
                rows={3}
                maxLength={420}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Describe qué contiene el recurso y en qué ejercicio o unidad se aplica..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Categoría
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ResourceCategory)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {RESOURCE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Formato pedagógico
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as ResourceFormat)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                >
                  {RESOURCE_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Origen del material
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setSourceType('url')}
                    className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      sourceType === 'url'
                        ? 'bg-white text-[#111827] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Enlace HTTPS
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceType('file')}
                    className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      sourceType === 'file'
                        ? 'bg-white text-[#111827] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Archivo seguro
                  </button>
                </div>
              </div>
            </div>

            {sourceType === 'url' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  URL externa segura (obligatorio https://)
                </label>
                <input
                  type="url"
                  value={resourceUrl}
                  onChange={(e) => setResourceUrl(e.target.value)}
                  placeholder="https://learn.microsoft.com/es-es/power-bi/"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nombre del archivo seguro (PDF, DOCX, XLSX, CSV, TXT, ZIP)
                  </label>
                  <input
                    type="text"
                    value={fileName}
                    onChange={(e) => setFileName(e.target.value)}
                    placeholder="Plantilla_Conciliacion_2026.xlsx"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C] font-mono"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tamaño estimado
                  </label>
                  <input
                    type="text"
                    value={fileSizeLabel}
                    onChange={(e) => setFileSizeLabel(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-[#EA580C] bg-[#F8FAFC] text-xs font-semibold text-[#111827] cursor-pointer">
                    <Upload className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>Cargar archivo</span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.xlsx,.csv,.txt,.zip"
                      onChange={handleFilePicked}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]"
              >
                {formError}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                className="px-4 min-h-[44px] py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer w-full sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 min-h-[44px] py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer w-full sm:w-auto"
              >
                {editingResource ? 'Guardar cambios' : 'Publicar en catálogo'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Barra de búsqueda y filtros */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Buscar por título, palabra clave, código o tema..."
              aria-label="Buscar en el catálogo de recursos"
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) =>
                setSelectedCategory(e.target.value as 'Todas' | ResourceCategory)
              }
              aria-label="Filtrar por categoría"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
            >
              <option value="Todas">Todas las categorías</option>
              {RESOURCE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              aria-label="Filtrar por asignatura"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#EA580C]"
            >
              <option value="Todos">Todas las asignaturas</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 max-w-full overflow-x-auto">
            {(['Todos', ...RESOURCE_FORMATS] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setSelectedFormat(fmt)}
                className={`px-3 min-h-[36px] py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedFormat === fmt
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-slate-600 hover:text-[#111827]'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-500 tabular-nums">
            Mostrando <strong className="text-[#111827]">{filteredResources.length}</strong>{' '}
            recurso{filteredResources.length === 1 ? '' : 's'}
          </span>
        </div>
      </section>

      {/* Listado de recursos */}
      {filteredResources.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <p className="font-display font-semibold text-[#111827]">
            No hay recursos que coincidan con los filtros seleccionados
          </p>
          <p className="text-xs text-slate-500">
            Prueba limpiando los filtros o desactivando el filtro de favoritos.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="px-4 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer"
          >
            Restablecer filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredResources.map((res) => {
            const isFavorited = res.favoritedByStudentIds.includes(session.user.id);
            const safeUrlCheck =
              res.sourceType === 'url' && res.resourceUrl
                ? sanitizationService.validateStrictHttpsUrl(res.resourceUrl, 'resource')
                : null;
            const isPreviewOpen = expandedPreviewId === res.id;

            return (
              <article
                key={res.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-4 hover:border-[#EA580C]/60 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-mono font-semibold text-[#EA580C]">
                        {res.courseCode}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-semibold text-[#111827]">{res.format}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500">{res.category}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(res.id)}
                      aria-label={
                        isFavorited ? 'Quitar de favoritos' : 'Guardar en favoritos'
                      }
                      aria-pressed={isFavorited}
                      className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                        isFavorited
                          ? 'border-[#EAB308]/60 bg-[#FEF9C3]/60 text-[#854D0E]'
                          : 'border-slate-200 text-slate-400 hover:text-[#EA580C] hover:border-[#EA580C]'
                      }`}
                    >
                      <Bookmark
                        className={`w-4 h-4 ${isFavorited ? 'fill-[#EAB308]' : ''}`}
                      />
                    </button>
                  </div>

                  <h3 className="font-display text-base font-bold text-[#111827] leading-snug">
                    {res.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{res.summary}</p>

                  {isPreviewOpen && res.fileContentPreview && (
                    <pre className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3 text-[11px] font-mono text-slate-700 whitespace-pre-wrap overflow-x-auto">
                      {res.fileContentPreview}
                    </pre>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-500 space-y-0.5">
                    <p>
                      {res.createdBy} · {res.updatedAtLabel}
                    </p>
                    <p className="tabular-nums font-mono">
                      {res.sourceType === 'file'
                        ? `${res.fileName} (${res.fileSizeLabel ?? 'Archivo'})`
                        : safeUrlCheck?.valid
                          ? safeUrlCheck.hostname
                          : 'Enlace'}
                      {' · '}
                      {res.downloadsCount} consultas
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => openEditForm(res)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:border-[#111827] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Editar</span>
                      </button>
                    )}

                    {res.fileContentPreview && res.sourceType === 'file' && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPreviewId(isPreviewOpen ? null : res.id)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:border-[#EA580C] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                        <span>{isPreviewOpen ? 'Ocultar vista' : 'Vista previa'}</span>
                      </button>
                    )}

                    {res.sourceType === 'url' ? (
                      safeUrlCheck?.valid ? (
                        <a
                          href={safeUrlCheck.normalizedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onIncrementDownload(res.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          <Link2 className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                          <span>Consultar enlace</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-xs font-semibold text-[#DC2626]">
                          URL bloqueada
                        </span>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDownloadResource(res)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Descargar</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
