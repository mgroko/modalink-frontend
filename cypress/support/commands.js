import { sel, selCampo, selArea, selToast, selOpcion } from "./locators";

/**
 * Comandos de localización. Encapsulan la diferencia entre componentes
 * Vuestic para que los specs no repitan selectores.
 *
 *   cy.el("login-submit").click()        // botón / div / tarjeta / VaSelect
 *   cy.campo("login-correo").type("...") // <input> dentro de VaInput
 *   cy.area("proyecto-descripcion")      // <textarea> dentro de VaTextarea
 *   cy.toast().should("contain", "...")  // excepción: toast teleportado
 *   cy.opcion().contains("...")          // excepción: opción de VaSelect
 */

Cypress.Commands.add("el", (name, options) => cy.get(sel(name), options));
Cypress.Commands.add("campo", (name, options) => cy.get(selCampo(name), options));
Cypress.Commands.add("area", (name) => cy.get(selArea(name)));
Cypress.Commands.add("toast", () => cy.get(selToast()));
Cypress.Commands.add("opcion", (options) => cy.get(selOpcion(), options));
