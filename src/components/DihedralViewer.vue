<script setup lang="ts">
import { computed, ref } from 'vue'
import { dihedralQuadrant } from '../domain/dihedral'
import { spatialProjector, spatialViews, type Orbit } from '../domain/dihedral-camera'
import type { Entity, SpatialCoordinates } from '../domain/project'
import { planeTrace, resolvePlane } from '../domain/dihedral-plane'

const props = defineProps<{ entities: Record<string, Entity>; selected: string | null }>()
const emit = defineEmits<{ select: [id: string] }>()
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
const points = computed(() => Object.entries(props.entities).flatMap(([id, entity]) =>
  entity.type === 'd-point' && entity.visible !== false ? [{ id, label: entity.label || 'Punto', coords: entity.coords }] : [],
))
const limit = computed(() => points.value.reduce((largest, { coords }) =>
  Math.max(largest, Math.abs(coords[0]) + 13, Math.abs(coords[1]) + 13, Math.abs(coords[2]) + 13), 55))
const project = computed(() => spatialProjector(orbit.value))
function projected(point: SpatialCoordinates) {
  const result = project.value([point[0] - target.value[0], point[1] - target.value[1], point[2] - target.value[2]])
  const scale = 100 / limit.value * zoom.value
  return { x: result.x * scale, y: -result.y * scale, depth: result.depth }
}
const markers = computed(() => points.value.map((point) => ({ ...point, ...projected(point.coords) }))
  .sort((a, b) => a.depth - b.depth))
const studyPlanes = computed(() => Object.entries(props.entities).flatMap(([id, entity]) => {
  if (entity.type !== 'd-plane' || entity.visible === false) return []
  const plane = resolvePlane(entity, props.entities)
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
    id, anchor: projected(anchor),
    polygon: coords.map((corner) => { const p = projected(corner); return `${p.x},${p.y}` }).join(' '),
  }))
})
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
const spatialTraces = computed(() => {
  if (!selectedPlane.value) return []
  const n = limit.value
  const { plane } = selectedPlane.value
  const bounds = { minX: -n, maxX: n, minY: -n, maxY: n }
  const traces = [
    { id: 'PH', segment: planeTrace(plane, 'plan', bounds)?.map(([x, y]) => [x, -y, 0] as const) },
    { id: 'PV', segment: planeTrace(plane, 'elevation', bounds)?.map(([x, z]) => [x, 0, z] as const) },
    { id: 'PP', segment: planeTrace(plane, 'profile', bounds, 0)?.map(([y, z]) => [0, y, z] as const) },
  ]
  return traces.flatMap(({ id, segment }) => segment ? [{ id, ...line(segment[0], segment[1]) }] : [])
})
const guides = computed(() => {
  if (!selectedPoint.value) return []
  const { coords } = selectedPoint.value
  const [x, y, z] = coords
  return [
    { id: 'PV', ...line(coords, [x, 0, z]), end: projected([x, 0, z]), label: `${selectedPoint.value.label}′` },
    { id: 'PH', ...line(coords, [x, y, 0]), end: projected([x, y, 0]), label: selectedPoint.value.label },
    { id: 'PP', ...line(coords, [0, y, z]), end: projected([0, y, z]), label: `${selectedPoint.value.label}″` },
  ]
})
let drag: { pointer: number; x: number; y: number; orbit: Orbit } | undefined
function begin(event: PointerEvent) {
  if (event.button !== 0 || drag) return
  drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, orbit: orbit.value }
  const svg = event.currentTarget as SVGSVGElement
  svg.setPointerCapture(event.pointerId)
}
function rotate(event: PointerEvent) {
  if (drag?.pointer !== event.pointerId) return
  view.value = null
  orbit.value = {
    azimuth: drag.orbit.azimuth + (event.clientX - drag.x) * .012,
    elevation: Math.min(Math.PI / 2, Math.max(-Math.PI / 2, drag.orbit.elevation + (event.clientY - drag.y) * .012)),
  }
}
function end(event: PointerEvent) {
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
          <text :x="guide.end.x + 5" :y="guide.end.y + 11">{{ guide.label }}</text>
        </g>
        <line v-for="trace in spatialTraces" :key="trace.id" :class="`guide-${trace.id}`"
          :x1="trace.x1" :y1="trace.y1" :x2="trace.x2" :y2="trace.y2" />
      </g>
      <g v-for="face in studyPlanes" :key="face.id" :class="['spatial-study-plane', { 'is-selected': selected === face.id }]">
        <polygon :points="face.polygon" @pointerdown.stop @click="emit('select', face.id)" />
        <text :x="face.x" :y="face.y">{{ face.label }}</text>
      </g>
      <g v-for="marker in markers" :key="marker.id" :class="['spatial-point', { 'is-selected': selected === marker.id }]"
        @pointerdown.stop @click="emit('select', marker.id)">
        <circle :cx="marker.x" :cy="marker.y" r="11" class="spatial-hit" />
        <circle :cx="marker.x" :cy="marker.y" :r="selected === marker.id ? 6 : 4" />
        <text :x="marker.x + 8" :y="marker.y - 7">{{ marker.label }}</text>
      </g>
    </svg>
    <div v-if="points.length || studyPlanes.length" class="spatial-points" role="group" aria-label="Seleccionar elemento en el visor">
      <button v-for="point in points" :key="point.id" class="studio-button" type="button" :aria-pressed="selected === point.id"
        @click="emit('select', point.id)">{{ point.label }}</button>
      <button v-for="face in studyPlanes" :key="face.id" class="studio-button" type="button" :aria-pressed="selected === face.id"
        @click="emit('select', face.id)">{{ face.label }}</button>
      <span v-if="selectedPlane" class="spatial-coords">{{ selectedPlane.label }} · Trazas del plano</span>
      <span v-if="selectedPoint" class="spatial-coords">{{ selectedPoint.label }} ({{ selectedPoint.coords.map((value) => Number(value.toFixed(2))).join(', ') }}) mm
        · {{ dihedralQuadrant(selectedPoint.coords) ? `Cuadrante ${dihedralQuadrant(selectedPoint.coords)}` : 'En un plano de proyección' }}</span>
    </div>
    <p v-else class="spatial-coords">Dibuja un punto o avanza un paso en la solución para verlo en el espacio.</p>
  </div>
</template>
