/**
 * Helpers de seeding por API para E2E.
 *
 * El backend usa cookies (JWT + CSRF) y `cy.request` comparte el cookie jar
 * con el navegador. Por eso el seeding se hace con `cy.request` y luego se
 * navega al frontend: la sesión ya está establecida.
 *
 * CSRF: el backend exige `X-XSRF-TOKEN` en todo POST/PATCH/PUT/DELETE. El
 * `CsrfCookieFilter` emite la cookie `XSRF-TOKEN` en cualquier request (aunque
 * responda 401), así que `apiBootstrap()` hace `GET /auth/me` y luego cada
 * request lee la cookie vigente. La cookie rota al autenticarse, por eso se
 * lee en cada llamada y no se cachea.
 *
 * Regla de datos: cada corrida usa correo y DNI únicos. La BD E2E se recrea
 * por corrida, pero los specs pueden correr en cualquier orden.
 */

const apiUrl = () => Cypress.env("apiUrl");

const cabeceraCsrf = () =>
  cy.getCookie("XSRF-TOKEN").then((cookie) =>
    cookie
      ? { "X-XSRF-TOKEN": decodeURIComponent(cookie.value) }
      : {}
  );

Cypress.Commands.add("apiBootstrap", () => {
  return cy
    .request({
      method: "GET",
      url: `${apiUrl()}/auth/me`,
      failOnStatusCode: false,
    })
    .then(() => cy.getCookie("XSRF-TOKEN"))
    .then((cookie) => {
      expect(cookie, "cookie XSRF-TOKEN emitida por el backend").to.not.be.null;
    });
});

Cypress.Commands.add("api", (method, path, body) => {
  const enviar = () =>
    cabeceraCsrf().then((headers) =>
      cy.request({
        method,
        url: `${apiUrl()}${path}`,
        body,
        headers,
        failOnStatusCode: false,
      })
    );

  return cy.getCookie("XSRF-TOKEN").then((cookie) =>
    cookie ? enviar() : cy.apiBootstrap().then(enviar)
  );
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
