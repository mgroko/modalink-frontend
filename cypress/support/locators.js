/**
 * Convención de selectores E2E (ver cypress/README.md).
 *
 * Regla: `data-cy` es el selector primario. No se usan clases de Vuestic ni
 * de Tailwind, porque cambian con cualquier rediseño.
 *
 * Excepción importante: `VaInput` y `VaTextarea` renderizan un `<input>` /
 * `<textarea>` interno, por eso se resuelven con el sufijo ` input` /
 * ` textarea` y no se puede hacer `.type()` sobre `[data-cy]` directo.
 *
 * `VaSelect` es distinto: en Vuestic 1.10 no renderiza un `<input>`, sino un
 * `div role="combobox"`. El `data-cy` queda en ese div clickeable, así que se
 * usa `cy.el()` y las opciones se eligen con `cy.opcion()`.
 */

/** Selector de un elemento cualquiera (botón, div, tarjeta, etc.). */
export const sel = (name) => `[data-cy="${name}"]`;

/** Selector del `<input>` real dentro de un campo Vuestic. */
export const selCampo = (name) => `${sel(name)} input`;

/** Selector del `<textarea>` real dentro de un `VaTextarea`. */
export const selArea = (name) => `${sel(name)} textarea`;

/**
 * Excepción: los toasts de Vuestic se crean con `useToast().init()` y no
 * aceptan atributos. Se localizan por rol (por defecto `alertdialog`) y se
 * distinguen por su texto.
 */
export const selToast = () => '[role="alertdialog"], [role="alert"]';

/**
 * Excepción: las opciones de `VaSelect` se teleportan a `body` y solo
 * exponen `role="option"`.
 */
export const selOpcion = () => '[role="option"]';
