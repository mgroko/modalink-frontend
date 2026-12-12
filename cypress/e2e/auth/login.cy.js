describe("Autenticación - login", () => {
  beforeEach(() => {
    cy.visit("/login");
  });

  it("muestra las validaciones del formulario vacío", () => {
    cy.el("login-submit").click();

    cy.el("login-correo").should("contain", "Este campo es requerido");
    cy.el("login-password").should("contain", "Este campo es requerido");
    cy.url().should("include", "/login");
  });

  it("muestra el error del backend con credenciales inválidas", () => {
    cy.campo("login-correo").type("e2e.inexistente@modalink.test");
    cy.campo("login-password").type("PasswordIncorrecta123", { log: false });
    cy.el("login-submit").click();

    cy.el("login-error").should("be.visible").and("not.be.empty");
    cy.url().should("include", "/login");
  });

it("inicia sesión como administrador y entra al dashboard", () => {
  const email = Cypress.expose("adminEmail");
  cy.intercept("POST", "**/auth/login").as("login");

  cy.env(["adminPassword"]).then(({ adminPassword }) => {
    cy.campo("login-correo").type(email);
    cy.campo("login-password").type(adminPassword, { log: false });
    cy.el("login-submit").click();

    cy.wait("@login", { timeout: 30000 })
      .its("response.statusCode")
      .should("eq", 200);
    cy.url().should("include", "/admin/dashboard");
  });
});
});

