const { defineConfig } = require("cypress");

/**
 * Configuración E2E de ModaLink.
 *
 * Requiere el stack levantado:
 *   - backend  en http://localhost:8080  (perfil E2E, BD modalink_e2e)
 *   - frontend en http://localhost:5173  (Vite con --strictPort)
 *
 * Usar siempre `localhost`, nunca `127.0.0.1`: las cookies del backend son
 * por host y no se comparten entre ambos nombres.
 *
 * `adminEmail` / `adminPassword` se toman de las mismas variables que usa el
 * backend (`ADMIN_EMAIL` / `ADMIN_PASSWORD`) para que el admin sembrado por
 * `AdminSeeder` coincida con el que usa el spec de login.
 *
 * El archivo es `.cjs` porque el proyecto declara `"type": "module"`; con
 * extensión `.js` Node lo trataría como ESM y `require` no existiría.
 */
module.exports = defineConfig({
  e2e: {
    baseUrl: "http://localhost:5173",
    specPattern: "cypress/e2e/**/*.cy.js",
    supportFile: "cypress/support/e2e.js",
    video: false,
    screenshotOnRunFailure: true,
    viewportWidth: 1440,
    viewportHeight: 900,
    expose: {
      apiUrl: process.env.API_URL || "http://localhost:8080",
      adminEmail: process.env.ADMIN_EMAIL || "admin@modalink.com",
    },
    env: {
      adminPassword: process.env.ADMIN_PASSWORD || "admin123",
    },
  },
});
