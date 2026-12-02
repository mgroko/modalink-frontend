describe("Publicaciones - creación", () => {
  it("crea una publicación con imagen y la muestra en el perfil", () => {
    const titulo = `Publicación E2E ${Date.now()}`;

    cy.sembrarPerfilActivoE2E("e2e.publicacion", "Publicador E2E").then(() => {
      return cy.visit("/home");
    });

    cy.el("publicacion-abrir").should("be.visible").click();
    cy.el("modal-publicacion").should("be.visible");

    cy.campo("publicacion-titulo").type(titulo);
    cy.area("publicacion-descripcion").type(
      "Descripción de la publicación creada por una prueba E2E."
    );
    cy.get('[data-cy="publicacion-imagenes-input"]').selectFile(
      "cypress/fixtures/imagen.png",
      { force: true }
    );

    // La imagen debe quedar cargada para habilitar el submit.
    cy.el("publicacion-submit").should("not.be.disabled");

    cy.intercept("POST", "**/publicaciones").as("crearPublicacion");
    cy.el("publicacion-submit").click();

    cy.wait("@crearPublicacion").then(({ response }) => {
      expect(response.statusCode, JSON.stringify(response.body)).to.eq(201);
      const idPublicacion = response.body.idPublicacion;

      cy.toast().should("contain", "Publicación creada");
      cy.url().should("include", "/inicio-perfil");

      cy.visit("/inicio-perfil/publicaciones");
      cy.get(
        `[data-cy="publicacion-card"][data-cy-id="${idPublicacion}"]`
      )
        .should("be.visible")
        .and("contain", titulo);
    });
  });
});
