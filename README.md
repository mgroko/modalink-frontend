# ModaLink Frontend

Plataforma de networking profesional para la industria creativa y de moda. Frontend SPA desarrollado con Vue 3.

> **Última actualización:** 08-12-2026
> **Estado:** implementación funcional avanzada, con autenticación, perfiles, publicaciones y moodboards, red de contactos, mensajería privada, proyectos, casting virtual, contratos con borrador y PDF, invitaciones, colaboraciones automáticas, notificaciones in-app y por email, chat grupal, manual de ayuda, normas de convivencia, historial de términos y condiciones y panel administrativo.

## Qué es ModaLink

ModaLink conecta profesionales de la industria creativa y de la moda (modelos, fotógrafos, directores, productores y demás roles) para que puedan:

- Descubrir perfiles, proyectos y oportunidades.
- Publicar contenido, moodboards y polaroids.
- Crear y gestionar proyectos con requerimientos de personal.
- Postularse, invitar integrantes y administrar contratos.
- Coordinar actividades, calendarios y disponibilidad.
- Comunicarse por mensajería privada y chat grupal.

El repositorio contiene **solo el frontend**. La API REST, la base de datos y los servicios de email viven en el backend.

---

## Cómo funciona

El frontend es una SPA Vue 3 que consume una API REST externa:

1. **Backend en `http://localhost:8080`** (Java + Spring Boot + PostgreSQL). En desarrollo, Mailpit captura los emails de notificación.
2. **Frontend en `http://localhost:5173`** (Vite). No hay proxy de Vite: el navegador llama directo a la URL configurada en `src/services/http.js`, por lo que el backend debe permitir CORS para el origen del frontend.
3. Al cargar, la app intenta restaurar la sesión con `GET /auth/me`. La sesión viaja en cookies HttpOnly y el CSRF se gestiona con `XSRF-TOKEN` / `X-XSRF-TOKEN`.
4. `App.vue` resuelve el layout según `route.meta.layout` y mantiene **un único stream SSE por pestaña** para presencia y mensajería.
5. Los componentes no llaman a Axios directamente: todo pasa por `src/services/`. El estado compartido vive en módulos reactivos `*State.js`.

### Flujo de arranque local

```bash
# 1. Backend (en el repositorio del backend)
#    Debe quedar escuchando en http://localhost:8080

# 2. Frontend
npm install
npm run dev
```

Si el backend no está levantado, la aplicación carga pero la autenticación, los feeds, las notificaciones y los streams SSE fallan.

---

## Estado actual

### Funcionalidad implementada

- Autenticación local, con Google OAuth2 y por enlace mágico desde emails.
- Sesión con cookies HttpOnly y restauración vía `/auth/me`.
- Gestión de perfiles por usuario y perfil activo.
- Términos y condiciones por perfil, con versionado e historial de versiones.
- Home con feed unificado de publicaciones, proyectos y oportunidades.
- Búsqueda combinada de perfiles, proyectos y oportunidades.
- Publicaciones: creación y edición con imágenes, galería ampliable (moodboard), me gusta, comentarios, colaboradores y eliminación.
- Moderación de publicaciones: reportes desde el feed y el perfil, publicaciones ocultas por el administrador y panel de reportes.
- Polaroids del perfil: carga, edición, reordenamiento y visor.
- Mi red: conexiones, solicitudes enviadas/recibidas y presencia en línea.
- Notificaciones: resumen, listado, marcado como leídas, navegación contextual y resaltado de características nuevas o modificadas.
- Notificaciones por email con auto-login desde el enlace recibido (Mailpit en desarrollo).
- Mensajería privada entre perfiles con conexión activa.
- Chat grupal por proyecto, separado de la pestaña Miembros.
- Proyectos: creación, edición, publicación, confirmación, finalización y cancelación.
- Casting virtual: tablero dinámico de postulaciones por requerimiento, con filtros, cupos, cumplimiento, polaroids y aceptación/rechazo.
- Planificación de actividades, asignación de responsables y disponibilidad.
- Postulaciones generales y por actividad, incluidas invitaciones por requerimiento general.
- Contratos: flujo borrador-first (previsualizar, crear, editar, emitir, eliminar), búsqueda, detalle, firma, rechazo y exportación a PDF.
- Invitaciones a proyectos, procesos de reemplazo y colaboraciones manuales.
- Colaboraciones automáticas a partir de imágenes compartidas, con detalle de cada propuesta.
- Calificaciones de integrantes al finalizar un proyecto.
- Calendario profesional, jornada laboral, bloqueos y disponibilidad.
- Manual de ayuda in-app con índice, búsqueda, capítulos por rol y enlaces desde las alertas.
- Asistente de errores contextual, que cruza los mensajes del backend con el manual.
- Normas de convivencia: página pública con versión vigente e historial de versiones.
- Panel administrativo: usuarios, perfiles, proyectos, contratos, reportes de perfiles y publicaciones, auditoría, características, habilidades, tipos de contrato, unidades de medida, configuración, schedulers, procesamiento histórico de colaboraciones automáticas, historial de TyC y moderación de publicaciones.
- Vistas de detalle administrativas para perfiles, proyectos, contratos y publicaciones.
- Exportación de informes PDF desde el dashboard administrativo y desde proyectos.
- Auditoría con búsqueda por operador y por texto, filtros por tipo de evento y cobertura de mensajes privados y grupales.
- Diseño responsive por fases (0 a 5), documentado en `docs/responsive.md`.
- Tema claro/oscuro con tokens compartidos.
- Foto de perfil ampliable mediante lightbox.
- Selector de emojis en los chats.

### Publicaciones y moderación

- El feed del Home combina publicaciones de contactos, proyectos y oportunidades, con pestañas de filtrado y paginación incremental.
- Cada publicación tiene una vista de detalle propia en `/publicaciones/:idPublicacion`, accesible también desde las notificaciones.
- El moodboard se abre en un modal ampliado con galería navegable.
- Las publicaciones ocultas por moderación quedan visibles solo para su autor, que únicamente puede eliminarlas.
- Los usuarios pueden reportar perfiles y publicaciones; el panel administrativo permite revisar, moderar y resolver esos reportes.

### Tiempo real

La aplicación mantiene **un único stream SSE por pestaña** para el perfil activo:

- `GET /presencia/stream` — presencia de perfiles.
- `GET /mensajes/stream` — mensajes privados, estado de lectura, indicador de escritura y mensajes grupales.

`App.vue` inicia y detiene los streams al cambiar el perfil activo. Si el stream se corta, se reintenta la conexión y las vistas refrescan sus datos.

### Validación actual

```bash
npm run build
npm test
```

- El build de producción finaliza correctamente con **1335 módulos transformados**.
- Se mantiene la advertencia de Vite por chunks mayores a 500 kB y por la importación dinámica del router desde `http.js` (no bloqueante).
- La suite unitaria (`node --test`) pasa completa: **69 pruebas en 13 archivos**, sobre constantes, helpers de auditoría, colaboraciones automáticas, reemplazos, reportes, casting, descargas, navegación, notificaciones y errores.
- Las pruebas E2E con Cypress viven en la rama `modulo-cypress` (ver más abajo).

---

## Tecnologías

| Categoría | Tecnología | Versión |
|---|---|---|
| Framework | Vue 3 | `^3.5.20` |
| Router | Vue Router | `^4.5.1` |
| UI Components | Vuestic UI | `^1.10.3` |
| HTTP Client | Axios | `^1.11.0` |
| Gráficos | Chart.js | `^4.6.1` |
| Build Tool | Vite | `^7.0.4` |
| CSS | Tailwind CSS | `^4.3.3` |
| Iconos | Material Symbols Outlined | — |
| Tipografía | Inter | — |
| Testing unitario | Node.js Test Runner | Integrado en Node |
| Testing E2E | Cypress (rama `modulo-cypress`) | `^16.4.0` |

> **Backend:** Java + Spring Boot + PostgreSQL, API REST separada. En desarrollo usa Mailpit para capturar los emails de notificación. Para E2E se levanta un backend aparte en `:8081` con perfil `e2e` y base `modalink_e2e`.

---

## Estructura del proyecto

```text
src/
├── App.vue                     # Componente raíz; resuelve layouts y streams globales
├── main.js                     # Punto de entrada + configuración de Vuestic
├── style.css                   # Tailwind + tokens de color claro/oscuro
├── assets/auth/                # Imágenes de autenticación
├── mixins/
│   └── tablaResponsive.js      # Comportamiento de tablas en móvil
├── components/
│   ├── AlertaBase.vue
│   ├── AsistenteErrores.vue    # Panel contextual de ayuda ante errores
│   ├── AuthLayout.vue
│   ├── CampoHora.vue
│   ├── PublicLayout.vue        # Layout de páginas públicas
│   ├── ThemeToggle.vue
│   ├── admin/                  # Layout, tablas, auditoría, moderación
│   ├── busqueda/               # Tarjetas y paginación de búsqueda
│   ├── calendario/             # Calendario, jornada, bloqueos
│   ├── colaboracion/           # Colaboraciones manuales y automáticas
│   ├── conexion/               # Mi red, solicitudes, presencia, avatares
│   ├── contrato/               # Listado, detalle, firma, rechazo, modificación
│   ├── home/                   # HomeLayout, feed, publicaciones, proyectos, oportunidades
│   ├── invitacion/             # Invitaciones, reemplazos y detalle
│   ├── mensajes/               # Chat privado, mensajes, selector de emojis
│   ├── notificaciones/         # Popover y filas de notificaciones
│   ├── perfil/                 # Hero, publicaciones, polaroids, reseñas, TyC, reportes, ajustes
│   ├── proyecto/               # Dashboard, actividades, miembros, casting, chat grupal, reemplazos
│   ├── ubicacion/              # Filtros de ubicación
│   └── usuario/                # Layout del dashboard de usuario
├── router/index.js             # Rutas + guards de sesión, perfil y permisos
├── services/                   # Acceso HTTP y estados reactivos compartidos
│   ├── http.js                 # Axios + CSRF + manejo global de 401/403
│   ├── authService.js
│   ├── authState.js
│   ├── themeState.js
│   ├── perfilService.js
│   ├── homeService.js
│   ├── publicacionService.js
│   ├── publicacionInteraccionState.js
│   ├── polaroidService.js
│   ├── proyectoService.js
│   ├── castingService.js       # Tablero de casting virtual
│   ├── actividadService.js
│   ├── postulacionService.js
│   ├── requerimientoService.js
│   ├── contratoService.js      # Borrador, emisión, firma, PDF
│   ├── contratoState.js
│   ├── invitacionService.js
│   ├── invitacionState.js
│   ├── reemplazoService.js
│   ├── reemplazoState.js
│   ├── conexionService.js
│   ├── solicitudConexionService.js
│   ├── solicitudConexionState.js
│   ├── solicitudColaboracionService.js
│   ├── solicitudColaboracionState.js
│   ├── colaboracionAutomaticaService.js
│   ├── colaboracionAutomaticaState.js
│   ├── presenciaService.js
│   ├── presenciaState.js
│   ├── notificacionService.js
│   ├── notificacionState.js
│   ├── mensajeService.js
│   ├── mensajeState.js
│   ├── chatGrupalService.js
│   ├── calendarioService.js
│   ├── calificacionPerfilService.js
│   ├── reporteService.js
│   ├── usuarioService.js
│   ├── habilidadService.js
│   ├── auditoriaService.js
│   ├── manualService.js        # Manual de ayuda y capítulos
│   ├── normasConvivenciaService.js
│   ├── errorAssistantState.js
│   ├── adminService.js
│   └── admin*.js               # Configuración, características, contratos, unidades, históricos
├── styles/
│   ├── auth.css
│   └── vuestic-overrides.css
├── utils/
│   ├── apiError.js
│   ├── errorMatching.js        # Coincidencia de errores con el manual
│   ├── descargas.js            # Descarga de PDF/CSV
│   ├── fechas.js / horas.js
│   ├── fotos.js / moodboardImagenes.js
│   ├── ubicacion.js
│   ├── redirect.js / navegacion.js
│   ├── reglas.js / profesion.js
│   ├── validaciones*.js
│   ├── *Constants.js
│   └── helpers de dominio (proyecto, contrato, conexión, mensajes, publicaciones, casting, etc.)
└── views/
    ├── auth/                   # Login local, email, callback y onboarding Google
    ├── conexion/               # Mi red
    ├── contrato/               # Contratos
    ├── manual/                 # Manual de ayuda
    ├── mensajes/               # Mensajería privada
    ├── perfil/                 # Home, perfil propio/ajeno, publicación, búsqueda, ajustes
    ├── proyecto/               # Proyectos, actividades, casting, postulaciones, invitaciones
    ├── publico/                # Normas de convivencia
    ├── usuario/                # Dashboard, datos, calendario, notificaciones
    └── admin/                  # Panel administrativo completo y vistas de detalle
```

### Arquitectura

- Vue 3 con **Options API** en la mayoría de los componentes.
- Sin Pinia ni Vuex: el estado compartido vive en módulos reactivos dentro de `src/services/*State.js`.
- Los componentes no llaman a Axios directamente; todo pasa por `src/services/`.
- `App.vue` remonta la vista al cambiar de ruta o el perfil activo para recargar datos contextuales.
- Estilos con Tailwind CSS, Vuestic UI, CSS scoped y tokens de `src/style.css`.
- Diseño responsive con breakpoints oficiales en `docs/responsive.md`.

---

## Rutas principales

### Públicas y autenticación

| Ruta | Descripción |
|---|---|
| `/` | Redirige a `/login` |
| `/login` | Inicio de sesión local o con Google |
| `/registro` | Registro de cuenta |
| `/normas-de-convivencia` | Normas de convivencia (pública) |
| `/auth/email` | Auto-login desde el enlace de una notificación por email |
| `/auth/google/callback` | Callback OAuth2 |
| `/auth/google/completar` | Onboarding de usuario nuevo de Google |

### Home, perfiles, publicaciones y búsqueda

| Ruta | Descripción | Perfil activo |
|---|---|---|
| `/home` | Home con feed de publicaciones, proyectos y oportunidades | Sí |
| `/ayuda` | Manual de ayuda in-app | No requerido |
| `/ayuda/:id` | Capítulo del manual de ayuda | No requerido |
| `/publicaciones/:idPublicacion` | Detalle de una publicación | Sí |
| `/inicio-perfil` | Mi perfil | Sí |
| `/inicio-perfil/:seccion` | Secciones del perfil propio | Sí |
| `/inicio-perfil/ajustes` | Ajustes del perfil | Sí |
| `/inicio-perfil/ajustes/editar/:id` | Editar perfil desde ajustes | Sí |
| `/inicio-perfil/ajustes/terminos-condiciones` | Configurar términos y condiciones | Sí |
| `/inicio-perfil/resenas/:idCalificacion` | Detalle de reseña propia | Sí |
| `/inicio-perfil/editar/:id` | Editar perfil desde el inicio | Sí |
| `/perfiles/:id` | Ver perfil de otro usuario | Sí |
| `/perfiles/:id/:seccion` | Secciones del perfil ajeno | Sí |
| `/perfiles/:id/resenas/:idCalificacion` | Detalle de reseña ajena | Sí |
| `/buscar` | Búsqueda de perfiles, proyectos y oportunidades | Sí |
| `/buscar-perfiles` | Redirige a `/buscar` | Sí |
| `/buscar-requerimientos` | Redirige a `/buscar?tab=oportunidades` | Sí |

### Red, solicitudes, mensajes y notificaciones

| Ruta | Descripción |
|---|---|
| `/mi-red` | Conexiones, solicitudes recibidas y enviadas |
| `/solicitudes-conexion` | Redirige a Mi red con la pestaña correspondiente |
| `/red-contactos` | Redirige a Mi red con la pestaña Conexiones |
| `/solicitudes` | Invitaciones, reemplazos y colaboraciones manuales |
| `/invitaciones` | Redirige a `/solicitudes` |
| `/colaboraciones-automaticas` | Propuestas generadas por imágenes compartidas |
| `/colaboraciones-automaticas/:id` | Detalle de una propuesta automática |
| `/mensajes` | Mensajería privada entre perfiles |
| `/notificaciones` | Notificaciones del perfil activo |
| `/dashboard-usuario/notificaciones` | Notificaciones del usuario |
| `/admin/notificaciones` | Notificaciones del administrador |

### Proyectos, actividades, postulaciones y contratos

| Ruta | Descripción |
|---|---|
| `/proyectos` | Inicio de proyectos |
| `/crear-proyecto` | Crear proyecto |
| `/proyectos/:id` | Dashboard del proyecto |
| `/proyectos/:id/modificar` | Modificar proyecto |
| `/proyectos/:id/invitar` | Invitar miembros |
| `/proyectos/:id/chat` | Redirige al chat grupal del proyecto |
| `/proyectos/:id/casting` | Casting virtual de postulaciones |
| `/proyectos/:id/actividades/crear` | Crear actividad |
| `/proyectos/:id/actividades/:idActividad/modificar` | Modificar actividad |
| `/proyectos/:id/actividades/:idActividad/detalle` | Detalle de actividad |
| `/proyectos/:id/actividades/:idActividad` | Redirige a la planificación del proyecto |
| `/proyectos/mis-postulaciones` | Postulaciones del perfil activo |
| `/proyectos/:id/postulaciones` | Redirige a la pestaña de postulaciones |
| `/proyectos/:id/calificaciones` | Calificaciones del equipo |
| `/proyectos/:id/contratos/nuevo` | Crear o previsualizar contrato |
| `/proyectos/:idProyecto/contratos/:idContrato` | Detalle de contrato |
| `/proyectos/:idProyecto/contratos/:idContrato/modificar` | Modificar contrato |
| `/contratos` | Búsqueda de contratos |
| `/contratos/pendientes` | Contratos pendientes de firma |
| `/contratos/buscar` | Redirige a `/contratos` |

### Dashboard de usuario y calendario

| Ruta | Descripción |
|---|---|
| `/dashboard-usuario` | Administración de perfiles del usuario |
| `/dashboard-usuario/modificar-datos` | Datos personales |
| `/dashboard-usuario/calendario` | Calendario, jornada y bloqueos |
| `/dashboard-usuario/crear-perfil` | Crear perfil |
| `/dashboard-usuario/editar-perfil/:id` | Editar perfil |

### Administración

| Ruta | Descripción | Permiso |
|---|---|---|
| `/admin/dashboard` | Dashboard administrativo con informe PDF | `VER_USUARIOS` |
| `/admin/ayuda` | Manual de ayuda del administrador | — |
| `/admin/ayuda/:id` | Capítulo del manual del administrador | — |
| `/admin/gestion-usuarios` | Gestión de usuarios | — |
| `/admin/busqueda-usuarios` | Búsqueda de usuarios | `VER_USUARIOS` |
| `/admin/perfiles` | Perfiles | — |
| `/admin/perfiles/:id` | Detalle del perfil e historial de TyC | — |
| `/admin/proyectos` | Proyectos | — |
| `/admin/proyectos/:id` | Detalle del proyecto | — |
| `/admin/contratos` | Contratos | `VER_CONTRATOS` |
| `/admin/contratos/:id` | Detalle del contrato y exportación PDF | `VER_CONTRATOS` |
| `/admin/reportes` | Reportes | — |
| `/admin/reportes-perfil` | Reportes de perfil | — |
| `/admin/reportes-perfil/:id` | Detalle de reporte de perfil | — |
| `/admin/reportes-publicacion` | Reportes de publicaciones | — |
| `/admin/reportes-publicacion/:id` | Detalle de reporte de publicación | — |
| `/admin/auditoria` | Auditoría | — |
| `/admin/gestionar-caracteristicas` | Características | — |
| `/admin/habilidades` | Habilidades | `VER_HABILIDADES` |
| `/admin/unidades-medida` | Unidades de medida | — |
| `/admin/tipos-contrato` | Tipos de contrato | `VER_TIPOS_CONTRATO` |
| `/admin/configuracion` | Configuración del sistema | `ADMINISTRAR_CONFIGURACION` |
| `/admin/configuracion-scheduler` | Scheduler de deshabilitación | `ADMINISTRAR_CONFIGURACION` |
| `/admin/configuracion-scheduler/baja` | Scheduler de bajas | `ADMINISTRAR_CONFIGURACION` |
| `/admin/configuracion-scheduler/limpieza-imagenes` | Scheduler de limpieza de imágenes | `ADMINISTRAR_CONFIGURACION` |
| `/admin/configuracion/cronograma` | Reparación de cronogramas | `ADMINISTRAR_CONFIGURACION` |
| `/admin/configuracion/colaboraciones-automaticas-historicas` | Procesamiento histórico de colaboraciones | `ADMINISTRAR_CONFIGURACION` |
| `/admin/configuracion/colaboraciones-automaticas-historicas/:id` | Detalle de un procesamiento histórico | `ADMINISTRAR_CONFIGURACION` |

---

## Autenticación y autorización

- JWT en cookies HttpOnly con `withCredentials: true`.
- Token CSRF gestionado por el interceptor de Axios (`X-XSRF-TOKEN`), con reintento automático ante `403` en métodos mutantes.
- La sesión se restaura al cargar la app mediante `GET /auth/me`.
- Auto-login desde email: `/auth/email` lee `token` y `redirect` del fragmento (`#`) de la URL, limpia el hash, valida el token con `POST /auth/email/validar` y navega al destino interno validado. Si falla, vuelve a `/login` conservando el `redirect`.
- Manejo centralizado de errores en `src/services/http.js`:
  - `401` → sesión ausente o vencida; limpia estado y redirige a login.
  - `403` → permiso faltante, CSRF inválido o cuenta pendiente de baja.
- Guards en `src/router/index.js`:
  - `requiereAdmin`.
  - `requierePermiso`.
  - `requiresActiveProfile`.
  - `permiteSinPerfil`, `sinPerfilActivo` y `soloPerfilActivo`.
- Cambio de perfil activo con remontaje de la vista para recargar datos contextuales.

---

## Requisitos previos

- [Node.js](https://nodejs.org/) >= 20.19 (o >= 22.12), requerido por Vite 7.
- Backend corriendo en `http://localhost:8080` para desarrollo normal.
- PostgreSQL y Mailpit provistos por el backend.
- Para E2E: backend en `http://localhost:8081` con perfil `e2e` y base `modalink_e2e`.

## Instalación y ejecución

```bash
# Clonar el repositorio
git clone https://github.com/usuario/modalink-frontend.git
cd modalink-frontend

# Instalar dependencias
npm install

# Desarrollo
npm run dev

# Build de producción
npm run build

# Previsualizar build
npm run preview

# Pruebas unitarias (Node Test Runner)
npm test
```

## Variables de entorno

En la rama actual no se requiere archivo `.env`: la URL del backend está definida en `src/services/http.js`:

```js
export const API_BASE_URL = "http://localhost:8080";
```

La rama `modulo-cypress` ya admite configuración por entorno:

```js
export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";
```

> **Recomendación:** unificar ese comportamiento en todas las ramas para no modificar código fuente entre entornos.

---

## Pruebas

### Unitarias

```bash
npm test
```

Usa el test runner nativo de Node (`node:test` + `node:assert/strict`). La suite cubre constantes y helpers puros de auditoría, colaboraciones automáticas, reemplazos, reportes, casting, descargas, navegación, notificaciones, profesión y errores.

### E2E con Cypress (rama `modulo-cypress`)

La suite E2E de navegador real vive en la rama **`modulo-cypress`** y **no está integrada** en `main`. La instrumentación `data-cy` también vive solo en esa rama.

```bash
git switch modulo-cypress
npm install
```

La rama agrega:

```json
"e2e": "cypress run",
"e2e:open": "cypress open"
```

y `cypress: ^16.4.0` como dependencia de desarrollo.

#### Requisitos del entorno E2E

| Servicio | URL | Notas |
|---|---|---|
| Backend E2E | `http://localhost:8081` | Perfil `e2e`, BD `modalink_e2e`, uploads `uploads-e2e` |
| Frontend E2E | `http://localhost:5173` | `VITE_API_URL=http://localhost:8081`, Vite con `--strictPort` |

- El backend de desarrollo/producción queda en `8080`; **Cypress se niega a arrancar si `API_URL` apunta a ese puerto**, para no escribir en la base real.
- Usar siempre `localhost`, nunca `127.0.0.1`: las cookies son por host.
- Vite debe quedar fijo en `5173`; si arranca en otro puerto, CORS falla.
- El admin del spec de login es el sembrado por `AdminSeeder` al arrancar el backend.
- La config toma `ADMIN_EMAIL` / `ADMIN_PASSWORD` del entorno y cae a `admin@modalink.com` / `admin123`.

#### Ejecución

```powershell
# Terminal 1 — backend E2E (desde modalink-backend)
$env:SPRING_PROFILES_ACTIVE="e2e"; mvn spring-boot:run

# Terminal 2 — frontend E2E (desde modalink-frontend)
$env:VITE_API_URL="http://localhost:8081"
npm run dev -- --host localhost --port 5173 --strictPort

# Terminal 3 — Cypress
npm run e2e          # headless
npm run e2e:open     # modo interactivo
```

Variables de entorno soportadas:

| Variable | Uso | Valor por defecto |
|---|---|---|
| `API_URL` | URL del backend E2E | `http://localhost:8081` |
| `E2E_BASE_URL` | URL del frontend E2E | `http://localhost:5173` |
| `ADMIN_EMAIL` | Email del admin sembrado | `admin@modalink.com` |
| `ADMIN_PASSWORD` | Contraseña del admin | `admin123` |

Cypress 16 eliminó `Cypress.env()`: los valores públicos se leen con `Cypress.expose()` y la contraseña con `cy.env()`.

#### Cobertura actual

La rama tiene **10 specs y 33 tests E2E**:

- Autenticación: login y registro.
- Perfil: creación, visualización y activación.
- Publicaciones: creación con imagen.
- Notificaciones: listado, marcado individual y masivo, estado vacío.
- Proyectos: creación, publicación, búsqueda y visibilidad.
- Invitaciones: envío, aceptación, rechazo y duplicados.
- Postulaciones: postulación, aceptación, rechazo y validaciones.

#### Convención `data-cy`

- Formato: `data-cy="<pantalla>-<elemento>"`, kebab-case, sin acentos ni ids dinámicos.
- Para listas: `data-cy="proyecto-card"` + `:data-cy-id="id"`.
- No se agrega un `data-cy` que ningún spec use.
- Los specs no usan clases de Vuestic/Tailwind ni texto como selector principal.
- `test/cypressSelectores.test.js` corre con `npm test` y falla si un selector no existe, está sin uso, no es kebab-case o si un spec usa selectores prohibidos.

La convención completa, los helpers de seeding por API (`cy.api`, `cy.sembrarPerfilActivoE2E`, `cy.crearProyectoE2E`, etc.) y las excepciones de Vuestic están documentados en `cypress/README.md` de la rama `modulo-cypress`.

> **Nota:** la rama `modulo-cypress` está basada en un commit anterior a la exportación del reporte de estadísticas. Antes de usarla o integrarla conviene hacer merge/rebase con la rama actual.

---

## Documentación

La documentación funcional y técnica vive en `docs/`:

- `docs/responsive.md` — guía de diseño responsive, breakpoints y checklist.
- `docs/backend/` — ficha técnica de colaboraciones automáticas históricas.
- `docs/backend/aplicadas/` — fichas implementadas de colaboraciones automáticas, auto-login por email y contratos con borrador.
- `docs/adaptacion de bd/backend/` — módulos de admin, calendario, perfiles, ubicación y usuario.
- `docs/estado/` — snapshots del estado del proyecto, Home y Home con feed.
- `docs/pendiente/` — planes de acción y propuestas de próximos módulos.
- `docs/pantallas/` — referencias visuales y mockups (Figma export).

---

## Paleta de colores

Los tokens se definen en `src/style.css` y se reutilizan en todos los componentes. El tema se aplica con el atributo `data-theme` en `<html>`, se guarda en `localStorage` (`modalink-theme`) y, si no hay preferencia guardada, parte de `prefers-color-scheme`.

| Token | Valor (claro) | Valor (oscuro) | Uso |
|---|---|---|---|
| `--color-primary` | `#494776` | `#8D86E0` | Acciones y elementos principales |
| `--color-secondary` | `#6866A9` | `#A9A6BD` | Elementos secundarios |
| `--color-accent` | `#A97B5C` | `#C9A07F` | Acentos |
| `--color-support` | `#5CA4A9` | `#6FC3C8` | Apoyo visual |
| `--color-bg` | `#F5F5F8` | `#17161F` | Fondo general |
| `--color-surface` | `#FFFFFF` | `#201F2B` | Superficies y tarjetas |
| `--color-text` | `#232134` | `#ECEBF5` | Texto principal |
| `--color-text-muted` | `#6B6980` | `#A9A6BD` | Texto secundario |
| `--color-border` | `#E5E7EB` | `#34324A` | Bordes |
| `--color-danger` | `#DC2626` | `#F87171` | Errores y acciones destructivas |
| `--color-success` | `#16A34A` | `#4ADE80` | Estados exitosos |

---

## Convenciones

- Componentes en **PascalCase**, un componente por archivo.
- Vistas en `src/views/`; componentes reutilizables en `src/components/`.
- Llamadas HTTP centralizadas en `src/services/` — nunca Axios directo desde componentes.
- Constantes y helpers compartidos en `src/utils/`.
- Nombres en español para conceptos de dominio; inglés para genéricos de UI.
- Estilos con Tailwind CSS, Vuestic UI, CSS scoped y tokens del tema.
- Estado compartido con módulos reactivos; no se usa Pinia ni Vuex.
- Pruebas unitarias con `node:test` y `node:assert/strict` en `test/`, sobre lógica pura extraída a `src/utils/`.
- Pruebas E2E en la rama `modulo-cypress`, con `data-cy` como selector primario y seeding por API.

---

## Pendientes conocidos

- Integrar la rama `modulo-cypress` y ampliar la suite E2E a los módulos nuevos (casting, contratos, ayuda, admin).
- Unificar el uso de `VITE_API_URL` en todas las ramas (ya implementado en `modulo-cypress`).
- Reducir el tamaño del bundle inicial mediante división de chunks (el JS principal supera los 2,9 MB).
- Optimizar imágenes de assets que hoy pesan varios MB cada una.
- El bus SSE del backend es en memoria para una instancia; para múltiples instancias se requiere Redis Pub/Sub o PostgreSQL `LISTEN/NOTIFY`.
- Chats sin adjuntos, edición, borrado, búsqueda de mensajes ni moderación.
- El chat grupal no tiene contador propio de no leídos ni confirmación de lectura; el aviso se gestiona por notificaciones.
- Algunas secciones del perfil y módulos complementarios siguen documentados como pendientes en `docs/pendiente/`.
- Regenerar las métricas de build cuando cambie el bundle.

---

## Estado del build

```bash
npm run build
```

Verificado el 2026-12-08:

- Build exitoso con Vite 7.
- 1335 módulos transformados.
- JS principal: ~2,96 MB (≈749 kB gzip); CSS: ~976 kB (≈128 kB gzip).
- Advertencia de chunks mayores a 500 kB (no bloqueante).
- Advertencia por la importación dinámica del router desde `http.js` (no bloqueante).
