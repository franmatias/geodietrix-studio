<script setup lang="ts">
import { polylineGeometry } from '../domain/polyline'
import { loosePart } from '../domain/polyline-project'
import { computed, useId } from 'vue'
import DraftingInstrument from './DraftingInstrument.vue'
import type { Instrument } from '../domain/timeline'
import { circularArc, clipStraightEntity, type GeometryBounds } from '../domain/geometry'
import { getCircleRadius, getPointEntities, linearAnnotation, segmentLabelMaps, type Coordinates, type Entity, type Project } from '../domain/project'
import { polygonPath, polygonVertices } from '../domain/polygon'
import { hatchIdFor, strokePaint } from '../domain/line-style'
import { conicPath, ellipsePath, sampleConic } from '../domain/conic'
import { sampleSpiral } from '../domain/spiral'
import { closedCurvePath } from '../domain/annotations'
import HatchDefinitions from './HatchDefinitions.vue'
import SegmentDimension from './SegmentDimension.vue'
import DrawingLabels from './DrawingLabels.vue'
import TechnicalGeometry from './TechnicalGeometry.vue'

const props = defineProps<{
  project: Project; bounds: GeometryBounds; scale: number
  animatedIds?: string[]; progress?: number; instruments?: boolean; instrument?: Instrument; secondaryInstrument?: Instrument
  highlighted?: string[]; display?: 'all' | 'result' | 'focus'; overlay?: boolean
}>()
const visible = (id: string, entity: Entity) =>
  entity.visible !== false && (!props.overlay || entity.role !== 'data') &&
  (props.display !== 'result' || entity.role !== 'aux') &&
  (!props.animatedIds?.includes(id) || (props.progress ?? 1) > 0)
const emphasis = (id: string, entity: Entity) => [
  `role-${entity.role}`,
  { 'is-highlighted': props.highlighted?.includes(id), 'is-muted': props.display === 'focus' && !props.highlighted?.includes(id) },
]
const points = computed(() => getPointEntities(props.project).filter(([id, entity]) => (entity.label||entity.showPoint) && visible(id, entity)))
const endLabels=computed(()=>segmentLabelMaps(props.project.scene.entities))

function widthGeometry(id:string,entity:Entity){
  if(entity.type==='polyline'&&entity.polyline.edges.some(edge=>edge.startWidth||edge.endWidth))return polylineGeometry(entity.polyline)
  if(!entity.style?.widthProfile)return undefined
  const part=loosePart(props.project,id)
  return part&&(part.edge.startWidth||part.edge.endWidth) ? polylineGeometry({vertices:[part.a,part.b],edges:[part.edge],closed:false}) : undefined
}
function point(id: string): Coordinates | null {
  const entity = props.project.scene.entities[id]
  return entity?.type === 'point' && entity.available !== false ? entity.at : null
}

type Stroke = { id: string; entity: Entity; start: Coordinates; end: Coordinates; radius: number; angle?: number; path?: string; sweep?: number }
const strokes = computed(() => Object.entries(props.project.scene.entities).flatMap<Stroke>(([id, entity]) => {
  if (entity.type === 'point' || entity.type === 'd-point' || entity.type === 'd-plane' || entity.type === 'technical' || entity.type === 'label' || !visible(id, entity)) return []
  if(entity.type==='polyline'){
    const {path}=polylineGeometry(entity.polyline), start=entity.polyline.vertices[0]
    return [{id,entity,start,end:entity.polyline.vertices.at(-1)!,radius:0,path}]
  }
  if (entity.type === 'polygon') {
    const vertices=polygonVertices(entity.polygon)
    return [{id,entity,start:vertices[0],end:vertices[0],radius:0,path:polygonPath(vertices)}]
  }
  if (entity.type === 'closed-curve') {
    return [{ id, entity, start: entity.vertices[0], end: entity.vertices[0], radius: 0, path: closedCurvePath(entity.vertices,entity.handles,entity.weights) }]
  }
  if (entity.type === 'conic') {
    const branches = sampleConic(entity.curve)
    return [{ id, entity, start: branches[0][0], end: branches[0].at(-1)!, radius: 0, path: entity.curve.kind==='ellipse'?ellipsePath(entity.curve):conicPath(branches,false) }]
  }
  if (entity.type === 'spiral') {
    const points = sampleSpiral(entity.curve)
    return [{ id, entity, start: points[0], end: points.at(-1)!, radius: 0, path: conicPath([points], false) }]
  }
  if (entity.type === 'circle') {
    const center = point(entity.center)
    const radius = getCircleRadius(props.project, entity)
    if (!center || !radius) return []
    const through = typeof entity.radius === 'number' ? null : point(entity.radius.through)
    const angle = through ? Math.atan2(through[1] - center[1], through[0] - center[0]) : 0
    return [{ id, entity, start: center, end: center, radius, angle }]
  }
  const start = point(entity.from)
  const end = point(entity.to)
  if (!start || !end) return []
  if (entity.type === 'arc') {
    const center = point(entity.center)
    if (!center) return []
    const arc = circularArc(center, start, end, entity.ccw, entity.arc)
    return arc ? [{ id, entity, ...arc, start: center }] : []
  }
  const ends = entity.type === 'segment' ? [start, end] : clipStraightEntity(start, end, props.bounds, entity.type)
  return ends ? [{ id, entity, start: ends[0], end: ends[1], radius: 0 }] : []
}))
const markedPoints = computed(() => new Set(strokes.value.flatMap(({ entity }) => entity.type === 'segment' ? [
  ...(entity.marks?.from ? [entity.from] : []), ...(entity.marks?.to ? [entity.to] : []),
] : [])))
const annotations = computed(() => new Map(strokes.value.flatMap(({ entity, id }) => {
  const annotation = !animated(id) && linearAnnotation(entity, props.project.scene.entities, endLabels.value)
  return annotation ? [[id, annotation] as const] : []
})))
const labelledPoints = computed(() => new Set([...annotations.value.values()].flatMap(annotation => annotation.managedIds)))
const strokeWidths=computed(()=>new Map(strokes.value.map(stroke=>[stroke.id,widthGeometry(stroke.id,stroke.entity)])))
const activeStroke = computed(() => props.instruments && (props.progress ?? 1) < 1
  ? strokes.value.find(({ id, entity }) => entity.type !== 'conic' && entity.type !== 'spiral' && entity.type !== 'closed-curve' && entity.type!=='polygon' && entity.type!=='polyline' && props.animatedIds?.includes(id)) : undefined)
const activePoint = computed(() => props.instruments && (props.progress ?? 1) < 1
  ? points.value.find(([id]) => props.animatedIds?.includes(id))?.[1] : undefined)
const animated = (id: string) => props.animatedIds?.includes(id) && (props.progress ?? 1) < 1
const pointProgress = (id: string) => animated(id) ? props.progress ?? 1 : 1
const strokeProgress = computed(() => {
  const progress = props.progress ?? 1
  return props.instruments ? Math.min(1, Math.max(0, (progress - .18) / .70)) : progress
})
function dashOffset(id: string) {
  return animated(id) ? 100 * (1 - strokeProgress.value) : undefined
}
const maskId = useId()
const patternedStroke = computed(() => strokes.value.find(({ id, entity }) =>
  animated(id) && (entity.style?.dash === 'dashed' || entity.style?.dash === 'dash-dot'),
))
function strokePath(stroke: Stroke) {
  if (stroke.path) return stroke.path
  const [x, y] = stroke.start
  if (!stroke.radius) return `M${x} ${y}L${stroke.end[0]} ${stroke.end[1]}`
  const { radius, angle = 0 } = stroke
  const dx = radius * Math.cos(angle)
  const dy = radius * Math.sin(angle)
  return `M${x + dx} ${y + dy}A${radius} ${radius} 0 0 1 ${x - dx} ${y - dy}A${radius} ${radius} 0 0 1 ${x + dx} ${y + dy}`
}
function renderedPaint(stroke: Stroke) {
  const style = strokePaint(stroke.entity.style,hatchIdFor(maskId,stroke.id))
  const tracing = animated(stroke.id)
  return {
    ...style,
    fill: !tracing && (stroke.entity.type === 'circle' || stroke.entity.type === 'closed-curve' || stroke.entity.type==='polygon' || (stroke.entity.type==='polyline'&&stroke.entity.polyline.closed) ||
      (stroke.entity.type === 'conic' && stroke.entity.curve.kind === 'ellipse')) ? style?.fill : undefined,
    strokeDasharray: tracing && patternedStroke.value?.id !== stroke.id ? '100 100' : style?.strokeDasharray,
  }
}
function usesMask(id: string) { return patternedStroke.value?.id === id }
function pathLength(stroke: Stroke) {
  return usesMask(stroke.id) || (stroke.entity.style?.dash && !animated(stroke.id)) ? undefined : 100
}
const guide = computed<Instrument>(() => {
  if (props.instrument?.startsWith('extension:')) return props.instrument
  if (activeStroke.value?.radius) return 'compass'
  if (!props.instrument && activeStroke.value && ['segment', 'line'].includes(activeStroke.value.entity.type)) {
    const id = activeStroke.value.id
    const operation = props.project.operations.find((item) => item.outputs.some((output) => output.id === id))
    if (operation?.type === 'parallel-segment' || operation?.type === 'perpendicular-segment' || operation?.type === 'parallel-line' || operation?.type === 'perpendicular-line') return 'set-square'
  }
  return props.instrument ?? 'ruler'
})
</script>

<template>
  <g class="solution-geometry" pointer-events="none">
    <HatchDefinitions :entities="project.scene.entities" :prefix="maskId" />
    <TechnicalGeometry :entities="project.scene.entities" :scale="scale" :display="display" :overlay="overlay" :animated="animatedIds" :progress="progress"
      :excluded="(progress??1)<=0?animatedIds:undefined" />
    <defs v-if="patternedStroke">
      <mask :id="maskId" maskUnits="userSpaceOnUse" :x="bounds.minX - scale * 12" :y="bounds.minY - scale * 12"
        :width="bounds.maxX - bounds.minX + scale * 24" :height="bounds.maxY - bounds.minY + scale * 24">
        <path v-if="strokeProgress > 0" :d="strokePath(patternedStroke)" pathLength="100" fill="none" stroke="white" stroke-width="12"
          vector-effect="non-scaling-stroke" stroke-dasharray="100 100" :stroke-dashoffset="dashOffset(patternedStroke.id)" />
      </mask>
    </defs>
    <g v-for="stroke in strokes" :key="stroke.id" :class="emphasis(stroke.id, stroke.entity)"
      :mask="usesMask(stroke.id) ? `url(#${maskId})` : undefined">
      <path v-if="stroke.path" :d="stroke.path" :stroke-opacity="strokeWidths.get(stroke.id)?0:undefined" :pathLength="pathLength(stroke)"
        :style="renderedPaint(stroke)" :stroke-dashoffset="usesMask(stroke.id) ? undefined : dashOffset(stroke.id)" />
      <circle
        v-else-if="stroke.radius"
        :cx="stroke.start[0]" :cy="stroke.start[1]" :r="stroke.radius"
        :transform="`rotate(${(stroke.angle ?? 0) * 180 / Math.PI} ${stroke.start[0]} ${stroke.start[1]})`"
        :pathLength="pathLength(stroke)" :style="renderedPaint(stroke)" :stroke-opacity="strokeWidths.get(stroke.id)?0:undefined"
        :stroke-dashoffset="usesMask(stroke.id) ? undefined : dashOffset(stroke.id)"
      />
      <line
        v-else :stroke-opacity="strokeWidths.get(stroke.id)?0:undefined" :x1="stroke.start[0]" :y1="stroke.start[1]" :x2="stroke.end[0]" :y2="stroke.end[1]"
        :pathLength="pathLength(stroke)" :style="renderedPaint(stroke)"
        :stroke-dashoffset="usesMask(stroke.id) ? undefined : dashOffset(stroke.id)"
      />
      <path v-if="strokeWidths.get(stroke.id)?.bare" :d="strokeWidths.get(stroke.id)?.bare" :style="{...renderedPaint(stroke),fill:'none'}" />
      <path v-for="(width,i) in strokeWidths.get(stroke.id)?.widths" :key="i" :d="width"
        :fill="stroke.entity.style?.color ?? ('var(--line-tone-'+(stroke.entity.style?.tone??stroke.entity.role)+')')"
        :opacity="stroke.entity.style?.opacity" />
      <SegmentDimension v-if="annotations.get(stroke.id)?.displayed" :ends="annotations.get(stroke.id)!.ends"
        :marks="annotations.get(stroke.id)!.marks" :labels="annotations.get(stroke.id)!.labels" :scale="scale"
        :color="stroke.entity.style?.color" />
    </g>
    <DrawingLabels :entities="project.scene.entities" :scale="scale" :display="display" :overlay="overlay"
      :highlighted="highlighted" :excluded="(progress ?? 1) <= 0 ? animatedIds : []" />
    <g v-for="[id, entity] in points" :key="id" :class="['solution-node', ...emphasis(id, entity)]">
      <circle v-if="!markedPoints.has(id)" :cx="entity.at[0]" :cy="entity.at[1]" :r="3 * scale" :opacity="Math.min(1, Math.max(0, (pointProgress(id) - .22) / .28))" />
      <text v-if="entity.label && !labelledPoints.has(id)" class="point-label" :opacity="Math.min(1, Math.max(0, (pointProgress(id) - .55) / .33))" :x="entity.at[0] + 8 * scale" :y="-entity.at[1] - 8 * scale" :font-size="12 * scale" transform="scale(1 -1)">{{ entity.label }}</text>
    </g>
    <DraftingInstrument v-if="activeStroke && secondaryInstrument && secondaryInstrument !== guide"
      :kind="secondaryInstrument" :start="activeStroke.start" :end="activeStroke.end" :scale="scale"
      :progress="progress ?? 1" support />
    <DraftingInstrument v-if="activeStroke" :kind="guide" :start="activeStroke.start" :end="activeStroke.end"
      :angle="activeStroke.angle" :radius="activeStroke.radius" :sweep="activeStroke.sweep" :scale="scale" :progress="progress ?? 1" />
    <DraftingInstrument v-else-if="activePoint" :kind="instrument ?? 'pencil'" :start="activePoint.at" :end="activePoint.at"
      :scale="scale" :progress="progress ?? 1" />
  </g>
</template>
