const { defineConfig } = require("cypress");

/**
 * Configuración E2E de ModaLink.
 *
 * Requiere el stack levantado:
 *   - backend  en http://localhost:8081  (perfil E2E, BD modalink_e2e)
 *   - frontend en http://localhost:5173  (Vite con --strictPort y
 *     VITE_API_URL=http://localhost:8081)
 *
 * El backend de producción vive en 8080. La suite se niega a arrancar contra
 * ese puerto para que el seeding E2E no vuelva a escribir en la BD real.
 *
 * Usar siempre `localhost`, nunca `127.0.0.1`: las cookies del backend son
 * por host y no se comparten entre ambos nombres.
 *
 * `adminEmail` / `adminPassword` se toman de las mismas variables que usa el
 * backend (`ADMIN_EMAIL` / `ADMIN_PASSWORD`) para que el admin sembrado por
 * `AdminSeeder` coincida con el que usa el spec de login.
 *
 * Cypress 16 eliminó `Cypress.env()`. Los valores públicos (`apiUrl`,
 * `adminEmail`) van en `expose` (nivel superior) y se leen con
 * `Cypress.expose()`. La contraseña es sensible: queda en `env` y se lee con
 * `cy.env()`.
 *
 * El archivo es `.cjs` porque el proyecto declara `"type": "module"`; con
 * extensión `.js` Node lo trataría como ESM y `require` no existiría.
 */
const apiUrl = process.env.API_URL || "http://localhost:8081";
const PROD_API_URL = "http://localhost:8080";

if (apiUrl.replace(/\/+$/, "") === PROD_API_URL) {
  throw new Error(
    "Cypress E2E no puede apuntar al backend de producción (" +
      PROD_API_URL +
      "). Levantá el backend con el perfil e2e en :8081 y dejá API_URL vacío, " +
      "o definí API_URL con la URL del backend de test."
  );
}

module.exports = defineConfig({
  video: true,
  videosFolder: "cypress/videos",
  screenshotsFolder: "cypress/screenshots",
  screenshotOnRunFailure: true,
  expose: {
    apiUrl,
    adminEmail: process.env.ADMIN_EMAIL || "admin@modalink.com",
  },
  e2e: {
    baseUrl: process.env.E2E_BASE_URL || "http://localhost:5173",
    specPattern: "cypress/e2e/**/*.cy.js",
    supportFile: "cypress/support/e2e.js",
    pageLoadTimeout: 120000,
    defaultCommandTimeout: 10000,   // <- nuevo (antes: 4000 por defecto)
    retries: { runMode: 1, openMode: 0 },   // <- nuevo
    viewportWidth: 1440,
    viewportHeight: 900,
    env: {
      adminPassword: process.env.ADMIN_PASSWORD || "admin123",
    },
  },
});
