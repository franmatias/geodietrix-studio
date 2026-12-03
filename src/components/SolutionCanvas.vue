<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { Project } from '../domain/project'
import { viewport, zoomCamera, type AxesMode, type Camera } from '../domain/viewport'
import type { Instrument } from '../domain/timeline'
import DrawingPaper from './DrawingPaper.vue'
import SolutionGeometry from './SolutionGeometry.vue'
import DihedralGeometry from './DihedralGeometry.vue'

const props = withDefaults(defineProps<{
  project: Project; animatedIds: string[]; progress: number; label: string
  instruments: boolean; highlighted: string[]; display: 'all' | 'result' | 'focus'; grid: boolean; profile: boolean
  axes?: AxesMode; instrument?: Instrument; interactive?: boolean
  selected?: string | null
}>(), { interactive: true })
const emit = defineEmits<{ select: [id: string] }>()
const camera = defineModel<Camera>({ required: true })
const svg = ref<SVGSVGElement | null>(null)
const size = ref({ width: 400, height: 320 })
const frame = computed(() => viewport(camera.value, size.value))
let observer: ResizeObserver
let drag: { id: number; x: number; y: number; camera: Camera } | null = null

onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width && entry.contentRect.height) {
      size.value = { width: entry.contentRect.width, height: entry.contentRect.height }
    }
  })
  if (svg.value) observer.observe(svg.value)
})
onUnmounted(() => observer?.disconnect())

function start(event: PointerEvent) {
  if (!props.interactive || event.button !== 0 || drag) return
  const marker = (event.target as Element).closest?.('[data-projection-id]')?.getAttribute('data-projection-id')
  if (marker) {
    emit('select', marker)
    return
  }
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, camera: camera.value }
  svg.value?.setPointerCapture(event.pointerId)
}

function move(event: PointerEvent) {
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
        :selected="selected" :pickable="interactive"
        :excluded="progress <= 0 ? animatedIds : []" />
      <SolutionGeometry v-else
        :project="project" :animated-ids="animatedIds" :progress="progress" :instruments="instruments"
        :highlighted="highlighted" :display="display" :bounds="frame.bounds" :scale="frame.scale" :instrument="instrument"
      />
    </g>
  </svg>
</template>
