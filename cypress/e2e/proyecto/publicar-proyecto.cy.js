/**
 * S8 - Publicación de proyectos (UC-25).
 *
 * Los proyectos se siembran por API; la UI sólo ejecuta la publicación y
 * muestra los estados/errores de negocio. La información básica exigida por
 * el backend es: ubicación, fecha de entrega, moodboard y al menos un
 * requerimiento.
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

function proyectoCompleto(nombre, overrides = {}) {
  return {
    nombre,
    descripcion: "Proyecto creado por una prueba E2E de publicación.",
    privacidad: "PUBLICO",
    fechaEntregaEstipulada: fechaFutura(30),
    aceptaPostulacionGral: true,
    ubicacion: { provinciaId: "54", localidadId: "54028030" },
    requerimientosGral: [
      {
        cantidad: 1,
        idProfesion: 1,
        descripcion: "Un fotógrafo para la producción.",
        caracteristicas: [],
        habilidades: [],
      },
    ],
    moodboard: { descripcion: "Referencias visuales E2E." },
    ...overrides,
  };
}

function visitarDashboard(idProyecto) {
  cy.intercept("GET", `**/proyectos/${idProyecto}`).as("detalleProyecto");
  cy.visit(`/proyectos/${idProyecto}`);
  cy.wait("@detalleProyecto", { timeout: 20000 });
}

describe("Proyectos - publicación", () => {
  beforeEach(() => {
    // El heartbeat de presencia compite por el token CSRF y no forma parte
    // del flujo de publicación; se responde localmente.
    cy.intercept("POST", "**/presencia/heartbeat", {
      statusCode: 204,
      body: {},
    });
  });

  it("publica un borrador con información básica completa", () => {
    const nombre = nombreUnico("Proyecto publicable E2E");

    cy.intercept("POST", "**/proyectos/*/publicar").as("publicar");
    cy.sembrarPerfilActivoE2E("e2e.proyecto.publicar", "Publicador E2E")
      .then(() => cy.crearProyectoE2E(proyectoCompleto(nombre)))
      .then((proyecto) => visitarDashboard(proyecto.idProyecto));

    cy.el("proyecto-estado").should("contain", "Borrador");
    cy.el("proyecto-publicar").should("be.enabled").click();

    cy.el("publicar-mensaje").should("be.visible");
    cy.el("publicar-confirmar").click();
    cy.wait("@publicar", { timeout: 20000 }).then((primero) => {
      cy.log(`1.º intento: ${primero.response.statusCode}`);
      if (primero.response.statusCode === 403) {
        cy.wait("@publicar", { timeout: 20000 })
          .its("response.statusCode")
          .should("be.oneOf", [200, 204]);
      } else {
        expect(primero.response.statusCode).to.be.oneOf([200, 204]);
     }
    });

    cy.get('[data-cy="proyecto-estado"]', { timeout: 10000 }).should("contain", "Publicado");
    
    cy.el("proyecto-publicar").should("not.exist");
    cy.toast().should("contain", "Proyecto publicado");
  });

  it("deshabilita la publicación si falta la fecha de entrega", () => {
    const nombre = nombreUnico("Proyecto sin fecha E2E");

    cy.sembrarPerfilActivoE2E("e2e.proyecto.sin-fecha", "Sin Fecha E2E")
      .then(() =>
        cy.crearProyectoE2E(
          proyectoCompleto(nombre, { fechaEntregaEstipulada: undefined })
        )
      )
      .then((proyecto) => visitarDashboard(proyecto.idProyecto));

    cy.el("proyecto-estado").should("contain", "Borrador");
    cy.el("proyecto-publicar").should("be.disabled");
    cy.el("proyecto-publicar")
      .invoke("attr", "title")
      .should("contain", "fecha de entrega");
  });

  it("no ofrece publicar un proyecto que ya está publicado", () => {
    const nombre = nombreUnico("Proyecto ya publicado E2E");

    cy.sembrarPerfilActivoE2E("e2e.proyecto.ya-publicado", "Publicado E2E")
      .then(() => cy.crearProyectoE2E(proyectoCompleto(nombre)))
      .then((proyecto) =>
        cy.publicarProyectoE2E(proyecto.idProyecto).then(() => proyecto)
      )
      .then((proyecto) => visitarDashboard(proyecto.idProyecto));

    cy.el("proyecto-estado").should("contain", "Publicado");
    cy.el("proyecto-publicar").should("not.exist");
  });

  it("muestra el error de información básica incompleta y deja el borrador", () => {
    const nombre = nombreUnico("Proyecto incompleto E2E");

    cy.sembrarPerfilActivoE2E("e2e.proyecto.incompleto", "Incompleto E2E")
      .then(() =>
        cy.crearProyectoE2E(
          proyectoCompleto(nombre, {
            ubicacion: undefined,
            moodboard: undefined,
            requerimientosGral: [],
          })
        )
      )
      .then((proyecto) => visitarDashboard(proyecto.idProyecto));

    cy.el("proyecto-publicar").should("be.enabled").click();
    cy.el("publicar-confirmar").click();

    cy.el("publicar-error").should("contain", "moodboard");
    cy.el("proyecto-estado").should("contain", "Borrador");
  });
});
