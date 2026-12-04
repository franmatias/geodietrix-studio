<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getExerciseSolutionState, localizeText, normalizeExerciseSearch } from '../domain/exercise'
import { locateOperation, solutionTimeline } from '../domain/timeline'
import { initialCamera } from '../domain/viewport'
import { usePlayerStore } from '../stores/player'
import SolutionCanvas from '../components/SolutionCanvas.vue'
import ExercisePreview from '../components/ExercisePreview.vue'
import { useReducedMotion } from '../preferences'

const player = usePlayerStore()
const route = useRoute()
const gallery = computed(() => route.name === 'exercises')
const query = ref('')
const difficulty = ref('')
const category = ref('')
const categoryNames: Record<string, string> = {
  axonometria: 'Perspectiva isométrica',
  'construcciones-fundamentales': 'Construcciones fundamentales',
  'geometria-plana': 'Geometría plana',
  poligonos: 'Polígonos', transformaciones: 'Transformaciones', tangencias: 'Tangencias',
  curvas: 'Curvas y arcos', conicas: 'Curvas cónicas', diedrico: 'Sistema diédrico',
}
const difficultyNames = { basico: 'Básico', intermedio: 'Intermedio', avanzado: 'Avanzado' }
const categories = computed(() => [...new Set(player.exercises.map(({ meta }) => meta.category))])
function categoryName(id: string) { return categoryNames[id] ?? id }
const exercises = computed(() => {
  const search = normalizeExerciseSearch(query.value.trim())
  return player.exercises.filter((exercise) =>
    (!difficulty.value || exercise.meta.difficulty === difficulty.value) &&
    (!category.value || exercise.meta.category === category.value) &&
    normalizeExerciseSearch([localizeText(exercise.meta.title, 'es'), ...exercise.meta.tags].join(' ')).includes(search))
})
const featured = player.exercises.find(({ id }) => id === 'construcciones-mediatriz-01')
const steps = featured?.solutions[0].steps ?? []
const marks = solutionTimeline(steps)
const time = ref(0)
const position = computed(() => locateOperation(marks, time.value))
const completed = computed(() => position.value.completedSteps)
const operations = computed(() => position.value.operations)
const project = computed(() => featured ? getExerciseSolutionState(featured, completed.value, undefined, operations.value) : null)
const animated = computed(() => steps[completed.value]?.operations[operations.value - 1]?.outputs.map(({ id }) => id) ?? [])
const camera = ref(featured ? initialCamera(featured.canvas) : { center: [0, 0] as const, zoom: 1 })
const motion = useReducedMotion()
const playing = ref(false)
const end = marks.at(-1) ?? 0
let frame = 0
let started = 0

function pause() {
  playing.value = false
  cancelAnimationFrame(frame)
}
function play() {
  if (!end || gallery.value) return
  if (time.value >= end) time.value = 0
  started = performance.now() - time.value * 1250
  playing.value = true
  frame = requestAnimationFrame(tick)
}
function tick(now: number) {
  time.value = Math.min(end, (now - started) / 1250)
  if (time.value >= end) pause()
  else frame = requestAnimationFrame(tick)
}
onMounted(() => { if (!motion.value) play(); else time.value = end })
onUnmounted(pause)
watch([gallery, motion], ([showGallery, reduce]) => {
  pause()
  if (reduce) time.value = end
  else if (!showGallery) play()
})
</script>

<template>
  <main class="home-shell">
    <section v-if="!gallery" class="home-hero">
      <div class="hero-copy">
        <p class="home-kicker">Dibujo técnico y sistema diédrico</p>
        <h1>Aprende a construir<br class="hero-break" /> cada figura.</h1>
        <p>Observa la regla y el compás en acción, reproduce cada paso a tu ritmo y compara la solución con tu propio dibujo.</p>
        <div class="hero-actions">
          <RouterLink class="site-button primary" to="/ejercicios">Explorar ejercicios <span aria-hidden="true">→</span></RouterLink>
          <RouterLink class="site-button" to="/editor">Abrir el editor</RouterLink>
        </div>
      </div>
      <figure v-if="featured && project" class="hero-figure">
        <div class="hero-demo-head">
          <span><i></i> Mediatriz de un segmento</span>
          <button type="button" :aria-label="playing ? 'Pausar demostración' : 'Reproducir demostración'" @click="playing ? pause() : play()">{{ playing ? 'Ⅱ' : '▶' }}</button>
        </div>
        <div class="hero-demo">
          <SolutionCanvas v-model="camera" :project="project" :animated-ids="animated" :progress="position.progress" label="Construcción animada de la mediatriz de AB"
            :highlighted="[]" display="all" instruments grid :profile="false" :interactive="false" />
        </div>
        <figcaption class="hero-demo-foot">
          <span>{{ localizeText(steps[Math.min(steps.length - 1, completed)]?.title ?? { es: 'Regla y compás' }, 'es') }}</span>
          <progress :max="end" :value="time" aria-label="Progreso de la demostración"></progress>
          <span>{{ Math.min(steps.length, completed + 1) }}/{{ steps.length }}</span>
        </figcaption>
      </figure>
    </section>

    <section class="exercise-gallery" aria-labelledby="gallery-title">
      <div class="gallery-heading">
        <div>
          <h1 v-if="gallery" id="gallery-title">Banco de ejercicios</h1>
          <h2 v-else id="gallery-title">Ejercicios interactivos</h2>
          <p>Abre una construcción para practicar y ver su solución paso a paso.</p>
          <RouterLink class="site-button" to="/piezas/escalon">Ejercicios de piezas y cortes</RouterLink>
        </div>
        <div class="gallery-filters">
          <label class="gallery-search"><span class="sr-only">Buscar ejercicios</span><input v-model="query" type="search" placeholder="Buscar ejercicios…" /></label>
          <label><span class="sr-only">Tema</span><select v-model="category">
            <option value="">Todos los temas</option>
            <option v-for="id in categories" :key="id" :value="id">{{ categoryName(id) }}</option>
          </select></label>
          <label><span class="sr-only">Dificultad</span><select v-model="difficulty">
            <option value="">Cualquier dificultad</option>
            <option v-for="(label, value) in difficultyNames" :key="value" :value="value">{{ label }}</option>
          </select></label>
        </div>
      </div>
      <div v-if="exercises.length" class="exercise-cards">
        <RouterLink v-for="exercise in exercises" :key="exercise.id" :to="`/ejercicio/${exercise.id}`" class="exercise-card">
          <ExercisePreview :exercise="exercise" />
          <div class="card-copy">
            <p>{{ categoryName(exercise.meta.category) }} <span aria-hidden="true">·</span> {{ difficultyNames[exercise.meta.difficulty] }}</p>
            <h3>{{ localizeText(exercise.meta.title, 'es') }}</h3>
            <span class="card-link">{{ exercise.id.startsWith('local-') ? 'Abrir ejercicio local' : exercise.kind === 'lesson' ? 'Abrir lección' : 'Abrir ejercicio' }} <span aria-hidden="true">↗</span></span>
          </div>
        </RouterLink>
      </div>
      <p v-else role="status">No hay ejercicios que coincidan con la búsqueda.</p>
    </section>
  </main>
</template>
