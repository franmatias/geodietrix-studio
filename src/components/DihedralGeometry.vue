<script setup lang="ts">
import { computed } from 'vue'
import { profileOrigin, projectDihedralPoint } from '../domain/dihedral'
import { planeTrace, resolvePlane } from '../domain/dihedral-plane'
import type { GeometryBounds } from '../domain/geometry'
import type { Coordinates, Entity } from '../domain/project'
import DrawingLabels from './DrawingLabels.vue'

const props = defineProps<{
  entities: Record<string, Entity>; scale: number; selected?: string | null; excluded?: string[]
  highlighted?: string[]; display?: 'all' | 'result' | 'focus'; overlay?: boolean
  draft?: { elevation: Coordinates; plan: Coordinates } | null; profile?: boolean; pickable?: boolean; bounds: GeometryBounds
}>()
const points = computed(() => Object.entries(props.entities).flatMap(([id, entity]) =>
  entity.type === 'd-point' && entity.visible !== false && !props.excluded?.includes(id)
    && (!props.overlay || entity.role !== 'data') && (props.display !== 'result' || entity.role !== 'aux')
    ? [{ id, entity, ...projectDihedralPoint(entity.coords) }] : [],
))
const planes = computed(() => Object.entries(props.entities).flatMap(([id, entity]) => {
  if (entity.type !== 'd-plane' || entity.visible === false || props.excluded?.includes(id) ||
    (props.overlay && entity.role === 'data') || (props.display === 'result' && entity.role === 'aux')) return []
  const plane = resolvePlane(entity, props.entities)
  if (!plane) return []
  const views = props.profile ? ['elevation', 'plan', 'profile'] as const : ['elevation', 'plan'] as const
  const traces = views.flatMap((view) => {
    const bounds = view === 'profile'
      ? { ...props.bounds, minX: Math.max(props.bounds.minX, profileOrigin - 62), maxX: Math.min(props.bounds.maxX, profileOrigin + 62) }
      : { ...props.bounds, maxX: props.profile ? Math.min(props.bounds.maxX, profileOrigin - 63) : props.bounds.maxX }
    if (bounds.maxX <= bounds.minX) return []
    const trace = planeTrace(plane, view, bounds)
    if (!trace) return []
    const [a, b] = trace
    const label = `${view === 'elevation' ? 'v' : view === 'plan' ? 'h' : 'p'}${entity.label ?? 'α'}`
    return [{ view, a, b, label }]
  })
  return [{ id, traces }]
}))
</script>

<template>
  <g class="dihedral-geometry" pointer-events="none">
    <DrawingLabels :entities="entities" :scale="scale" :selected="selected" :excluded="excluded"
      :highlighted="highlighted" :display="display" :overlay="overlay" :pickable="pickable" />
    <path v-if="profile" :d="`M${profileOrigin} -68v136`" class="projection-guide" />
    <g v-for="({ id, traces }) in planes" :key="id" :data-projection-id="id"
      :class="{ 'projection-active': selected === id, 'projection-muted': display === 'focus' && selected !== id && !highlighted?.includes(id) }">
      <g v-for="trace in traces" :key="trace.view" :class="`plane-trace trace-${trace.view}`">
        <line :x1="trace.a[0]" :y1="trace.a[1]" :x2="trace.b[0]" :y2="trace.b[1]" :pointer-events="pickable ? 'stroke' : undefined" />
        <text :x="trace.a[0] * .24 + trace.b[0] * .76" :y="-(trace.a[1] * .24 + trace.b[1] * .76) - 6 * scale" :font-size="11 * scale" transform="scale(1 -1)">{{ trace.label }}</text>
      </g>
    </g>
    <g v-for="({ id, entity, elevation, plan, profile: side }, index) in points" :key="id" :data-projection-id="id"
      :class="{ 'projection-selected': selected === id || highlighted?.includes(id), 'projection-active': selected === id, 'projection-muted': display === 'focus' && selected !== id && !highlighted?.includes(id) }">
      <line :x1="elevation[0]" :x2="plan[0]" :y1="elevation[1]" :y2="plan[1]" class="projection-guide" />
      <circle :cx="elevation[0]" :cy="elevation[1]" :r="4 * scale" class="projection-elevation" :pointer-events="pickable ? 'all' : undefined" />
      <circle :cx="plan[0]" :cy="plan[1]" :r="4 * scale" class="projection-plan" :pointer-events="pickable ? 'all' : undefined" />
      <text :x="elevation[0] + 8 * scale" :y="-elevation[1] - (8 + index % 2 * 4) * scale" :font-size="12 * scale" transform="scale(1 -1)">{{ entity.label }}′</text>
      <text :x="plan[0] + 8 * scale" :y="-plan[1] + (13 + index % 2 * 4) * scale" :font-size="12 * scale" transform="scale(1 -1)">{{ entity.label }}</text>
      <template v-if="profile">
        <line :x1="elevation[0]" :x2="profileOrigin + side[0]" :y1="elevation[1]" :y2="side[1]" class="projection-guide" />
        <circle :cx="profileOrigin + side[0]" :cy="side[1]" :r="4 * scale" class="projection-profile" :pointer-events="pickable ? 'all' : undefined" />
        <text :x="profileOrigin + side[0] + 8 * scale" :y="-side[1] - 8 * scale" :font-size="12 * scale" transform="scale(1 -1)">{{ entity.label }}″</text>
      </template>
    </g>
    <g v-if="draft" class="projection-draft">
      <line :x1="draft.elevation[0]" :x2="draft.plan[0]" :y1="draft.elevation[1]" :y2="draft.plan[1]" class="projection-guide" />
      <circle :cx="draft.elevation[0]" :cy="draft.elevation[1]" :r="4 * scale" class="projection-elevation" />
      <circle :cx="draft.plan[0]" :cy="draft.plan[1]" :r="4 * scale" class="projection-plan" />
    </g>
  </g>
</template>
