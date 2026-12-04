describe("Publicaciones - creación", () => {
  it("crea una publicación con imagen y la muestra en el perfil", () => {
    const titulo = `Publicación E2E ${Date.now()}`;

    // El heartbeat de presencia compite por el token CSRF y no forma parte
    // del flujo de publicación; se responde localmente.
    cy.intercept("POST", "**/presencia/heartbeat", {
      statusCode: 204,
      body: {},
    });

    cy.sembrarPerfilActivoE2E("e2e.publicacion", "Publicador E2E").then(() => {
      // El CTA se renderiza antes de que `perfilActivo` esté resuelto; el
      // handler lo ignora si todavía es null. Esperamos el resumen y el feed.
      cy.intercept("GET", "**/home/resumen*").as("homeResumen");
      cy.intercept("GET", "**/publicaciones/feed*").as("feed");
      return cy.visit("/home");
    });

    cy.wait("@homeResumen", { timeout: 20000 });
    cy.wait("@feed", { timeout: 20000 });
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

    // Si la cookie CSRF estaba vacía, http.js reintenta la petición una vez.
    // Esperamos la respuesta que realmente crea la publicación (201).
    const esperarCreacion = (intentos = 0) =>
      cy.wait("@crearPublicacion").then(({ response }) => {
        if (response.statusCode === 403 && intentos < 2) {
          return esperarCreacion(intentos + 1);
        }
        expect(response.statusCode, JSON.stringify(response.body)).to.eq(201);
        return response;
      });

    esperarCreacion().then((response) => {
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
