import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Guard de selectores E2E (Fase 4).
 *
 * Hace cumplir la convención de cypress/README.md:
 *  1. Todo `data-cy` usado por un spec existe en `src/`.
 *  2. Todo `data-cy` declarado en `src/` lo usa al menos un spec
 *     (instrumentación en vertical, sin atributos muertos).
 *  3. Los nombres son kebab-case (sin acentos ni ids dinámicos).
 *  4. Los specs no usan clases CSS, ids ni `cy.contains` como selector
 *     principal; las excepciones son `cy.opcion().contains(...)` y los
 *     localizadores por rol de `cypress/support/locators.js`.
 */

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "..");
const DIR_SRC = path.join(RAIZ, "src");
const DIR_SPECS = path.join(RAIZ, "cypress", "e2e");

function archivos(dir, filtro) {
  const salida = [];
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) salida.push(...archivos(ruta, filtro));
    else if (filtro(ruta)) salida.push(ruta);
  }
  return salida;
}

function relativa(ruta) {
  return path.relative(RAIZ, ruta).replace(/\\/g, "/");
}

function leerDeclaraciones() {
  const declarados = new Map();
  const fuentes = archivos(DIR_SRC, (ruta) => /\.(vue|js)$/.test(ruta));

  for (const archivo of fuentes) {
    const contenido = fs.readFileSync(archivo, "utf8");
    for (const match of contenido.matchAll(/\bdata-cy="([^"]*)"/g)) {
      const nombre = match[1];
      if (!nombre || nombre.includes("{{")) continue;
      const usos = declarados.get(nombre) || [];
      usos.push(relativa(archivo));
      declarados.set(nombre, usos);
    }
  }

  return declarados;
}

function leerUsosDeSpecs() {
  const usados = new Map();
  const specs = archivos(DIR_SPECS, (ruta) => ruta.endsWith(".cy.js"));

  for (const archivo of specs) {
    const contenido = fs.readFileSync(archivo, "utf8");
    const registrar = (nombre) => {
      if (!nombre) return;
      const usos = usados.get(nombre) || [];
      usos.push(relativa(archivo));
      usados.set(nombre, usos);
    };

    for (const match of contenido.matchAll(/cy\.(?:el|campo|area)\("([^"]+)"\)/g)) {
      registrar(match[1]);
    }
    for (const match of contenido.matchAll(/\[data-cy="([^"]+)"\]/g)) {
      registrar(match[1]);
    }
  }

  return usados;
}

const declarados = leerDeclaraciones();
const usados = leerUsosDeSpecs();

test("todo data-cy usado por un spec existe en src/", () => {
  const faltantes = [...usados.keys()].filter((nombre) => !declarados.has(nombre));
  assert.deepEqual(
    faltantes.sort(),
    [],
    `Selectores usados en specs pero no declarados en src/: ${faltantes.join(", ")}`
  );
});

test("todo data-cy declarado en src/ lo usa al menos un spec", () => {
  const muertos = [...declarados.keys()].filter((nombre) => !usados.has(nombre));
  assert.deepEqual(
    muertos.sort(),
    [],
    `data-cy declarados sin uso en specs (instrumentación en vertical): ${muertos.join(", ")}`
  );
});

test("los nombres data-cy son kebab-case sin acentos", () => {
  const invalidos = [...declarados.keys()].filter(
    (nombre) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(nombre)
  );
  assert.deepEqual(
    invalidos.sort(),
    [],
    `Nombres fuera de convención: ${invalidos.join(", ")}`
  );
});

test("los specs no usan clases, ids ni cy.contains como selector principal", () => {
  const specs = archivos(DIR_SPECS, (ruta) => ruta.endsWith(".cy.js"));
  const infracciones = [];

  for (const archivo of specs) {
    const contenido = fs.readFileSync(archivo, "utf8");

    for (const match of contenido.matchAll(/cy\.get\(\s*(["'`])([^"'`]*)\1/g)) {
      const selector = match[2].trim();
      if (selector.startsWith(".") || selector.startsWith("#")) {
        infracciones.push(`${relativa(archivo)}: cy.get("${selector}")`);
      }
    }

    if (/\bcy\.contains\(/.test(contenido)) {
      infracciones.push(`${relativa(archivo)}: cy.contains(...)`);
    }
  }

  assert.deepEqual(infracciones, [], `Selectores prohibidos:\n${infracciones.join("\n")}`);
});
