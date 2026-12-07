<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getExerciseSolutionState, localizeText } from '../domain/exercise'
import { exerciseResultCount, exerciseSubtopic, searchTerms } from '../domain/exercise-search'
import { drawCollection } from '../domain/collection-print'
import { learningPaths } from '../content/learning-paths'
import { bisectorTemplate, mediatrixTemplate } from '../domain/exercise-template'
import { buildTemplate, exerciseTemplates } from '../domain/extensions'
import { locateOperation, solutionTimeline } from '../domain/timeline'
import { initialCamera } from '../domain/viewport'
import { usePlayerStore } from '../stores/player'
import SolutionCanvas from '../components/SolutionCanvas.vue'
import ExercisePreview from '../components/ExercisePreview.vue'
import { useReducedMotion } from '../preferences'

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
const subtopic = ref('')
const pathId = ref('')
const templates = computed(() => [mediatrixTemplate, bisectorTemplate, ...exerciseTemplates()])
const templateId = ref(mediatrixTemplate.id)
const selectedTemplate = computed(() => templates.value.find(template => template.id === templateId.value) ?? mediatrixTemplate)
const variantLength = ref(selectedTemplate.value.parameter.initial)
watch(selectedTemplate, template => { variantLength.value = template.parameter.initial })
const scope = ref<'all' | 'favorites' | 'recent'>('all')
const importFile = ref<HTMLInputElement | null>(null)
const importError = ref('')
const collecting = ref(false)
const scopes = [
  { id: 'all', label: 'Todos' }, { id: 'favorites', label: 'Favoritos' }, { id: 'recent', label: 'Recientes' },
] as const
const levels: Record<string, string> = { eso: 'ESO', bachillerato: 'Bachillerato', ciclos: 'Ciclos formativos', universidad: 'Universidad', otros: 'Otros' }
const languages: Record<string, string> = { es: 'Español', en: 'Inglés', ca: 'Catalán', gl: 'Gallego', eu: 'Euskera' }
const fullExercises = computed(() => new Map(player.exercises.map(item => [item.id, item])))
const availableLanguages = computed(() => [...new Set(player.catalog.flatMap(({ languages }) => languages))].sort())
const tags = computed(() => [...new Set(player.catalog.flatMap(({ meta }) => meta.tags))].sort((a, b) => a.localeCompare(b, 'es')))
const subtopics = computed(() => [...new Set(player.catalog.filter(item =>
  !category.value || item.meta.category === category.value).map(exerciseSubtopic).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')))
const activePath = computed(() => learningPaths.find(path => path.id === pathId.value))
watch(query, value => { if (value.trim()) void player.loadSearchIndex().catch(() => undefined) })
watch(category, () => { if (!subtopics.value.includes(subtopic.value)) subtopic.value = '' })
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
const categories = computed(() => [...new Set(player.catalog.map(({ meta }) => meta.category))])
function categoryName(id: string) { return categoryNames[id] ?? id }
const exercises = computed(() => {
  const terms = searchTerms(query.value)
  const recentOrder = new Map(player.recent.map((id, index) => [id, index]))
  const pathOrder = activePath.value && new Map<string, number>(activePath.value.exercises.map((id, index) => [id, index]))
  const useScope = gallery.value ? scope.value : 'all'
  const matches = player.catalog.filter((exercise) =>
    (!difficulty.value || exercise.meta.difficulty === difficulty.value) &&
    (!category.value || exercise.meta.category === category.value || (category.value === 'poligonos' && exercise.syllabusPolygon)) &&
    (!level.value || exercise.meta.levels.some(item => item === level.value)) &&
    (!kind.value || exercise.kind === kind.value) &&
    (!language.value || exercise.languages.includes(language.value)) &&
    (!tag.value || exercise.meta.tags.includes(tag.value)) &&
    (!subtopic.value || exerciseSubtopic(exercise) === subtopic.value) &&
    (!pathOrder || pathOrder.has(exercise.id)) &&
    (useScope !== 'favorites' || player.favorites.includes(exercise.id)) &&
    (useScope !== 'recent' || recentOrder.has(exercise.id)) &&
    terms.every(term => player.searchIndex.get(exercise.id)?.includes(term)))
  const order = pathOrder ?? (useScope === 'recent' ? recentOrder : null)
  return order ? matches.sort((a, b) => order.get(a.id)! - order.get(b.id)!) : matches
})
async function printPath() {
  collecting.value = true
  try {
    const items = await Promise.all(exercises.value.map(item => player.loadExercise(item.id)))
    if (items.some(item => !item)) throw new Error('No se pudo cargar un ejercicio de la colección.')
    await drawCollection(activePath.value?.name ?? 'Ejercicios de GeoDietrix Studio', items.filter(item => item !== undefined))
  } catch (error) {
    importError.value = error instanceof Error ? error.message : 'No se pudo preparar la colección.'
  } finally { collecting.value = false }
}
async function createVariant() {
  try {
    const template = selectedTemplate.value
    const source = await player.loadExercise(template.sourceId)
    if (!source) throw new Error('No se pudo cargar el ejercicio base.')
    const id = player.importExercise(buildTemplate(template, source, variantLength.value))
    await router.push(`/ejercicio/${id}`)
  } catch (error) { importError.value = error instanceof Error ? error.message : 'No se pudo generar la variante.' }
}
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
            <label><span class="sr-only">Subtema</span><select v-model="subtopic">
              <option value="">Todos los subtemas</option>
              <option v-for="name in subtopics" :key="name">{{ name }}</option>
            </select></label>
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
      <div v-if="gallery" class="catalog-actions">
        <label>Colección o itinerario
          <select v-model="pathId"><option value="">Todo el banco</option>
            <option v-for="path in learningPaths" :key="path.id" :value="path.id">{{ path.name }}</option>
          </select>
        </label>
        <button v-if="activePath || scope==='favorites'" type="button" class="studio-button" :disabled="!exercises.length || collecting" @click="printPath">
          {{ collecting ? 'Preparando el PDF…' : 'Descargar colección en PDF' }}
        </button>
        <details>
          <summary>Plantillas de ejercicios</summary>
          <form @submit.prevent="createVariant">
            <label>Plantilla <select v-model="templateId">
              <option v-for="template in templates" :key="template.id" :value="template.id">{{ template.label }}</option>
            </select></label>
            <label>{{ selectedTemplate.parameter.label }}
              <input v-model.number="variantLength" type="number" :min="selectedTemplate.parameter.min" :max="selectedTemplate.parameter.max" step="any" required />
            </label>
            <button type="submit" class="studio-button">Generar variante</button>
          </form>
        </details>
      </div>
      <p v-if="importError || player.activityError" role="alert">{{ importError || player.activityError }}</p>
      <p class="gallery-result-count" role="status">{{ exerciseResultCount(exercises.length) }}</p>
      <div v-if="exercises.length" class="exercise-cards">
        <RouterLink v-for="exercise in exercises" :key="exercise.id" :to="{ path: `/ejercicio/${exercise.id}`, query: activePath ? { itinerario: activePath.id } : {} }" class="exercise-card">
          <svg v-if="exercise.preview" :viewBox="exercise.preview.viewBox" class="exercise-preview catalog-preview" aria-hidden="true">
            <path :d="exercise.preview.path" fill="none" stroke="var(--line-tone-solution)" vector-effect="non-scaling-stroke" />
          </svg>
          <ExercisePreview v-else-if="fullExercises.get(exercise.id)" :exercise="fullExercises.get(exercise.id)!" />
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
