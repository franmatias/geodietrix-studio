<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import {
  axes, cellKey, displaced, isometricDrawing, isoPoint, ortho, orthoCell, orthographicDrawing, size, validCell,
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
const iso = computed(() => props.view === 'iso' ? isometricDrawing(props.surface, flip.value) : [])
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
    .map(point => isoPoint(point, flip.value).join(',')).join(' ')
}
function changeFace(face: (typeof iso.value)[number]) {
  if (!props.editable) return
  const cell = props.remove ? face.cell : displaced(face.cell, face.axis, face.dir)
  if (validCell(cell)) emit('edit', cell)
}
</script>

<template>
  <section class="solid-projection panel" :class="`solid-${view}`">
    <header>
      <h2>{{ projection?.name ?? 'Isométrica' }}</h2>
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
    <svg v-else viewBox="-5.75 -6.5 11.5 13" class="solid-drawing" aria-label="Perspectiva isométrica">
      <defs>
        <pattern :id="hatch" width=".19" height=".19" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <rect width=".19" height=".19" class="solid-cap-base" /><path d="M0 0v.19" class="solid-hatch-line" />
        </pattern>
      </defs>
      <polygon v-for="({ u, v }, index) in grid" :key="index" :points="gridTile(u, v)"
        :class="['iso-floor', { 'iso-editable': editable }]" @click="editable && emit('edit', fromView(u, v))" />
      <g v-for="face in iso" :key="face.key">
        <polygon :points="face.polygon" :fill="face.cap ? `url(#${hatch})` : undefined"
          :class="[face.cap ? 'iso-cap' : `iso-axis-${face.axis}`, { 'iso-editable': editable }]"
          @click="changeFace(face)" />
        <path :d="face.outline" class="solid-edge" pointer-events="none" />
      </g>
    </svg>
  </section>
</template>
