<template>
  <div class="notificaciones-view">
    <header class="notificaciones-view__header">
      <div>
        <h2 class="notificaciones-view__title">{{ titulo }}</h2>
        <p class="notificaciones-view__subtitle">{{ subtitulo }}</p>
      </div>

      <div class="notificaciones-view__actions">
        <select
          v-if="!modoPerfil && !modoAdmin"
          v-model="filtroPerfil"
          class="notificaciones-view__select"
          @change="cargar"
        >
          <option :value="null">Todos los perfiles</option>
          <option
            v-for="perfil in perfiles"
            :key="perfil.idPerfil"
            :value="perfil.idPerfil"
          >
            {{ perfil.nombreArtistico }}
          </option>
        </select>

        <VaButton
          color="primary"
          size="small"
          data-cy="notificaciones-marcar-todas"
          :disabled="marcandoTodas || !hayNoLeidas"
          @click="marcarTodas"
        >
          Marcar todas como leídas
        </VaButton>
      </div>
    </header>

    <BaseAlert v-if="error" :message="error" type="error" />

    <div v-if="cargando" class="notificaciones-view__estado">
      <span class="material-symbols-outlined">hourglass_empty</span>
      Cargando notificaciones...
    </div>

    <div v-else-if="!notificaciones.length" class="notificaciones-view__estado" data-cy="notificaciones-vacio">
      <span class="material-symbols-outlined">notifications_off</span>
      No tenés notificaciones{{ modoPerfil ? " en este perfil" : "" }}.
    </div>

    <ul v-else class="notificaciones-view__lista" data-cy="notificaciones-lista">
      <li
        v-for="notificacion in notificaciones"
        :key="notificacion.idNotificacion"
        class="notificacion-card"
        data-cy="notificacion-card"
        :data-cy-id="notificacion.idNotificacion"
        :class="{ 'notificacion-card--no-leida': !notificacion.leida }"
      >
        <span class="notificacion-card__icono material-symbols-outlined">
          {{ iconoPorTipo(notificacion.tipo) }}
        </span>

        <div class="notificacion-card__contenido">
          <div class="notificacion-card__cabecera">
            <span class="notificacion-card__tipo">{{ tituloNotificacion(notificacion) }}</span>
            <span class="notificacion-card__fecha">{{ formatearFecha(notificacion.fechaGenerada) }}</span>
          </div>
          <p class="notificacion-card__mensaje">{{ notificacion.mensaje }}</p>

          <a
            v-if="notificacion.destino"
            :href="hrefDestino(notificacion)"
            class="notificacion-card__enlace"
            :class="{
              'notificacion-card__enlace--cargando': activandoNotificacion,
            }"
            :aria-disabled="activandoNotificacion ? 'true' : 'false'"
            @click.prevent="navegarA(notificacion)"
          >
            {{ notificacion.destino.etiqueta }}
            <span class="material-symbols-outlined" aria-hidden="true">
              arrow_forward
            </span>
          </a>

          <span
            v-if="!modoPerfil && notificacion.idPerfilContexto != null"
            class="notificacion-card__perfil"
          >
            {{ nombrePerfil(notificacion.idPerfilContexto) }}
          </span>
        </div>

        <button
          v-if="!notificacion.leida"
          class="notificacion-card__marcar"
          data-cy="notificacion-marcar"
          :disabled="marcandoId === notificacion.idNotificacion"
          @click="marcarLeida(notificacion)"
        >
          Marcar leída
        </button>
      </li>
    </ul>
  </div>
</template>

<script>
import BaseAlert from "../../components/AlertaBase.vue";
import perfilService from "../../services/perfilService";
import notificacionService from "../../services/notificacionService";
import { idPerfilActivo } from "../../services/authState";
import {
  cargarResumenPerfil,
  cargarResumenUsuario,
} from "../../services/notificacionState";
import {
  destinoNotificacion,
  etiquetaTipoNotificacion,
  iconoNotificacion,
} from "../../utils/notificacionConstants.js";
import {
  hrefNotificacion,
  navegarANotificacion,
} from "../../utils/notificacionNavegacion.js";
import { formatearFechaNotificacion } from "../../utils/fechas.js";

export default {
  name: "NotificacionesView",
  components: {
    BaseAlert,
  },
  data() {
    return {
      notificaciones: [],
      perfiles: [],
      filtroPerfil: null,
      cargando: false,
      error: null,
      marcandoTodas: false,
      marcandoId: null,
      activandoNotificacion: false,
    };
  },
  computed: {
    modoPerfil() {
      return this.$route.meta.soloPerfilActivo === true;
    },
    modoAdmin() {
      return this.$route.meta.requiereAdmin === true;
    },
    idPerfilContexto() {
      if (this.modoAdmin) return null;
      return this.modoPerfil ? idPerfilActivo() : this.filtroPerfil;
    },
    idPerfilActivoActual() {
      return idPerfilActivo();
    },
    titulo() {
      return this.modoPerfil ? "Notificaciones del perfil" : "Notificaciones";
    },
    subtitulo() {
      if (this.modoAdmin) {
        return "Reportes de perfil y actividad del sistema.";
      }
      return this.modoPerfil
        ? "Actividad reciente del perfil activo."
        : "Todas las notificaciones de tu cuenta. Podés filtrar por perfil.";
    },
    hayNoLeidas() {
      return this.notificaciones.some((notificacion) => !notificacion.leida);
    },
  },
  watch: {
    "$route.name"() {
      this.cargar();
      this.cargarResumen();
    },
    idPerfilActivoActual() {
      // En la bandeja del perfil, el contexto cambia con el perfil activo.
      if (this.modoPerfil) {
        this.cargar();
        this.cargarResumen();
      }
    },
  },
  mounted() {
    this.cargarPerfiles();
    this.cargar();
    this.cargarResumen();
  },
  methods: {
    async cargarPerfiles() {
      if (this.modoAdmin) {
        this.perfiles = [];
        return;
      }
      try {
        const response = await perfilService.listarMisPerfiles();
        this.perfiles = response?.data || [];
      } catch {
        this.perfiles = [];
      }
    },
    async cargar() {
      this.cargando = true;
      this.error = null;

      try {
        const idPerfilContexto = this.idPerfilContexto;

        if (this.modoPerfil && idPerfilContexto == null) {
          this.notificaciones = [];
          this.error =
            "No hay un perfil activo para mostrar las notificaciones.";
          return;
        }

        const response = await notificacionService.listar({
          idPerfilContexto,
          page: 0,
          size: 100,
        });
        this.notificaciones = (response?.data?.contenido || []).map(
          (notificacion) => ({
            ...notificacion,
            destino: destinoNotificacion(notificacion),
          })
        );
      } catch (error) {
        this.notificaciones = [];
        this.error = error?.response?.data?.message || "No se pudieron cargar las notificaciones.";
      } finally {
        this.cargando = false;
      }
    },
    async cargarResumen() {
      try {
        if (this.modoPerfil) {
          await cargarResumenPerfil(this.idPerfilContexto);
        } else {
          await cargarResumenUsuario();
        }
      } catch {
        // El resumen no debe bloquear el listado de notificaciones.
      }
    },
    async marcarLeida(notificacion) {
      if (notificacion.leida || this.marcandoId != null) return;

      this.marcandoId = notificacion.idNotificacion;
      try {
        const response = await notificacionService.marcarLeida(notificacion.idNotificacion);
        notificacion.leida = true;
        notificacion.fechaLeida = response?.data?.fechaLeida || new Date().toISOString();
        await this.cargarResumen();
      } catch (error) {
        this.error = error?.response?.data?.message || "No se pudo marcar la notificación.";
      } finally {
        this.marcandoId = null;
      }
    },
    hrefDestino(notificacion) {
      return hrefNotificacion(notificacion, this.$router) || "#";
    },
    /**
     * La ruta del proyecto exige perfil activo. La utilidad compartida activa
     * el perfil de contexto de la notificación antes de navegar; si no, el
     * guard del router redirige a dashboard-usuario.
     */
    async navegarA(notificacion) {
      if (!notificacion?.destino || this.activandoNotificacion) return;

      this.activandoNotificacion = true;
      this.error = "";

      const resultado = await navegarANotificacion(
        notificacion,
        this.$router,
        { modoAdmin: this.modoAdmin }
      );

      this.activandoNotificacion = false;

      if (!resultado.ok) {
        if (resultado.error) this.error = resultado.error;
        return;
      }

      this.marcarLeidaAlNavegar(notificacion);
    },
    marcarLeidaAlNavegar(notificacion) {
      if (!notificacion.leida) {
        // No bloquear la navegación: si el PATCH falla, se navega igual.
        void this.marcarLeida(notificacion);
      }
    },
    async marcarTodas() {
      if (this.marcandoTodas) return;

      this.marcandoTodas = true;
      this.error = null;
      try {
        await notificacionService.marcarTodas(this.idPerfilContexto);
        const ahora = new Date().toISOString();
        this.notificaciones.forEach((notificacion) => {
          notificacion.leida = true;
          notificacion.fechaLeida = notificacion.fechaLeida || ahora;
        });
        await this.cargarResumen();
      } catch (error) {
        this.error = error?.response?.data?.message || "No se pudieron marcar las notificaciones.";
      } finally {
        this.marcandoTodas = false;
      }
    },
    tituloNotificacion(notificacion) {
      return notificacion?.titulo || etiquetaTipoNotificacion(notificacion?.tipo);
    },
    etiquetaTipo(tipo) {
      return etiquetaTipoNotificacion(tipo);
    },
    iconoPorTipo(tipo) {
      return iconoNotificacion(tipo);
    },
    nombrePerfil(idPerfil) {
      return this.perfiles.find((perfil) => perfil.idPerfil === idPerfil)?.nombreArtistico || "Perfil";
    },
    formatearFecha(fecha) {
      return formatearFechaNotificacion(fecha);
    },
  },
};
</script>

<style scoped>
.notificaciones-view {
  width: 100%;
  max-width: 900px;
  margin: 0 auto;
}

.notificaciones-view__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.notificaciones-view__title {
  margin: 0;
  color: var(--color-text);
  font-size: 1.45rem;
  font-weight: 700;
}

.notificaciones-view__subtitle {
  margin: 0.25rem 0 0;
  color: var(--color-text-muted);
  font-size: 0.85rem;
}

/* El panel de administración comparte el encabezado grande del resto de sus páginas. */
.admin-layout .notificaciones-view__title {
  margin: 0;
  color: var(--color-primary);
  font-size: 2.25rem;
  font-weight: 800;
}

.notificaciones-view__actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.notificaciones-view__actions :deep(.va-button) {
  opacity: 0.8;
}

.notificaciones-view__select {
  min-width: 180px;
  padding: 0.45rem 0.6rem;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-surface);
  color: var(--color-text);
}

.notificaciones-view__estado {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 2rem 1rem;
  color: var(--color-text-muted);
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: 8px;
}

.notificaciones-view__lista {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.notificacion-card {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.9rem 1rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
}

.notificacion-card--no-leida {
  border-left: 3px solid var(--color-primary);
  background: var(--color-info-soft);
}

.notificacion-card__icono {
  color: var(--color-secondary);
  font-size: 1.3rem;
  margin-top: 0.1rem;
}

.notificacion-card__contenido {
  flex: 1;
  min-width: 0;
}

.notificacion-card__cabecera {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

.notificacion-card__tipo {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--color-primary);
}

.notificacion-card__fecha {
  font-size: 0.72rem;
  color: var(--color-text-muted);
  white-space: nowrap;
}

.notificacion-card__mensaje {
  margin: 0.3rem 0 0;
  font-size: 0.88rem;
  line-height: 1.4;
}

.notificacion-card__enlace {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  margin-top: 0.35rem;
  color: var(--color-primary);
  font-size: 0.78rem;
  font-weight: 600;
  text-decoration: none;
}

.notificacion-card__enlace:hover {
  text-decoration: underline;
}

.notificacion-card__enlace--cargando {
  cursor: wait;
  opacity: 0.6;
  pointer-events: none;
}

.notificacion-card__enlace .material-symbols-outlined {
  font-size: 0.95rem;
}

.notificacion-card__perfil {
  display: inline-block;
  margin-top: 0.35rem;
  font-size: 0.72rem;
  color: var(--color-text-muted);
}

.notificacion-card__marcar {
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font-size: 0.75rem;
  cursor: pointer;
  white-space: nowrap;
  padding: 0.2rem 0;
}

.notificacion-card__marcar:disabled {
  opacity: 0.5;
  cursor: default;
}

@media (max-width: 720px) {
  .notificaciones-view__header {
    flex-direction: column;
  }

  .notificacion-card__cabecera {
    flex-direction: column;
    gap: 0.15rem;
  }
}

@media (max-width: 520px) {
  .notificaciones-view__actions {
    width: 100%;
  }

  .notificaciones-view__select {
    width: 100%;
    min-width: 0;
  }

  .notificaciones-view__actions :deep(.va-button) {
    width: 100%;
  }

  .notificacion-card {
    flex-wrap: wrap;
    gap: 0.5rem 0.65rem;
  }

  .notificacion-card__contenido {
    flex: 1 1 calc(100% - 2.2rem);
  }

  .notificacion-card__marcar {
    margin-left: 2rem;
  }
}
</style>
