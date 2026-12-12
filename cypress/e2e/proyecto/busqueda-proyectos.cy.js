/**
 * S9 - Búsqueda y visibilidad de proyectos (UC-29 / UC-29 bis / UC-72).
 *
 * Los proyectos se siembran por API. La UI sólo se usa para filtrar el
 * listado propio, buscar oportunidades y comprobar la regla de visibilidad:
 * los borradores y privados ajenos no aparecen, salvo que el perfil activo
 * sea contacto de un director del proyecto privado publicado.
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
    descripcion: "Proyecto creado por una prueba E2E de búsqueda.",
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

function buscar(texto) {
  cy.campo("buscar-texto").clear().type(`${texto}{enter}`);
}

describe("Proyectos - búsqueda y visibilidad", () => {
  beforeEach(() => {
    // El heartbeat de presencia compite por el token CSRF y no forma parte
    // de la búsqueda; se responde localmente.
    cy.intercept("POST", "**/presencia/heartbeat", {
      statusCode: 204,
      body: {},
    });
  });

  it("lista los proyectos propios y filtra por nombre", () => {
    const alfa = nombreUnico("Proyecto Alfa E2E");
    const beta = nombreUnico("Proyecto Beta E2E");

    cy.sembrarPerfilActivoE2E("e2e.busqueda.nombre", "Búsqueda Nombre E2E")
      .then(() => cy.crearProyectoE2E(proyectoCompleto(alfa)))
      .then(() => crearProyectoPublicadoE2E(beta))
      .then(() => {
        cy.visit("/proyectos");
        cy.el("proyecto-tarjeta").should("have.length", 2);

        cy.campo("proyectos-filtro-nombre").type(`${alfa}{enter}`);
        cy.el("proyecto-tarjeta")
          .should("have.length", 1)
          .and("contain", alfa)
          .and("not.contain", beta);
      });
  });

  it("filtra los proyectos propios por estado", () => {
    const borrador = nombreUnico("Proyecto Borrador E2E");
    const publicado = nombreUnico("Proyecto Publicado E2E");

    cy.sembrarPerfilActivoE2E("e2e.busqueda.estado", "Búsqueda Estado E2E")
      .then(() => cy.crearProyectoE2E(proyectoCompleto(borrador)))
      .then(() => crearProyectoPublicadoE2E(publicado))
      .then(() => {
        cy.visit("/proyectos");
        cy.el("proyecto-tarjeta").should("have.length", 2);

        cy.el("proyectos-filtro-estado").click();
        cy.opcion().contains("Borrador").click();
        cy.opcion().should("not.exist");
        cy.el("proyecto-tarjeta")
          .should("have.length", 1)
          .and("contain", borrador)
          .and("not.contain", publicado);

        cy.el("proyectos-filtro-estado").click();
        cy.opcion().contains("Publicado").click();
        cy.el("proyecto-tarjeta")
          .should("have.length", 1)
          .and("contain", publicado)
          .and("not.contain", borrador);
      });
  });

  it("muestra el estado vacío cuando el nombre no coincide", () => {
    const existente = nombreUnico("Proyecto Existente E2E");

    cy.sembrarPerfilActivoE2E("e2e.busqueda.vacio", "Búsqueda Vacía E2E")
      .then(() => cy.crearProyectoE2E(proyectoCompleto(existente)))
      .then(() => {
        cy.visit("/proyectos");
        cy.el("proyecto-tarjeta").should("have.length", 1);

        cy.campo("proyectos-filtro-nombre").type(
          `${nombreUnico("Sin Coincidencia E2E")}{enter}`
        );
        cy.el("proyectos-vacio")
          .should("be.visible")
          .and("contain", "No encontramos ningún proyecto");
        cy.el("proyecto-tarjeta").should("not.exist");
      });
  });

  it("muestra sólo oportunidades de proyectos públicos visibles", () => {
    const token = nombreUnico("Opor Vis");
    const publico = `${token} Publico`;
    const privado = `${token} Privado`;
    const borrador = `${token} Borrador`;

    cy.sembrarPerfilActivoE2E(
      "e2e.busqueda.oportunidades.dueno",
      "Dueño Oportunidades E2E"
    )
      .then(() => crearProyectoPublicadoE2E(publico))
      .then(() =>
        crearProyectoPublicadoE2E(privado, { privacidad: "PRIVADO" })
      )
      .then(() => cy.crearProyectoE2E(proyectoCompleto(borrador)))
      .then(() =>
        cy.sembrarPerfilActivoE2E(
          "e2e.busqueda.oportunidades.actor",
          "Actor Oportunidades E2E"
        )
      )
      .then(() => {
        cy.visit("/buscar?tab=oportunidades");
        cy.el("buscar-filtro-profesion").should("contain", "Fotógrafo");
        buscar(token);

        cy.el("oportunidad-card")
          .should("have.length", 1)
          .and("contain", publico)
          .and("not.contain", privado)
          .and("not.contain", borrador);
      });
  });

  it("filtra las oportunidades por profesión", () => {
    const token = nombreUnico("Opor Prof");
    const foto = `${token} Foto`;
    const modelo = `${token} Modelo`;

    cy.sembrarPerfilActivoE2E(
      "e2e.busqueda.profesion.dueno",
      "Dueño Profesión E2E"
    )
      .then(() => crearProyectoPublicadoE2E(foto))
      .then(() =>
        crearProyectoPublicadoE2E(modelo, {
          requerimientosGral: [
            {
              cantidad: 1,
              idProfesion: 2,
              descripcion: "Modelo para la producción E2E.",
              caracteristicas: [],
              habilidades: [],
            },
          ],
        })
      )
      .then(() =>
        cy.sembrarPerfilActivoE2E(
          "e2e.busqueda.profesion.actor",
          "Actor Profesión E2E"
        )
      )
      .then(() => {
        cy.visit("/buscar?tab=oportunidades");
        cy.el("buscar-filtro-profesion").should("contain", "Fotógrafo");
        buscar(token);
        cy.el("oportunidad-card")
          .should("have.length", 1)
          .and("contain", foto)
          .and("not.contain", modelo);

        cy.el("buscar-filtro-profesion").click();
        cy.opcion().contains("Modelo").click();
        cy.el("oportunidad-card")
          .should("have.length", 1)
          .and("contain", modelo)
          .and("not.contain", foto);
      });
  });

  it("filtra las oportunidades por ubicación", () => {
    const token = nombreUnico("Ubicacion");
    const publicado = `${token} Publicado`;
    const borrador = `${token} Borrador`;

    cy.sembrarPerfilActivoE2E(
      "e2e.busqueda.ubicacion",
      "Búsqueda Ubicación E2E"
    )
      .then(() => crearProyectoPublicadoE2E(publicado))
      .then(() =>
        cy.crearProyectoE2E(
          proyectoCompleto(borrador, { ubicacion: undefined })
        )
      )
      .then(() => {
        cy.visit("/buscar?tab=proyectos");
        buscar(token);
        cy.el("proyecto-busqueda-card").should("have.length", 2);

        cy.el("buscar-filtro-provincia").click();
        cy.opcion().contains("Misiones").click();
        cy.opcion().should("not.exist");
        cy.el("proyecto-busqueda-card").should("have.length", 1);
        cy.el("buscar-filtro-localidad").click();
        cy.opcion().contains("Posadas").click();

        cy.el("proyecto-busqueda-card")
          .should("have.length", 1)
          .and("contain", publicado)
          .and("not.contain", borrador);
      });
  });

  it("el contacto de un director ve un proyecto privado publicado", () => {
    const token = nombreUnico("Privado");
    const privado = `${token} Privado`;
    let dueno;
    let actor;

    cy.sembrarPerfilActivoE2E(
      "e2e.busqueda.conexion.dueno",
      "Director Conexión E2E"
    )
      .then((perfilDueno) => {
        dueno = perfilDueno;
        return crearProyectoPublicadoE2E(privado, {
          privacidad: "PRIVADO",
        });
      })
      .then(() =>
        cy.sembrarPerfilActivoE2E(
          "e2e.busqueda.conexion.actor",
          "Contacto Conexión E2E"
        )
      )
      .then((perfilActor) => {
        actor = perfilActor;
        cy.visit(
          `/buscar?tab=proyectos&q=${encodeURIComponent(token)}`
        );

        // Antes de la conexión, el privado ajeno no es visible.
        cy.el("buscar-vacio")
          .should("be.visible")
          .and("contain", "No encontramos ningún proyecto");
        cy.el("proyecto-busqueda-card").should("not.exist");

        return cy.enviarSolicitudConexionE2E(dueno.perfil.idPerfil);
      })
      .then((solicitud) => {
        // El destinatario (director del privado) acepta la solicitud.
        cy.clearCookies();
        return cy
          .loginE2E(dueno.datos.correo, dueno.datos.password)
          .then(() =>
            cy.aceptarSolicitudConexionE2E(
              solicitud.idSolicitudConexion
            )
          );
      })
      .then(() => {
        cy.clearCookies();
        return cy.loginE2E(actor.datos.correo, actor.datos.password);
      })
      .then(() => {
        cy.visit(
          `/buscar?tab=proyectos&q=${encodeURIComponent(token)}`
        );

        // Al ser contacto de un director activo, el privado aparece.
        cy.el("proyecto-busqueda-card")
          .should("be.visible")
          .and("contain", privado);
      });
  });
});
