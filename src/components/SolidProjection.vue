<script setup lang="ts">
import { computed, onUnmounted, ref, useId, watch } from 'vue'
import {
  axes, cellKey, displaced, initialSolidOrbit, isometricDrawing, solidCamera, ortho, orthoCell, orthographicDrawing, size, validCell,
  type Cell, type OrthoView, type Section, type solidSurface,
} from '../domain/solid'

const props = defineProps<{
  view: OrthoView | 'iso'; surface: ReturnType<typeof solidSurface>; cells: Set<string>
  hidden: boolean; editable: boolean; remove: boolean; section: Section | null
}>()
const emit = defineEmits<{ edit: [cell: Cell] }>()
const layer = defineModel<number>('layer', { default: 0 })
const focusCell = ref(0)
const projection = computed(() => props.view === 'iso' ? null : ortho[props.view])
const drawing = computed(() => props.view === 'iso' ? null : orthographicDrawing(props.surface, props.view))
const flip = computed(() => props.section?.keep === 'high' ? props.section.axis : undefined)
const orbit = ref({ ...initialSolidOrbit })
const camera = computed(() => solidCamera(orbit.value, flip.value))
const iso = computed(() => props.view === 'iso' ? isometricDrawing(props.surface, flip.value, orbit.value) : [])
const isoSvg = ref<SVGSVGElement | null>(null)
const panMode = ref(false)
const dragging = ref(false)
const viewCenter = ref<[number, number]>([0, 0])
const span = ref(13)
const viewBox = computed(() => `${viewCenter.value[0] - span.value / 2} ${viewCenter.value[1] - span.value / 2} ${span.value} ${span.value}`)
const marker = ref<{ x: number; y: number; r: number } | null>(null)
let markerTimer: ReturnType<typeof setTimeout> | undefined
let drag: { id: number; x: number; y: number; mode: 'orbit' | 'pan' } | undefined
let discardClick = false
function zoom(factor: number) {
  span.value = Math.max(.7, Math.min(42, span.value / factor))
}
function fit() {
  const pts = iso.value.flatMap(face => face.corners.map(camera.value.point))
  if (!pts.length) {
    viewCenter.value = [0, 0]
    span.value = 13
    return
  }
  const xs = pts.map(point => point[0]), ys = pts.map(point => point[1])
  const minX = Math.min(...xs), maxX = Math.max(...xs)
  const minY = Math.min(...ys), maxY = Math.max(...ys)
  viewCenter.value = [(minX + maxX) / 2, (minY + maxY) / 2]
  span.value = Math.max(1.5, maxX - minX, maxY - minY) * 1.2
}
function resetOrbit() {
  orbit.value = { ...initialSolidOrbit }
  fit()
}
watch(flip, resetOrbit)
function startDrag(event: PointerEvent) {
  discardClick = false
  if (![0, 1, 2].includes(event.button)) return
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
    mode: panMode.value || event.shiftKey || event.button !== 0 ? 'pan' : 'orbit' }
  if (event.button !== 0) event.preventDefault()
}
function moveDrag(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId || !event.buttons) return
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y
  if (!dragging.value && Math.hypot(dx, dy) < 4) return
  if (!dragging.value) isoSvg.value?.setPointerCapture?.(event.pointerId)
  dragging.value = discardClick = true
  drag.x = event.clientX
  drag.y = event.clientY
  if (drag.mode === 'orbit') {
    orbit.value = { azimuth: orbit.value.azimuth + dx * .012,
      elevation: Math.max(-1.45, Math.min(1.45, orbit.value.elevation + dy * .012)) }
  } else {
    const bounds = isoSvg.value?.getBoundingClientRect()
    if (!bounds || !bounds.width || !bounds.height) return
    const unit = span.value / Math.min(bounds.width, bounds.height)
    viewCenter.value = [viewCenter.value[0] - dx * unit, viewCenter.value[1] - dy * unit]
  }
}
function endDrag() {
  drag = undefined
  dragging.value = false
}
function editIso(event: MouseEvent, cell: Cell) {
  if (!props.editable || discardClick || panMode.value || !validCell(cell) ||
    props.cells.has(cellKey(cell)) !== props.remove) return
  emit('edit', cell)
  const bounds = isoSvg.value?.getBoundingClientRect()
  if (!bounds || !bounds.width || !bounds.height) return
  const unit = span.value / Math.min(bounds.width, bounds.height)
  marker.value = {
    x: viewCenter.value[0] + (event.clientX - bounds.left - bounds.width / 2) * unit,
    y: viewCenter.value[1] + (event.clientY - bounds.top - bounds.height / 2) * unit,
    r: 4 * unit,
  }
  clearTimeout(markerTimer)
  markerTimer = setTimeout(() => { marker.value = null }, 320)
}
onUnmounted(() => clearTimeout(markerTimer))
const hatch = useId()
const grid = computed(() => Array.from({ length: size * size }, (_, i) => {
  const row = Math.floor(i / size)
  return { u: i % size, v: props.view === 'top' ? row : size - 1 - row, row }
}))
function fromView(u: number, v: number) {
  return props.view === 'iso' ? [u, v, 0] as Cell : orthoCell(props.view, u, v, layer.value)
}
function occupied(u: number, v: number) {
  return props.cells.has(cellKey(fromView(u, v)))
}
function navigate(event: KeyboardEvent, index: number, u: number, v: number) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    emit('edit', fromView(u, v))
    return
  }
  const deltas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -size, ArrowDown: size }
  const delta = deltas[event.key as keyof typeof deltas]
  if (delta === undefined) return
  event.preventDefault()
  const next = index + delta
  if (next < 0 || next >= grid.value.length || (delta === 1 && u === size - 1) || (delta === -1 && u === 0)) return
  focusCell.value = next
  const svg = (event.currentTarget as SVGElement).ownerSVGElement
  svg?.querySelector<SVGElement>(`[data-cell-index="${next}"]`)?.focus()
}
function gridTile(u: number, v: number) {
  const cell: Cell = [u, v, 0]
  return [cell, displaced(cell, 0, 1), [u + 1, v + 1, 0] as Cell, displaced(cell, 1, 1)]
    .map(point => camera.value.point(point).join(',')).join(' ')
}
function changeFace(event: MouseEvent, face: (typeof iso.value)[number]) {
  const cell = props.remove ? face.cell : displaced(face.cell, face.axis, face.dir)
  editIso(event, cell)
}
</script>

<template>
  <section class="solid-projection panel" :class="`solid-${view}`">
    <header>
      <h2>{{ projection?.name ?? 'Isométrica' }}</h2>
      <div v-if="view === 'iso'" class="button-segments iso-controls" role="group" aria-label="Cámara de la vista isométrica">
        <button type="button" aria-label="Alejar isométrica" @click="zoom(1 / 1.25)">−</button>
        <button type="button" aria-label="Acercar isométrica" @click="zoom(1.25)">+</button>
        <button type="button" @click="fit">Ajustar</button>
        <button type="button" :aria-pressed="panMode" @click="panMode = !panMode">Mano</button>
        <button type="button" title="Volver a la orientación isométrica" @click="resetOrbit">Isométrica</button>
      </div>
      <label v-if="editable && projection">Capa {{ axes[projection.depth] }}
        <select v-model.number="layer" :aria-label="`Capa de ${projection.name.toLowerCase()}`">
          <option v-for="(_, index) in size" :key="index" :value="index">{{ index }}</option>
        </select>
      </label>
    </header>
    <svg v-if="drawing" viewBox="-.65 -.65 7.3 7.3" class="solid-drawing" :aria-label="`Dibujo de ${projection?.name.toLowerCase()}`">
      <defs>
        <pattern :id="hatch" width=".18" height=".18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width=".18" height=".18" class="solid-cap-base" /><path d="M0 0v.18" class="solid-hatch-line" />
        </pattern>
      </defs>
      <g aria-hidden="true">
        <path v-for="(_, i) in size + 1" :key="i" :d="`M${i} 0v${size}M0 ${i}h${size}`" class="solid-grid-line" />
        <polygon v-for="face in drawing.faces" :key="face.polygon" :points="face.polygon"
          :fill="face.cap ? `url(#${hatch})` : undefined" :class="{ 'solid-paper-face': !face.cap }" />
        <template v-if="editable">
          <rect v-for="({ u, v, row }, i) in grid" :key="i" :x="u" :y="row" width="1" height="1"
            :class="{ 'solid-active-cell': occupied(u, v) }" fill="none" />
        </template>
        <line v-for="({ a, b, hidden: blocked }, index) in drawing.lines" v-show="!blocked || hidden" :key="index"
          :x1="a[0]" :y1="a[1]" :x2="b[0]" :y2="b[1]" :class="blocked ? 'solid-hidden-edge' : 'solid-edge'" />
        <text :x="size + .2" :y="size + .2">{{ projection && axes[projection.u] }}</text>
        <text x="-.24" :y="view === 'top' ? size + .22 : -.21">{{ projection && axes[projection.v] }}</text>
      </g>
      <g v-if="editable">
        <rect v-for="({ u, v, row }, i) in grid" :key="i" :x="u" :y="row" width="1" height="1"
          class="solid-cell-hit" :data-cell-index="i" role="button" :tabindex="focusCell === i ? 0 : -1"
          :aria-label="`${remove ? 'Quitar' : 'Añadir'} bloque ${fromView(u, v).join(', ')}`"
          :aria-pressed="occupied(u, v)" @focus="focusCell = i" @click="emit('edit', fromView(u, v))"
          @keydown="navigate($event, i, u, v)" />
      </g>
    </svg>
    <svg v-else ref="isoSvg" :viewBox="viewBox" class="solid-drawing iso-drawing"
      :class="{ 'iso-moving': dragging, 'iso-pan': panMode }" aria-label="Perspectiva isométrica"
      @wheel.prevent="zoom($event.deltaY < 0 ? 1.15 : 1 / 1.15)" @contextmenu.prevent
      @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="endDrag"
      @pointercancel="endDrag" @lostpointercapture="endDrag">
      <defs>
        <pattern :id="hatch" width=".19" height=".19" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <rect width=".19" height=".19" class="solid-cap-base" /><path d="M0 0v.19" class="solid-hatch-line" />
        </pattern>
      </defs>
      <polygon v-for="({ u, v }, index) in grid" :key="index" :points="gridTile(u, v)"
        :class="['iso-floor', { 'iso-editable': editable && !panMode }]" @click="editIso($event, fromView(u, v))" />
      <g v-for="face in iso" :key="face.key">
        <polygon :points="face.polygon" :fill="face.cap ? `url(#${hatch})` : undefined"
          :class="[face.cap ? 'iso-cap' : `iso-axis-${face.axis}`, { 'iso-editable': editable && !panMode }]"
          @click="changeFace($event, face)" />
        <path :d="face.outline" class="solid-edge" pointer-events="none" />
      </g>
      <circle v-if="marker" class="iso-feedback" :cx="marker.x" :cy="marker.y" :r="marker.r" />
    </svg>
  </section>
</template>
