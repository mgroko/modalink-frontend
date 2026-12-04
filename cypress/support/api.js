/**
 * Helpers de seeding por API para E2E.
 *
 * El backend usa cookies (JWT + CSRF) y `cy.request` comparte el cookie jar
 * con el navegador. Por eso el seeding se hace con `cy.request` y luego se
 * navega al frontend: la sesión ya está establecida.
 *
 * CSRF: el backend exige `X-XSRF-TOKEN` en todo POST/PATCH/PUT/DELETE. En vez
 * de leer la cookie `XSRF-TOKEN` (que puede quedar desalineada entre el jar
 * del navegador y el de `cy.request`), `api()` envía un par cookie/header fijo
 * y válido para el backend; ver el bloque de `CSRF determinista` más abajo.
 *
 * Regla de datos: cada corrida usa correo y DNI únicos. La suite apunta al
 * backend E2E (BD modalink_e2e), nunca a la BD de producción; los specs pueden
 * correr en cualquier orden.
 */

const apiUrl = () => Cypress.expose("apiUrl");

/*
 * CSRF determinista para el seeding.
 *
 * `cy.getCookie("XSRF-TOKEN")` no es fiable después de `cy.visit`: el jar del
 * navegador y el que usa `cy.request` pueden contener valores distintos (o el
 * `getCookie` devuelve null aunque `getCookies` sí lo vea). En vez de depender
 * de ese valor, cada request envía un par cookie/header fijo. El backend
 * (`CookieCsrfTokenRepository`) acepta cualquier token mientras ambos
 * coincidan, así que el resultado no depende de rotaciones ni de la sincronía
 * entre jars.
 *
 * El `Cookie` explícito va primero; como Spring lee la primera cookie con ese
 * nombre (`WebUtils.getCookie`), gana sobre las cookies que Cypress agregue
 * desde su jar.
 */
const CSRF_E2E = "modalink-e2e-csrf";

const jwtDelJar = () =>
  cy
    .getCookies()
    .then(
      (cookies) =>
        cookies.find((cookie) => cookie.name === "jwt")?.value || null
    );

const cabecerasE2E = () =>
  jwtDelJar().then((jwt) => ({
    Cookie: jwt
      ? `jwt=${jwt}; XSRF-TOKEN=${CSRF_E2E}`
      : `XSRF-TOKEN=${CSRF_E2E}`,
    "X-XSRF-TOKEN": CSRF_E2E,
  }));

/**
 * El bootstrap ya no necesita emitir la cookie XSRF: `api()` la envía
 * explícita en cada request. Se conserva el comando porque los helpers lo
 * invocan antes de registrar/loguear y alguna llamada puede querer forzar un
 * `GET /auth/me` para refrescar el estado de sesión.
 */
Cypress.Commands.add("apiBootstrap", () => {
  return cy
    .request({
      method: "GET",
      url: `${apiUrl()}/auth/me`,
      failOnStatusCode: false,
    })
    .then(() => null);
});

Cypress.Commands.add("api", (method, path, body) => {
  const enviar = (reintentado = false) =>
    cabecerasE2E().then((headers) =>
      cy
        .request({
          method,
          url: `${apiUrl()}${path}`,
          body,
          headers,
          failOnStatusCode: false,
        })
        .then((response) => {
          const csrfInvalido =
            response.status === 403 &&
            response.body?.codigo === "CSRF_INVALIDO";
          if (!reintentado && csrfInvalido) {
            // Puede ocurrir si el jar trae un jwt nuevo o si una request
            // intermedia rotó el token. Un único reintento con las cabeceras
            // recalculadas alcanza.
            return enviar(true);
          }
          return response;
        })
    );

  return enviar();
});

/** Datos únicos por corrida. `dni` siempre tiene 15 dígitos. */
Cypress.Commands.add("datosUnicos", (prefijo = "e2e") => {
  const ahora = Date.now();
  const azar = Math.floor(Math.random() * 1000);
  const sufijo = `${ahora}.${azar}`;

  return cy.wrap({
    correo: `${prefijo}.${sufijo}@modalink.test`,
    dni: `${ahora}${String(azar).padStart(3, "0")}`.slice(-15),
    password: "Password123",
  });
});

Cypress.Commands.add("registrarE2E", (datos) => {
  return cy.apiBootstrap().then(() =>
    cy
      .api("POST", "/auth/registro", {
        nombre: "E2E",
        apellido: "Prueba",
        dni: datos.dni,
        fechaNacimiento: "1990-01-01",
        correo: datos.correo,
        genero: "Mujer",
        password: datos.password,
      })
      .then((response) => {
        expect(response.status, JSON.stringify(response.body)).to.eq(200);
        return response.body;
      })
  );
});

Cypress.Commands.add("loginE2E", (correo, password = "Password123") => {
  return cy.apiBootstrap().then(() =>
    cy
      .api("POST", "/auth/login", { correo, password })
      .then((response) => {
        expect(response.status, JSON.stringify(response.body)).to.eq(200);
        return response.body;
      })
  );
});

Cypress.Commands.add("crearPerfilE2E", (nombreArtistico, idProfesion = 1) => {
  return cy
    .api("POST", "/perfiles", {
      nombreArtistico,
      idProfesion,
      biografia: "Perfil de prueba E2E.",
      caracteristicas: [],
    })
    .then((response) => {
      expect(response.status, JSON.stringify(response.body)).to.eq(201);
      return response.body;
    });
});

Cypress.Commands.add("activarPerfilE2E", (idPerfil) => {
  return cy
    .api("PATCH", `/perfiles/${idPerfil}/activar`)
    .then((response) => {
      expect(response.status, JSON.stringify(response.body)).to.eq(200);
      return response.body;
    });
});

/**
 * Registra un usuario, le crea un perfil FOTOGRAFO (idProfesion = 1, la única
 * profesión sin características obligatorias) y lo activa. Deja la sesión
 * autenticada con ese perfil activo.
 */
Cypress.Commands.add(
  "sembrarPerfilActivoE2E",
  (prefijo, nombreArtistico, idProfesion = 1) => {
    cy.clearCookies();
    return cy.datosUnicos(prefijo).then((datos) =>
      cy.registrarE2E(datos).then(() =>
        cy.crearPerfilE2E(nombreArtistico, idProfesion).then((perfil) =>
          cy.activarPerfilE2E(perfil.idPerfil).then(() => ({
            datos,
            perfil,
          }))
        )
      )
    );
  }
);

Cypress.Commands.add(
  "enviarSolicitudConexionE2E",
  (idPerfilDestinatario) => {
    return cy
      .api("POST", "/solicitudes-conexion", { idPerfilDestinatario })
      .then((response) => {
        expect(response.status, JSON.stringify(response.body)).to.eq(201);
        return response.body;
      });
  }
);

/** Acepta una solicitud pendiente con el perfil activo (destinatario). */
Cypress.Commands.add(
  "aceptarSolicitudConexionE2E",
  (idSolicitudConexion) => {
    return cy
      .api("POST", `/solicitudes-conexion/${idSolicitudConexion}/aceptar`)
      .then((response) => {
        expect(response.status, JSON.stringify(response.body)).to.eq(200);
        return response.body;
      });
  }
);

/**
 * Crea un perfil destino activo y `cantidad` perfiles remitentes activos; cada
 * remitente envía una solicitud de conexión al destino. Al terminar vuelve a
 * dejar la sesión del destino, para poder visitar sus notificaciones.
 */
Cypress.Commands.add("sembrarSolicitudesE2E", (cantidad = 1) => {
  return cy
    .sembrarPerfilActivoE2E("e2e.notif.destino", "Destino E2E")
    .then(({ datos, perfil }) => {
      const remitentes = [];

      const crearRemitente = (indice) => {
        if (indice >= cantidad) return cy.wrap(remitentes);

        cy.clearCookies();
        return cy
          .sembrarPerfilActivoE2E(
            `e2e.notif.origen.${indice}`,
            `Origen E2E ${indice}`
          )
          .then(({ perfil: perfilOrigen }) =>
            cy
              .enviarSolicitudConexionE2E(perfil.idPerfil)
              .then(() => {
                remitentes.push({ perfilOrigen });
                return crearRemitente(indice + 1);
              })
          );
      };

      return crearRemitente(0).then(() => {
        cy.clearCookies();
        return cy
          .loginE2E(datos.correo, datos.password)
          .then(() => ({ datos, perfil, remitentes }));
      });
    });
});

/**
 * Crea un proyecto con el perfil activo de la sesión. El payload debe cumplir
 * el contrato de POST /proyectos (ver src/services/proyectoService.js).
 */
Cypress.Commands.add("crearProyectoE2E", (payload) => {
  return cy.api("POST", "/proyectos", payload).then((response) => {
    expect(response.status, JSON.stringify(response.body)).to.eq(201);
    return response.body;
  });
});

/** Publica un proyecto en borrador (POST /proyectos/{id}/publicar). */
Cypress.Commands.add("publicarProyectoE2E", (idProyecto) => {
  return cy
    .api("POST", `/proyectos/${idProyecto}/publicar`)
    .then((response) => {
      expect(response.status, JSON.stringify(response.body)).to.eq(200);
      return response.body;
    });
});

/** Serializa params simples o repetibles para los GET de seeding. */
function queryE2E(params = {}) {
  const partes = [];
  for (const [clave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === null || valor === "") continue;
    const valores = Array.isArray(valor) ? valor : [valor];
    for (const item of valores) {
      partes.push(
        `${encodeURIComponent(clave)}=${encodeURIComponent(item)}`
      );
    }
  }
  return partes.length ? `?${partes.join("&")}` : "";
}

/** GET /proyectos/{id} — detalle con rol, membresía y cupos. */
Cypress.Commands.add("obtenerProyectoE2E", (idProyecto) => {
  return cy
    .api("GET", `/proyectos/${idProyecto}`)
    .then((response) => {
      expect(response.status, JSON.stringify(response.body)).to.eq(200);
      return response.body;
    });
});

/** GET /proyectos/{id}/miembros?todos=true — miembros activos. */
Cypress.Commands.add("listarMiembrosE2E", (idProyecto) => {
  return cy
    .api("GET", `/proyectos/${idProyecto}/miembros?todos=true`)
    .then((response) => {
      expect(response.status, JSON.stringify(response.body)).to.eq(200);
      return response.body;
    });
});

/** POST /proyectos/{id}/postulaciones/general — postula el perfil activo. */
Cypress.Commands.add(
  "postularGeneralE2E",
  (idProyecto, idRequerimientoGral) => {
    return cy
      .api("POST", `/proyectos/${idProyecto}/postulaciones/general`, {
        idRequerimientoGral,
      })
      .then((response) => {
        expect(response.status, JSON.stringify(response.body)).to.eq(201);
        return response.body;
      });
  }
);

/** POST /proyectos/{id}/invitaciones/proyecto — invitación sin requerimiento. */
Cypress.Commands.add(
  "crearInvitacionProyectoE2E",
  (idProyecto, idPerfilDestinatario, mensaje = "Invitación E2E.") => {
    return cy
      .api("POST", `/proyectos/${idProyecto}/invitaciones/proyecto`, {
        idPerfilDestinatario,
        mensaje,
      })
      .then((response) => {
        expect(response.status, JSON.stringify(response.body)).to.eq(201);
        return response.body;
      });
  }
);

/** POST /proyectos/{id}/invitaciones/requerimiento-general. */
Cypress.Commands.add(
  "crearInvitacionRequerimientoGeneralE2E",
  (
    idProyecto,
    idRequerimientoGral,
    idPerfilDestinatario,
    mensaje = "Invitación E2E."
  ) => {
    return cy
      .api(
        "POST",
        `/proyectos/${idProyecto}/invitaciones/requerimiento-general`,
        { idRequerimientoGral, idPerfilDestinatario, mensaje }
      )
      .then((response) => {
        expect(response.status, JSON.stringify(response.body)).to.eq(201);
        return response.body;
      });
  }
);

/** POST /invitaciones/proyecto/{id}/aceptar — perfil destinatario activo. */
Cypress.Commands.add("aceptarInvitacionProyectoE2E", (idInvitacion) => {
  return cy
    .api("POST", `/invitaciones/proyecto/${idInvitacion}/aceptar`, {})
    .then((response) => {
      expect(response.status, JSON.stringify(response.body)).to.eq(200);
      return response.body;
    });
});

/** POST /invitaciones/requerimiento-general/{id}/aceptar. */
Cypress.Commands.add(
  "aceptarInvitacionRequerimientoGeneralE2E",
  (idInvitacion) => {
    return cy
      .api(
        "POST",
        `/invitaciones/requerimiento-general/${idInvitacion}/aceptar`,
        {}
      )
      .then((response) => {
        expect(response.status, JSON.stringify(response.body)).to.eq(200);
        return response.body;
      });
  }
);

/** GET /invitaciones/buscar — invitaciones visibles para el perfil activo. */
Cypress.Commands.add("buscarInvitacionesE2E", (params = {}) => {
  return cy
    .api("GET", `/invitaciones/buscar${queryE2E(params)}`)
    .then((response) => {
      expect(response.status, JSON.stringify(response.body)).to.eq(200);
      return response.body;
    });
});

/** GET /postulaciones/mias — postulaciones del perfil activo. */
Cypress.Commands.add("buscarMisPostulacionesE2E", (params = {}) => {
  return cy
    .api("GET", `/postulaciones/mias${queryE2E(params)}`)
    .then((response) => {
      expect(response.status, JSON.stringify(response.body)).to.eq(200);
      return response.body;
    });
});

/** GET /proyectos/{id}/postulaciones/buscar — listado del director. */
Cypress.Commands.add(
  "buscarPostulacionesProyectoE2E",
  (idProyecto, params = {}) => {
    return cy
      .api(
        "GET",
        `/proyectos/${idProyecto}/postulaciones/buscar${queryE2E(params)}`
      )
      .then((response) => {
        expect(response.status, JSON.stringify(response.body)).to.eq(200);
        return response.body;
      });
  }
);

/** GET /notificaciones?idPerfilContexto=… — notificaciones del perfil. */
Cypress.Commands.add(
  "listarNotificacionesE2E",
  (idPerfilContexto, size = 100) => {
    return cy
      .api(
        "GET",
        `/notificaciones${queryE2E({ idPerfilContexto, size })}`
      )
      .then((response) => {
        expect(response.status, JSON.stringify(response.body)).to.eq(200);
        return response.body;
      });
  }
);
