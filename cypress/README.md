# Cypress E2E — ModaLink frontend

Suite E2E de navegador real. Complementa la suite de backend (~3.000 pruebas):
Cypress cubre lo que MockMvc no puede —cookies HttpOnly, CORS, CSRF, guards de
Vue Router, SSE, uploads y renderizado—.

## Requisitos del entorno

| Servicio | URL | Notas |
|---|---|---|
| Backend E2E | `http://localhost:8081` | Perfil `e2e`, BD `modalink_e2e` en `:5432`, uploads en `uploads-e2e` |
| Frontend | `http://localhost:5173` | `VITE_API_URL=http://localhost:8081`, Vite con `--strictPort` |

- El backend de producción queda en `8080`; **Cypress se niega a arrancar si
  `API_URL` apunta a ese puerto**. La BD `modalink_e2e` está creada con el
  esquema de producción y solo los catálogos/configuración; no contiene usuarios
  ni publicaciones reales.
- Usar siempre `localhost`, nunca `127.0.0.1`: las cookies son por host y no se
  comparten entre ambos nombres.
- Vite debe quedar fijo en `5173`; si arranca en `5174`, CORS falla.
- El admin del spec de login es el que siembra `AdminSeeder` al arrancar el
  backend. La config toma `ADMIN_EMAIL` / `ADMIN_PASSWORD` del entorno y cae a
  los valores por defecto (`admin@modalink.com` / `admin123`).

## Preparación

Backend E2E (desde `modalink-backend`):

```powershell
$env:SPRING_PROFILES_ACTIVE="e2e"; mvn spring-boot:run
```

Frontend E2E (desde `modalink-frontend`):

```powershell
$env:VITE_API_URL="http://localhost:8081"; npm run dev -- --host localhost --port 5173 --strictPort
```

Luego:

```bash
npm run e2e          # headless
npm run e2e:open     # modo interactivo
```

## Convención `data-cy`

Formato: `data-cy="<pantalla>-<elemento>"`, kebab-case, sin acentos ni ids
dinámicos. Para listas: `data-cy="proyecto-card"` + `:data-cy-id="id"`.

Regla de oro: **no se agrega un `data-cy` que ningún spec use.** Se instrumenta
en vertical: se escribe el spec y se agrega solo lo que ese spec necesita.

### Dónde cae el atributo

| Componente | Dónde queda `data-cy` | Cómo se usa |
|---|---|---|
| `VaButton` | El `<button>` (o `<a>`) real | `cy.el("login-submit")` |
| `VaInput` | El `<div class="va-input-wrapper">`, **no** el input | `cy.campo("login-correo")` |
| `VaSelect` | El `<div role="combobox">` (no hay `<input>`) | `cy.el("registro-genero").click()` |
| `VaTextarea` | El contenedor | `cy.area("proyecto-descripcion")` |
| `VaSwitch` / `VaRadio` | El contenedor | `cy.el("...")` o `cy.campo("...")` según el caso |
| HTML plano (`<button>`, `<div>`) | El propio elemento | `cy.el("nav-inicio")` |
| `VaModal` | **No aplica**: teleporta | Poner `data-cy` en un `<div>` **dentro** del modal |

### Excepciones declaradas

| Caso | Selector | Motivo |
|---|---|---|
| Opciones de `VaSelect` | `cy.opcion()` → `[role="option"]` | El dropdown se teleporta a `body` |
| Toasts | `cy.toast()` → `[role="alertdialog"], [role="alert"]` | `VaToast` no acepta atributos y se crea por API |
| Mensajes de validación | texto dentro del `[data-cy]` | Vuestic no expone hook para el `.va-message-list` |
| Contenido de `VaModal` | `data-cy` dentro del slot | El modal teleporta |

Criterio de aceptación de un spec: usa `data-cy` o una de estas excepciones.
No usa clases de Vuestic/Tailwind ni texto como selector principal.

### Guard de selectores (Fase 4)

`test/cypressSelectores.test.js` corre con `npm test` y falla si:

- un spec usa un `data-cy` que no existe en `src/`;
- `src/` declara un `data-cy` que ningún spec usa (instrumentación en vertical);
- un nombre no es kebab-case;
- un spec usa `cy.get(".clase")`, `cy.get("#id")` o `cy.contains(...)` como
  selector principal.

## Estructura

```text
cypress/
├── e2e/
│   ├── auth/
│   │   ├── login.cy.js
│   │   └── registro.cy.js
│   ├── perfil/
│   │   └── perfil.cy.js
│   ├── publicacion/
│   │   └── publicacion.cy.js
│   ├── proyecto/
│   │   ├── crear-proyecto.cy.js
│   │   ├── publicar-proyecto.cy.js
│   │   └── busqueda-proyectos.cy.js
│   └── notificaciones/
│       └── notificaciones.cy.js
├── fixtures/
│   └── imagen.png      # PNG 200x200 válido para uploads
├── support/
│   ├── api.js          # seeding por API + bootstrap CSRF
│   ├── commands.js     # cy.el, cy.campo, cy.area, cy.toast, cy.opcion
│   ├── e2e.js
│   └── locators.js     # selectores puros
└── README.md
```

## Seeding por API

Los specs no repiten el alta de usuarios por UI. `cypress/support/api.js`
expone:

| Comando | Qué hace |
|---|---|
| `cy.apiBootstrap()` | `GET /auth/me` para refrescar el estado de sesión |
| `cy.api(method, path, body)` | Request con par cookie/header CSRF fijo |
| `cy.datosUnicos(prefijo)` | Correo y DNI únicos por corrida |
| `cy.registrarE2E(datos)` | `POST /auth/registro` (deja sesión iniciada) |
| `cy.loginE2E(correo, password)` | `POST /auth/login` |
| `cy.crearPerfilE2E(nombre, idProfesion)` | `POST /perfiles` |
| `cy.activarPerfilE2E(idPerfil)` | `PATCH /perfiles/{id}/activar` |
| `cy.sembrarPerfilActivoE2E(prefijo, nombre)` | Registro + perfil + activación |
| `cy.enviarSolicitudConexionE2E(idPerfilDestino)` | `POST /solicitudes-conexion` |
| `cy.aceptarSolicitudConexionE2E(idSolicitud)` | `POST /solicitudes-conexion/{id}/aceptar` |
| `cy.sembrarSolicitudesE2E(cantidad)` | Destino + remitentes + solicitudes, deja sesión del destino |

Detalles que importan:

- `cy.request` comparte el cookie jar con el navegador: tras el seeding la
  sesión ya está disponible al hacer `cy.visit`.
- El jar que usa `cy.request` y el del navegador pueden quedar desalineados
  después de `cy.visit`: `cy.getCookie("XSRF-TOKEN")` llega a devolver `null` o
  un valor distinto del que viaja en la request. Por eso `cy.api` no lee la
  cookie: envía siempre `Cookie: jwt=...; XSRF-TOKEN=<fijo>` +
  `X-XSRF-TOKEN: <fijo>`. El backend acepta cualquier token mientras la cookie
  y el header coincidan, así que el seeding es determinista. Por la misma
  razón los specs no dependen del token para navegar.
- El cliente de la app (`src/services/http.js`) reintenta una vez tras un
  `403 CSRF_INVALIDO`: borra la cookie legible, pide `/auth/me` para obtener
  una nueva y repite la mutación. Para evitar que el heartbeat de presencia
  (`POST /presencia/heartbeat`) compita por ese token,
  los specs de publicación y notificaciones lo responden con
  `cy.intercept(..., { statusCode: 204 })`. La presencia no forma parte de los
  flujos bajo prueba.
- Para crear perfiles E2E se usa `FOTOGRAFO` (`idProfesion = 1`): es la única
  profesión sin características técnicas obligatorias.
- `imagen.png` debe ser una imagen real decodificable (200×200). Una imagen
  PNG truncada o 1×1 hace que el pipeline del backend responda 400.

## Variables de entorno

Cypress 16 eliminó `Cypress.env()`:

- Valores públicos (`apiUrl`, `adminEmail`) → `expose` de nivel superior en
  `cypress.config.cjs`, lectura con `Cypress.expose("clave")`.
- Valores sensibles (`adminPassword`) → `e2e.env`, lectura asíncrona con
  `cy.env(["adminPassword"]).then(...)`.

## Estado

- Fase 0: helpers y convención. ✅
- Fase 1: `data-cy` en login y registro + specs de auth. ✅ (6/6 en verde)
- Fase 2: perfil, publicación y notificaciones. ✅ (5/5 en verde)
  - S4 perfil: `perfil-nombre-artistico`, `perfil-profesion` (+
    `data-cy-id="<codigo>"`), `perfil-biografia`, `perfil-siguiente`,
    `perfil-crear`, `dashboard-perfil` (+ `data-cy-id`),
    `dashboard-perfil-ingresar`.
  - S5 publicación: `publicacion-abrir`, `modal-publicacion`,
    `publicacion-titulo`, `publicacion-descripcion`,
    `publicacion-imagenes-input`, `publicacion-submit`, `publicacion-card`
    (+ `data-cy-id`).
  - S6 notificaciones: `notificaciones-marcar-todas`, `notificaciones-vacio`,
    `notificaciones-lista`, `notificacion-card` (+ `data-cy-id`),
    `notificacion-marcar`.
- Fase 3.1: creación y publicación de proyectos. ✅ (8/8 en verde)
  - S7 creación: `proyecto-crear-nombre`, `proyecto-crear-descripcion`,
    `proyecto-crear-fecha`, `proyecto-crear-avanzar`,
    `proyecto-crear-alertas`, `requerimiento-cantidad`,
    `requerimiento-profesion`, `proyecto-creado-modal`,
    `proyecto-creado-ir`, `proyecto-tarjeta`, `proyectos-vacio`.
  - S8 publicación: `proyecto-estado`, `proyecto-publicar`,
    `publicar-mensaje`, `publicar-confirmar`, `publicar-error`.
  - Helpers de seeding: `crearProyectoE2E`, `publicarProyectoE2E`.
- Fase 3.2: búsqueda y visibilidad de proyectos. ✅ (7/7 en verde)
  - S9 búsqueda: `proyectos-filtro-nombre`, `proyectos-filtro-estado`,
    `buscar-texto`, `buscar-filtro-profesion`, `buscar-filtro-provincia`,
    `buscar-filtro-localidad`, `buscar-vacio`, `oportunidad-card`,
    `proyecto-busqueda-card`.
  - Cubre el listado propio con filtros por nombre/estado, la búsqueda de
    oportunidades visibles (sin borradores ni privados ajenos), los filtros
    por profesión/ubicación y el contacto de un director viendo un privado
    publicado.
  - Helper de seeding: `aceptarSolicitudConexionE2E`.
- Fase 4: guard de selectores. ✅ (`test/cypressSelectores.test.js`, corre con
  `npm test`)
