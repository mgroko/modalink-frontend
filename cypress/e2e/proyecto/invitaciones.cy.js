/**
 * S11 - Invitaciones a proyectos (UC-28 / UC-30 / UC-31).
 *
 * La invitación por UI se cubre en el flujo de aceptación. Los escenarios de
 * rechazo y duplicado siembran la invitación por API para no repetir el
 * wizard; el invitado siempre gestiona desde /solicitudes.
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
    descripcion: "Proyecto creado por una prueba E2E de invitaciones.",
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

function buscarPerfil(texto) {
  cy.campo("buscador-perfil-input").clear().type(texto);
  // El buscador combina variantes por nombre, apellido y profesión; con un
  // requerimiento general la variante de profesión puede devolver el listado
  // completo. El nombre del perfil es único y ordena primero, así que se
  // localiza dentro de los resultados por su texto.
  cy.el("buscador-perfil-item")
    .filter((_, elemento) => elemento.textContent.includes(texto))
    .should("have.length", 1)
    .click();
}

describe("Proyectos - invitaciones", () => {
  beforeEach(() => {
    // El heartbeat de presencia compite por el token CSRF y no forma parte
    // de estos flujos; se responde localmente.
    cy.intercept("POST", "**/presencia/heartbeat", {
      statusCode: 204,
      body: {},
    });
  });

  it("el director invita por requerimiento general y el invitado acepta", () => {
    const nombre = nombreUnico("Aceptar Invitación E2E");
    let director;
    let actor;
    let proyecto;
    let requerimiento;

    cy.sembrarPerfilActivoE2E(
      "e2e.invitacion.aceptar.dueno",
      "Director Aceptar Invitación E2E"
    )
      .then((cuenta) => {
        director = cuenta;
        return crearProyectoPublicadoConRequerimiento(nombre);
      })
      .then(({ proyecto: detalle, requerimiento: req }) => {
        proyecto = detalle;
        requerimiento = req;
        return cy.sembrarPerfilActivoE2E(
          "e2e.invitacion.aceptar.actor",
          nombreUnico("000ActorAceptarInvitacion")
        );
      })
      .then((cuenta) => {
        actor = cuenta;
        return iniciarSesion(director);
      })
      .then(() => {
        cy.visit(`/proyectos/${proyecto.idProyecto}/invitar`);

        // Paso 1: tipo requerimiento general + requerimiento con cupo.
        cy.el("invitar-tipo-opcion").eq(1).click();
        cy.el("selector-requerimiento-general-item").eq(0).click();
        cy.el("invitar-continuar").should("not.be.disabled").click();

        // Paso 2: buscar y seleccionar al destinatario.
        buscarPerfil(actor.perfil.nombreArtistico);
        cy.el("invitar-continuar").should("not.be.disabled").click();

        // Paso 3: enviar y revisar el resultado.
        cy.el("invitar-enviar").should("not.be.disabled").click();
        cy.el("resultado-invitaciones-resumen")
          .should("be.visible")
          .and("contain", "PENDIENTE");
        cy.el("resultado-invitaciones-error").should("not.exist");
        cy.el("resultado-invitaciones-cerrar").click();
      })
      .then(() => iniciarSesion(actor))
      .then(() => {
        cy.visit("/solicitudes");
        cy.el("invitacion-card")
          .should("have.length", 1)
          .and("contain", nombre);
        cy.el("invitacion-aceptar").click();
        cy.el("gestion-invitacion-confirmar")
          .should("not.be.disabled")
          .click();
        cy.location("pathname").should(
          "eq",
          `/proyectos/${proyecto.idProyecto}`
        );
      })
      .then(() =>
        cy.obtenerProyectoE2E(proyecto.idProyecto).then((detalle) => {
          expect(detalle.esMiembro).to.eq(true);
          const actual = requerimientoDe(
            detalle,
            requerimiento.idRequerimientoGral
          );
          expect(actual.cubiertos).to.be.at.least(1);
          expect(actual.faltantes).to.eq(0);
          expect(actual.satisfecho).to.eq(true);
        })
      )
      .then(() =>
        cy.listarMiembrosE2E(proyecto.idProyecto).then((miembros) => {
          const miembro = (miembros.contenido || []).find(
            (item) =>
              String(item.idPerfil) === String(actor.perfil.idPerfil)
          );
          expect(miembro, JSON.stringify(miembros)).to.exist;
        })
      );
  });

  it("el invitado rechaza y el director recibe la notificación", () => {
    const nombre = nombreUnico("Rechazo Invitación E2E");
    let director;
    let actor;
    let proyecto;

    cy.sembrarPerfilActivoE2E(
      "e2e.invitacion.rechazo.dueno",
      "Director Rechazo Invitación E2E"
    )
      .then((cuenta) => {
        director = cuenta;
        return crearProyectoPublicadoConRequerimiento(nombre);
      })
      .then(({ proyecto: detalle }) => {
        proyecto = detalle;
        return cy.sembrarPerfilActivoE2E(
          "e2e.invitacion.rechazo.actor",
          nombreUnico("000ActorRechazoInvitacion")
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
      .then(() => iniciarSesion(actor))
      .then(() => {
        cy.visit("/solicitudes");
        cy.el("invitacion-card")
          .should("have.length", 1)
          .and("contain", nombre);
        cy.el("invitacion-rechazar").click();
        cy.el("gestion-invitacion-confirmar")
          .should("not.be.disabled")
          .click();
        cy.toast().should("contain", "Invitación rechazada");
        cy.el("invitacion-rechazar").should("not.exist");
      })
      .then(() => iniciarSesion(director))
      .then(() =>
        cy
          .buscarInvitacionesE2E({
            idProyecto: proyecto.idProyecto,
            direccion: "ENVIADA",
            estado: "RECHAZADA",
          })
          .then((pagina) => {
            expect(pagina.totalElementos).to.eq(1);
            expect(pagina.contenido[0].estado).to.eq("RECHAZADA");
          })
      )
      .then(() =>
        cy
          .listarNotificacionesE2E(director.perfil.idPerfil)
          .then((pagina) => {
            const notificacion = (pagina.contenido || []).find(
              (item) =>
                item.tipo === "INVITACION_RECHAZADA" &&
                String(item.idProyecto) === String(proyecto.idProyecto)
            );
            expect(notificacion, JSON.stringify(pagina)).to.exist;
          })
      );
  });

  it("no duplica una invitación pendiente del mismo perfil", () => {
    const nombre = nombreUnico("Duplicado Invitación E2E");
    let director;
    let actor;
    let proyecto;

    cy.sembrarPerfilActivoE2E(
      "e2e.invitacion.duplicada.dueno",
      "Director Duplicado E2E"
    )
      .then((cuenta) => {
        director = cuenta;
        return crearProyectoPublicadoConRequerimiento(nombre);
      })
      .then(({ proyecto: detalle }) => {
        proyecto = detalle;
        return cy.sembrarPerfilActivoE2E(
          "e2e.invitacion.duplicada.actor",
          nombreUnico("000ActorDuplicadoInvitacion")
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
      .then(() => {
        cy.visit(`/proyectos/${proyecto.idProyecto}/invitar`);

        // Paso 1: invitación general (sin requerimiento).
        cy.el("invitar-tipo-opcion").eq(0).click();
        cy.el("invitar-continuar").should("not.be.disabled").click();

        // Paso 2: el mismo perfil que ya tiene una invitación pendiente.
        buscarPerfil(actor.perfil.nombreArtistico);
        cy.el("invitar-continuar").should("not.be.disabled").click();

        // Paso 3: el backend rechaza el duplicado dentro del batch.
        cy.el("invitar-enviar").should("not.be.disabled").click();
        cy.el("resultado-invitaciones-resumen")
          .should("be.visible")
          .and("contain", "error");
        cy.el("resultado-invitaciones-error")
          .should("be.visible")
          .and("contain", "ya tiene una invitación activa");
        cy.el("resultado-invitaciones-cerrar").click();
      })
      .then(() =>
        cy
          .buscarInvitacionesE2E({
            idProyecto: proyecto.idProyecto,
            direccion: "ENVIADA",
            estado: "PENDIENTE",
          })
          .then((pagina) => {
            expect(pagina.totalElementos).to.eq(1);
          })
      );
  });
});
