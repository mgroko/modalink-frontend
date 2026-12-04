/**
 * S10 - Postulaciones (UC-26 / UC-27 / UC-74).
 *
 * Los proyectos y las postulaciones de apoyo se siembran por API. La UI se
 * usa para postularse desde la búsqueda de oportunidades, revisar "Mis
 * postulaciones" y para que el director acepte o rechace la postulación.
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
    descripcion: "Proyecto creado por una prueba E2E de postulaciones.",
    privacidad: "PUBLICO",
    fechaEntregaEstipulada: fechaFutura(30),
    aceptaPostulacionGral: true,
    ubicacion: { provinciaId: "54", localidadId: "54028030" },
    requerimientosGral: [
      {
        cantidad: 1,
        idProfesion: 1,
        descripcion: "Requerimiento general de prueba E2E.",
        caracteristicas: [],
        habilidades: [],
      },
    ],
    moodboard: { descripcion: "Referencias visuales E2E." },
    ...overrides,
  };
}

function crearProyectoPublicadoE2E(nombre, overrides) {
  return cy
    .crearProyectoE2E(proyectoCompleto(nombre, overrides))
    .then((proyecto) =>
      cy.publicarProyectoE2E(proyecto.idProyecto).then(() => proyecto)
    );
}

function crearProyectoPublicadoConRequerimiento(nombre, overrides) {
  return crearProyectoPublicadoE2E(nombre, overrides).then((proyecto) =>
    cy.obtenerProyectoE2E(proyecto.idProyecto).then((detalle) => ({
      proyecto: detalle,
      requerimiento: detalle.requerimientosGral[0],
    }))
  );
}

function requerimientoDe(proyecto, idRequerimientoGral) {
  return (proyecto.requerimientosGral || []).find(
    (item) =>
      String(item.idRequerimientoGral) === String(idRequerimientoGral)
  );
}

function iniciarSesion(cuenta) {
  cy.clearCookies();
  return cy.loginE2E(cuenta.datos.correo, cuenta.datos.password);
}

function buscar(texto) {
  cy.campo("buscar-texto").clear().type(`${texto}{enter}`);
}

describe("Proyectos - postulaciones", () => {
  beforeEach(() => {
    // El heartbeat de presencia compite por el token CSRF y no forma parte
    // de estos flujos; se responde localmente.
    cy.intercept("POST", "**/presencia/heartbeat", {
      statusCode: 204,
      body: {},
    });
  });

  it("un perfil no miembro postula desde la búsqueda y el director acepta", () => {
    const nombre = nombreUnico("Postulación E2E");
    let director;
    let actor;
    let proyecto;
    let requerimiento;

    cy.sembrarPerfilActivoE2E(
      "e2e.postulacion.aceptar.dueno",
      "Director Postulación E2E"
    )
      .then((cuenta) => {
        director = cuenta;
        return crearProyectoPublicadoConRequerimiento(nombre);
      })
      .then(({ proyecto: detalle, requerimiento: req }) => {
        proyecto = detalle;
        requerimiento = req;
        return cy.sembrarPerfilActivoE2E(
          "e2e.postulacion.aceptar.actor",
          "Actor Postulación E2E"
        );
      })
      .then((cuenta) => {
        actor = cuenta;

        cy.visit("/buscar?tab=oportunidades");
        cy.el("buscar-filtro-profesion").should("contain", "Fotógrafo");
        buscar(nombre);

        cy.el("oportunidad-card")
          .should("have.length", 1)
          .and("contain", nombre);
        cy.el("oportunidad-postular").click();
        cy.el("postulacion-confirmar")
          .should("not.be.disabled")
          .click();
        cy.toast().should("contain", "Postulación enviada");

        cy.visit("/proyectos/mis-postulaciones");
        cy.el("mis-postulaciones-item")
          .should("have.length", 1)
          .and("contain", nombre)
          .and("contain", "Pendiente");
      })
      .then(() => iniciarSesion(director))
      .then(() => {
        cy.visit(`/proyectos/${proyecto.idProyecto}?tab=postulaciones`);
        cy.el("tabla-postulaciones-fila")
          .should("have.length", 1)
          .and("contain", actor.perfil.nombreArtistico);

        cy.el("postulacion-aceptar").click();
        cy.el("gestion-postulacion-confirmar")
          .should("not.be.disabled")
          .click();

        cy.el("tabla-postulaciones-fila").should("not.exist");
      })
      .then(() =>
        cy.listarMiembrosE2E(proyecto.idProyecto).then((miembros) => {
          const miembro = (miembros.contenido || []).find(
            (item) =>
              String(item.idPerfil) === String(actor.perfil.idPerfil)
          );
          expect(miembro, JSON.stringify(miembros)).to.exist;
          expect(String(miembro.idRequerimientoGral)).to.eq(
            String(requerimiento.idRequerimientoGral)
          );
        })
      )
      .then(() =>
        cy.obtenerProyectoE2E(proyecto.idProyecto).then((detalle) => {
          const actual = requerimientoDe(
            detalle,
            requerimiento.idRequerimientoGral
          );
          expect(actual.cubiertos).to.be.at.least(1);
          expect(actual.faltantes).to.eq(0);
          expect(actual.satisfecho).to.eq(true);
        })
      );
  });

  it("el director rechaza una postulación y no se crea el miembro", () => {
    const nombre = nombreUnico("Rechazo Postulación E2E");
    let director;
    let actor;
    let proyecto;
    let requerimiento;

    cy.sembrarPerfilActivoE2E(
      "e2e.postulacion.rechazo.dueno",
      "Director Rechazo E2E"
    )
      .then((cuenta) => {
        director = cuenta;
        return crearProyectoPublicadoConRequerimiento(nombre);
      })
      .then(({ proyecto: detalle, requerimiento: req }) => {
        proyecto = detalle;
        requerimiento = req;
        return cy.sembrarPerfilActivoE2E(
          "e2e.postulacion.rechazo.actor",
          "Actor Rechazo E2E"
        );
      })
      .then((cuenta) => {
        actor = cuenta;
        return cy.postularGeneralE2E(
          proyecto.idProyecto,
          requerimiento.idRequerimientoGral
        );
      })
      .then(() => iniciarSesion(director))
      .then(() => {
        cy.visit(`/proyectos/${proyecto.idProyecto}?tab=postulaciones`);
        cy.el("tabla-postulaciones-fila")
          .should("have.length", 1)
          .and("contain", actor.perfil.nombreArtistico);

        cy.el("postulacion-rechazar").click();
        cy.el("gestion-postulacion-confirmar")
          .should("not.be.disabled")
          .click();

        cy.el("tabla-postulaciones-fila").should("not.exist");
      })
      .then(() =>
        cy
          .buscarPostulacionesProyectoE2E(proyecto.idProyecto, {
            estado: "RECHAZADA",
            nombrePerfil: actor.perfil.nombreArtistico,
          })
          .then((pagina) => {
            expect(pagina.totalElementos).to.eq(1);
            expect(pagina.contenido[0].estado).to.eq("RECHAZADA");
          })
      )
      .then(() =>
        cy.listarMiembrosE2E(proyecto.idProyecto).then((miembros) => {
          const miembro = (miembros.contenido || []).find(
            (item) =>
              String(item.idPerfil) === String(actor.perfil.idPerfil)
          );
          expect(miembro).to.not.exist;
        })
      );
  });

  it("no permite postularse si la profesión no coincide", () => {
    const nombre = nombreUnico("Profesión Distinta E2E");
    let actor;
    let proyecto;

    cy.sembrarPerfilActivoE2E(
      "e2e.postulacion.profesion.dueno",
      "Director Profesión E2E"
    )
      .then(() =>
        crearProyectoPublicadoConRequerimiento(nombre, {
          requerimientosGral: [
            {
              cantidad: 1,
              idProfesion: 2,
              descripcion: "Modelo para la prueba E2E.",
              caracteristicas: [],
              habilidades: [],
            },
          ],
        })
      )
      .then(({ proyecto: detalle }) => {
        proyecto = detalle;
        return cy.sembrarPerfilActivoE2E(
          "e2e.postulacion.profesion.actor",
          "Actor Profesión Distinta E2E"
        );
      })
      .then((cuenta) => {
        actor = cuenta;

        cy.visit("/buscar?tab=oportunidades");
        cy.el("buscar-filtro-profesion").should("contain", "Fotógrafo");
        buscar(nombre);
        cy.el("oportunidad-card").should("not.exist");

        cy.el("buscar-filtro-profesion").click();
        cy.opcion().contains("Modelo").click();

        cy.el("oportunidad-card")
          .should("have.length", 1)
          .and("contain", nombre);
        cy.el("oportunidad-postular").should("not.exist");
        cy.el("oportunidad-motivo")
          .should("be.visible")
          .and(
            "contain",
            "Tu profesión no coincide con este requerimiento."
          );
        cy.el("oportunidad-no-disponible")
          .should("be.visible")
          .and("contain", "No disponible");

        return cy.buscarMisPostulacionesE2E({
          idProyecto: proyecto.idProyecto,
        });
      })
      .then((pagina) => {
        expect(pagina.totalElementos).to.eq(0);
      });
  });

  it("no permite postularse si el perfil ya es miembro", () => {
    const nombre = nombreUnico("Ya Miembro E2E");
    let director;
    let actor;
    let proyecto;

    cy.sembrarPerfilActivoE2E(
      "e2e.postulacion.miembro.dueno",
      "Director Miembro E2E"
    )
      .then((cuenta) => {
        director = cuenta;
        // El requerimiento es de otra profesión: al aceptar la invitación
        // general el backend no tiene un cupo compatible que asignar, así que
        // el perfil queda como miembro sin consumir el requerimiento.
        return crearProyectoPublicadoConRequerimiento(nombre, {
          requerimientosGral: [
            {
              cantidad: 1,
              idProfesion: 2,
              descripcion: "Modelo para la prueba E2E de membresía.",
              caracteristicas: [],
              habilidades: [],
            },
          ],
        });
      })
      .then(({ proyecto: detalle }) => {
        proyecto = detalle;
        return cy.sembrarPerfilActivoE2E(
          "e2e.postulacion.miembro.actor",
          "Actor Miembro E2E"
        );
      })
      .then((cuenta) => {
        actor = cuenta;
        return iniciarSesion(director);
      })
      .then(() =>
        cy.crearInvitacionProyectoE2E(
          proyecto.idProyecto,
          actor.perfil.idPerfil
        )
      )
      .then((invitacion) =>
        iniciarSesion(actor).then(() =>
          cy.aceptarInvitacionProyectoE2E(invitacion.idInvitacion)
        )
      )
      .then(() => {
        cy.visit("/buscar?tab=oportunidades");
        cy.el("buscar-filtro-profesion").should("contain", "Fotógrafo");
        buscar(nombre);
        cy.el("oportunidad-card").should("not.exist");

        cy.el("buscar-filtro-profesion").click();
        cy.opcion().contains("Modelo").click();

        cy.el("oportunidad-card")
          .should("have.length", 1)
          .and("contain", nombre);
        cy.el("oportunidad-postular").should("not.exist");
        cy.el("oportunidad-motivo")
          .should("be.visible")
          .and("contain", "Ya sos miembro activo de este proyecto.");
        cy.el("oportunidad-no-disponible")
          .should("be.visible")
          .and("contain", "No disponible");

        return cy.buscarMisPostulacionesE2E({
          idProyecto: proyecto.idProyecto,
        });
      })
      .then((pagina) => {
        expect(pagina.totalElementos).to.eq(0);
      });
  });
});
