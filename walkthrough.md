# Security Summary

**Reviewed Files**: 51 (aplicación completa: servicios, tipos, configuración, componentes y datos simulados; auditoría de 261 paquetes con `bun audit`: 0 vulnerabilidades conocidas)
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Control de acceso en calificación de entregas | `src/App.tsx` | 284 | `handleUpdateSubmission` aceptaba cualquier objeto con `status: 'Calificado'` y sincronizaba `gradeRecords` sin verificar si la sesión pertenecía a un Docente autorizado, ni bloqueaba a un Estudiante que intentara inyectar `score`. | High | Fixed | Se agregó validación estricta de sesión, rol y permiso (`teacher:grade_submissions` para calificar; `student:submit_assignments` + coincidencia `studentId === session.user.id` para entregar), sanitizando `score`, `teacherFeedback` y `gradedAtLabel` en envíos estudiantiles y registrando intentos bloqueados en `auditLog`. |
| Generación débil de tokens de sesión y comparación de PIN | `src/services/authService.ts` | 8 | `buildSessionToken` usaba `Math.random().toString(36)` (PRNG no criptográfico de baja entropía) y la validación de PIN usaba comparación directa `!==`. | Medium | Fixed | Se reemplazó por `crypto.getRandomValues(new Uint8Array(24))` (192 bits de entropía criptográfica) y comparación en tiempo constante (`constantTimeCompare`). |
| Derivación rápida de contraseñas y respaldo con `Math.random` | `src/services/accountSecurityService.ts` | 46, 100 | `hashPasswordWithSalt` usaba una sola ronda de SHA-256 (vulnerable a fuerza bruta rápida) y `generateCryptoSalt` tenía respaldo con `Math.random()`. | Medium | Fixed | Se actualizó `hashPasswordWithSalt` a **PBKDF2-HMAC-SHA256 con 120.000 iteraciones** (`pbkdf2$120000$...`), manteniendo compatibilidad de lectura con registros semilla, y se eliminaron los respaldos de `Math.random()` exigiendo Web Crypto CSPRNG. |
| Validación permisiva de enlaces externos y rangos privados | `src/services/sanitizationService.ts` | 102, 191 | `validateSafeExternalUrl` aceptaba `http://` sin cifrado, credenciales incrustadas y redes locales; `validateStrictHttpsUrl` no bloqueaba `169.254.0.0/16` (metadatos cloud), `0.0.0.0`, CGNAT ni direcciones privadas IPv6 (`[::1]`, `fe80:`, `fc/fd`). | Medium | Fixed | `validateSafeExternalUrl` ahora delega en `validateStrictHttpsUrl` (solo `https://` público), y se amplió `isPrivateOrLocal` para bloquear `0.0.0.0`, `169.254.*`, `100.64-127.*`, `.internal` y rangos privados/loopback IPv6. |
| Archivos PDF suplantados en vistas previas `<iframe>` | `src/services/sanitizationService.ts`, `src/components/tasks/TeacherTasksModule.tsx`, `src/components/tasks/StudentTasksModule.tsx`, `src/services/assignmentsService.ts` | 382, 170, 121, 198 | La carga de PDFs solo verificaba la extensión `.pdf` y creaba `Blob` URLs sin verificar el encabezado binario ni forzar MIME `application/pdf`, permitiendo que un archivo HTML/SVG renombrado a `.pdf` intentara previsualizarse. | Medium | Fixed | Se añadió `validatePdfFileSignature` (verifica los 5 bytes mágicos `%PDF-` antes de aceptar el archivo) y se fuerza `new Blob([file], { type: 'application/pdf' })` en todas las URLs de vista previa. |
| Contador sin verificación de sesión y ID con `Math.random` | `src/App.tsx` | 158, 502 | `handleIncrementResourceDownload` no verificaba sesión activa y `pushStudentGradeNotification` usaba `Math.random()`. | Low | Fixed | Se añadió guardia `if (!session) return;` en `handleIncrementResourceDownload` y se reemplazó `Math.random()` por `crypto.getRandomValues` en la generación de IDs de notificación. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Renderizado seguro contra XSS | Todos los componentes en `src/components/` | Cero usos de `dangerouslySetInnerHTML`, `innerHTML` o `eval()`. Toda salida textual usa enlaces declarativos escapados de React y las entradas pasan por `sanitizationService.validateForumText`. |
| Enlaces externos (`target="_blank"`) | `StudentDashboard.tsx`, `CourseDetailView.tsx`, `LiveClassesModule.tsx`, `TeacherTasksModule.tsx`, `StudentTasksModule.tsx`, `ResourceCatalogModule.tsx`, `ReinforcementsModule.tsx` | Todos los enlaces externos con `target="_blank"` incluyen `rel="noopener noreferrer"` y validación previa de protocolo `https://`. |
| Secretos y variables de entorno | `src/config/databaseConfig.ts`, `.env.example` | No existen claves privadas ni secretos incrustados en el código fuente; la configuración futura lee únicamente variables públicas `VITE_*` y mantiene las llaves privadas fuera del frontend. |
| Dependencias del proyecto | `package.json`, `bun.lock` | `bun audit` ejecutado sobre los 261 paquetes instalados sin vulnerabilidades reportadas. |

---

## PoC Verification

### 1. Intento de manipulación de calificación desde sesión Estudiante
#### Summary
| Field | Value |
|---|---|
| Issue Type | Elevación de privilegios en actualización de entrega |
| Impact | High |
| Affected File | `src/App.tsx:284` |
| Test Scenario | Un objeto `StudentTaskSubmission` con `status: 'Calificado'`, `score: 5.0` y `studentId: 'usr-est-0418'` enviado a `handleUpdateSubmission` mientras `session.user.role === UserRole.ESTUDIANTE`. |

#### How It Was Fixed
Se dividió el flujo en `handleUpdateSubmission` según el estado solicitado (`Calificado` vs `Entregado`), exigiendo rol `DOCENTE` + permiso `teacher:grade_submissions` para calificar, y limpiando explícitamente `score`, `teacherFeedback` y `gradedAtLabel` cuando quien envía es `ESTUDIANTE`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | La llamada entra a `handleUpdateSubmission(updatedSubmission)` en `src/App.tsx:284` con `session.user.role === 'estudiante'`. | Entrada interceptada |
| 2 | En `src/App.tsx:287-299`, `isGradingAction` evalúa `true` (`status === 'Calificado'`), pero falla `session.user.role !== UserRole.DOCENTE`. | Acceso denegado |
| 3 | Se registra el evento `'Bloqueado'` vía `appendAuditEntry` y la función retorna sin mutar `taskSubmissions` ni `gradeRecords`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Ninguna sesión sin rol Docente y permiso `teacher:grade_submissions` puede registrar notas ni alterar la sábana de calificaciones.

---

### 2. Bloqueo de enlaces locales, `http://` o metadatos cloud en entregas y recursos
#### Summary
| Field | Value |
|---|---|
| Issue Type | Validación insuficiente de URLs externas |
| Impact | Medium |
| Affected File | `src/services/sanitizationService.ts:102,191` |
| Test Scenario | Envío de `http://169.254.169.254/latest/meta-data/` o `https://[::1]/admin` en el campo de enlace de entrega estudiantil (`assignmentsService.submitStudentWork`). |

#### How It Was Fixed
`validateSafeExternalUrl` delega ahora en `validateStrictHttpsUrl`, rechazando cualquier esquema distinto de `https://` y ampliando `isPrivateOrLocal` para cubrir direcciones link-local `169.254.*`, `0.0.0.0`, CGNAT e IPv6 privadas/loopback.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | El enlace entra a `assignmentsService.submitStudentWork` (`src/services/assignmentsService.ts:320`) y llama a `sanitizationService.validateSafeExternalUrl`. | Entrada en validación |
| 2 | `sanitizationService.ts:103` invoca `validateStrictHttpsUrl`: `http://` es rechazado en línea 160; `https://[::1]` y `169.254.*` son rechazados por `isPrivateOrLocal` en las líneas 191–213. | URL rechazada |
| 3 | `validateSafeExternalUrl` retorna `null` y `submitStudentWork` devuelve error controlado sin guardar el enlace. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Solo URLs `https://` públicas sin credenciales incrustadas ni hosts internos pueden guardarse o renderizarse.

---

### 3. Rechazo de archivos HTML/SVG renombrados a `.pdf`
#### Summary
| Field | Value |
|---|---|
| Issue Type | Carga de archivo con extensión falsificada |
| Impact | Medium |
| Affected File | `src/services/sanitizationService.ts:382` |
| Test Scenario | Archivo llamado `guia_falsa.pdf` cuyo contenido inicia con `<svg onload=...>` o `<html>` arrastrado al cargador de PDFs del Docente o Estudiante. |

#### How It Was Fixed
Se verifica la cabecera binaria `%PDF-` (`0x25 0x50 0x44 0x46 0x2D`) en los primeros 5 bytes del archivo mediante `validatePdfFileSignature` antes de aceptarlo, y las vistas previas se construyen con un `Blob` tipado estrictamente como `application/pdf`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | El archivo llega a `handlePdfFilesSelected` (`TeacherTasksModule.tsx:170`) o `handleFileCandidate` (`StudentTasksModule.tsx:121`). | Archivo recibido |
| 2 | Tras validar nombre y tamaño, `sanitizationService.validatePdfFileSignature(file)` (`sanitizationService.ts:382`) lee los primeros 5 bytes y detecta que no coinciden con `%PDF-`. | Firma inválida detectada |
| 3 | El componente descarta el archivo, muestra mensaje de error claro y nunca llama a `URL.createObjectURL`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Un archivo renombrado a `.pdf` sin firma binaria PDF real es rechazado antes de crear URLs de vista previa.

---

## Documentación Línea por Línea de la Arquitectura y Servicios Críticos

### 1. `src/App.tsx` (Orquestador principal, estado global y guardia de rutas)
- **Líneas 1–66**: Importaciones de React (`useEffect`, `useMemo`, `useState`), vistas de acceso/dashboards por rol, layout (`Sidebar`, `TopBar`), datos iniciales simulados, servicios de dominio y tipos estrictos de TypeScript.
- **Líneas 68–77**: Inicialización del componente `App`. Restaura sesión previa desde `sessionStorage` (`authService.restoreSession`), determina la ruta inicial autorizada para ese rol y prepara estado de menú móvil y buscador global.
- **Líneas 79–127**: Estados centrales de la aplicación (cursos estudiantiles, curso seleccionado, anuncios, tareas, entregas, sábana de notas, clases en vivo, asistencia, notificaciones, catálogo de recursos, cursos interactivos y progreso, refuerzos, tutorías, directorio de usuarios y bitácora de auditoría RBAC).
- **Líneas 128–132**: `useEffect` que limpia el menú móvil, el filtro de búsqueda y la selección de curso cada vez que cambia el rol o usuario autenticado.
- **Líneas 134–154 (`appendAuditEntry`)**: Registra eventos de seguridad (`Permitido` o `Bloqueado`) con marca de tiempo, actor, rol y ruta en los últimos 15 registros de `auditLog`.
- **Líneas 156–175 (`pushStudentGradeNotification`)**: Genera notificaciones dirigidas al rol `ESTUDIANTE` con identificador criptográfico aleatorio (`crypto.getRandomValues`) ante nuevas notas, clases o refuerzos.
- **Líneas 177–215 (`handleAuthenticated`, `handleQuickSwitchRole`, `handleLogout`)**: Gestionan inicio de sesión, cambio rápido de rol en el simulador (verificando que la cuenta no esté `Inactiva`) y cierre de sesión limpiando almacenamiento y estado.
- **Líneas 217–236 (`handleNavigate`)**: Evalúa `authService.canAccessRoute(session, targetRouteId)` antes de activar una ruta; si falla, registra el intento bloqueado en la bitácora RBAC.
- **Líneas 238–256**: Memoriza las notificaciones visibles del rol activo y permite marcar una o todas como leídas.
- **Líneas 258–278 (`handleCreateTask`, `handleToggleLateSubmission`)**: Mutaciones docentes protegidas por permiso `teacher:grade_submissions` para crear tareas y habilitar entregas tardías.
- **Líneas 280–381 (`handleUpdateSubmission`)**: Controla el flujo bidireccional de entregas. Valida rol y propiedad en envíos estudiantiles (descartando notas inyectadas) y valida rol `DOCENTE` + permiso para calificar, normalizando la nota a escala `0.0–5.0` sobre el Corte 2 y notificando al estudiante.
- **Líneas 383–479**: Manejadores de publicación manual de notas (`handlePublishGradeRecord`), avance de unidades (`handleToggleUnitCompleted`), foro con validación previa (`handleAddForumPost`, `handleAddForumReply`), confirmación de anuncios (`handleAcknowledgeAnnouncement`) y catálogo de recursos (`handleSaveCatalogResource`, `handleToggleFavoriteResource`, `handleIncrementResourceDownload`).
- **Líneas 481–685**: Manejadores de lecciones interactivas (sincronizan pasos completados con el progreso oficial del curso), refuerzos académicos y tutorías entre Estudiante y Docente.
- **Líneas 687–725**: Operaciones administrativas de usuarios (`handleCreateInstitutionalUser`, `handleUpdateInstitutionalUser`) protegidas por `isAdminAuthorized`, más `handleOwnPasswordChanged` restringido a `updatedUser.id === session.user.id`.
- **Líneas 727–843**: Ciclo de vida de Clases en Vivo (crear/editar, cambiar estado, adjuntar grabación, eliminar y registrar asistencia estudiantil automática al unirse).
- **Líneas 845–1035**: Si no hay sesión renderiza `LoginSelector`; si hay sesión ejecuta `canAccessRoute`, renderiza `Sidebar` + `TopBar`, muestra `AccessDeniedView` ante rutas no autorizadas, o delega al dashboard estricto de cada rol (`StudentDashboard`, `TeacherDashboard`, `AdminDashboard`).

### 2. `src/services/authService.ts` (Motor RBAC, rutas y sesión)
- **Líneas 1–6**: Importa catálogo de rutas (`APP_ROUTES`), definiciones de roles/usuarios simulados y define la clave de `sessionStorage`.
- **Líneas 8–26**: `buildSessionToken` genera tokens aleatorios de 24 bytes con `crypto.getRandomValues`; `constantTimeCompare` compara cadenas evitando fugas por tiempo de ejecución.
- **Líneas 28–82 (`authenticateWithRole`)**: Valida el rol en `ROLE_DEFINITIONS`, verifica opcionalmente el PIN en tiempo constante, construye la sesión derivando los permisos exclusivamente desde la definición autoritativa del rol y persiste metadatos básicos en `sessionStorage`.
- **Líneas 84–117 (`restoreSession`)**: Reconstruye la sesión desde `sessionStorage` validando que el rol exista en `UserRole`, que el `userId` corresponda al usuario canónico y que haya token presente.
- **Líneas 119–183**: `logout` limpia `sessionStorage`; `hasPermission` verifica permisos contra `ROLE_DEFINITIONS` (ignorando mutaciones locales del arreglo en sesión); `getVisibleRoutesForRole` y `canAccessRoute` filtran y protegen cada navegación.

### 3. `src/services/accountSecurityService.ts` (Criptografía de claves y gestión de cuentas)
- **Líneas 1–40**: Define interfaces tipadas para reporte de fortaleza de contraseña, creación y edición de usuarios.
- **Líneas 46–79**: `generateCryptoSalt` y `generateCryptoCodeSuffix` exigen Web Crypto CSPRNG; `constantTimeEquals` realiza comparación constante de hashes.
- **Líneas 82–182**: `evaluatePasswordStrength` evalúa 5 criterios (8+ caracteres, mayúscula, minúscula, número y símbolo); `hashPasswordWithSalt` deriva claves con **PBKDF2-HMAC-SHA256 (120.000 iteraciones)**; `verifyPassword` soporta PBKDF2 y compatibilidad con los hashes semilla SHA-256.
- **Líneas 184–440**: Operaciones exclusivas de Administración (`isAdminAuthorized`): creación de Docentes/Estudiantes (impide crear Admins desde UI), validación de correo único y documento, edición básica, reasignación de cursos, activación/desactivación (impide autodesactivación) y restablecimiento de clave temporal marcando `debeCambiarClave: true`.
- **Líneas 442–538 (`changeOwnPassword`)**: Autogestión exclusiva para Docente y Estudiante sobre `session.user.id`, exigiendo contraseña actual válida, prohibiendo reutilizar la clave anterior y validando los 5 requisitos de fortaleza.
- **Líneas 540–612 (`authenticateWithCredentials`)**: Autentica por correo y contraseña contra `institutionalUsers`, bloquea cuentas `Inactivo` y genera sesión con token criptográfico.

### 4. `src/services/sanitizationService.ts` (Sanitización XSS, URLs y archivos)
- **Líneas 1–49**: Define patrones peligrosos (etiquetas HTML, `javascript:`, `vbscript:`, `data:text/html`, `data:image/svg+xml`, manejadores `on*=`, `expression()`), lista de MIME ejecutables bloqueados y eliminador de caracteres de control (`stripControlCharacters`).
- **Líneas 51–100 (`validateForumText`, `validateOptionalSafeText`)**: Normalizan espacios, exigen longitud mínima/máxima, rechazan patrones peligrosos y eliminan `<` y `>`.
- **Líneas 102–280 (`validateSafeExternalUrl`, `validateStrictHttpsUrl`)**: Exigen esquema `https://` estricto, rechazan espacios, caracteres HTML, credenciales embebidas en URL y bloquean hosts locales, privados o de metadatos (`localhost`, `0.0.0.0`, `127.*`, `10.*`, `169.254.*`, `172.16-31.*`, `192.168.*`, CGNAT e IPv6 privados), clasificando además dominios confiables de videoconferencia, video y recursos.
- **Líneas 282–395**: `validateFileUpload` y `validateResourceFileUpload` bloquean path traversal (`..`, `/`, `\`), archivos vacíos o >10 MB, MIME ejecutables y extensiones fuera de la lista blanca; `validatePdfFileSignature` inspecciona la cabecera binaria `%PDF-`.

### 5. `src/services/assignmentsService.ts`, `gradesService.ts`, `liveClassesService.ts` y `src/config/databaseConfig.ts`
- **`assignmentsService.ts` (líneas 1–433)**: Controla creación de actividades (título, instrucciones, puntaje, formatos, enlaces de video `https://` y PDFs adjuntos), cálculo de urgencia/vencimiento, validación de envíos estudiantiles (archivo o enlace `https://`, bloqueo tras expiración salvo entrega tardía habilitada), calificación docente y descarga segura de PDFs.
- **`gradesService.ts` (líneas 1–158)**: Valida notas estrictamente entre `0.0` y `5.0`, calcula promedio ponderado (`30% + 30% + 40%`), determina estado (`Aprobado` / `En riesgo` / `Reprobado`) y filtra registros por estudiante y período.
- **`liveClassesService.ts` (líneas 1–283)**: Restringe gestión de sesiones síncronas al Administrador o al Docente titular (`course.instructorId === session.user.id`), valida enlaces `https://` de salas y grabaciones y registra asistencia única del estudiante al unirse.
- **`databaseConfig.ts` (líneas 1–85)**: Prepara la abstracción de entorno (`mock` / `supabase` / `firebase`) leyendo únicamente variables públicas `VITE_*` y mapeando colecciones académicas.

---

## Brechas Arquitectónicas Pendientes para Producción Óptima

Aunque los controles en frontend quedaron endurecidos, **una aplicación SPA ejecutada solo en el navegador nunca sustituye un backend autoritativo**. Para llevar *Entre Risas y Cuentas* a nivel óptimo de producción institucional, se deben cerrar estas 6 brechas estructurales:

1. **Backend autoritativo y persistencia real en base de datos**:
   - Actualmente todos los usuarios, notas, entregas y bitácoras viven en memoria de React y `mockData`. Un usuario técnico puede inspeccionar o alterar el estado local en DevTools.
   - **Acción recomendada**: Conectar backend Node/Express (`server.ts`) o Firebase/Supabase con reglas de seguridad (Firestore Rules o PostgreSQL RLS) para que todas las mutaciones y consultas de notas, usuarios y auditoría se validen en servidor.
2. **Autenticación real y eliminación del simulador de roles en producción**:
   - El selector rápido por rol (`LoginSelector` y `TopBar`), los PINs de prueba (`verifiedPin` en `mockUsers.ts`) y los hashes iniciales de demostración existen en el bundle del navegador para pruebas.
   - **Acción recomendada**: Reemplazar por Firebase Auth / Supabase Auth o autenticación OAuth/JWT emitida por el servidor con cookies `HttpOnly; Secure; SameSite=None` o tokens Bearer verificados en backend, desactivando el cambio rápido de rol en entornos productivos.
3. **Hashing de contraseñas en servidor y protección contra fuerza bruta**:
   - Aunque actualizamos el cliente a PBKDF2-HMAC-SHA256 (120.000 iteraciones), el hashing definitivo debe ocurrir exclusivamente en el backend usando **Argon2id** o **bcrypt/scrypt**, acompañado de *rate limiting* (límite de intentos fallidos de inicio de sesión y bloqueo temporal).
4. **Almacenamiento seguro de archivos (PDFs y entregas) con escaneo**:
   - Hoy los PDFs y archivos subidos se manejan como `Blob` locales en memoria del navegador (se pierden al recargar).
   - **Acción recomendada**: Subir los archivos a Cloud Storage / S3 mediante URLs firmadas, validando tipo MIME y firma binaria en el servidor, aplicando escaneo antimalware y sirviendo descargas con cabecera `Content-Disposition: attachment` desde un dominio separado.
5. **Bitácora de auditoría inmutable y ciclo completo de sesiones**:
   - `auditLog` actualmente conserva solo 15 entradas en memoria del navegador, y `sessionStorage` no tiene expiración ni revocación centralizada.
   - **Acción recomendada**: Registrar cada login, cambio de clave, cambio de rol o modificación de notas en una tabla/colección append-only en servidor con expiración corta de sesión (`exp`) y revocación inmediata cuando Administración marque una cuenta como `Inactiva`.
6. **Cabeceras HTTP de seguridad en servidor/proxy**:
   - Configurar en el servidor web o proxy inverso cabeceras `Content-Security-Policy` (CSP estricta sin `unsafe-inline` en scripts), `Strict-Transport-Security` (HSTS), `X-Content-Type-Options: nosniff` y `Referrer-Policy: strict-origin-when-cross-origin`.
