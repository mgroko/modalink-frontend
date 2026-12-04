import axios from "axios";
import { state, limpiarSesion } from "./authState";

function getCookieValue(name) {
  const cookie = document.cookie
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${name}=`));

  return cookie ? decodeURIComponent(cookie.split("=").slice(1).join("=")) : null;
}

// Borra una cookie legible del host actual. Se usa para forzar que el backend
// emita un XSRF-TOKEN nuevo cuando el vigente quedó desalineado.
function borrarCookie(name) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; Max-Age=0; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

function isMutatingMethod(method) {
  return ["post", "put", "patch", "delete"].includes((method || "").toLowerCase());
}

function esRutaAuth(url = "") {
  return url.startsWith("/auth");
}

// En desarrollo normal apunta al backend local (8080). Para E2E se levanta el
// frontend con VITE_API_URL=http://localhost:8081 (backend con BD modalink_e2e).
export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

const http = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

http.interceptors.request.use((config) => {
  if (isMutatingMethod(config.method)) {
    const csrfToken = getCookieValue("XSRF-TOKEN");

    if (csrfToken) {
      config.headers["X-XSRF-TOKEN"] = csrfToken;
    }
  }

  return config;
});

// Verificación autoritativa de la sesión: el estado local puede quedar desactualizado.
async function sesionActiva() {
  if (!state.usuario) return false;
  try {
    const response = await http.get("/auth/me");
    return !!response?.data;
  } catch {
    return false;
  }
}

async function redirigirALogin() {
  try {
    const { default: router } = await import("../router");
    const actual = router.currentRoute.value;
    if (actual?.name !== "login") {
      router.push({ name: "login", query: { redirect: actual.fullPath } });
    }
  } catch {
    // Si el router no está disponible, no se redirige.
  }
}

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    const status = response?.status;
    const url = config?.url || "";
    const esAuth = esRutaAuth(url);

    const mensaje403 = String(response?.data?.message || "");
    const codigo403 = response?.data?.codigo;
    // Distinguir permiso de CSRF usando el mensaje/código del backend.
    const parecePermiso403 =
      codigo403 === "ACCESO_DENEGADO" ||
      /permiso|no ten[eé]s|acceso denegado|prohibido|no (?:sos|eres) miembro|director activo|membres[ií]a/i.test(
        mensaje403
      );

    // 403 en métodos mutantes: puede ser un token CSRF ausente o vencido.
    // Se evalúa antes del atajo de /auth para que el login/logout y el resto
    // de las rutas de autenticación también puedan recuperarse.
    //
    // Un reintento con el mismo token no sirve: si la cookie existe pero no
    // coincide con lo que espera el backend (por ejemplo, dos pestañas o dos
    // orígenes que escribieron valores distintos), el segundo intento vuelve a
    // fallar. Por eso se borra la cookie legible y se pide /auth/me: al no
    // viajar token, el backend genera uno nuevo que llega en Set-Cookie y queda
    // aplicado en el navegador antes del reintento.
    if (
      status === 403 &&
      codigo403 !== "CUENTA_PENDIENTE_BAJA" &&
      !parecePermiso403 &&
      isMutatingMethod(config.method) &&
      !config._csrfRetried
    ) {
      config._csrfRetried = true;

      borrarCookie("XSRF-TOKEN");

      try {
        await http.get("/auth/me");
      } catch {
        // Sin sesión o sin red: se sigue con el tratamiento normal.
      }

      const freshToken = getCookieValue("XSRF-TOKEN");

      if (freshToken) {
        config.headers = config.headers || {};
        config.headers["X-XSRF-TOKEN"] = freshToken;
        return http(config);
      }
    }

    // Las rutas de autenticación no deben disparar la redirección global de
    // sesión expirada: cada vista maneja su error.
    if (esAuth) {
      return Promise.reject(error);
    }

    // 401: sesión ausente o vencida. Se limpia el estado local y se redirige
    // a login (la cuenta PENDIENTE_BAJA llega como 403 con código).
    if (status === 401) {
      error._esSesionExpirada = true;
      limpiarSesion();
      await redirigirALogin();
      return Promise.reject(error);
    }

    // 403 de cuenta pendiente de baja: no es un problema de CSRF ni de
    // permisos del proyecto, así que no se reintenta ni se redirige.
    if (status === 403 && codigo403 === "CUENTA_PENDIENTE_BAJA") {
      error._esCuentaNoActiva = true;
      return Promise.reject(error);
    }

    // 403: sin sesión (o con sesión pero sin permiso / con CSRF inválido).
    if (status === 403) {
      const haySesion = await sesionActiva();

      if (!haySesion) {
        error._esSesionExpirada = true;
        limpiarSesion();
        await redirigirALogin();
        return Promise.reject(error);
      }

      // Ante la duda, un 403 mutante sigue tratándose como CSRF para no
      // romper el reintento de token.
      error._esCsrf = !parecePermiso403 && isMutatingMethod(config.method);
      error._esPermiso = parecePermiso403 || !isMutatingMethod(config.method);
    }

    return Promise.reject(error);
  }
);

export default http;
