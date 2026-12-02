describe("Autenticación - registro", () => {
  // Datos únicos por corrida: el backend rechaza correo y DNI duplicados.
  const sufijo = Date.now();
  const correo = `e2e.${sufijo}@modalink.test`;
  const dni = String(sufijo).slice(-10);

  it("muestra las validaciones del formulario vacío", () => {
    cy.visit("/registro");
    cy.el("registro-submit").click();

    cy.el("registro-nombre").should("contain", "Este campo es requerido");
    cy.el("registro-apellido").should("contain", "Este campo es requerido");
    cy.el("registro-dni").should("contain", "Este campo es requerido");
    cy.el("registro-correo").should("contain", "Este campo es requerido");
    cy.url().should("include", "/registro");
  });

  it("registra un usuario nuevo y entra al dashboard", () => {
    cy.visit("/registro");

    cy.campo("registro-nombre").type("E2E");
    cy.campo("registro-apellido").type("Prueba");
    cy.campo("registro-dni").type(dni);
    cy.campo("registro-fecha-nacimiento").type("1990-01-01");

    cy.el("registro-genero").click();
    cy.opcion().contains("Mujer").click();

    cy.campo("registro-correo").type(correo);
    cy.campo("registro-password").type("Password123", { log: false });
    cy.el("registro-submit").click();

    cy.url().should("include", "/dashboard-usuario");
  });

  it("muestra el error del backend cuando el usuario es menor de edad", () => {
    // El cliente no valida edad: deja pasar el formulario y el backend
    // responde 400. Así se ejercita el canal de feedback `registro-error`.
    const s = Date.now();
    cy.visit("/registro");

    cy.campo("registro-nombre").type("E2E");
    cy.campo("registro-apellido").type("Menor");
    cy.campo("registro-dni").type(String(s).slice(-10));
    cy.campo("registro-fecha-nacimiento").type("2015-01-01");

    cy.el("registro-genero").click();
    cy.opcion().contains("Hombre").click();

    cy.campo("registro-correo").type(`e2e.menor.${s}@modalink.test`);
    cy.campo("registro-password").type("Password123", { log: false });
    cy.el("registro-submit").click();

    cy.el("registro-error").should("be.visible").and("contain", "18");
    cy.url().should("include", "/registro");
  });
});
