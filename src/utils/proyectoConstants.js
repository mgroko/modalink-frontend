export const PRIVACIDADES = {
  PUBLICO: "PUBLICO",
  PRIVADO: "PRIVADO",
};

export const ETIQUETAS_PRIVACIDAD = {
  PUBLICO: "Público",
  PRIVADO: "Privado",
};

export const TIPOS_DATO_CARACTERISTICA = {
  NUMERICO: "NUMERICO",
  ENUMERADO: "ENUMERADO",
  TEXTO: "TEXTO",
};

export const ESTADOS_PROYECTO = {
  BORRADOR: "Borrador",
  PUBLICADO: "Publicado",
  CONFIRMADO: "Confirmado",
  FINALIZADO: "Finalizado",
  CANCELADO: "Cancelado",
};

export const ETIQUETAS_ESTADO_PROYECTO = Object.values(ESTADOS_PROYECTO);

/*
 * Opciones para el select de filtro de estado. `value` va en MAYÚSCULAS porque
 * es lo que exige el query param (`?estado=PUBLICADO`), mientras que `text`
 * usa la forma legible que devuelve el sistema (`"Publicado"`).
 */
export const OPCIONES_ESTADO_FILTRO = Object.entries(ESTADOS_PROYECTO).map(
  ([value, text]) => ({ text, value })
);

export const ROLES_PROYECTO = {
  DIRECTOR: "DIRECTOR",
  MIEMBRO: "MIEMBRO",
};

export const ETIQUETAS_ROL_PROYECTO = {
  DIRECTOR: "Director",
  MIEMBRO: "Miembro",
};

/*
 * Chip del rol del perfil activo en la tarjeta (mockup ProyectoInicio.png).
 * Claves = valor exacto de `rolUsuario` en la respuesta.
 */
export const COLORES_ROL_PROYECTO = {
  [ROLES_PROYECTO.DIRECTOR]: { fondo: "#EEF2FF", texto: "#3730A3", borde: "#C7D2FE" },
  [ROLES_PROYECTO.MIEMBRO]: { fondo: "#F3F4F6", texto: "#485563", borde: "#D1D5DB" },
};

const COLORES_ROL_POR_DEFECTO = COLORES_ROL_PROYECTO[ROLES_PROYECTO.MIEMBRO];

/**
 * Colores del chip de rol (case-insensitive). Rol desconocido → Miembro.
 * @param {string} rol valor de `proyecto.rolUsuario`
 * @returns {{fondo: string, texto: string, borde: string}}
 */
export function coloresRolProyecto(rol) {
  if (!rol) return COLORES_ROL_POR_DEFECTO;
  const clave = Object.keys(COLORES_ROL_PROYECTO).find(
    (k) => k.toLowerCase() === String(rol).toLowerCase()
  );
  return clave ? COLORES_ROL_PROYECTO[clave] : COLORES_ROL_POR_DEFECTO;
}

/**
 * Etiqueta del rol ("DIRECTOR" → "Director").
 * @param {string} rol valor de `proyecto.rolUsuario`
 * @returns {string}
 */
export function etiquetaRolProyecto(rol) {
  if (!rol) return "";
  const clave = Object.keys(ETIQUETAS_ROL_PROYECTO).find(
    (k) => k.toLowerCase() === String(rol).toLowerCase()
  );
  return clave ? ETIQUETAS_ROL_PROYECTO[clave] : String(rol);
}

/*
 * Paleta de estados (docs/pantallas/Pantallas - Modulo Proyecto/Estados proyecto.png).
 * `fondo`/`texto`/`borde` van juntos: el chip se pinta con los tres.
 * Claves = valor exacto que devuelve el sistema en `proyecto.estado`.
 */
export const COLORES_ESTADO_PROYECTO = {
  [ESTADOS_PROYECTO.BORRADOR]: { fondo: "#F3F4F6", texto: "#485563", borde: "#D1D5DB" },
  [ESTADOS_PROYECTO.PUBLICADO]: { fondo: "#DBEAFE", texto: "#1E40AF", borde: "#93C5FD" },
  [ESTADOS_PROYECTO.CONFIRMADO]: { fondo: "#DCFCE7", texto: "#166534", borde: "#86EFAC" },
  [ESTADOS_PROYECTO.FINALIZADO]: { fondo: "#EDE9FE", texto: "#5B21B6", borde: "#C4B5FD" },
  [ESTADOS_PROYECTO.CANCELADO]: { fondo: "#FEE2E2", texto: "#991B1B", borde: "#FCA5A5" },
};

const COLORES_ESTADO_POR_DEFECTO = COLORES_ESTADO_PROYECTO[ESTADOS_PROYECTO.BORRADOR];

/**
 * Colores del chip para un estado (case-insensitive).
 * Estado desconocido → colores de Borrador, para no romper la UI.
 * @param {string} estado valor de `proyecto.estado`
 * @returns {{fondo: string, texto: string, borde: string}}
 */
export function coloresEstadoProyecto(estado) {
  if (!estado) return COLORES_ESTADO_POR_DEFECTO;
  const clave = Object.keys(COLORES_ESTADO_PROYECTO).find(
    (k) => k.toLowerCase() === String(estado).toLowerCase()
  );
  return clave ? COLORES_ESTADO_PROYECTO[clave] : COLORES_ESTADO_POR_DEFECTO;
}

/** Normaliza el estado del sistema a la forma canónica ("publicado" → "Publicado"). */
export function normalizarEstadoProyecto(estado) {
  if (!estado) return ESTADOS_PROYECTO.BORRADOR;
  const clave = Object.keys(COLORES_ESTADO_PROYECTO).find(
    (k) => k.toLowerCase() === String(estado).toLowerCase()
  );
  return clave || String(estado);
}

/*
 * Orden de los proyectos en la pantalla de inicio, por prioridad de acción:
 * lo que se está ejecutando primero y el historial al final. Cualquier estado
 * desconocido queda al final.
 */
export const ORDEN_ESTADOS_INICIO = {
  [ESTADOS_PROYECTO.CONFIRMADO]: 0,
  [ESTADOS_PROYECTO.PUBLICADO]: 1,
  [ESTADOS_PROYECTO.BORRADOR]: 2,
  [ESTADOS_PROYECTO.FINALIZADO]: 3,
  [ESTADOS_PROYECTO.CANCELADO]: 4,
};

const PRIORIDAD_ESTADO_DESCONOCIDO = 5;

/**
 * Convierte una fecha del backend ("YYYY-MM-DD" o ISO local) a timestamp.
 * Devuelve null si no hay fecha o no se puede interpretar.
 * @param {string|null|undefined} fecha
 * @returns {number|null}
 */
function timestampProyecto(fecha) {
  if (!fecha) return null;
  const valor = Date.parse(fecha);
  return Number.isFinite(valor) ? valor : null;
}

/**
 * Fecha de última modificación del proyecto. El contrato de
 * `GET /proyectos/propios` todavía no la expone: se admiten los nombres
 * habituales para que el orden empiece a funcionar en cuanto el backend la
 * envíe.
 * @param {object} proyecto
 * @returns {string|null}
 */
function fechaModificacionProyecto(proyecto) {
  return (
    proyecto?.fechaModificacion ??
    proyecto?.fechaActualizacion ??
    proyecto?.fechaUltimaModificacion ??
    null
  );
}

/**
 * Compara dos fechas dejando siempre las nulas al final del grupo.
 * @param {string|null|undefined} fechaA
 * @param {string|null|undefined} fechaB
 * @param {boolean} descendente
 * @returns {number}
 */
function compararFechaConNulosAlFinal(fechaA, fechaB, descendente) {
  const a = timestampProyecto(fechaA);
  const b = timestampProyecto(fechaB);
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return descendente ? b - a : a - b;
}

/**
 * Desempate alfabético por nombre: insensible a mayúsculas y con orden
 * numérico ("Proyecto 2" antes que "Proyecto 10").
 * @param {object} a
 * @param {object} b
 * @returns {number}
 */
function compararNombreProyecto(a, b) {
  return String(a?.nombre || "").localeCompare(
    String(b?.nombre || ""),
    "es",
    { numeric: true, sensitivity: "base" }
  );
}

/**
 * Ordena una copia de los proyectos del inicio sin mutar el array original.
 *
 * Reglas:
 * 1. Estado: Confirmado, Publicado, Borrador, Finalizado, Cancelado.
 * 2. Dentro del estado:
 *    - Confirmado/Publicado: fechaInicio ascendente (lo más próximo primero).
 *    - Borrador: última modificación descendente. Si el backend no la envía,
 *      cae al desempate alfabético.
 *    - Finalizado/Cancelado: fechaInicio descendente (lo más reciente primero).
 * 3. Desempate: nombre alfabético ascendente e idProyecto para ser estable.
 *
 * @param {object[]} proyectos
 * @returns {object[]}
 */
export function ordenarProyectosInicio(proyectos = []) {
  return [...proyectos].sort((a, b) => {
    const estadoA = normalizarEstadoProyecto(a?.estado);
    const estadoB = normalizarEstadoProyecto(b?.estado);

    const prioridadA =
      ORDEN_ESTADOS_INICIO[estadoA] ?? PRIORIDAD_ESTADO_DESCONOCIDO;
    const prioridadB =
      ORDEN_ESTADOS_INICIO[estadoB] ?? PRIORIDAD_ESTADO_DESCONOCIDO;
    if (prioridadA !== prioridadB) return prioridadA - prioridadB;

    if (estadoA === ESTADOS_PROYECTO.BORRADOR) {
      const porModificacion = compararFechaConNulosAlFinal(
        fechaModificacionProyecto(a),
        fechaModificacionProyecto(b),
        true
      );
      if (porModificacion !== 0) return porModificacion;
    } else {
      const descendente =
        estadoA === ESTADOS_PROYECTO.FINALIZADO ||
        estadoA === ESTADOS_PROYECTO.CANCELADO;
      const porFecha = compararFechaConNulosAlFinal(
        a?.fechaInicio,
        b?.fechaInicio,
        descendente
      );
      if (porFecha !== 0) return porFecha;
    }

    const porNombre = compararNombreProyecto(a, b);
    if (porNombre !== 0) return porNombre;

    return Number(a?.idProyecto ?? 0) - Number(b?.idProyecto ?? 0);
  });
}

export const LIMITES_PROYECTO = {
  NOMBRE: 50,
  DESCRIPCION: 200,
  OBJETIVO_NOMBRE: 100,
  OBJETIVO_DESCRIPCION: 300,
  REQUERIMIENTO_DESCRIPCION: 200,
  MOODBOARD_DESCRIPCION: 200,
};

/*
 * Imágenes del moodboard (ficha UC-24 §7.2): espejo cliente de los límites
 * del sistema para rechazar en el dropzone lo que la subida rechazaría
 * en Finalizar. `MAX_BYTES_PETICION` limita la petición completa (§7.4).
 */
export const MOODBOARD_IMAGENES = {
  MAX_IMAGENES: 10,
  MAX_BYTES: 10 * 1024 * 1024,
  MAX_BYTES_PETICION: 110 * 1024 * 1024,
  MAX_LADO_PX: 8000,
  MAX_MEGAPIXELES: 24,
  FORMATOS: ["image/jpeg", "image/jpg", "image/png", "image/webp"],
  EXTENSIONES: ["jpg", "jpeg", "png", "webp"],
};

export function esNumerico(tipoDato) {
  return String(tipoDato || "").toUpperCase() === TIPOS_DATO_CARACTERISTICA.NUMERICO;
}

export function esEnumerado(tipoDato) {
  return String(tipoDato || "").toUpperCase() === TIPOS_DATO_CARACTERISTICA.ENUMERADO;
}
