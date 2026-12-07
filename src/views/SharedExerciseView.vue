<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SolutionCanvas from '../components/SolutionCanvas.vue'
import { getExerciseSolutionState, localizeText, type Exercise } from '../domain/exercise'
import { decodeExercise } from '../domain/exercise-sharing'
import { initialCamera, type Camera } from '../domain/viewport'
import { usePlayerStore } from '../stores/player'

const route = useRoute()
const router = useRouter()
const player = usePlayerStore()
const exercise = shallowRef<Exercise>()
const loading = ref(true)
const status = ref('')
const step = ref(0)
const camera = ref<Camera>({ center: [0, 0], zoom: 1 })
const solution = computed(() => exercise.value?.solutions.find(item => item.kind === 'correct'))
const current = computed(() => solution.value?.steps[Math.max(0, step.value - 1)])
const project = computed(() => exercise.value ? getExerciseSolutionState(exercise.value, step.value) : undefined)
watch(() => route.query.d, async (value, _previous, onCleanup) => {
  let current = true
  onCleanup(() => { current = false })
  exercise.value = undefined
  loading.value = true
  status.value = ''
  try {
    if (typeof value !== 'string') throw new Error()
    const decoded = await decodeExercise(value)
    if (!current) return
    exercise.value = decoded
    camera.value = initialCamera(decoded.canvas)
    const requested = Number(route.query.paso)
    step.value = Number.isSafeInteger(requested) ? Math.min(Math.max(0, requested), solution.value?.steps.length ?? 0) : 0
  } catch { if (current) status.value = 'El enlace no contiene un ejercicio de GeoDietrix válido.' }
  finally { if (current) loading.value = false }
}, { immediate: true })
async function receive() {
  if (!exercise.value) return
  try {
    const id = player.importExercise(exercise.value)
    await router.push(`/ejercicio/${id}${step.value ? `/paso/${step.value}` : ''}`)
  } catch { status.value = 'No se pudo guardar una copia en este navegador.' }
}
</script>

<template>
  <main class="home-shell shared-exercise">
    <p v-if="loading" role="status">Abriendo ejercicio compartido…</p>
    <p v-if="status" role="status">{{ status }}</p>
    <template v-if="exercise && solution && project">
      <h1>{{ localizeText(exercise.meta.title, 'es') }}</h1>
      <p>{{ localizeText(exercise.statement.text, 'es') }}</p>
      <button v-if="route.query.incrustado !== '1'" class="studio-button" type="button" @click="receive">Guardar una copia para practicar</button>
      <SolutionCanvas v-model="camera" :project="project" :animated-ids="[]" :progress="1" :label="localizeText(exercise.meta.title, 'es')"
        :instruments="false" :highlighted="current?.highlight ?? []" display="all" :grid="!!exercise.canvas.grid"
        :profile="exercise.canvas.dihedral?.profile ?? false" />
      <label>Paso {{ step }} de {{ solution.steps.length }}
        <input v-model.number="step" type="range" min="0" :max="solution.steps.length" />
      </label>
      <p v-if="step && current">{{ localizeText(current.instruction, 'es') }}</p>
    </template>
  </main>
</template>

<style scoped>
.shared-exercise { max-width: 62rem; margin-inline: auto; }
.shared-exercise :deep(.solution-canvas) { position: relative; inset: auto; width: 100%; height: min(60vh, 30rem); }
</style>
