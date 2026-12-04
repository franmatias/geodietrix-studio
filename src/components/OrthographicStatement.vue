<script setup lang="ts">
import { computed } from 'vue'
import type { Exercise } from '../domain/exercise'
import type { Coordinates } from '../domain/project'

const props = defineProps<{ views: NonNullable<Exercise['statement']['views']> }>()
const names = { front: 'Alzado', top: 'Planta', left: 'Perfil izquierdo' } as const
const format = new Intl.NumberFormat('es', { maximumFractionDigits: 2 })
const segment = ([x1, y1]: Coordinates, [x2, y2]: Coordinates) => ({ x1, y1, x2, y2 })
const diagrams = computed(() => props.views.map(view => ({
  ...view,
  edges: view.edges.map(({ from, to, hidden }) => ({ line: segment(from, to), hidden })),
  dimensions: view.dimensions.map(({ from, to, offset }) => {
    const horizontal = from[1] === to[1]
    const move = ([x, y]: Coordinates): Coordinates => horizontal ? [x, y + offset] : [x + offset, y]
    const a = move(from)
    const b = move(to)
    const x = (a[0] + b[0]) / 2
    const y = (a[1] + b[1]) / 2
    const ticks = [a, b].map(([u, v]) => segment([u - 1.5, v + 1.5], [u + 1.5, v - 1.5]))
    return {
      lines: [segment(a, b), segment(from, a), segment(to, b), ...ticks],
      x,
      y,
      rotation: horizontal ? undefined : `rotate(-90 ${x} ${y})`,
      label: format.format(Math.hypot(to[0] - from[0], to[1] - from[1])),
    }
  }),
})))
const viewBoxes = computed(() => {
  const linesFor = (view: (typeof diagrams.value)[number]) =>
    [...view.edges.map(({ line }) => line), ...view.dimensions.flatMap(({ lines }) => lines)]
  const lines = diagrams.value.flatMap(linesFor)
  const xs = lines.flatMap(({ x1, x2 }) => [x1, x2])
  const elevation = diagrams.value.filter(view => view.kind !== 'top').flatMap(linesFor)
  const plan = linesFor(diagrams.value.find(view => view.kind === 'top')!)
  const yBounds = (group: typeof lines) => {
    const ys = group.flatMap(({ y1, y2 }) => [y1, y2])
    return { top: Math.min(...ys), bottom: Math.max(...ys) }
  }
  const upper = yBounds(elevation)
  const lower = yBounds(plan)
  const margin = 7
  const x = Math.min(...xs) - margin
  const width = Math.max(...xs) - x + margin
  const height = Math.max(upper.bottom - upper.top, lower.bottom - lower.top) + margin * 2
  const projected = (top: number) => `${x} ${top - margin} ${width} ${height}`
  return { front: projected(upper.top), left: projected(upper.top), top: projected(lower.top) }
})
</script>

<template>
  <figure class="orthographic-statement" aria-label="Vistas acotadas">
    <figcaption>Vistas de la pieza · Cotas en mm</figcaption>
    <div v-for="view in diagrams" :key="view.kind" :class="`orthographic-${view.kind}`">
      <svg :viewBox="viewBoxes[view.kind]" role="img"
        :aria-label="view.dimensions.length ? `${names[view.kind]}. Cotas: ${view.dimensions.map(({ label }) => label).join(', ')} mm` : names[view.kind]">
        <line v-for="({ line, hidden }, index) in view.edges" :key="index" v-bind="line"
          :class="['ortho-model-edge', { 'ortho-hidden-edge': hidden }]" />
        <g v-for="(mark, index) in view.dimensions" :key="index" class="ortho-dimension">
          <line v-for="(line, part) in mark.lines" :key="part" v-bind="line" />
          <text :x="mark.x" :y="mark.y - 2" :transform="mark.rotation" text-anchor="middle" font-size="4.3">{{ mark.label }}</text>
        </g>
      </svg>
      <span>{{ names[view.kind] }}</span>
    </div>
  </figure>
</template>
