import test from "node:test";
import assert from "node:assert/strict";

import {
  ETIQUETAS_TIPO_INVITACION,
  TIPOS_ERROR_INVITACION,
  TIPOS_INVITACION,
  clasificarErrorInvitacion,
  normalizarRequerimientoActividad,
  normalizarRequerimientoGeneral,
  requerimientoAdmiteInvitacion,
  requerimientoGeneralDisponible,
} from "../src/utils/invitacionConstants.js";

test("el tipo de invitación a requerimiento general tiene etiqueta", () => {
  assert.equal(
    ETIQUETAS_TIPO_INVITACION[TIPOS_INVITACION.REQUERIMIENTO_GENERAL],
    "Requerimiento general"
  );
});

test("sólo los requerimientos generales con cupo disponible admiten invitación", () => {
  assert.equal(
    requerimientoGeneralDisponible({
      idRequerimientoGral: 1,
      satisfecho: false,
      faltantes: 1,
    }),
    true
  );
  assert.equal(
    requerimientoGeneralDisponible({
      idRequerimientoGral: 1,
      satisfecho: true,
      faltantes: 0,
    }),
    false
  );
  assert.equal(
    requerimientoGeneralDisponible({
      idRequerimientoGral: 1,
      satisfecho: false,
      faltantes: 0,
    }),
    false
  );
  assert.equal(requerimientoGeneralDisponible(null), false);
});

test("normaliza los campos del requerimiento general del proyecto", () => {
  const requerimiento = normalizarRequerimientoGeneral({
    idRequerimientoGral: 12,
    cantidad: "2",
    descripcion: "  Modelo principal  ",
    idProfesion: 4,
    nombreProfesion: "Modelo",
    cubiertos: "1",
    faltantes: "1",
    satisfecho: false,
    protegido: false,
  });

  assert.deepEqual(requerimiento, {
    idRequerimientoGral: 12,
    cantidad: 2,
    descripcion: "Modelo principal",
    idProfesion: 4,
    nombreProfesion: "Modelo",
    cubiertos: 1,
    faltantes: 1,
    satisfecho: false,
    protegido: false,
  });
});

test("normaliza los datos de cupo del requerimiento de actividad", () => {
  const requerimiento = normalizarRequerimientoActividad({
    idRequerimiento: 30,
    cantidad: "2",
    descripcion: "  Una modelo  ",
    idProfesion: 4,
    nombreProfesion: "Modelo",
    idActividad: 40,
    nombreActividad: "  Sesión de fotos  ",
    estadoActividad: "en_curso",
    idProyecto: 5,
    nombreProyecto: "  Desfile  ",
    cubiertos: "1",
    faltantes: "1",
    satisfecho: false,
  });

  assert.equal(requerimiento.cantidad, 2);
  assert.equal(requerimiento.cubiertos, 1);
  assert.equal(requerimiento.faltantes, 1);
  assert.equal(requerimiento.satisfecho, false);
  assert.equal(requerimiento.estadoActividad, "EN_CURSO");
  assert.equal(requerimiento.nombreActividad, "Sesión de fotos");
});

test("sólo los requerimientos de actividad con cupo y actividad vigente admiten invitación", () => {
  assert.equal(
    requerimientoAdmiteInvitacion({
      idRequerimiento: 30,
      estadoActividad: "PENDIENTE",
      satisfecho: false,
      faltantes: 1,
    }),
    true
  );
  assert.equal(
    requerimientoAdmiteInvitacion({
      idRequerimiento: 30,
      estadoActividad: "EN_CURSO",
      satisfecho: true,
      faltantes: 0,
    }),
    false
  );
  assert.equal(
    requerimientoAdmiteInvitacion({
      idRequerimiento: 30,
      estadoActividad: "PENDIENTE",
      satisfecho: false,
      faltantes: 0,
    }),
    false
  );
  assert.equal(
    requerimientoAdmiteInvitacion({
      idRequerimiento: 30,
      estadoActividad: "FINALIZADA",
      satisfecho: false,
      faltantes: 1,
    }),
    false
  );
  assert.equal(
    requerimientoAdmiteInvitacion({
      idRequerimiento: 30,
      estadoActividad: "CANCELADA",
      satisfecho: false,
      faltantes: 1,
    }),
    false
  );
  assert.equal(
    requerimientoAdmiteInvitacion({
      idRequerimiento: 30,
      estadoActividad: null,
      satisfecho: false,
      faltantes: 1,
    }),
    true
  );
  assert.equal(requerimientoAdmiteInvitacion(null), false);
});

test("los errores de requerimiento general se asocian a idRequerimientoGral", () => {
  const error = {
    response: {
      status: 400,
      data: {
        message: "El requerimiento general es obligatorio.",
      },
    },
  };

  const clasificacion = clasificarErrorInvitacion(error);
  assert.equal(clasificacion.tipo, TIPOS_ERROR_INVITACION.VALIDACION);
  assert.equal(clasificacion.campo, "idRequerimientoGral");
});

test("los errores de requerimiento de actividad se asocian a idRequerimientoActividad", () => {
  const error = {
    response: {
      status: 400,
      data: {
        message: "El requerimiento de actividad es obligatorio.",
      },
    },
  };

  const clasificacion = clasificarErrorInvitacion(error);
  assert.equal(clasificacion.tipo, TIPOS_ERROR_INVITACION.VALIDACION);
  assert.equal(clasificacion.campo, "idRequerimientoActividad");
});
