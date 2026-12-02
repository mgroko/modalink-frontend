# Cypress E2E — ModaLink frontend

Suite E2E de navegador real. Complementa la suite de backend (~3.000 pruebas):
Cypress cubre lo que MockMvc no puede —cookies HttpOnly, CORS, CSRF, guards de
Vue Router, SSE, uploads y renderizado—.

## Requisitos del entorno

| Servicio | URL | Notas |
|---|---|---|
| Backend | `http://localhost:8080` | Perfil E2E, BD `modalink_e2e` en `:5433` |
| Frontend | `http://localhost:5173` | `npm run dev -- --host localhost --port 5173 --strictPort` |

- Usar siempre `localhost`, nunca `127.0.0.1`: las cookies son por host y no se
  comparten entre ambos nombres.
- Vite debe quedar fijo en `5173`; si arranca en `5174`, CORS falla.
- El admin del spec de login es el que siembra `AdminSeeder` al arrancar el
  backend. La config toma `ADMIN_EMAIL` / `ADMIN_PASSWORD` del entorno y cae a
  los valores por defecto (`admin@modalink.com` / `admin123`).

## Comandos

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
│   └── notificaciones/
│       └── notificaciones.cy.js
├── fixtures/
│   └── imagen.png      # PNG 1x1 para uploads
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
| `cy.apiBootstrap()` | `GET /auth/me` para que el backend emita `XSRF-TOKEN` |
| `cy.api(method, path, body)` | Request con `X-XSRF-TOKEN` leído de la cookie vigente |
| `cy.datosUnicos(prefijo)` | Correo y DNI únicos por corrida |
| `cy.registrarE2E(datos)` | `POST /auth/registro` (deja sesión iniciada) |
| `cy.loginE2E(correo, password)` | `POST /auth/login` |
| `cy.crearPerfilE2E(nombre, idProfesion)` | `POST /perfiles` |
| `cy.activarPerfilE2E(idPerfil)` | `PATCH /perfiles/{id}/activar` |
| `cy.sembrarPerfilActivoE2E(prefijo, nombre)` | Registro + perfil + activación |
| `cy.enviarSolicitudConexionE2E(idPerfilDestino)` | `POST /solicitudes-conexion` |
| `cy.sembrarSolicitudesE2E(cantidad)` | Destino + remitentes + solicitudes, deja sesión del destino |

Detalles que importan:

- `cy.request` comparte el cookie jar con el navegador: tras el seeding la
  sesión ya está disponible al hacer `cy.visit`.
- La cookie CSRF rota al autenticarse; por eso se lee en cada request y no se
  cachea.
- Para crear perfiles E2E se usa `FOTOGRAFO` (`idProfesion = 1`): es la única
  profesión sin características técnicas obligatorias.

## Estado

- Fase 0: helpers y convención. ✅
- Fase 1: `data-cy` en login y registro + specs de auth. ✅ (implementado;
  pendiente de ejecución contra el stack E2E levantado)
- Fase 2: perfil, publicación y notificaciones. ✅ (implementado; pendiente de
  ejecución contra el stack E2E levantado)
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
- Fase 4 (guard de selectores): **no implementada**, diferida.
