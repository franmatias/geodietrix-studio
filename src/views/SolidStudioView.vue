<script setup lang="ts">
import { drawingStorage } from '../domain/technical-storage'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SolidProjection from '../components/SolidProjection.vue'
import CanvasFullscreen from '../components/CanvasFullscreen.vue'
import PrintableExerciseSheet from '../components/PrintableExerciseSheet.vue'
import { solidExercises } from '../content/solid-exercises'
import {
  axes, axisIndices, cellKey, kept, sameSolid, size, solidSurface, unique, validCell,
  type Axis, type Cell, type Section,
} from '../domain/solid'

const route = useRoute()
const router = useRouter()
const exercise = computed(() => solidExercises.find(({ id }) => id === route.params.id))
const storage = computed(() => `geodietrix-studio:solid:${exercise.value?.id ?? 'draft'}`)
const drawing = ref<Cell[]>([])
const undoStack = ref<Cell[][]>([])
const redoStack = ref<Cell[][]>([])
const source = ref<'drawing' | 'reference' | 'solution'>('drawing')
const guideIndex = ref(0)
const guide = computed(() => source.value === 'solution' ? exercise.value?.guide?.[guideIndex.value] : undefined)
const remove = ref(false)
const hidden = ref(false)
const cut = ref(false)
const axis = ref<Axis>(2)
const at = ref(2)
const keep = ref<Section['keep']>('low')
const section = computed<Section | null>(() => cut.value ? { axis: axis.value, at: at.value, keep: keep.value } : null)
const layers = ref({ front: 0, top: 0, left: 0 })
const coordinates = ref<Cell>([0, 0, 0])
const status = ref('')
const surfaceElement = ref<HTMLElement | null>(null)

watch(storage, () => {
  drawing.value = exercise.value?.section ? exercise.value.model : []
  try {
    const saved: unknown = JSON.parse(drawingStorage.getItem(storage.value) ?? 'null')
    if (Array.isArray(saved) && saved.every(validCell)) drawing.value = unique(saved)
  } catch { /* Start from the exercise when there is no usable draft. */ }
  source.value = 'drawing'
  guideIndex.value = 0
  undoStack.value = []
  redoStack.value = []
  cut.value = false
  axis.value = 2
  at.value = 2
  keep.value = 'low'
  layers.value = { front: 0, top: 0, left: 0 }
  status.value = ''
}, { immediate: true })

const model = computed(() => source.value === 'drawing' ? drawing.value : guide.value?.cells ?? exercise.value?.model ?? [])
const modelSection = computed(() => source.value === 'solution' ? (guide.value ? guide.value.section : exercise.value?.section) ?? null :
  source.value === 'reference' ? null : section.value)
const surface = computed(() => solidSurface(model.value, modelSection.value))
const visibleCells = computed(() => new Set(model.value.filter(cell => kept(cell, modelSection.value)).map(cellKey)))
const editable = computed(() => source.value === 'drawing' && !cut.value)
const occupied = computed(() => new Set(drawing.value.map(cellKey)))

function save(cells: Cell[]) {
  drawing.value = cells
  status.value = ''
  try { drawingStorage.setItem(storage.value, JSON.stringify(cells)) }
  catch { status.value = 'El navegador no ha podido guardar el dibujo.' }
}
function commit(cells: Cell[]) {
  undoStack.value.push(drawing.value)
  redoStack.value = []
  save(cells)
}
function edit(cell: Cell) {
  if (!editable.value || !validCell(cell)) return
  const key = cellKey(cell)
  if (occupied.value.has(key) !== remove.value) return
  commit(remove.value ? drawing.value.filter(item => cellKey(item) !== key) : [...drawing.value, cell])
}
function undo() {
  const previous = undoStack.value.pop()
  if (!previous) return
  redoStack.value.push(drawing.value)
  save(previous)
}
function redo() {
  const next = redoStack.value.pop()
  if (!next) return
  undoStack.value.push(drawing.value)
  save(next)
}
function check() {
  const task = exercise.value
  if (!task) return
  if (!sameSolid(task.model, drawing.value)) {
    status.value = 'La pieza aún difiere de la referencia. Compara los contornos y las aristas ocultas en las tres vistas.'
    return
  }
  const expected = task.section
  const current = section.value
  status.value = !expected || (current && current.axis === expected.axis && current.at === expected.at && current.keep === expected.keep)
    ? 'Ejercicio resuelto.'
    : 'La pieza es correcta. Revisa el eje, la posición y el lado conservado del plano de corte.'
}
watch([source, cut, axis, at, keep], () => { status.value = '' })
</script>

<template>
  <main class="home-shell solid-studio">
    <header class="solid-heading">
      <div>
        <h1>Estudio de piezas</h1>
        <p>Construye por capas y comprueba la pieza en alzado, planta, perfil izquierdo e isométrica.</p>
      </div>
      <label>Ejercicio
        <select :value="exercise?.id ?? ''"
          @change="router.push('/piezas' + (($event.target as HTMLSelectElement).value ? '/' + ($event.target as HTMLSelectElement).value : ''))">
          <option value="">Dibujo libre</option>
          <option v-for="task in solidExercises" :key="task.id" :value="task.id">{{ task.level }} · {{ task.title }}</option>
        </select>
      </label>
    </header>
    <section v-if="exercise" class="solid-statement panel">
      <h2>{{ exercise.title }}</h2>
      <p>{{ exercise.statement }}</p>
      <PrintableExerciseSheet :key="exercise.id" :solid="exercise" />
    </section>
    <div ref="surfaceElement" class="solid-workbench">
      <div class="solid-actions">
        <div v-if="exercise" class="button-segments" role="group" aria-label="Modelo mostrado">
          <button type="button" :aria-pressed="source === 'drawing'" @click="source = 'drawing'">Tu pieza</button>
          <button type="button" :aria-pressed="source === 'reference'" @click="source = 'reference'">Vistas de referencia</button>
          <button type="button" :aria-pressed="source === 'solution'" @click="source = 'solution'">Solución</button>
        </div>
        <div v-if="source === 'drawing'" class="button-segments" role="group" aria-label="Edición de bloques">
          <button type="button" :disabled="cut" :aria-pressed="!remove" @click="remove = false">Añadir</button>
          <button type="button" :disabled="cut" :aria-pressed="remove" @click="remove = true">Quitar</button>
          <button type="button" :disabled="!undoStack.length" @click="undo">Deshacer</button>
          <button type="button" :disabled="!redoStack.length" @click="redo">Rehacer</button>
        </div>
        <button type="button" class="studio-button" :aria-pressed="hidden" @click="hidden = !hidden">Aristas ocultas</button>
        <button v-if="source === 'drawing'" type="button" class="studio-button" :aria-pressed="cut" @click="cut = !cut">Corte</button>
        <button v-if="exercise && source === 'drawing'" type="button" class="studio-button solid-check" @click="check">Comprobar</button>
        <span class="solid-fullscreen"><CanvasFullscreen :surface="surfaceElement" label="Pantalla completa de las cuatro vistas" /></span>
      </div>
      <form v-if="editable" class="solid-coordinates" @submit.prevent="edit([...coordinates])">
        <label v-for="index in axisIndices" :key="index">{{ axes[index] }}
          <input v-model.number="coordinates[index]" type="number" min="0" :max="size - 1" required />
        </label>
        <button type="submit" class="studio-button">{{ remove ? 'Quitar bloque' : 'Añadir bloque' }}</button>
        <span>Elige una capa y pulsa una celda. En isométrica, pulsa una cara o el suelo.</span>
      </form>
      <div v-if="source === 'drawing' && cut" class="solid-coordinates" role="group" aria-label="Plano de corte">
        <label>Eje <select v-model.number="axis"><option v-for="index in axisIndices" :key="index" :value="index">{{ axes[index] }}</option></select></label>
        <label>Posición <select v-model.number="at"><option v-for="position in size - 1" :key="position">{{ position }}</option></select></label>
        <label>Conservar <select v-model="keep"><option value="low">{{ axes[axis] }} &lt; {{ at }}</option><option value="high">{{ axes[axis] }} ≥ {{ at }}</option></select></label>
        <span>Las caras cortadas se rayan. Desactiva el corte para seguir editando la pieza.</span>
      </div>
      <p v-if="status" class="solid-status" role="status">{{ status }}</p>
      <section v-if="guide && exercise?.guide" class="solid-statement solid-guide panel" aria-label="Solución guiada de la pieza">
        <div class="button-segments">
          <button type="button" aria-label="Paso anterior de la pieza" :disabled="guideIndex === 0" @click="guideIndex--">←</button>
          <button type="button" aria-label="Paso siguiente de la pieza" :disabled="guideIndex === exercise.guide.length - 1" @click="guideIndex++">→</button>
          <button type="button" @click="guideIndex = exercise.guide.length - 1">Ver final</button>
        </div>
        <p aria-live="polite"><strong>Paso {{ guideIndex + 1 }} de {{ exercise.guide.length }}.</strong> {{ guide.text }}</p>
      </section>
      <div class="solid-views" aria-label="Vistas de la pieza" :data-guided-view="guide?.view">
        <SolidProjection v-model:layer="layers.front" view="front" :surface="surface" :cells="visibleCells"
          :hidden="hidden || !!guide?.hidden" :editable="editable" :remove="remove" :section="modelSection" @edit="edit" />
        <SolidProjection v-model:layer="layers.left" view="left" :surface="surface" :cells="visibleCells"
          :hidden="hidden || !!guide?.hidden" :editable="editable" :remove="remove" :section="modelSection" @edit="edit" />
        <SolidProjection v-model:layer="layers.top" view="top" :surface="surface" :cells="visibleCells"
          :hidden="hidden || !!guide?.hidden" :editable="editable" :remove="remove" :section="modelSection" @edit="edit" />
        <SolidProjection v-if="source !== 'reference'" view="iso" :surface="surface" :cells="visibleCells"
          :hidden="hidden" :editable="editable" :remove="remove" :section="modelSection" @edit="edit" />
        <section v-else class="solid-iso solid-reference-note panel">
          <h2>Isométrica</h2><p>Construye la pieza a partir de las tres vistas.</p>
        </section>
      </div>
    </div>
  </main>
</template>
