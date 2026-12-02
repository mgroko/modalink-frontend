describe("Notificaciones - solicitudes de conexión", () => {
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
});
