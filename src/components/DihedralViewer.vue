<script setup lang="ts">
import { computed, ref } from 'vue'
import { dihedralQuadrant } from '../domain/dihedral'
import { spatialProjector, spatialViews, type Orbit } from '../domain/dihedral-camera'
import type { Entity, SpatialCoordinates } from '../domain/project'
import { planeTrace, resolvePlane, traceToSpace } from '../domain/dihedral-plane'
import { linePath, resolveTechnical, type DepthTransform, type TechnicalPart, type VisibilitySpan } from '../domain/technical-scene'
import { useTechnicalProjections } from '../domain/technical-projections'
import { rotateSpatial } from '../domain/technical-tools'

const props = defineProps<{ entities: Record<string, Entity>; selected: string | null; editable?: boolean; hidden?: boolean; fold?: number; unfoldedPlane?:number; part?:TechnicalPart|null }>()
const emit = defineEmits<{ select: [id: string, part?:TechnicalPart]; move: [id: string, coords: SpatialCoordinates];
  preview: [value:{id:string;coords:SpatialCoordinates}|null] }>()
const moving = ref<{ id: string; coords: SpatialCoordinates } | null>(null)
const scene = computed<Record<string, Entity>>(() => {
  const draft = moving.value
  const point = draft && props.entities[draft.id]
  return draft && point?.type === 'd-point' ? { ...props.entities, [draft.id]: { ...point, coords: [...draft.coords] } } : props.entities
})
const presets = [
  { id: 'orbit', name: 'Isométrica' }, { id: 'elevation', name: 'Alzado' },
  { id: 'plan', name: 'Planta' }, { id: 'profile', name: 'Perfil' },
] as const
const orbit = ref<Orbit>({ ...spatialViews.orbit })
const view = ref<keyof typeof spatialViews | null>('orbit')
const zoom = ref(1)
const target = ref<SpatialCoordinates>([0, 0, 0])
const planesVisible = ref(true)
const guidesVisible = ref(true)
const points = computed(() => Object.entries(scene.value).flatMap(([id, entity]) =>
  entity.type === 'd-point' && entity.visible !== false ? [{ id, label: entity.label ?? '', coords: entity.coords }] : [],
))
const limit = computed(() => Object.values(props.entities).reduce((largest, entity) =>
  entity.type==='d-point' ? Math.max(largest,...entity.coords.map(value=>Math.abs(value)+13)) : largest,55))
const project = computed(() => spatialProjector(orbit.value))
function projected(point: SpatialCoordinates) {
  const result = project.value([point[0] - target.value[0], point[1] - target.value[1], point[2] - target.value[2]])
  const scale = 100 / limit.value * zoom.value
  return { x: result.x * scale, y: -result.y * scale, depth: result.depth }
}
const markers = computed(() => points.value.map((point) => ({ ...point, ...projected(point.coords) }))
  .sort((a, b) => a.depth - b.depth))
const models = computed(() => Object.entries(scene.value).flatMap(([id, entity]) => {
  if (entity.type !== 'technical' || entity.visible === false) return []
  const model = resolveTechnical(entity, scene.value)
  if (!model?.spatial) return []
  if (model.fold && props.selected === id && props.fold !== undefined) {
    const { axis, point, angle } = model.fold
    model.spatial.splice(1,1,[...axis, rotateSpatial(point, axis, angle * props.fold), axis[0]])
  }
  return [{ id, entity, model, paths:model.spatial }]
}))
const orbitTransform = computed<DepthTransform>(() => {
  const origin = projected([0,0,0])
  const delta = (point: SpatialCoordinates) => {
    const { x, y, depth } = projected(point)
    return [x - origin.x, y - origin.y, depth - origin.depth] as const
  }
  return [[origin.x,origin.y,origin.depth],delta([1,0,0]),delta([0,1,0]),delta([0,0,1])]
})
function provisionalEdges(paths: SpatialCoordinates[][]): VisibilitySpan[] {
  return paths.flatMap((path,index) => {
    const projectedPath = path.map(projected)
    return projectedPath.slice(1).map(({x,y}, i) => ({
      points: [[projectedPath[i].x, projectedPath[i].y], [x,y]], hidden: false, edge: `${index+1}.${i+1}`,
    }))
  })
}
const geometry = computed(() => {
  return models.value.map(({id,entity,model,paths})=>{
    const faces = (model.faces ?? []).map(face => face.map(projected))
    const result = orbitReady.value ? orbitProjections.value.get(id)?.spatial : provisionalEdges(paths)
    const edges = (result ?? []).filter(edge => props.hidden !== false || !edge.hidden)
    return { id, label: entity.label || 'Construcción espacial', faces, edges }
  })
})
const facesInOrder=computed(()=>geometry.value.flatMap(item=>item.faces.map((points,i)=>({
  id:item.id,index:i+1,points,depth:points.reduce((sum,p)=>sum+p.depth/points.length,0),
}))).sort((a,b)=>a.depth-b.depth))
function selectPart(id: string, kind:TechnicalPart['kind'], key:string) {
  emit('select', id, {id,kind,key})
}
const studyPlanes = computed(() => Object.entries(scene.value).flatMap(([id, entity]) => {
  if (entity.type !== 'd-plane' || entity.visible === false) return []
  const plane = resolvePlane(entity, scene.value)
  if (!plane) return []
  const corners = plane.points.map(projected)
  return [{ id, label: entity.label ?? 'Plano', plane,
    polygon: corners.map(({ x, y }) => `${x},${y}`).join(' '),
    x: corners.reduce((sum, p) => sum + p.x / 3, 0), y: corners.reduce((sum, p) => sum + p.y / 3, 0),
    depth: corners.reduce((sum, p) => sum + p.depth / 3, 0) }]
}).sort((a, b) => a.depth - b.depth))
const planes = computed(() => {
  const n = limit.value
  const items: { id: string; coords: SpatialCoordinates[]; anchor: SpatialCoordinates }[] = [
    { id: 'PH', coords: [[-n, -n, 0], [n, -n, 0], [n, n, 0], [-n, n, 0]], anchor: [n * .77, n * .86, 0] },
    { id: 'PV', coords: [[-n, 0, -n], [n, 0, -n], [n, 0, n], [-n, 0, n]], anchor: [-n * .87, 0, n * .86] },
    { id: 'PP', coords: [[0, -n, -n], [0, n, -n], [0, n, n], [0, -n, n]], anchor: [0, n * .86, -n * .87] },
  ]
  return items.map(({ id, coords, anchor }) => ({
    id, anchor: projected(id==='PH'?foldHorizontal(anchor):anchor),
    polygon: coords.map((corner) => { const p = projected(id==='PH'?foldHorizontal(corner):corner); return `${p.x},${p.y}` }).join(' '),
  }))
})
function foldHorizontal([x,y,z]:SpatialCoordinates):SpatialCoordinates {
  const angle=(props.unfoldedPlane??0)*Math.PI/2
  return [x,y*Math.cos(angle),z-y*Math.sin(angle)]
}
const foldedMarkers=computed(()=>props.unfoldedPlane?points.value.map(point=>({
  id:point.id,...projected(foldHorizontal([point.coords[0],point.coords[1],0])),
})):[])
const quadrants = computed(() => {
  const n = limit.value * .72
  return [[n, n], [-n, n], [-n, -n], [n, -n]].map(([distance, height], index) => ({
    label: ['I', 'II', 'III', 'IV'][index], ...projected([-limit.value * .93, distance, height]),
  }))
})
function line(a: SpatialCoordinates, b: SpatialCoordinates) {
  const first = projected(a)
  const last = projected(b)
  return { x1: first.x, y1: first.y, x2: last.x, y2: last.y }
}
const ground = computed(() => line([-limit.value, 0, 0], [limit.value, 0, 0]))
const selectedPoint = computed(() => points.value.find(({ id }) => id === props.selected))
const selectedPlane = computed(() => studyPlanes.value.find(({ id }) => id === props.selected))
const tracePaths = computed(() => {
  if (!selectedPlane.value) return []
  const n = limit.value
  const { plane } = selectedPlane.value
  const bounds = { minX: -n, maxX: n, minY: -n, maxY: n }
  const traces = [{ id: 'PH', view: 'plan' }, { id: 'PV', view: 'elevation' }, { id: 'PP', view: 'profile' }] as const
  return traces.flatMap(({ id, view }) => {
    const segment = planeTrace(plane, view, bounds, 0)
    return segment ? [{ id, points: segment.map(point => traceToSpace(point, view, 0)) }] : []
  })
})
const traceId = '$plane-traces'
const { projections: orbitProjections, ready: orbitReady } = useTechnicalProjections(computed(() => ({
  ids: [...models.value.map(model => model.id), traceId],
  drawings: [...models.value.map(model => model.model), { spatial: tracePaths.value.map(trace => trace.points) }],
  transform: orbitTransform.value,
  work: models.value.reduce((sum, { model }) => sum + (model.faces?.length ?? 0) + (model.spatial?.length ?? 0), 0),
})))
const spatialTraces = computed(() => {
  const result = orbitReady.value ? orbitProjections.value.get(traceId)?.spatial : provisionalEdges(tracePaths.value.map(trace => trace.points))
  return (result ?? []).filter(span => props.hidden !== false || !span.hidden)
    .map(({ points: [[x1,y1],[x2,y2]], hidden, edge }, index) => ({
      id: tracePaths.value[Number(edge.split('.')[0]) - 1].id, index, x1, y1, x2, y2, hidden,
    }))
})
const guides = computed(() => {
  if (!selectedPoint.value) return []
  const { coords } = selectedPoint.value
  const [x, y, z] = coords
  return [
    { id: 'PV', ...line(coords, [x, 0, z]), end: projected([x, 0, z]), label: selectedPoint.value.label ? `${selectedPoint.value.label}′` : '' },
    { id: 'PH', ...line(coords, [x, y, 0]), end: projected([x, y, 0]), label: selectedPoint.value.label },
    { id: 'PP', ...line(coords, [0, y, z]), end: projected([0, y, z]), label: selectedPoint.value.label ? `${selectedPoint.value.label}″` : '' },
  ]
})
let drag: { pointer: number; x: number; y: number; orbit: Orbit } | undefined
let pointDrag: { pointer: number; id: string; at: DOMPoint; coords: SpatialCoordinates; scale: number } | undefined
function svgPoint(event: PointerEvent, svg: SVGSVGElement) {
  const transform = svg.getScreenCTM()
  return transform ? new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse()) : null
}
function beginPoint(event: PointerEvent, id: string) {
  if (event.button !== 0 || drag || pointDrag) return
  emit('select', id)
  const point = scene.value[id]
  if (!props.editable || point?.type !== 'd-point' || point.role === 'data' || point.locked) return
  const svg = (event.currentTarget as SVGGElement).ownerSVGElement
  const at = svg && svgPoint(event, svg)
  if (!svg || !at) return
  pointDrag = { pointer: event.pointerId, id, at, coords: point.coords, scale: limit.value / (100 * zoom.value) }
  svg.setPointerCapture(event.pointerId)
}
function begin(event: PointerEvent) {
  if (event.button !== 0 || drag) return
  drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, orbit: orbit.value }
  const svg = event.currentTarget as SVGSVGElement
  svg.setPointerCapture(event.pointerId)
}
function rotate(event: PointerEvent) {
  if (pointDrag?.pointer === event.pointerId) {
    const at = svgPoint(event, event.currentTarget as SVGSVGElement)
    if (!at) return
    const { azimuth, elevation } = orbit.value
    const x = (at.x - pointDrag.at.x) * pointDrag.scale
    const y = (pointDrag.at.y - at.y) * pointDrag.scale
    if (Math.hypot(x, y) < .02) { moving.value = null; emit('preview',null); return }
    const [a, b, c] = pointDrag.coords
    moving.value = { id: pointDrag.id, coords: [
      a + x * Math.cos(azimuth) + y * Math.sin(azimuth) * Math.sin(elevation),
      b + x * Math.sin(azimuth) - y * Math.cos(azimuth) * Math.sin(elevation),
      c + y * Math.cos(elevation),
    ] }
    emit('preview',moving.value)
    return
  }
  if (drag?.pointer !== event.pointerId) return
  view.value = null
  orbit.value = {
    azimuth: drag.orbit.azimuth + (event.clientX - drag.x) * .012,
    elevation: Math.min(Math.PI / 2, Math.max(-Math.PI / 2, drag.orbit.elevation + (event.clientY - drag.y) * .012)),
  }
}
function end(event: PointerEvent) {
  if (pointDrag?.pointer === event.pointerId) {
    if (event.type === 'pointerup' && moving.value) emit('move', moving.value.id, moving.value.coords)
    moving.value = null
    emit('preview',null)
    pointDrag = undefined
  }
  if (drag?.pointer === event.pointerId) drag = undefined
}
function setView(id: keyof typeof spatialViews) { view.value = id; orbit.value = { ...spatialViews[id] } }
function adjustZoom(factor: number) { zoom.value = Math.max(.5, Math.min(3, zoom.value * factor)) }
function centerView() {
  const positions = points.value.map(({ coords }) => coords)
  if (!positions.length) {
    target.value = [0, 0, 0]
    return
  }
  const axis = (index: number) => {
    const values = positions.map((point) => point[index])
    return Math.min(...values) / 2 + Math.max(...values) / 2
  }
  target.value = [axis(0), axis(1), axis(2)]
}
</script>

<template>
  <div class="dihedral-viewer">
    <div class="dihedral-viewer-controls">
      <div class="button-segments" role="group" aria-label="Cámara 3D">
        <button v-for="preset in presets" :key="preset.id" type="button" :aria-pressed="view === preset.id" @click="setView(preset.id)">{{ preset.name }}</button>
      </div>
      <button class="studio-button" type="button" :aria-pressed="planesVisible" @click="planesVisible = !planesVisible">Planos</button>
      <button class="studio-button" type="button" :aria-pressed="guidesVisible" @click="guidesVisible = !guidesVisible">Proyectantes</button>
      <div class="button-segments" role="group" aria-label="Zoom 3D">
        <button type="button" aria-label="Alejar vista 3D" @click="adjustZoom(1 / 1.2)">−</button>
        <button type="button" aria-label="Acercar vista 3D" @click="adjustZoom(1.2)">+</button>
        <button type="button" aria-label="Restablecer vista 3D" title="Restablecer vista" @click="zoom = 1; target = [0, 0, 0]; setView('orbit')">↺</button>
        <button type="button" aria-label="Centrar vista 3D" title="Centrar vista" @click="centerView">
          <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="3.1" /><path d="M9 2v3m0 8v3M2 9h3m8 0h3" /></svg>
        </button>
      </div>
    </div>
    <svg viewBox="-222 -167 444 334" class="dihedral-orbit" aria-label="Vista espacial diédrica. Arrastra para girar los planos."
      @pointerdown="begin" @pointermove="rotate" @pointerup="end" @pointercancel="end" @lostpointercapture="end"
      @wheel.prevent="adjustZoom($event.deltaY < 0 ? 1.12 : 1 / 1.12)">
      <g v-if="planesVisible">
        <g v-for="plane in planes" :key="plane.id" :class="`plane-${plane.id}`">
          <polygon :points="plane.polygon" />
          <text :x="plane.anchor.x" :y="plane.anchor.y">{{ plane.id }}</text>
        </g>
      </g>
      <line v-bind="ground" class="spatial-ground" />
      <text :x="ground.x2 + 5" :y="ground.y2" class="spatial-caption">LT</text>
      <g v-if="view === 'orbit' || view === null" class="spatial-quadrants">
        <text v-for="quadrant in quadrants" :key="quadrant.label" :x="quadrant.x" :y="quadrant.y">{{ quadrant.label }}</text>
      </g>
      <g v-if="guidesVisible" class="spatial-guides">
        <g v-for="guide in guides" :key="guide.id" :class="`guide-${guide.id}`">
          <line :x1="guide.x1" :y1="guide.y1" :x2="guide.x2" :y2="guide.y2" />
          <circle :cx="guide.end.x" :cy="guide.end.y" r="3" />
          <text v-if="guide.label" :x="guide.end.x + 5" :y="guide.end.y + 11">{{ guide.label }}</text>
        </g>
        <line v-for="trace in spatialTraces" :key="`${trace.id}-${trace.index}`" :class="`guide-${trace.id}`"
          :x1="trace.x1" :y1="trace.y1" :x2="trace.x2" :y2="trace.y2" :opacity="trace.hidden ? .38 : 1" />
      </g>
      <circle v-for="mark in foldedMarkers" :key="mark.id" :cx="mark.x" :cy="mark.y" r="3" class="spatial-folded-point" />
      <g v-for="face in studyPlanes" :key="face.id" :class="['spatial-study-plane', { 'is-selected': selected === face.id }]">
        <polygon :points="face.polygon" @pointerdown.stop @click="emit('select', face.id)" />
        <text :x="face.x" :y="face.y">{{ face.label }}</text>
      </g>
      <g class="spatial-technical">
        <polygon v-for="{id,index,points} in facesInOrder" :key="`${id}-${index}`" :points="points.map(p => `${p.x},${p.y}`).join(' ')"
          :class="{ 'part-selected': selected === id && part?.id === id && part.kind === 'face' && part.key === String(index) }"
          @pointerdown.stop @click="selectPart(id,'face',String(index))" />
      </g>
      <g v-for="item in geometry" :key="item.id" class="spatial-technical" :class="{ 'is-selected': selected === item.id }">
        <path v-for="(edge, i) in item.edges" :key="`edge-${i}`" :d="linePath(edge.points)" :stroke-dasharray="edge.hidden ? '4 3' : undefined"
          :class="{ 'part-selected': selected === item.id && part?.id === item.id && part.kind === 'edge' && part.key === edge.edge }"
          @pointerdown.stop @click="selectPart(item.id,'edge',edge.edge)" />
        <title>{{ item.label }}</title>
      </g>
      <g v-for="marker in markers" :key="marker.id" :class="['spatial-point', { 'is-selected': selected === marker.id }]"
        @pointerdown.stop="beginPoint($event, marker.id)">
        <circle :cx="marker.x" :cy="marker.y" r="11" class="spatial-hit" />
        <circle :cx="marker.x" :cy="marker.y" :r="selected === marker.id ? 6 : 4" />
        <text v-if="marker.label" :x="marker.x + 8" :y="marker.y - 7">{{ marker.label }}</text>
      </g>
    </svg>
    <div v-if="points.length || studyPlanes.length || geometry.length" class="spatial-points" role="group" aria-label="Seleccionar elemento en el visor">
      <button v-for="point in points" :key="point.id" class="studio-button" type="button" :aria-pressed="selected === point.id"
        @click="emit('select', point.id)">{{ point.label || 'Punto' }}</button>
      <button v-for="face in studyPlanes" :key="face.id" class="studio-button" type="button" :aria-pressed="selected === face.id"
        @click="emit('select', face.id)">{{ face.label }}</button>
      <button v-for="item in geometry" :key="item.id" class="studio-button" type="button" :aria-pressed="selected === item.id"
        @click="emit('select',item.id)">{{ item.label }}{{selected === item.id && part?.id === item.id ? ` · ${part.kind==='face'?'Cara':'Arista'} ${part.key}` : ''}}</button>
      <span v-if="selectedPlane" class="spatial-coords">{{ selectedPlane.label }} · Trazas del plano</span>
      <span v-if="selectedPoint" class="spatial-coords">{{ selectedPoint.label }} ({{ selectedPoint.coords.map((value) => Number(value.toFixed(2))).join(', ') }}) mm
        · {{ dihedralQuadrant(selectedPoint.coords) ? `Cuadrante ${dihedralQuadrant(selectedPoint.coords)}` : 'En un plano de proyección' }}</span>
    </div>
    <p v-else class="spatial-coords">Dibuja un punto o avanza un paso en la solución para verlo en el espacio.</p>
  </div>
</template>

<style scoped>
.spatial-technical polygon { fill: #45ac9b2b; cursor: pointer; }
.spatial-technical path { fill: none; stroke: var(--text, #24524d); stroke-width: 1.65; cursor: pointer; }
.spatial-technical.is-selected path { stroke: var(--accent, #18705f); stroke-width: 2; }
.spatial-technical .part-selected { fill: #45ac9b77; stroke: var(--accent, #18705f); stroke-width: 3; }
.spatial-technical path.part-selected { fill: none; stroke-width: 3; }
.spatial-folded-point { fill: var(--accent, #18705f); pointer-events: none; }
</style>
