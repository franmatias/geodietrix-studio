<script setup lang="ts">
import { computed } from 'vue'
import { profileOrigin, projectDihedralPoint } from '../domain/dihedral'
import { planeTrace, resolvePlane, traceToSpace } from '../domain/dihedral-plane'
import type { GeometryBounds } from '../domain/geometry'
import type { Coordinates, Entity } from '../domain/project'
import DrawingLabels from './DrawingLabels.vue'
import TechnicalGeometry from './TechnicalGeometry.vue'
import { placeLabels } from '../domain/label-placement'
import { prepareVisibility, projectTechnicalDepth, projectViews, resolveTechnical, type TechnicalPart } from '../domain/technical-scene'

const props = defineProps<{
  entities: Record<string, Entity>; scale: number; selected?: string | null; excluded?: string[]
  highlighted?: string[]; display?: 'all' | 'result' | 'focus'; overlay?: boolean
  draft?: { elevation: Coordinates; plan: Coordinates } | null; profile?: boolean; pickable?: boolean; bounds: GeometryBounds
  hidden?:boolean; fold?:number; animated?:string[]; progress?:number; unfoldedPlane?:number; part?:TechnicalPart|null
}>()
const points = computed(() => Object.entries(props.entities).flatMap(([id, entity]) =>
  entity.type === 'd-point' && entity.visible !== false && !props.excluded?.includes(id)
    && (!props.overlay || entity.role !== 'data') && (props.display !== 'result' || entity.role !== 'aux')
    ? [{ id, entity, ...projectDihedralPoint(entity.coords) }] : [],
))
const projectionLabels = computed(() => placeLabels(points.value.flatMap(({id,entity,elevation,plan,profile:side}) => {
  if (!entity.label) return []
  return [
    { key:`${id}-elevation`, at:elevation, text:entity.label+'′', offset:entity.labelOffsets?.elevation },
    { key:`${id}-plan`, at:plan, text:entity.label, offset:entity.labelOffsets?.plan },
    ...(props.profile ? [{ key:`${id}-profile`, at:[profileOrigin+side[0],side[1]] as Coordinates,
      text:entity.label+'″', offset:entity.labelOffsets?.profile }] : []),
  ]
}),props.scale))
const planeEntries = computed(() => Object.entries(props.entities).filter(([,entity]) =>
  entity.type === 'd-plane' && entity.visible !== false))
const traceClippers = computed(() => {
  if (!planeEntries.value.length) return undefined
  const faces = Object.values(props.entities).flatMap(entity =>
    entity.type === 'technical' && entity.visible !== false ? resolveTechnical(entity, props.entities)?.faces ?? [] : [],
  )
  return new Map(projectViews(!!props.profile).map(view =>
    [view, prepareVisibility(faces, point => projectTechnicalDepth(point, view))],
  ))
})
const planes = computed(() => planeEntries.value.flatMap(([id, entity]) => {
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
    const label = entity.label === '' ? '' : `${view === 'elevation' ? 'v' : view === 'plan' ? 'h' : 'p'}${entity.label ?? 'α'}`
    const spans = traceClippers.value?.get(view)?.([[traceToSpace(a, view), traceToSpace(b, view)]]) ?? []
    return [{ view, a, b, label, spans: spans.filter(span => props.hidden !== false || !span.hidden) }]
  })
  return [{ id, traces }]
}))
</script>

<template>
  <g class="dihedral-geometry" pointer-events="none">
    <TechnicalGeometry :entities="entities" :scale="scale" :profile="profile" :selected="selected" :hidden="hidden" :fold="fold"
      :display="display" :overlay="overlay" :excluded="excluded" :interactive="pickable" :animated="animated" :progress="progress" :part="part" />
    <DrawingLabels :entities="entities" :scale="scale" :selected="selected" :excluded="excluded"
      :highlighted="highlighted" :display="display" :overlay="overlay" :pickable="pickable" />
    <path v-if="profile" :d="`M${profileOrigin} -68v136`" class="projection-guide" />
    <g v-for="({ id, traces }) in planes" :key="id" :data-projection-id="id"
      :class="{ 'projection-active': selected === id, 'projection-muted': display === 'focus' && selected !== id && !highlighted?.includes(id) }">
      <g v-for="trace in traces" :key="trace.view" :class="`plane-trace trace-${trace.view}`">
        <line v-for="({points:[a,b],hidden}, index) in trace.spans" :key="index"
          :x1="a[0]" :y1="a[1]" :x2="b[0]" :y2="b[1]" :class="{ 'trace-hidden': hidden }" :pointer-events="pickable ? 'stroke' : undefined" />
        <text v-if="trace.spans.length && trace.label" :x="trace.a[0] * .24 + trace.b[0] * .76" :y="-(trace.a[1] * .24 + trace.b[1] * .76) - 6 * scale" :font-size="11 * scale" transform="scale(1 -1)">{{ trace.label }}</text>
      </g>
    </g>
    <g v-for="{ id, elevation, plan, profile: side } in points" :key="id" :data-projection-id="id"
      :class="{ 'projection-selected': selected === id || highlighted?.includes(id), 'projection-active': selected === id, 'projection-muted': display === 'focus' && selected !== id && !highlighted?.includes(id) }">
      <line :x1="elevation[0]" :x2="plan[0]" :y1="elevation[1]" :y2="plan[1]" class="projection-guide" />
      <circle :cx="elevation[0]" :cy="elevation[1]" :r="4 * scale" class="projection-elevation" :pointer-events="pickable ? 'all' : undefined" />
      <circle :cx="plan[0]" :cy="plan[1]" :r="4 * scale" class="projection-plan" :pointer-events="pickable ? 'all' : undefined" />
      <circle v-if="unfoldedPlane" :cx="plan[0]" :cy="plan[1] * Math.sin(unfoldedPlane * Math.PI / 2)"
        :r="2.5 * scale" class="projection-plane-fold" />
      <template v-if="profile">
        <line :x1="elevation[0]" :x2="profileOrigin + side[0]" :y1="elevation[1]" :y2="side[1]" class="projection-guide" />
        <circle :cx="profileOrigin + side[0]" :cy="side[1]" :r="4 * scale" class="projection-profile" :pointer-events="pickable ? 'all' : undefined" />
      </template>
    </g>
    <text v-for="label in projectionLabels" :key="label.key" :x="label.position[0]" :y="-label.position[1]"
      :font-size="12 * scale" transform="scale(1 -1)">{{ label.text }}</text>
    <g v-if="draft" class="projection-draft">
      <line :x1="draft.elevation[0]" :x2="draft.plan[0]" :y1="draft.elevation[1]" :y2="draft.plan[1]" class="projection-guide" />
      <circle :cx="draft.elevation[0]" :cy="draft.elevation[1]" :r="4 * scale" class="projection-elevation" />
      <circle :cx="draft.plan[0]" :cy="draft.plan[1]" :r="4 * scale" class="projection-plan" />
    </g>
  </g>
</template>

<style scoped>
.projection-plane-fold { fill: var(--accent, #18705f); stroke: var(--text,#203a37); vector-effect: non-scaling-stroke; }
</style>
