import test from "node:test";
import assert from "node:assert/strict";

import { ordenarProyectosInicio } from "../src/utils/proyectoConstants.js";

const proyecto = (idProyecto, nombre, estado, extra = {}) => ({
  idProyecto,
  nombre,
  estado,
  fechaInicio: null,
  ...extra,
});

const ids = (proyectos) => proyectos.map((p) => p.idProyecto);

test("ordena por prioridad de acción entre estados", () => {
  const ordenados = ordenarProyectosInicio([
    proyecto(1, "Cancelado", "Cancelado", { fechaInicio: "2026-01-01" }),
    proyecto(2, "Borrador", "Borrador"),
    proyecto(3, "Finalizado", "Finalizado", { fechaInicio: "2026-01-01" }),
    proyecto(4, "Publicado", "Publicado", { fechaInicio: "2026-01-01" }),
    proyecto(5, "Confirmado", "Confirmado", { fechaInicio: "2026-01-01" }),
  ]);

  assert.deepEqual(ids(ordenados), [5, 4, 2, 3, 1]);
});

test("Confirmado y Publicado van por fecha de inicio ascendente", () => {
  const ordenados = ordenarProyectosInicio([
    proyecto(1, "Confirmado lejano", "Confirmado", {
      fechaInicio: "2027-03-01",
    }),
    proyecto(2, "Confirmado próximo", "Confirmado", {
      fechaInicio: "2026-12-10",
    }),
    proyecto(3, "Publicado lejano", "Publicado", {
      fechaInicio: "2027-02-01",
    }),
    proyecto(4, "Publicado próximo", "Publicado", {
      fechaInicio: "2026-12-05",
    }),
  ]);

  assert.deepEqual(ids(ordenados), [2, 1, 4, 3]);
});

test("Finalizado y Cancelado van por fecha de inicio descendente", () => {
  const ordenados = ordenarProyectosInicio([
    proyecto(1, "Finalizado viejo", "Finalizado", {
      fechaInicio: "2025-01-10",
    }),
    proyecto(2, "Finalizado nuevo", "Finalizado", {
      fechaInicio: "2026-06-10",
    }),
    proyecto(3, "Cancelado viejo", "Cancelado", {
      fechaInicio: "2025-02-10",
    }),
    proyecto(4, "Cancelado nuevo", "Cancelado", {
      fechaInicio: "2026-07-10",
    }),
  ]);

  assert.deepEqual(ids(ordenados), [2, 1, 4, 3]);
});

test("dentro del mismo estado deja las fechas nulas al final", () => {
  const ordenados = ordenarProyectosInicio([
    proyecto(1, "Sin fecha", "Confirmado"),
    proyecto(2, "Próximo", "Confirmado", { fechaInicio: "2026-12-01" }),
    proyecto(3, "Lejano", "Confirmado", { fechaInicio: "2027-01-01" }),
  ]);

  assert.deepEqual(ids(ordenados), [2, 3, 1]);
});

test("Borrador ordena por última modificación descendente", () => {
  const ordenados = ordenarProyectosInicio([
    proyecto(1, "Viejo", "Borrador", {
      fechaModificacion: "2026-01-01T10:00:00",
    }),
    proyecto(2, "Nuevo", "Borrador", {
      fechaModificacion: "2026-06-01T10:00:00",
    }),
    proyecto(3, "Reciente", "Borrador", {
      fechaActualizacion: "2026-12-01T10:00:00",
    }),
  ]);

  assert.deepEqual(ids(ordenados), [3, 2, 1]);
});

test("Borrador sin fecha de modificación usa el desempate alfabético", () => {
  const ordenados = ordenarProyectosInicio([
    proyecto(1, "Zeta", "Borrador"),
    proyecto(2, "Alfa", "Borrador"),
  ]);

  assert.deepEqual(ids(ordenados), [2, 1]);
});

test("desempata alfabéticamente y respeta números en el nombre", () => {
  const ordenados = ordenarProyectosInicio([
    proyecto(1, "Proyecto 10", "Confirmado", { fechaInicio: "2026-12-01" }),
    proyecto(2, "proyecto 2", "Confirmado", { fechaInicio: "2026-12-01" }),
    proyecto(3, "Ámbar", "Confirmado", { fechaInicio: "2026-12-01" }),
  ]);

  assert.deepEqual(ids(ordenados), [3, 2, 1]);
});

test("deja los estados desconocidos al final", () => {
  const ordenados = ordenarProyectosInicio([
    proyecto(1, "Archivado", "Archivado", { fechaInicio: "2026-12-01" }),
    proyecto(2, "Cancelado", "Cancelado", { fechaInicio: "2026-12-01" }),
  ]);

  assert.deepEqual(ids(ordenados), [2, 1]);
});

test("no muta la lista original", () => {
  const original = [
    proyecto(1, "Finalizado", "Finalizado", { fechaInicio: "2026-01-01" }),
    proyecto(2, "Confirmado", "Confirmado", { fechaInicio: "2026-12-01" }),
  ];

  ordenarProyectosInicio(original);

  assert.deepEqual(ids(original), [1, 2]);
});
