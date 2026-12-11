<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { Project } from '../domain/project'
import { fitCamera, viewport, zoomCamera, type AxesMode, type Camera } from '../domain/viewport'
import type { GeometryBounds } from '../domain/geometry'
import type { Instrument } from '../domain/timeline'
import DrawingPaper from './DrawingPaper.vue'
import SolutionGeometry from './SolutionGeometry.vue'
import DihedralGeometry from './DihedralGeometry.vue'
import { canvasGestures } from '../domain/canvas-gestures'
import type { TechnicalPart } from '../domain/technical-scene'

const props = withDefaults(defineProps<{
  project: Project; animatedIds: string[]; progress: number; label: string
  instruments: boolean; highlighted: string[]; display: 'all' | 'result' | 'focus'; grid: boolean; profile: boolean
  fitBounds?: GeometryBounds | null; axes?: AxesMode; instrument?: Instrument; secondaryInstrument?: Instrument; interactive?: boolean
  selected?: string | null; hidden?: boolean; unfoldedPlane?:number; part?:TechnicalPart|null
}>(), { interactive: true })
const emit = defineEmits<{ select: [id: string, part?:TechnicalPart] }>()
const camera = defineModel<Camera>({ required: true })
const svg = ref<SVGSVGElement | null>(null)
const size = ref({ width: 400, height: 320 })
const frame = computed(() => viewport(
  props.fitBounds ? fitCamera(props.fitBounds, size.value) : camera.value, size.value,
))
let observer: ResizeObserver
let drag: { id: number; x: number; y: number; camera: Camera } | null = null
const gestures = canvasGestures(() => camera.value, next => { camera.value = next }, () => frame.value.scale, (x,y) => {
  const rect = svg.value?.getBoundingClientRect()
  return rect ? [frame.value.bounds.minX+(x-rect.left)*frame.value.scale, frame.value.bounds.maxY-(y-rect.top)*frame.value.scale] : camera.value.center
})

onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width && entry.contentRect.height) {
      size.value = { width: entry.contentRect.width, height: entry.contentRect.height }
    }
  })
  if (svg.value) observer.observe(svg.value)
  window.addEventListener('pointerup', gestures.endPen)
  window.addEventListener('pointercancel', gestures.endPen)
})
onUnmounted(() => {
  observer?.disconnect()
  window.removeEventListener('pointerup', gestures.endPen)
  window.removeEventListener('pointercancel', gestures.endPen)
})

function start(event: PointerEvent) {
  if (!props.interactive || event.button !== 0 || drag) return
  if (svg.value && gestures.down(event,svg.value)) return
  if(pick(event.target as Element)) return
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, camera: camera.value }
  svg.value?.setPointerCapture(event.pointerId)
}
function pick(element?:Element) {
  const marker=element?.closest?.('[data-projection-id]')?.getAttribute('data-projection-id')
  if(!marker) return false
  const face=element?.getAttribute('data-technical-face'), edge=element?.getAttribute('data-technical-edge')
  emit('select',marker,face?{id:marker,kind:'face',key:face}:edge?{id:marker,kind:'edge',key:edge}:undefined)
  return true
}

function move(event: PointerEvent) {
  if (gestures.move(event)) return
  if (drag?.id !== event.pointerId) return
  camera.value = {
    ...drag.camera,
    center: [
      drag.camera.center[0] - (event.clientX - drag.x) * frame.value.scale,
      drag.camera.center[1] + (event.clientY - drag.y) * frame.value.scale,
    ],
  }
}

function end(event: PointerEvent) {
  const { handled, tap } = gestures.end(event)
  if (handled) {
    if(tap) pick(tap.target as Element)
    return
  }
  if (drag?.id === event.pointerId) drag = null
}

function wheel(event: WheelEvent) {
  if (!props.interactive) return
  event.preventDefault()
  const rect = svg.value?.getBoundingClientRect()
  if (!rect) return
  const { bounds, scale } = frame.value
  camera.value = zoomCamera(camera.value, event.deltaY < 0 ? 1.12 : 1 / 1.12, [
    bounds.minX + (event.clientX - rect.left) * scale,
    bounds.maxY - (event.clientY - rect.top) * scale,
  ])
}
</script>

<template>
  <svg
    ref="svg" class="solution-canvas" :viewBox="frame.viewBox" role="img" :aria-label="label"
    @pointerdown="start" @pointermove="move" @pointerup="end" @pointercancel="end" @lostpointercapture="end"
    @wheel="wheel"
  >
    <g transform="scale(1 -1)">
      <DrawingPaper :setup="project.canvas" :bounds="frame.bounds" :scale="frame.scale" :grid="grid" :axes="axes" />
      <DihedralGeometry v-if="project.canvas.base === 'ground-line'" :entities="project.scene.entities"
        :bounds="frame.bounds"
        :scale="frame.scale" :profile="profile" :highlighted="highlighted" :display="display"
        :selected="selected" :pickable="interactive" :hidden="hidden" :unfolded-plane="unfoldedPlane" :part="part"
        :excluded="progress <= 0 ? animatedIds : []" :animated="animatedIds" :progress="progress" />
      <SolutionGeometry v-else
        :project="project" :animated-ids="animatedIds" :progress="progress" :instruments="instruments"
        :highlighted="highlighted" :display="display" :bounds="frame.bounds" :scale="frame.scale" :instrument="instrument"
        :secondary-instrument="secondaryInstrument"
      />
    </g>
  </svg>
</template>
