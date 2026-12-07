<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getExerciseSolutionState, localizeText } from '../domain/exercise'
import { exerciseResultCount, searchTerms } from '../domain/exercise-search'
import { locateOperation, solutionTimeline } from '../domain/timeline'
import { initialCamera } from '../domain/viewport'
import { usePlayerStore } from '../stores/player'
import SolutionCanvas from '../components/SolutionCanvas.vue'
import ExercisePreview from '../components/ExercisePreview.vue'
import { useReducedMotion } from '../preferences'
import { polygonSyllabusIds } from '../content/polygon-exercises'

const player = usePlayerStore()
const route = useRoute()
const router = useRouter()
const gallery = computed(() => route.name === 'exercises')
const query = ref('')
const difficulty = ref('')
const category = ref('')
const level = ref('')
const kind = ref('')
const language = ref('')
const tag = ref('')
const scope = ref<'all' | 'favorites' | 'recent'>('all')
const importFile = ref<HTMLInputElement | null>(null)
const importError = ref('')
const scopes = [
  { id: 'all', label: 'Todos' }, { id: 'favorites', label: 'Favoritos' }, { id: 'recent', label: 'Recientes' },
] as const
const levels: Record<string, string> = { eso: 'ESO', bachillerato: 'Bachillerato', ciclos: 'Ciclos formativos', universidad: 'Universidad', otros: 'Otros' }
const languages: Record<string, string> = { es: 'Español', en: 'Inglés', ca: 'Catalán', gl: 'Gallego', eu: 'Euskera' }
const availableLanguages = computed(() => [...new Set(player.exercises.flatMap(({ statement }) => Object.keys(statement.text)))].sort())
const tags = computed(() => [...new Set(player.exercises.flatMap(({ meta }) => meta.tags))].sort((a, b) => a.localeCompare(b, 'es')))
const categoryNames: Record<string, string> = {
  axonometria: 'Perspectiva isométrica',
  caballera: 'Perspectiva caballera',
  normalizacion: 'Normalización',
  'construcciones-fundamentales': 'Construcciones fundamentales',
  'geometria-plana': 'Geometría plana',
  'geometria-aplicada': 'Láminas de geometría aplicada',
  poligonos: 'Polígonos', transformaciones: 'Transformaciones', tangencias: 'Tangencias',
  curvas: 'Curvas y arcos', conicas: 'Curvas cónicas', diedrico: 'Sistema diédrico',
  ajedrez: 'Piezas de ajedrez', simbolos: 'Símbolos',
}
const difficultyNames = { basico: 'Básico', intermedio: 'Intermedio', avanzado: 'Avanzado' }
const categories = computed(() => [...new Set(player.exercises.map(({ meta }) => meta.category))])
function categoryName(id: string) { return categoryNames[id] ?? id }
const exercises = computed(() => {
  const terms = searchTerms(query.value)
  const recentOrder = new Map(player.recent.map((id, index) => [id, index]))
  const useScope = gallery.value ? scope.value : 'all'
  const matches = player.exercises.filter((exercise) =>
    (!difficulty.value || exercise.meta.difficulty === difficulty.value) &&
    (!category.value || exercise.meta.category === category.value || (category.value === 'poligonos' && polygonSyllabusIds.has(exercise.id))) &&
    (!level.value || exercise.meta.levels.some(item => item === level.value)) &&
    (!kind.value || exercise.kind === kind.value) &&
    (!language.value || Object.hasOwn(exercise.statement.text, language.value)) &&
    (!tag.value || exercise.meta.tags.includes(tag.value)) &&
    (useScope !== 'favorites' || player.favorites.includes(exercise.id)) &&
    (useScope !== 'recent' || recentOrder.has(exercise.id)) &&
    terms.every(term => player.searchIndex.get(exercise.id)?.includes(term)))
  return useScope === 'recent' ? matches.sort((a, b) => recentOrder.get(a.id)! - recentOrder.get(b.id)!) : matches
})
async function importExercise(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  importError.value = ''
  try {
    const data: unknown = JSON.parse(await file.text())
    const id = player.importExercise(data)
    await router.push(`/ejercicio/${id}`)
  } catch (error) {
    importError.value = error instanceof SyntaxError ? 'El archivo no contiene JSON válido.'
      : error instanceof Error && error.name === 'ZodError' ? 'El archivo no contiene un ejercicio de GeoDietrix válido.'
      : 'No se pudo guardar el ejercicio importado en este navegador.'
  }
}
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
          <button v-if="gallery" type="button" class="site-button" @click="importFile?.click()">Importar ejercicio JSON</button>
          <input v-if="gallery" ref="importFile" type="file" accept=".json,application/json" hidden @change="importExercise" />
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
          <template v-if="gallery">
            <label><span class="sr-only">Nivel educativo</span><select v-model="level">
              <option value="">Todos los niveles</option>
              <option v-for="(label, value) in levels" :key="value" :value="value">{{ label }}</option>
            </select></label>
            <label><span class="sr-only">Tipo de ejercicio</span><select v-model="kind">
              <option value="">Todos los tipos</option><option value="problem">Problemas</option><option value="lesson">Lecciones</option>
            </select></label>
            <label><span class="sr-only">Idioma del enunciado</span><select v-model="language">
              <option value="">Todos los idiomas</option>
              <option v-for="id in availableLanguages" :key="id" :value="id">{{ languages[id] ?? id }}</option>
            </select></label>
            <label><span class="sr-only">Etiqueta</span><select v-model="tag">
              <option value="">Todas las etiquetas</option>
              <option v-for="item in tags" :key="item">{{ item }}</option>
            </select></label>
          </template>
        </div>
      </div>
      <div v-if="gallery" class="button-segments gallery-scope" role="group" aria-label="Ejercicios guardados y recientes">
        <button v-for="item in scopes" :key="item.id" type="button" :aria-pressed="scope === item.id" @click="scope = item.id">{{ item.label }}</button>
      </div>
      <p v-if="importError || player.activityError" role="alert">{{ importError || player.activityError }}</p>
      <p class="gallery-result-count" role="status">{{ exerciseResultCount(exercises.length) }}</p>
      <div v-if="exercises.length" class="exercise-cards">
        <RouterLink v-for="exercise in exercises" :key="exercise.id" :to="`/ejercicio/${exercise.id}`" class="exercise-card">
          <ExercisePreview :exercise="exercise" />
          <div class="card-copy">
            <p>{{ categoryName(category || exercise.meta.category) }} <span aria-hidden="true">·</span> {{ difficultyNames[exercise.meta.difficulty] }}</p>
            <h3>{{ localizeText(exercise.meta.title, 'es') }}</h3>
            <span class="card-link">{{ exercise.id.startsWith('local-') ? 'Abrir ejercicio local' : exercise.kind === 'lesson' ? 'Abrir lección' : 'Abrir ejercicio' }} <span aria-hidden="true">↗</span></span>
          </div>
        </RouterLink>
      </div>
      <p v-else>{{ gallery && scope === 'favorites' && !player.favorites.length ? 'Aún no has añadido ejercicios a favoritos.'
        : gallery && scope === 'recent' && !player.recent.length ? 'Aún no has abierto ningún ejercicio.'
        : 'No hay ejercicios que coincidan con la búsqueda.' }}</p>
    </section>
  </main>
</template>
