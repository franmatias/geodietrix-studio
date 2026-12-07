<script setup lang="ts">
import { ref } from 'vue'
import type { Exercise } from '../domain/exercise'
import { exerciseShareLinks } from '../domain/exercise-sharing'
import { qrModules, qrPath } from '../domain/qr-code'

const props = defineProps<{ exercise: Exercise; step: number }>()
const links = ref<{ link: string; iframe: string }>()
const qr = ref<{ path: string; size: number }>()
const status = ref('')
const busy = ref(false)
async function prepare() {
  busy.value = true
  status.value = ''
  links.value = undefined
  qr.value = undefined
  try {
    links.value = await exerciseShareLinks(props.exercise, props.step, location.href)
    const modules = qrModules(links.value.link)
    if (modules) qr.value = { path: qrPath(modules), size: modules.length + 8 }
  } catch (error) { status.value = error instanceof Error ? error.message : 'No se pudo preparar el enlace.' }
  finally { busy.value = false }
}
async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    status.value = 'Copiado al portapapeles.'
  } catch { status.value = 'Selecciona el texto del campo para copiarlo.' }
}
</script>

<template>
  <details class="exercise-sharing">
    <summary>Compartir</summary>
    <p v-if="exercise.id.startsWith('local-')">El enlace incluye el contenido completo del ejercicio local.</p>
    <button class="studio-button" type="button" :disabled="busy" @click="prepare">Preparar enlace del paso actual</button>
    <template v-if="links">
      <label>Enlace al ejercicio <input :value="links.link" readonly /></label>
      <button class="studio-button" type="button" @click="copy(links.link)">Copiar enlace</button>
      <label>Incrustar en una página <textarea :value="links.iframe" readonly rows="3"></textarea></label>
      <button class="studio-button" type="button" @click="copy(links.iframe)">Copiar iframe</button>
      <svg v-if="qr" :viewBox="`0 0 ${qr.size} ${qr.size}`" role="img" aria-label="Código QR del enlace al ejercicio" shape-rendering="crispEdges">
        <rect :width="qr.size" :height="qr.size" fill="#fff" />
        <path :d="qr.path" fill="#000" />
      </svg>
      <p v-else>El enlace excede la capacidad de un código QR. Puedes copiar la URL o el iframe.</p>
    </template>
    <p v-if="status" role="status">{{ status }}</p>
  </details>
</template>

<style scoped>
label { display: grid; margin-block: .4rem; }
input, textarea { max-width: min(28rem, 80vw); }
svg { display: block; width: min(15rem, 70vw); margin-block: .5rem; }
</style>
