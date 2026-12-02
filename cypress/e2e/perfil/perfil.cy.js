describe("Perfil - creación y activación", () => {
  it("crea un perfil, lo muestra en el dashboard y permite ingresar", () => {
    const nombreArtistico = `Perfil E2E ${Date.now()}`;

    cy.datosUnicos("e2e.perfil").then((datos) => {
      return cy.registrarE2E(datos).then(() => {
        return cy.visit("/dashboard-usuario/crear-perfil");
      });
    });

    // Paso 1: nombre artístico y profesión.
    cy.campo("perfil-nombre-artistico").type(nombreArtistico);
    cy.get('[data-cy="perfil-profesion"][data-cy-id="FOTOGRAFO"]').click();
    cy.el("perfil-siguiente").click();

    // Paso 2: biografía obligatoria. FOTOGRAFO no exige características.
    cy.campo("perfil-biografia").type(
      "Perfil creado por una prueba E2E de extremo a extremo."
    );
    cy.el("perfil-crear").click();

    cy.url().should("include", "/dashboard-usuario");
    cy.el("dashboard-perfil").should("contain", nombreArtistico);

    cy.el("dashboard-perfil-ingresar").click();

    cy.url().should("include", "/home");
    cy.el("publicacion-abrir").should("be.visible");
  });
});
