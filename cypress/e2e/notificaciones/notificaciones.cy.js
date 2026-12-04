describe("Notificaciones - solicitudes de conexión", () => {
  beforeEach(() => {
    // El heartbeat de presencia compite por el token CSRF (el backend lo rota
    // en cada mutación) y no forma parte del flujo bajo prueba. Se responde
    // localmente para que las mutaciones de notificaciones sean deterministas.
    cy.intercept("POST", "**/presencia/heartbeat", {
      statusCode: 204,
      body: {},
    });
  });

  it("muestra la solicitud recibida y permite marcarla como leída", () => {
    cy.sembrarSolicitudesE2E(1).then(({ remitentes }) => {
      cy.visit("/notificaciones");

      cy.el("notificaciones-lista").should("be.visible");
      cy.el("notificacion-card").should("have.length.at.least", 1);
      cy.el("notificacion-card")
        .first()
        .should("contain", remitentes[0].perfilOrigen.nombreArtistico);

      cy.el("notificacion-marcar").first().click();

      cy.el("notificacion-marcar").should("not.exist");
      cy.el("notificaciones-marcar-todas").should("be.disabled");
    });
  });

  it("marca todas las notificaciones como leídas", () => {
    cy.sembrarSolicitudesE2E(2).then(() => {
      cy.visit("/notificaciones");

      cy.el("notificacion-card").should("have.length", 2);
      cy.el("notificacion-marcar").should("have.length", 2);

      cy.el("notificaciones-marcar-todas").click();

      cy.el("notificacion-marcar").should("not.exist");
      cy.el("notificaciones-marcar-todas").should("be.disabled");
    });
  });

  it("muestra el estado vacío cuando no hay notificaciones", () => {
    cy.sembrarPerfilActivoE2E(
      "e2e.notif.vacio",
      "Sin Notificaciones E2E"
    ).then(() => {
      cy.visit("/notificaciones");
    });

    cy.el("notificaciones-vacio").should("be.visible");
    cy.el("notificaciones-lista").should("not.exist");
  });
});
