/**
 * S7 - Creación de proyectos (UC-24).
 *
 * Cubre el wizard completo por UI, las validaciones del paso 1 y el estado
 * vacío de "Mis proyectos". El resto de los escenarios de la fase se siembran
 * por API para que la suite sea rápida y estable.
 */

function fechaFutura(dias = 30) {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function nombreUnico(prefijo) {
  return `${prefijo} ${Date.now()} ${Math.random().toString(36).slice(2, 7)}`;
}

describe("Proyectos - creación", () => {
  beforeEach(() => {
    // El heartbeat de presencia compite por el token CSRF y no forma parte
    // del flujo de proyectos; se responde localmente.
    cy.intercept("POST", "**/presencia/heartbeat", {
      statusCode: 204,
      body: {},
    });
  });

  it("crea un proyecto desde el wizard y lo muestra como borrador", () => {
    const nombre = nombreUnico("Proyecto E2E");
    const fecha = fechaFutura(30);

    cy.sembrarPerfilActivoE2E("e2e.proyecto.crear", "Director E2E").then(() => {
      cy.visit("/crear-proyecto");
    });

    // Paso 1: datos generales.
    cy.campo("proyecto-crear-nombre").type(nombre);
    cy.area("proyecto-crear-descripcion").type(
      "Proyecto creado por una prueba E2E de extremo a extremo."
    );
    cy.campo("proyecto-crear-fecha")
      .invoke("val", fecha)
      .trigger("input")
      .trigger("change");
    cy.el("proyecto-crear-avanzar").click();

    // Paso 2: objetivos opcionales.
    cy.el("proyecto-crear-avanzar").click();

    // Paso 3: el wizard agrega un requerimiento automáticamente.
    cy.campo("requerimiento-cantidad").clear().type("1");
    cy.el("requerimiento-profesion").click();
    cy.opcion().contains("Fotógrafo").click();
    cy.el("proyecto-crear-avanzar").click();

    // Paso 4: moodboard opcional. Finaliza la creación.
    cy.intercept("POST", "**/proyectos").as("crearProyecto");
    cy.el("proyecto-crear-avanzar").click();
    cy.wait("@crearProyecto", { timeout: 20000 });

    cy.el("proyecto-creado-modal").should("be.visible").and("contain", nombre);
    cy.el("proyecto-creado-ir").click();

    cy.url().should("include", "/proyectos/");
    cy.el("proyecto-estado").should("contain", "Borrador");

    cy.visit("/proyectos");
    cy.el("proyecto-tarjeta")
      .should("have.length.at.least", 1)
      .and("contain", nombre)
      .and("contain", "Borrador");
  });

  it("no avanza del paso 1 si faltan los datos obligatorios", () => {
    cy.sembrarPerfilActivoE2E("e2e.proyecto.validacion", "Validador E2E").then(
      () => {
        cy.visit("/crear-proyecto");
      }
    );

    cy.el("proyecto-crear-avanzar").click();

    cy.el("proyecto-crear-alertas").should(
      "contain",
      "Revisá los campos marcados antes de continuar."
    );
    cy.campo("proyecto-crear-nombre").should("be.visible");
    cy.area("proyecto-crear-descripcion").should("be.visible");
  });

  it("rechaza un nombre de proyecto ya usado por el perfil director", () => {
    const nombre = nombreUnico("Proyecto duplicado E2E");

    cy.sembrarPerfilActivoE2E("e2e.proyecto.duplicado", "Duplicado E2E").then(
      () => {
        cy.crearProyectoE2E({
          nombre,
          descripcion: "Proyecto existente para validar la unicidad del nombre.",
          privacidad: "PUBLICO",
          aceptaPostulacionGral: false,
          requerimientosGral: [],
        });
      }
    );

    cy.intercept("GET", "**/proyectos/propios*").as("propios");
    cy.visit("/crear-proyecto");
    cy.wait("@propios", { timeout: 20000 });

    cy.campo("proyecto-crear-nombre").type(nombre);
    cy.area("proyecto-crear-descripcion").type(
      "Intento de crear un proyecto con un nombre ya registrado."
    );
    cy.el("proyecto-crear-avanzar").click();

    cy.el("proyecto-crear-nombre").should(
      "contain",
      "Ya tenés un proyecto con ese nombre."
    );
    cy.campo("proyecto-crear-nombre").should("be.visible");
  });

  it("muestra el estado vacío cuando el perfil no participa en proyectos", () => {
    cy.sembrarPerfilActivoE2E("e2e.proyecto.vacio", "Sin Proyectos E2E").then(
      () => {
        cy.intercept("GET", "**/proyectos/propios*").as("propios");
        cy.visit("/proyectos");
      }
    );

    cy.wait("@propios", { timeout: 20000 });
    cy.el("proyectos-vacio")
      .should("be.visible")
      .and("contain", "Todavía no participás en ningún proyecto.");
  });
});
