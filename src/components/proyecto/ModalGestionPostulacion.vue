<template>
  <VaModal
    :model-value="modelValue"
    hide-default-actions
    :no-dismiss="enviando"
    blur
    size="small"
    max-width="800px"
    class="gestion-postulacion-modal"
    @update:model-value="onCambioVisibilidad"
  >
    <template #header>
      <h3 class="va-h5 gestion-postulacion-modal__titulo">{{ titulo }}</h3>
    </template>

    <p class="gestion-postulacion-modal__intro">
      Vas a {{ verbo }} la postulación de
      <strong>{{ postulacion?.nombreArtistico || "este perfil" }}</strong>
      al proyecto <strong>{{ nombreProyecto || "este proyecto" }}</strong>.
    </p>

    <div
      class="gestion-postulacion-modal__resumen"
      :class="{
        'gestion-postulacion-modal__resumen--dos-columnas': esActividad,
      }"
    >
      <section class="gestion-postulacion-modal__bloque">
        <dl class="gestion-postulacion-modal__detalle">
          <div class="gestion-postulacion-modal__fila">
            <dt>Profesión</dt>
            <dd>{{ postulacion?.nombreProfesion || "—" }}</dd>
          </div>

          <div class="gestion-postulacion-modal__fila">
            <dt>Tipo</dt>
            <dd>{{ etiquetaTipoPostulacion(postulacion?.tipo) || "—" }}</dd>
          </div>

          <div class="gestion-postulacion-modal__fila">
            <dt>Requerimiento</dt>
            <dd>{{ postulacion?.descripcionRequerimiento || "Sin descripción" }}</dd>
          </div>

          <div class="gestion-postulacion-modal__fila">
            <dt>Cupo</dt>
            <dd>
              {{ cupo }}
              <span v-if="faltantesTexto" class="gestion-postulacion-modal__nota-cupo">
                · {{ faltantesTexto }}
              </span>
              <span v-if="postulacion?.satisfecho" class="gestion-postulacion-modal__chip">
                Cupo completo
              </span>
            </dd>
          </div>

          <div class="gestion-postulacion-modal__fila">
            <dt>Estado</dt>
            <dd>{{ etiquetaEstadoPostulacion(postulacion?.estado) }}</dd>
          </div>
        </dl>
      </section>

      <section
        v-if="esActividad"
        class="gestion-postulacion-modal__bloque"
      >
        <h4 class="gestion-postulacion-modal__subtitulo">Actividad</h4>

        <p v-if="cargandoActividad" class="gestion-postulacion-modal__nota">
          Cargando el horario de la actividad...
        </p>

        <template v-else>
          <dl class="gestion-postulacion-modal__detalle">
            <div class="gestion-postulacion-modal__fila">
              <dt>Nombre</dt>
              <dd>{{ nombreActividad || "—" }}</dd>
            </div>

            <div v-if="rangoActividad" class="gestion-postulacion-modal__fila">
              <dt>Horario</dt>
              <dd>{{ rangoActividad }}</dd>
            </div>

            <div v-if="duracion !== '—'" class="gestion-postulacion-modal__fila">
              <dt>Duración</dt>
              <dd>{{ duracion }}</dd>
            </div>

            <div v-if="rangoProyectado" class="gestion-postulacion-modal__fila">
              <dt>Origen de fechas</dt>
              <dd>Proyectadas por CPM (no persistidas)</dd>
            </div>
          </dl>

          <div
            v-if="chipsActividad.length"
            class="gestion-postulacion-modal__chips"
          >
            <span
              v-for="chip in chipsActividad"
              :key="chip.tipo"
              class="gestion-postulacion-modal__chip-cpm"
              :title="chip.detalle"
            >
              {{ chip.etiqueta }}
            </span>
          </div>

          <p v-if="errorActividad" class="gestion-postulacion-modal__nota">
            No se pudo cargar el horario de la actividad. Podés continuar con los
            datos del listado. La disponibilidad se revalidará con todos los
            asignados al aceptar.
          </p>
        </template>

        <p
          v-if="esAceptar && esActividad && sinFechaEntrega"
          class="gestion-postulacion-modal__aviso gestion-postulacion-modal__aviso--bloqueo"
        >
          <span class="material-symbols-outlined" aria-hidden="true">event_busy</span>
          El proyecto no tiene fecha de entrega. No se puede aceptar la postulación
          hasta que se defina.
        </p>
      </section>
    </div>

    <DisponibilidadActividad
      v-if="
        esAceptar &&
        esActividad &&
        modelValue &&
        idProyecto &&
        postulacion?.idActividad &&
        postulacion?.idPerfil
      "
      :id-proyecto="idProyecto"
      :id-actividad="postulacion.idActividad"
      :id-perfiles="idPerfilesDisponibilidad"
      :sin-fecha-entrega="sinFechaEntrega"
      :token-refresco="tokenDisponibilidad"
      contexto="aceptacion"
      :titulo="tituloDisponibilidad"
      @actualizado="disponibilidad = $event"
    />

    <AceptacionTerminosPerfil
      v-if="esAceptar && modelValue && postulacion?.idPerfil"
      :key="`tyc-${postulacion.idPerfil}`"
      class="gestion-postulacion-modal__terminos"
      :id-perfil="postulacion.idPerfil"
      :nombre-perfil="postulacion.nombreArtistico || 'el postulante'"
      :model-value="aceptacionTerminos"
      :terminos-vigentes="terminosVigentes"
      :token-refresco="tokenRefrescoTerminos"
      :deshabilitado="enviando"
      @update:model-value="aceptacionTerminos = $event"
      @estado="estadoTerminos = $event"
    />

    <p class="gestion-postulacion-modal__nota">{{ notaEfecto }}</p>

    <p v-if="avisoCupo" class="gestion-postulacion-modal__aviso">
      <span class="material-symbols-outlined" aria-hidden="true">info</span>
      {{ avisoCupo }}
    </p>

    <BaseAlert
      v-if="error"
      :message="error"
      type="error"
      class="gestion-postulacion-modal__alerta"
    />

    <template #footer>
      <div class="gestion-postulacion-modal__acciones">
        <VaButton preset="secondary" :disabled="enviando" @click="cancelar">
          Cancelar
        </VaButton>
        <VaButton
          preset="primary"
          :color="esAceptar ? 'primary' : 'danger'"
          :loading="enviando"
          :disabled="confirmarDeshabilitado"
          :aria-busy="enviando ? 'true' : 'false'"
          data-cy="gestion-postulacion-confirmar"
          @click="confirmar"
        >
          {{ textoConfirmar }}
        </VaButton>
      </div>
    </template>
  </VaModal>
</template>

<script>
import BaseAlert from "../AlertaBase.vue";
import AceptacionTerminosPerfil from "../perfil/AceptacionTerminosPerfil.vue";
import DisponibilidadActividad from "./DisponibilidadActividad.vue";
import {
  formatearDuracionMinutos,
  profesionalesActuales,
} from "../../utils/actividadConstants.js";
import {
  describirCpm,
  esProyectada,
  formatearRangoCpm,
} from "../../utils/cpmConstants.js";
import {
  ACCIONES_GESTION,
  etiquetaEstadoPostulacion,
  etiquetaTipoPostulacion,
  textoCupoCubiertos,
} from "../../utils/postulacionConstants.js";

const ACCION_ACEPTAR = ACCIONES_GESTION.ACEPTAR;
const ACCION_RECHAZAR = ACCIONES_GESTION.RECHAZAR;

/*
 * Confirmación de UC-34. Sirve para aceptar y rechazar, en postulaciones
 * generales y de actividad. La request la hace el contenedor; el modal sólo
 * muestra el resumen, el estado de carga y el error.
 */
export default {
  name: "ModalGestionPostulacion",
  components: {
    BaseAlert,
    AceptacionTerminosPerfil,
    DisponibilidadActividad,
  },
  props: {
    modelValue: {
      type: Boolean,
      default: false,
    },
    idProyecto: {
      type: [Number, String],
      default: null,
    },
    tokenDisponibilidad: {
      type: Number,
      default: 0,
    },
    accion: {
      type: String,
      default: ACCION_ACEPTAR,
    },
    postulacion: {
      type: Object,
      default: null,
    },
    nombreProyecto: {
      type: String,
      default: "",
    },
    /** Detalle de UC-50: sólo para postulaciones de actividad. */
    actividad: {
      type: Object,
      default: null,
    },
    /** El proyecto no tiene fecha de entrega: no se permite aceptar. */
    sinFechaEntrega: {
      type: Boolean,
      default: false,
    },
    cargandoActividad: {
      type: Boolean,
      default: false,
    },
    errorActividad: {
      type: String,
      default: "",
    },
    enviando: {
      type: Boolean,
      default: false,
    },
    error: {
      type: String,
      default: "",
    },
    /** Versión vigente devuelta por un 409 de aceptación. */
    terminosVigentes: {
      type: Object,
      default: null,
    },
    tokenRefrescoTerminos: {
      type: Number,
      default: 0,
    },
  },
  emits: ["update:modelValue", "confirmar"],
  data() {
    return {
      disponibilidad: null,
      aceptacionTerminos: null,
      estadoTerminos: null,
    };
  },
  watch: {
    modelValue(valor) {
      if (valor) {
        this.disponibilidad = null;
        this.aceptacionTerminos = null;
        this.estadoTerminos = null;
      }
    },
    terminosVigentes() {
      this.aceptacionTerminos = null;
      this.estadoTerminos = null;
    },
    tokenRefrescoTerminos() {
      this.aceptacionTerminos = null;
      this.estadoTerminos = null;
    },
  },
  computed: {
    esAceptar() {
      return this.accion !== ACCION_RECHAZAR;
    },
    esActividad() {
      return this.postulacion?.tipo === "ACTIVIDAD";
    },
    verbo() {
      return this.esAceptar ? "aceptar" : "rechazar";
    },
    titulo() {
      return this.esAceptar ? "Aceptar postulación" : "Rechazar postulación";
    },
    cupo() {
      return textoCupoCubiertos(this.postulacion);
    },
    textoConfirmar() {
      if (this.enviando) return this.esAceptar ? "Aceptando…" : "Rechazando…";
      return this.esAceptar ? "Confirmar aceptación" : "Confirmar rechazo";
    },
    nombreActividad() {
      return this.actividad?.nombre || this.postulacion?.nombreActividad || "";
    },
    rangoActividad() {
      if (this.actividad?.fechaHoraInicio) {
        return formatearRangoCpm(
          this.actividad?.fechaHoraInicio,
          this.actividad?.fechaHoraFin
        );
      }
      if (this.actividad?.inicioProyectado) {
        return formatearRangoCpm(
          this.actividad?.inicioProyectado,
          this.actividad?.finProyectado
        );
      }
      return "";
    },
    rangoProyectado() {
      return esProyectada(this.actividad);
    },
    chipsActividad() {
      return describirCpm(this.actividad);
    },
    asignadosActivos() {
      // La disponibilidad sólo se calcula con recursos actuales.
      return profesionalesActuales(this.actividad?.profesionalesAsignados);
    },
    idPerfilesDisponibilidad() {
      const ids = [];
      const agregar = (idPerfil) => {
        if (idPerfil == null) return;
        const id = Number(idPerfil);
        if (Number.isFinite(id) && !ids.includes(id)) ids.push(id);
      };

      agregar(this.postulacion?.idPerfil);
      this.asignadosActivos.forEach((profesional) =>
        agregar(profesional?.idPerfil)
      );
      return ids;
    },
    tituloDisponibilidad() {
      return this.asignadosActivos.length
        ? "Disponibilidad del postulante y asignados"
        : "Disponibilidad del postulante";
    },
    duracion() {
      return formatearDuracionMinutos(this.actividad?.duracionMinutos);
    },
    notaEfecto() {
      if (!this.esAceptar) {
        return "La postulación quedará rechazada. No se elimina: el perfil no podrá volver a postularse a este requerimiento.";
      }
      if (this.esActividad) {
        return "Se creará la asignación a la actividad y, si el postulante no es miembro, también la membresía del proyecto.";
      }
      return "Se creará una membresía activa del proyecto y la postulación pasará a Aceptada.";
    },
    faltantesTexto() {
      if (!this.postulacion || this.postulacion.satisfecho === true) {
        return "";
      }
      const faltantes = Number(this.postulacion.faltantes);
      if (!Number.isFinite(faltantes) || faltantes <= 0) return "";
      return faltantes === 1 ? "falta 1 lugar" : `faltan ${faltantes} lugares`;
    },
    avisoCupo() {
      if (!this.esAceptar) return "";

      const faltantes = Number(this.postulacion?.faltantes);
      if (!Number.isFinite(faltantes) || faltantes <= 0) return "";

      if (faltantes > 1) {
        const restantes = faltantes - 1;
        return `Después de aceptar quedarán ${restantes} ${
          restantes === 1 ? "lugar disponible" : "lugares disponibles"
        }.`;
      }

      const pendientes = Number(this.postulacion?.postulacionesPendientes);
      const otras = Number.isFinite(pendientes)
        ? Math.max(0, pendientes - 1)
        : null;
      const detalle = otras === null
        ? "las demás postulaciones pendientes"
        : otras === 0
          ? "las demás postulaciones pendientes"
          : `las otras ${otras} postulaciones pendientes`;

      return `Al aceptar se completará el cupo, el casting se cerrará y se rechazarán automáticamente ${detalle} y las invitaciones pendientes.`;
    },
    confirmarDeshabilitado() {
      return (
        this.enviando ||
        (this.esAceptar && this.estadoTerminos?.listo !== true) ||
        (this.esAceptar && this.esActividad && this.sinFechaEntrega) ||
        (this.esActividad && this.cargandoActividad) ||
        (this.esAceptar &&
          this.esActividad &&
          this.disponibilidad?.disponible === false)
      );
    },
  },
  methods: {
    etiquetaEstadoPostulacion,
    etiquetaTipoPostulacion,
    onCambioVisibilidad(valor) {
      if (this.enviando && !valor) return;
      this.$emit("update:modelValue", valor);
    },
    cancelar() {
      if (this.enviando) return;
      this.$emit("update:modelValue", false);
    },
    confirmar() {
      if (this.confirmarDeshabilitado) return;
      this.$emit("confirmar", {
        aceptacionTerminos: this.esAceptar
          ? this.aceptacionTerminos
          : null,
      });
    },
  },
};
</script>

<style scoped>
.gestion-postulacion-modal__titulo {
  margin: 0;
}

.gestion-postulacion-modal__intro {
  margin: 0.25rem 0 0.9rem;
  color: var(--color-text);
  font-size: 0.95rem;
  line-height: 1.5;
}

.gestion-postulacion-modal__detalle {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin: 0;
  padding: 0.9rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-surface-muted);
}

.gestion-postulacion-modal__resumen {
  display: grid;
  gap: 0.85rem;
  margin-bottom: 0.85rem;
}

.gestion-postulacion-modal__bloque {
  min-width: 0;
}

@media (min-width: 768px) {
  .gestion-postulacion-modal__resumen--dos-columnas {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
    gap: 1rem;
  }
}

.gestion-postulacion-modal__fila {
  display: grid;
  grid-template-columns: 7.5rem 1fr;
  gap: 0.75rem;
  align-items: baseline;
}

.gestion-postulacion-modal__fila dt {
  color: var(--color-text-muted);
  font-size: 0.76rem;
  font-weight: 600;
}

.gestion-postulacion-modal__fila dd {
  margin: 0;
  color: var(--color-text);
  font-size: 0.88rem;
  line-height: 1.45;
}

.gestion-postulacion-modal__chip {
  display: inline-block;
  margin-left: 0.35rem;
  padding: 0.1rem 0.45rem;
  border: 1px solid var(--color-success-border);
  border-radius: 999px;
  background: var(--color-success-soft);
  color: var(--color-success-text);
  font-size: 0.7rem;
  font-weight: 600;
}

.gestion-postulacion-modal__nota-cupo {
  margin-left: 0.25rem;
  color: var(--color-warning-text);
  font-size: 0.76rem;
  font-weight: 600;
}

.gestion-postulacion-modal__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0.5rem 0 0;
}

.gestion-postulacion-modal__chip-cpm {
  display: inline-block;
  padding: 0.12rem 0.5rem;
  border: 1px solid var(--color-info-border);
  border-radius: 999px;
  background: var(--color-info-soft);
  color: var(--color-info-text);
  font-size: 0.7rem;
  font-weight: 600;
  white-space: nowrap;
}

.gestion-postulacion-modal__subtitulo {
  margin: 0 0 0.5rem;
  color: var(--color-text);
  font-size: 0.9rem;
  font-weight: 700;
}

.gestion-postulacion-modal__nota {
  margin: 0.6rem 0 0;
  color: var(--color-text-muted);
  font-size: 0.8rem;
  line-height: 1.5;
}

.gestion-postulacion-modal__terminos {
  margin-top: 0.85rem;
}

.gestion-postulacion-modal__aviso {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  margin: 0.75rem 0 0;
  padding: 0.6rem 0.7rem;
  border: 1px solid var(--color-warning-border);
  border-radius: 8px;
  background: var(--color-warning-soft);
  color: var(--color-warning-text);
  font-size: 0.8rem;
  line-height: 1.45;
}

.gestion-postulacion-modal__aviso .material-symbols-outlined {
  font-size: 1rem;
}

.gestion-postulacion-modal__alerta {
  margin-top: 0.85rem !important;
}

.gestion-postulacion-modal__acciones {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem;
  width: 100%;
}
</style>
