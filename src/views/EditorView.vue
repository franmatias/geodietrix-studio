<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEditorStore } from '../stores/editor'
import { clipStraightEntity, midpoint } from '../domain/geometry'
import { getExerciseSolutionState, getExerciseStepOutputIds } from '../domain/exercise'
import { usePlayerStore } from '../stores/player'
import {
  getCircleRadius,
  type CircleEntity,
  type Coordinates,
  type LineEntity,
  type PointEntity,
  type RayEntity,
  type SegmentEntity,
} from '../domain/project'
import SolutionCanvas from '../components/SolutionCanvas.vue'

const GRID_STEP = 10
const { t, locale } = useI18n()
const editor = useEditorStore()
const player = usePlayerStore()
const canvas = ref<SVGSVGElement | null>(null)
const canvasSize = ref({ width: 900, height: 620 })
const center = ref<Coordinates>([0, 0])
const zoom = ref(1)
const pointer = ref<Coordinates>([0, 0])
const panStart = ref<{ clientX: number; clientY: number; center: Coordinates } | null>(null)
const draggingPoint = ref<string | null>(null)
const dragPosition = ref<Coordinates | null>(null)
const dragOrigin = ref<{ clientX: number; clientY: number } | null>(null)
const dragMoved = ref(false)
const hintIndex = ref(-1)
const playbackSpeed = ref(1200)
const isPlaying = ref(false)
const unitPerPixel = computed(() => 250 / (canvasSize.value.width * zoom.value / 2))
const viewWidth = computed(() => canvasSize.value.width * unitPerPixel.value)
const viewHeight = computed(() => canvasSize.value.height * unitPerPixel.value)
const visibleBounds = computed(() => ({
  minX: center.value[0] - viewWidth.value / 2,
  maxX: center.value[0] + viewWidth.value / 2,
  minY: center.value[1] - viewHeight.value / 2,
  maxY: center.value[1] + viewHeight.value / 2,
}))
const viewBox = computed(
  () =>
    `${center.value[0] - viewWidth.value / 2} ${-center.value[1] - viewHeight.value / 2} ${viewWidth.value} ${viewHeight.value}`,
)
const pointCount = computed(() => editor.points.length)
const segmentCount = computed(() => editor.segments.length)
const lineCount = computed(() => editor.lines.length)
const rayCount = computed(() => editor.rays.length)
const circleCount = computed(() => editor.circles.length)
const elementCount = computed(
  () =>
    pointCount.value +
    segmentCount.value +
    lineCount.value +
    rayCount.value +
    circleCount.value,
)
const selectedPoint = computed(() => {
  const entity = editor.selectedId ? editor.project.scene.entities[editor.selectedId] : null
  return entity?.type === 'point' ? entity : null
})
const selectedPointCanMove = computed(
  () => editor.selectedId !== null && editor.canMoveFreePoint(editor.selectedId),
)
const selectedCircle = computed(() => {
  const entity = editor.selectedId ? editor.project.scene.entities[editor.selectedId] : null
  return entity?.type === 'circle' ? entity : null
})
const selectedLinear = computed(() => {
  const entity = editor.selectedId ? editor.project.scene.entities[editor.selectedId] : null
  return entity?.type === 'segment' || entity?.type === 'line' || entity?.type === 'ray'
    ? entity
    : null
})
const pointCountLabel = computed(() =>
  pointCount.value === 1 ? t('app.onePoint') : t('app.points', { count: pointCount.value }),
)
const segmentCountLabel = computed(() =>
  segmentCount.value === 1
    ? t('app.oneSegment')
    : t('app.segments', { count: segmentCount.value }),
)
const lineCountLabel = computed(() =>
  lineCount.value === 1 ? t('app.oneLine') : t('app.lines', { count: lineCount.value }),
)
const rayCountLabel = computed(() =>
  rayCount.value === 1 ? t('app.oneRay') : t('app.rays', { count: rayCount.value }),
)
const circleCountLabel = computed(() =>
  circleCount.value === 1
    ? t('app.oneCircle')
    : t('app.circles', { count: circleCount.value }),
)
const activeExercise = computed(() => player.activeExercise)
const activeSolution = computed(() => player.activeSolution)
const solutionSteps = computed(() => activeSolution.value?.steps ?? [])
const currentStep = computed(() => {
  if (solutionSteps.value.length === 0) return null
  const index = Math.min(Math.max(player.completedSteps - 1, 0), solutionSteps.value.length - 1)
  return solutionSteps.value[index]
})
const solutionProject = computed(() =>
  activeExercise.value
    ? getExerciseSolutionState(activeExercise.value, player.completedSteps)
    : null,
)
const animatedOutputIds = computed(() => {
  if (player.completedSteps === 0) return []
  const lastCompletedStep = solutionSteps.value[player.completedSteps - 1]
  return lastCompletedStep ? getExerciseStepOutputIds(lastCompletedStep) : []
})
const currentHint = computed(() => currentStep.value?.hints[hintIndex.value] ?? null)
const exerciseTitle = computed(() =>
  activeExercise.value ? localize(activeExercise.value.meta.title) : '',
)
const exerciseStatement = computed(() =>
  activeExercise.value ? localize(activeExercise.value.statement.text) : '',
)
const stepInstruction = computed(() =>
  currentStep.value ? localize(currentStep.value.instruction) : '',
)
const stepExplanation = computed(() =>
  currentStep.value?.explanation ? localize(currentStep.value.explanation) : '',
)
const stepTitle = computed(() =>
  currentStep.value?.title ? localize(currentStep.value.title) : '',
)
const gridLines = computed(() => {
  if (!editor.gridVisible) return []
  const spacing = GRID_STEP
  const xStart = Math.floor((center.value[0] - viewWidth.value / 2) / spacing) * spacing
  const xEnd = center.value[0] + viewWidth.value / 2
  const yStart = Math.floor((center.value[1] - viewHeight.value / 2) / spacing) * spacing
  const yEnd = center.value[1] + viewHeight.value / 2
  const lines: { orientation: 'vertical' | 'horizontal'; value: number; major: boolean }[] = []
  for (let x = xStart; x <= xEnd; x += spacing) {
    lines.push({ orientation: 'vertical', value: x, major: x % 50 === 0 })
  }
  for (let y = yStart; y <= yEnd; y += spacing) {
    lines.push({ orientation: 'horizontal', value: y, major: y % 50 === 0 })
  }
  return lines
})

const tickStep = computed(() => {
  const pixelsPerUnit = 1 / unitPerPixel.value
  const steps = [1, 2, 5, 10, 20, 50, 100, 200]
  return steps.find((step) => step * pixelsPerUnit >= 50) ?? 200
})

function screenToWorld(event: PointerEvent): Coordinates {
  const bounds = canvas.value?.getBoundingClientRect()
  if (!bounds) return [0, 0]
  const x = center.value[0] + ((event.clientX - bounds.left) / bounds.width - 0.5) * viewWidth.value
  const y = center.value[1] - ((event.clientY - bounds.top) / bounds.height - 0.5) * viewHeight.value
  return [x, y]
}

function snap(point: Coordinates): Coordinates {
  if (!editor.snapToGrid) return point
  return [
    Math.round(point[0] / GRID_STEP) * GRID_STEP,
    Math.round(point[1] / GRID_STEP) * GRID_STEP,
  ]
}

function nearestPoint(point: Coordinates): [string, PointEntity] | null {
  const radius = 9 * unitPerPixel.value
  let nearest: [string, PointEntity] | null = null
  let distance = radius
  for (const candidate of editor.points) {
    const currentDistance = Math.hypot(candidate[1].at[0] - point[0], candidate[1].at[1] - point[1])
    if (currentDistance < distance) {
      nearest = candidate
      distance = currentDistance
    }
  }
  return nearest
}

function nearestCircle(point: Coordinates): [string, CircleEntity] | null {
  const radius = 9 * unitPerPixel.value
  let nearest: [string, CircleEntity] | null = null
  let distance = radius
  for (const candidate of editor.circles) {
    const center = circleCenter(candidate[1])
    const circleRadius = getCircleRadius(editor.project, candidate[1])
    if (!center || circleRadius === null) continue
    const currentDistance = Math.abs(
      Math.hypot(center[0] - point[0], center[1] - point[1]) - circleRadius,
    )
    if (currentDistance < distance) {
      nearest = candidate
      distance = currentDistance
    }
  }
  return nearest
}

type LinearEntity = SegmentEntity | LineEntity | RayEntity

function linearEndpoints(entity: LinearEntity): [Coordinates, Coordinates] | null {
  const start = pointPosition(entity.from)
  const through = pointPosition(entity.to)
  if (!start || !through) return null
  if (entity.type === 'segment') return [start, through]
  return clipStraightEntity(start, through, visibleBounds.value, entity.type)
}

function distanceToSegment(point: Coordinates, start: Coordinates, end: Coordinates): number {
  const dx = end[0] - start[0]
  const dy = end[1] - start[1]
  const lengthSquared = dx * dx + dy * dy
  const projection = lengthSquared === 0
    ? 0
    : Math.max(0, Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / lengthSquared))
  return Math.hypot(point[0] - start[0] - projection * dx, point[1] - start[1] - projection * dy)
}

function nearestLinear(point: Coordinates): [string, LinearEntity] | null {
  const tolerance = 9 * unitPerPixel.value
  let nearest: [string, LinearEntity] | null = null
  let nearestDistance = tolerance
  const candidates: [string, LinearEntity][] = [
    ...editor.segments,
    ...editor.lines,
    ...editor.rays,
  ]
  for (const candidate of candidates) {
    const endpoints = linearEndpoints(candidate[1])
    if (!endpoints) continue
    const distance = distanceToSegment(point, endpoints[0], endpoints[1])
    if (distance < nearestDistance) {
      nearest = candidate
      nearestDistance = distance
    }
  }
  return nearest
}

const linearPreview = computed(() => {
  const type = editor.tool
  const start = editor.segmentStartId ? pointPosition(editor.segmentStartId) : null
  if ((type !== 'line' && type !== 'ray') || !start) return null
  return clipStraightEntity(start, pointer.value, visibleBounds.value, type)
})
const midpointPreview = computed(() => {
  const start = editor.segmentStartId ? pointPosition(editor.segmentStartId) : null
  if (editor.tool !== 'midpoint' || !start) return null
  return midpoint(start, pointer.value)
})

function onPointerDown(event: PointerEvent) {
  if (editor.tool === 'pan' || event.button === 1) {
    panStart.value = {
      clientX: event.clientX,
      clientY: event.clientY,
      center: center.value,
    }
    canvas.value?.setPointerCapture(event.pointerId)
    return
  }
  if (editor.tool === 'select') {
    if (event.button !== 0) return
    const pointCandidate = nearestPoint(screenToWorld(event))
    const world = screenToWorld(event)
    const candidate = pointCandidate ?? nearestLinear(world) ?? nearestCircle(world)
    editor.setSelection(candidate?.[0] ?? null)
    if (pointCandidate && editor.canMoveFreePoint(pointCandidate[0])) {
      draggingPoint.value = pointCandidate[0]
      dragPosition.value = pointCandidate[1].at
      dragOrigin.value = { clientX: event.clientX, clientY: event.clientY }
      dragMoved.value = false
      canvas.value?.setPointerCapture(event.pointerId)
    }
    return
  }

  const world = snap(screenToWorld(event))
  if (editor.tool === 'point') {
    editor.setSelection(editor.addPoint(world))
    return
  }

  if (
    editor.tool !== 'segment' &&
    editor.tool !== 'midpoint' &&
    editor.tool !== 'line' &&
    editor.tool !== 'ray' &&
    editor.tool !== 'circle'
  ) return

  const existing = nearestPoint(world)
  const pointId = existing?.[0] ?? editor.addPoint(world)
  if (!editor.segmentStartId) {
    editor.segmentStartId = pointId
    editor.setSelection(pointId)
  } else if (editor.segmentStartId !== pointId) {
    if (editor.tool === 'circle') editor.addCircle(editor.segmentStartId, pointId)
    else if (editor.tool === 'midpoint') editor.addMidpoint(editor.segmentStartId, pointId)
    else if (editor.tool === 'line') editor.addLine(editor.segmentStartId, pointId)
    else if (editor.tool === 'ray') editor.addRay(editor.segmentStartId, pointId)
    else editor.addSegment(editor.segmentStartId, pointId)
    editor.setSelection(null)
    editor.segmentStartId = null
  }
}

function onPointerMove(event: PointerEvent) {
  pointer.value = screenToWorld(event)
  if (draggingPoint.value) {
    if (!dragOrigin.value) return
    const distance = Math.hypot(
      event.clientX - dragOrigin.value.clientX,
      event.clientY - dragOrigin.value.clientY,
    )
    if (distance < 3) return
    dragMoved.value = true
    dragPosition.value = snap(pointer.value)
    return
  }
  if (!panStart.value) return
  const deltaX = (event.clientX - panStart.value.clientX) * unitPerPixel.value
  const deltaY = (event.clientY - panStart.value.clientY) * unitPerPixel.value
  center.value = [panStart.value.center[0] - deltaX, panStart.value.center[1] + deltaY]
}

function onPointerUp() {
  if (dragMoved.value && draggingPoint.value && dragPosition.value) {
    editor.movePoint(draggingPoint.value, dragPosition.value)
  }
  draggingPoint.value = null
  dragPosition.value = null
  dragOrigin.value = null
  dragMoved.value = false
  panStart.value = null
}

function onPointerCancel() {
  draggingPoint.value = null
  dragPosition.value = null
  dragOrigin.value = null
  dragMoved.value = false
  panStart.value = null
}

function onWheel(event: WheelEvent) {
  event.preventDefault()
  zoom.value = Math.max(0.25, Math.min(32, zoom.value * (event.deltaY < 0 ? 1.12 : 1 / 1.12)))
}

function resetView() {
  center.value = [0, 0]
  zoom.value = 1
}

function onKeydown(event: KeyboardEvent) {
  const target = event.target
  const isEditingText =
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName))

  if (!isEditingText && event.key === 'ArrowRight') {
    event.preventDefault()
    advanceStep()
  } else if (!isEditingText && event.key === 'ArrowLeft') {
    event.preventDefault()
    previousStep()
  } else if (!isEditingText && event.code === 'Space') {
    event.preventDefault()
    togglePlayback()
  }

  if (
    !isEditingText &&
    (event.key === 'Delete' || event.key === 'Backspace') &&
    editor.selectedId &&
    editor.canDeleteEntity(editor.selectedId)
  ) {
    event.preventDefault()
    editor.deleteEntity(editor.selectedId)
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    event.shiftKey ? editor.redo() : editor.undo()
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
    event.preventDefault()
    editor.redo()
  } else if (event.key === 'Escape') {
    draggingPoint.value = null
    dragPosition.value = null
    dragOrigin.value = null
    dragMoved.value = false
    editor.segmentStartId = null
    editor.setSelection(null)
    editor.setTool('select')
  }
}

function clearCanvas() {
  if (window.confirm(t('app.clearConfirm'))) editor.clearProject()
}

function pointLabelOffset(index: number) {
  return index % 2 === 0 ? -12 : 18
}

function pointPosition(id: string): Coordinates | null {
  const entity = editor.project.scene.entities[id]
  if (entity?.type !== 'point') return null
  return draggingPoint.value === id && dragPosition.value ? dragPosition.value : entity.at
}

function renderedPointPosition(id: string, point: PointEntity): Coordinates {
  return draggingPoint.value === id && dragPosition.value ? dragPosition.value : point.at
}

function circleCenter(circle: CircleEntity): Coordinates | null {
  return pointPosition(circle.center)
}

function circleRadius(circle: CircleEntity): number | null {
  if (typeof circle.radius === 'number') return circle.radius
  const centerPoint = pointPosition(circle.center)
  const throughPoint = pointPosition(circle.radius.through)
  if (!centerPoint || !throughPoint) return null
  return Math.hypot(centerPoint[0] - throughPoint[0], centerPoint[1] - throughPoint[1])
}

function circlePreviewRadius(): number {
  const center = editor.segmentStartId ? pointPosition(editor.segmentStartId) : null
  return center ? Math.hypot(center[0] - pointer.value[0], center[1] - pointer.value[1]) : 0
}

function localize(text: Record<string, string>) {
  return text[locale.value] ?? text.es ?? Object.values(text)[0] ?? ''
}

function onExerciseChange(event: Event) {
  const target = event.target
  if (!(target instanceof HTMLSelectElement)) return
  pausePlayback()
  player.selectExercise(target.value)
  const exercise = player.activeExercise
  if (exercise) {
    editor.loadExercise(exercise.id, localize(exercise.meta.title), exercise.scene.entities)
  }
  hintIndex.value = -1
}

function pausePlayback() {
  isPlaying.value = false
  if (playbackTimer !== null) {
    window.clearInterval(playbackTimer)
    playbackTimer = null
  }
}

function advanceStep() {
  if (player.completedSteps >= solutionSteps.value.length) {
    pausePlayback()
    return
  }
  player.setCompletedSteps(player.completedSteps + 1)
  hintIndex.value = -1
  if (player.completedSteps >= solutionSteps.value.length) pausePlayback()
}

function previousStep() {
  if (player.completedSteps === 0) return
  pausePlayback()
  player.setCompletedSteps(player.completedSteps - 1)
  hintIndex.value = -1
}

function resetPlayer() {
  pausePlayback()
  player.setCompletedSteps(0)
  hintIndex.value = -1
}

function togglePlayback() {
  if (isPlaying.value) {
    pausePlayback()
    return
  }

  if (player.completedSteps >= solutionSteps.value.length) {
    player.setCompletedSteps(0)
  }
  isPlaying.value = true
  playbackTimer = window.setInterval(() => {
    if (player.completedSteps >= solutionSteps.value.length) {
      pausePlayback()
      return
    }
    advanceStep()
  }, playbackSpeed.value)
}

function onProgressChange(event: Event) {
  const target = event.target
  if (!(target instanceof HTMLInputElement)) return
  pausePlayback()
  player.setCompletedSteps(Number(target.value))
  hintIndex.value = -1
}

function showNextHint() {
  if (currentStep.value && hintIndex.value < currentStep.value.hints.length - 1) {
    hintIndex.value += 1
  }
}

let playbackTimer: number | null = null
let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  const exercise = player.activeExercise
  if (exercise) {
    editor.loadExercise(exercise.id, localize(exercise.meta.title), exercise.scene.entities)
  }
  if (canvas.value) {
    resizeObserver = new ResizeObserver(([entry]) => {
      canvasSize.value = {
        width: Math.max(entry.contentRect.width, 1),
        height: Math.max(entry.contentRect.height, 1),
      }
    })
    resizeObserver.observe(canvas.value)
  }
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  pausePlayback()
  resizeObserver?.disconnect()
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <main class="app-shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="GeoDietrix Studio">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" fill="none">
            <path d="M5 25 16 5l11 20H5Z" stroke="currentColor" stroke-width="1.7" />
            <path d="M10.5 15h11M16 5v20" stroke="currentColor" stroke-width="1.2" />
            <circle cx="16" cy="15" r="2" fill="currentColor" />
          </svg>
        </span>
        <span class="brand-copy">
          <strong>{{ t('app.name') }}</strong>
          <small>{{ t('app.tagline') }}</small>
        </span>
      </a>
      <div class="topbar-center">
        <span class="project-dot"></span>
        <span>{{ t('app.project') }}</span>
        <span class="saved-status">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m3.5 8.2 2.8 2.7 6.2-6" />
          </svg>
          {{ t('app.saved') }}
        </span>
      </div>
      <div class="topbar-actions">
        <button
          class="icon-button"
          :disabled="!editor.canUndo"
          :title="t('app.undoAction')"
          :aria-label="t('app.undoAction')"
          @click="editor.undo"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M7.5 5.2 3.8 8.8l3.7 3.7M4.2 8.8h7a5 5 0 0 1 5 5" />
          </svg>
        </button>
        <button
          class="icon-button"
          :disabled="!editor.canRedo"
          :title="t('app.redoAction')"
          :aria-label="t('app.redoAction')"
          @click="editor.redo"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="m12.5 5.2 3.7 3.6-3.7 3.7M15.8 8.8h-7a5 5 0 0 0-5 5" />
          </svg>
        </button>
        <span class="topbar-divider"></span>
        <button class="clear-button" :title="t('app.clear')" @click="clearCanvas">
          <svg viewBox="0 0 18 18" aria-hidden="true">
            <path d="M3.5 5h11M7 5V3.5h4V5m2.5 0-.6 9h-5.8l-.6-9M7.5 7.5v4m3-4v4" />
          </svg>
          <span>{{ t('app.clear') }}</span>
        </button>
      </div>
    </header>

    <section class="workspace" aria-label="GeoDietrix Studio">
      <section class="drawing-panel panel">
        <div class="panel-heading">
          <div class="panel-title-wrap">
            <span class="panel-index">01</span>
            <div>
              <p class="eyebrow">{{ t('app.canvas') }}</p>
              <h1>{{ t('app.personalDrawing') }}</h1>
            </div>
          </div>
          <div class="drawing-stats">
            <span><i class="stat-dot point-dot"></i>{{ pointCountLabel }}</span>
            <span><i class="stat-dot segment-dot"></i>{{ segmentCountLabel }}</span>
            <span><i class="stat-dot line-dot"></i>{{ lineCountLabel }}</span>
            <span><i class="stat-dot ray-dot"></i>{{ rayCountLabel }}</span>
            <span><i class="stat-dot circle-dot"></i>{{ circleCountLabel }}</span>
          </div>
        </div>

        <div class="drawing-body">
          <aside class="tool-rail" :aria-label="t('app.toolGroup')">
            <div class="tool-group">
              <p>{{ t('app.toolGroup') }}</p>
              <button
                class="tool-button"
                :class="{ active: editor.tool === 'select' }"
                :aria-label="t('app.select')"
                :aria-pressed="editor.tool === 'select'"
                :title="t('app.select')"
                @click="editor.setTool('select')"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m6 3 12 10-6 .7-3 5.3L6 3Z" />
                </svg>
              </button>
              <button
                class="tool-button"
                :class="{ active: editor.tool === 'point' }"
                :aria-label="t('app.point')"
                :aria-pressed="editor.tool === 'point'"
                :title="t('app.point')"
                @click="editor.setTool('point')"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M12 3v3m0 12v3M3 12h3m12 0h3" />
                </svg>
              </button>
              <button
                class="tool-button"
                :class="{ active: editor.tool === 'midpoint' }"
                :aria-label="t('app.midpoint')"
                :aria-pressed="editor.tool === 'midpoint'"
                :title="t('app.midpoint')"
                @click="editor.setTool('midpoint')"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="4" cy="12" r="2" />
                  <circle cx="20" cy="12" r="2" />
                  <circle cx="12" cy="12" r="2" />
                  <path d="M6 12h4m4 0h4" />
                </svg>
              </button>
              <button
                class="tool-button"
                :class="{ active: editor.tool === 'segment' }"
                :aria-label="t('app.segment')"
                :aria-pressed="editor.tool === 'segment'"
                :title="t('app.segment')"
                @click="editor.setTool('segment')"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="5" cy="18" r="2" />
                  <circle cx="19" cy="6" r="2" />
                  <path d="m6.5 16.5 11-9" />
                </svg>
              </button>
              <button
                class="tool-button"
                :class="{ active: editor.tool === 'circle' }"
                :aria-label="t('app.circle')"
                :aria-pressed="editor.tool === 'circle'"
                :title="t('app.circle')"
                @click="editor.setTool('circle')"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="7.5" />
                  <circle cx="12" cy="12" r="1.5" />
                  <path d="M12 12 18 7" />
                </svg>
              </button>
              <button
                class="tool-button"
                :class="{ active: editor.tool === 'line' }"
                :aria-label="t('app.line')"
                :aria-pressed="editor.tool === 'line'"
                :title="t('app.line')"
                @click="editor.setTool('line')"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="5" cy="18" r="1.5" />
                  <circle cx="19" cy="6" r="1.5" />
                  <path d="M3 20 21 4" />
                </svg>
              </button>
              <button
                class="tool-button"
                :class="{ active: editor.tool === 'ray' }"
                :aria-label="t('app.ray')"
                :aria-pressed="editor.tool === 'ray'"
                :title="t('app.ray')"
                @click="editor.setTool('ray')"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="5" cy="18" r="1.8" />
                  <path d="M6.5 16.5 20 3m-6 0h6v6" />
                </svg>
              </button>
              <button
                class="tool-button"
                :class="{ active: editor.tool === 'pan' }"
                :aria-label="t('app.pan')"
                :aria-pressed="editor.tool === 'pan'"
                :title="t('app.pan')"
                @click="editor.setTool('pan')"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 11V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6c0 4-2.4 7-6.2 7h-1c-2.2 0-3.6-.7-4.9-2.2l-3.1-3.6a1.6 1.6 0 0 1 2.4-2.1L8 15" />
                </svg>
              </button>
            </div>
            <div class="rail-separator"></div>
            <div class="tool-group view-tools">
              <p>{{ t('app.viewGroup') }}</p>
              <button
                class="tool-button small-tool"
                :class="{ active: editor.gridVisible }"
                :aria-label="t('app.grid')"
                :aria-pressed="editor.gridVisible"
                :title="t('app.grid')"
                @click="editor.toggleGrid"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 4h16v16H4zM4 10.7h16M4 17.3h16M10.7 4v16M17.3 4v16" />
                </svg>
              </button>
              <button
                class="tool-button small-tool"
                :class="{ active: editor.snapToGrid }"
                :aria-label="t('app.snap')"
                :aria-pressed="editor.snapToGrid"
                :title="t('app.snap')"
                @click="editor.toggleSnap"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 5h14v14H5zM8 12h8M12 8v8M4 4l4 4m12-4-4 4M4 20l4-4m12 4-4-4" />
                </svg>
              </button>
            </div>
            <div class="tool-rail-bottom">
              <span class="keyboard-hint">ESC · DEL</span>
            </div>
          </aside>

          <div class="canvas-area">
            <div class="canvas-wrap">
              <svg
                ref="canvas"
                class="drawing-canvas"
                :class="[`tool-${editor.tool}`, { panning: panStart, dragging: draggingPoint }]"
                :viewBox="viewBox"
                role="application"
                tabindex="0"
                :aria-label="`${pointCountLabel}, ${segmentCountLabel}, ${lineCountLabel}, ${rayCountLabel}, ${circleCountLabel}`"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerCancel"
                @wheel="onWheel"
              >
                <rect
                  :x="center[0] - viewWidth / 2"
                  :y="-center[1] - viewHeight / 2"
                  :width="viewWidth"
                  :height="viewHeight"
                  class="paper"
                />
                <g transform="scale(1 -1)" class="grid-layer">
                  <line
                    v-for="line in gridLines"
                    :key="`${line.orientation}-${line.value}`"
                    :x1="line.orientation === 'vertical' ? line.value : center[0] - viewWidth / 2"
                    :x2="line.orientation === 'vertical' ? line.value : center[0] + viewWidth / 2"
                    :y1="line.orientation === 'horizontal' ? line.value : center[1] - viewHeight / 2"
                    :y2="line.orientation === 'horizontal' ? line.value : center[1] + viewHeight / 2"
                    :class="{ 'grid-major': line.major }"
                  />
                  <line
                    :x1="center[0] - viewWidth / 2"
                    :x2="center[0] + viewWidth / 2"
                    y1="0"
                    y2="0"
                    class="axis-line"
                  />
                  <line
                    x1="0"
                    x2="0"
                    :y1="center[1] - viewHeight / 2"
                    :y2="center[1] + viewHeight / 2"
                    class="axis-line"
                  />
                  <g class="tick-labels">
                    <text
                      v-for="value in Array.from({ length: 11 }, (_, i) => i - 5)"
                      :key="`x${value}`"
                      :x="center[0] + value * tickStep"
                      y="-6"
                    >{{ value * tickStep }}</text>
                    <text
                      v-for="value in Array.from({ length: 11 }, (_, i) => i - 5).filter((n) => n !== 0)"
                      :key="`y${value}`"
                      x="7"
                      :y="center[1] + value * tickStep"
                    >{{ value * tickStep }}</text>
                  </g>
                  <g class="entity-layer">
                    <circle
                      v-for="[id, circle] in editor.circles"
                      :key="id"
                      :cx="circleCenter(circle)?.[0]"
                      :cy="circleCenter(circle)?.[1]"
                      :r="circleRadius(circle) ?? 0"
                      :class="{ 'entity-circle': true, selected: editor.selectedId === id }"
                    />
                    <line
                      v-for="[id, segment] in editor.segments"
                      :key="id"
                      :x1="pointPosition(segment.from)?.[0]"
                      :y1="pointPosition(segment.from)?.[1]"
                      :x2="pointPosition(segment.to)?.[0]"
                      :y2="pointPosition(segment.to)?.[1]"
                      :class="{ 'entity-segment': true, selected: editor.selectedId === id }"
                    />
                    <line
                      v-for="[id, line] in editor.lines"
                      :key="id"
                      :x1="linearEndpoints(line)?.[0][0]"
                      :y1="linearEndpoints(line)?.[0][1]"
                      :x2="linearEndpoints(line)?.[1][0]"
                      :y2="linearEndpoints(line)?.[1][1]"
                      :class="{ 'entity-line': true, selected: editor.selectedId === id }"
                    />
                    <line
                      v-for="[id, ray] in editor.rays"
                      :key="id"
                      :x1="linearEndpoints(ray)?.[0][0]"
                      :y1="linearEndpoints(ray)?.[0][1]"
                      :x2="linearEndpoints(ray)?.[1][0]"
                      :y2="linearEndpoints(ray)?.[1][1]"
                      :class="{ 'entity-ray': true, selected: editor.selectedId === id }"
                    />
                    <g
                      v-for="[id, point], index in editor.points"
                      :key="id"
                      class="entity-point"
                      :class="{
                        selected: editor.selectedId === id,
                        'segment-start': editor.segmentStartId === id,
                        draggable: editor.canMoveFreePoint(id),
                      }"
                    >
                      <circle :cx="renderedPointPosition(id, point)[0]" :cy="renderedPointPosition(id, point)[1]" r="2.1" class="point-hit-area" />
                      <circle :cx="renderedPointPosition(id, point)[0]" :cy="renderedPointPosition(id, point)[1]" r="1.55" class="point-dot-shape" />
                      <text
                        :x="renderedPointPosition(id, point)[0] + 4"
                        :y="renderedPointPosition(id, point)[1] + pointLabelOffset(index)"
                        :transform="`translate(${renderedPointPosition(id, point)[0] + 4} ${renderedPointPosition(id, point)[1] + pointLabelOffset(index)}) scale(1 -1) translate(${-renderedPointPosition(id, point)[0] - 4} ${-renderedPointPosition(id, point)[1] - pointLabelOffset(index)})`"
                        class="point-label"
                      >{{ point.label }}</text>
                    </g>
                    <line
                      v-if="editor.tool === 'segment' && editor.segmentStartId && pointer"
                      :x1="pointPosition(editor.segmentStartId)?.[0]"
                      :y1="pointPosition(editor.segmentStartId)?.[1]"
                      :x2="pointer[0]"
                      :y2="pointer[1]"
                      class="segment-preview"
                    />
                    <line
                      v-if="linearPreview"
                      :x1="linearPreview[0][0]"
                      :y1="linearPreview[0][1]"
                      :x2="linearPreview[1][0]"
                      :y2="linearPreview[1][1]"
                      :class="editor.tool === 'line' ? 'line-preview' : 'ray-preview'"
                    />
                    <circle
                      v-if="editor.tool === 'circle' && editor.segmentStartId && pointer"
                      :cx="pointPosition(editor.segmentStartId)?.[0]"
                      :cy="pointPosition(editor.segmentStartId)?.[1]"
                      :r="circlePreviewRadius()"
                      class="circle-preview"
                    />
                    <circle
                      v-if="midpointPreview"
                      :cx="midpointPreview[0]"
                      :cy="midpointPreview[1]"
                      r="1.8"
                      class="midpoint-preview"
                    />
                  </g>
                </g>
                <g class="canvas-center-mark" :transform="`translate(${center[0]} ${-center[1]})`">
                  <circle r="0.8" />
                </g>
              </svg>

              <div v-if="pointCount === 0" class="canvas-empty-state" aria-hidden="true">
                <span class="empty-crosshair">
                  <svg viewBox="0 0 40 40">
                    <path d="M20 3v34M3 20h34" />
                    <circle cx="20" cy="20" r="5" />
                  </svg>
                </span>
                <strong>{{ t('app.emptyTitle') }}</strong>
                <span>{{ t('app.emptyDescription') }}</span>
              </div>

              <div class="canvas-zoom">
                <button
                  :aria-label="t('app.zoomOut')"
                  :title="t('app.zoomOut')"
                  @click="zoom = Math.max(0.25, zoom / 1.2)"
                >−</button>
                <span>{{ Math.round(zoom * 100) }}%</span>
                <button
                  :aria-label="t('app.zoomIn')"
                  :title="t('app.zoomIn')"
                  @click="zoom = Math.min(32, zoom * 1.2)"
                >+</button>
                <span class="zoom-separator"></span>
                <button :aria-label="t('app.resetView')" :title="t('app.resetView')" @click="resetView">
                  <svg viewBox="0 0 18 18" aria-hidden="true">
                    <path d="M4 4.5h3m-3 0v3m0-3 3.4 3.4M14 13.5h-3m3 0v-3m0 3-3.4-3.4M7 14H4v-3m10-4V4h-3" />
                  </svg>
                </button>
              </div>
              <div class="canvas-coordinate">
                <span>{{ pointer[0].toFixed(1) }}</span>
                <span class="coordinate-separator">,</span>
                <span>{{ pointer[1].toFixed(1) }}</span>
                <span class="coordinate-unit">mm</span>
              </div>
            </div>
            <div class="canvas-footer">
              <div class="tool-instruction">
                <span class="instruction-indicator"></span>
                <span v-if="editor.tool === 'segment'">
                  {{ editor.segmentStartId ? t('app.selectEnd') : t('app.selectStart') }}
                </span>
                <span v-else-if="editor.tool === 'midpoint'">
                  {{ editor.segmentStartId ? t('app.midpointEnd') : t('app.midpointStart') }}
                </span>
                <span v-else-if="editor.tool === 'line'">
                  {{ editor.segmentStartId ? t('app.lineEnd') : t('app.lineStart') }}
                </span>
                <span v-else-if="editor.tool === 'ray'">
                  {{ editor.segmentStartId ? t('app.rayEnd') : t('app.rayStart') }}
                </span>
                <span v-else-if="editor.tool === 'circle'">
                  {{ editor.segmentStartId ? t('app.circleEnd') : t('app.circleStart') }}
                </span>
                <span v-else-if="editor.tool === 'select' && selectedPoint?.role === 'data'">
                  {{ t('app.fixedPoint') }}
                </span>
                <span v-else-if="editor.tool === 'select' && selectedPoint && selectedPointCanMove">
                  {{ t('app.dragPoint') }}
                </span>
                <span v-else-if="editor.tool === 'select' && selectedPoint">
                  {{ t('app.derivedPoint') }}
                </span>
                <span v-else-if="editor.tool === 'select' && selectedCircle">
                  {{ t('app.selectedCircle') }}
                </span>
                <span v-else-if="editor.tool === 'select' && selectedLinear">
                  {{ t('app.selectedLinear') }}
                </span>
                <span v-else-if="editor.tool === 'select'">{{ t('app.selectHint') }}</span>
                <span v-else-if="editor.tool === 'point'">{{ t('app.point') }}</span>
                <span v-else>{{ t('app.pan') }}</span>
              </div>
              <button class="canvas-unit">{{ t('app.zoom') }} · {{ Math.round(zoom * 100) }}%</button>
            </div>
          </div>
        </div>
      </section>

      <section class="solution-panel panel">
        <div class="panel-heading solution-heading">
          <div class="panel-title-wrap">
            <span class="panel-index muted-index">02</span>
            <div>
              <p class="eyebrow">{{ t('app.solution') }}</p>
              <h2>{{ t('app.solution') }}</h2>
            </div>
          </div>
          <label class="exercise-select-wrap">
            <span class="sr-only">{{ t('app.chooseExercise') }}</span>
            <select
              :value="player.exerciseId ?? ''"
              :aria-label="t('app.chooseExercise')"
              :disabled="player.exercises.length === 0"
              @change="onExerciseChange"
            >
              <option v-for="exercise in player.exercises" :key="exercise.id" :value="exercise.id">
                {{ localize(exercise.meta.title) }}
              </option>
            </select>
          </label>
        </div>
        <div v-if="activeExercise && activeSolution && solutionProject" class="solution-content player-content">
          <div class="exercise-statement">
            <span class="statement-label">{{ t('app.exerciseStatement') }}</span>
            <p>{{ exerciseStatement }}</p>
          </div>

          <div class="solution-canvas-wrap">
            <SolutionCanvas
              :project="solutionProject"
              :animated-ids="animatedOutputIds"
              :step-key="player.completedSteps"
              :label="`${exerciseTitle}, ${t('app.stepProgress', { current: player.completedSteps, total: solutionSteps.length })}`"
            />
            <span class="canvas-readonly-badge">{{ t('app.solutionOnly') }}</span>
          </div>

          <div class="player-controls">
            <div class="player-buttons">
              <button
                class="player-icon-button"
                :aria-label="t('app.restart')"
                :title="t('app.restart')"
                :disabled="player.completedSteps === 0"
                @click="resetPlayer"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M4.5 5.5V10h4.2M5 9a6 6 0 1 1-.2 2" />
                </svg>
              </button>
              <button
                class="player-icon-button"
                :aria-label="t('app.previousStep')"
                :title="t('app.previousStep')"
                :disabled="player.completedSteps === 0"
                @click="previousStep"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m12.5 4-6 6 6 6M6.5 4v12" />
                </svg>
              </button>
              <button
                class="player-play-button"
                :aria-label="isPlaying ? t('app.pause') : t('app.play')"
                :title="isPlaying ? t('app.pause') : t('app.play')"
                @click="togglePlayback"
              >
                <svg v-if="isPlaying" viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M7 5v10m6-10v10" />
                </svg>
                <svg v-else viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m7 4 9 6-9 6V4Z" />
                </svg>
              </button>
              <button
                class="player-icon-button"
                :aria-label="t('app.nextStep')"
                :title="t('app.nextStep')"
                :disabled="player.completedSteps >= solutionSteps.length"
                @click="advanceStep"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m7.5 4 6 6-6 6m6-12v12" />
                </svg>
              </button>
              <label class="speed-select-wrap">
                <span class="sr-only">{{ t('app.playbackSpeed') }}</span>
                <select v-model.number="playbackSpeed" :aria-label="t('app.playbackSpeed')">
                  <option :value="1800">0.5×</option>
                  <option :value="1200">1×</option>
                  <option :value="600">2×</option>
                </select>
              </label>
            </div>
            <div class="progress-label">
              <span>{{ t('app.stepProgress', { current: player.completedSteps, total: solutionSteps.length }) }}</span>
              <span>{{ Math.round((player.completedSteps / Math.max(solutionSteps.length, 1)) * 100) }}%</span>
            </div>
            <input
              class="player-progress"
              type="range"
              min="0"
              :max="solutionSteps.length"
              step="1"
              :value="player.completedSteps"
              :aria-label="t('app.stepProgress', { current: player.completedSteps, total: solutionSteps.length })"
              @input="onProgressChange"
            />
          </div>

          <div v-if="currentStep" class="step-copy" aria-live="polite">
            <div class="step-copy-heading">
              <span class="step-number">{{ String(Math.max(player.completedSteps, 1)).padStart(2, '0') }}</span>
              <div>
                <span class="step-kicker">{{ t('app.stepOf', { current: Math.max(player.completedSteps, 1), total: solutionSteps.length }) }}</span>
                <h3>{{ stepTitle || t('app.solution') }}</h3>
              </div>
            </div>
            <p class="step-instruction">{{ stepInstruction }}</p>
            <p v-if="player.completedSteps > 0 && stepExplanation" class="step-explanation">
              {{ stepExplanation }}
            </p>
            <div class="hint-area">
              <p v-if="currentHint" class="hint-text">
                <span class="hint-mark">?</span>{{ localize(currentHint) }}
              </p>
              <button
                v-if="currentStep.hints.length > 0 && hintIndex < currentStep.hints.length - 1"
                class="hint-button"
                @click="showNextHint"
              >{{ t('app.showHint') }}</button>
            </div>
          </div>

          <div v-else class="exercise-error" role="alert">
            <p>{{ t('app.noValidExercises') }}</p>
            <ul v-if="player.bankErrors.length">
              <li v-for="error in player.bankErrors" :key="error">{{ error }}</li>
            </ul>
          </div>

          <div class="solution-note">
            <span class="note-icon">
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M10 2.5 17 6v4.5c0 3.6-2.4 5.7-7 7-4.6-1.3-7-3.4-7-7V6l7-3.5Z" />
                <path d="m7 10 2 2 4-4" />
              </svg>
            </span>
            <p>{{ t('app.solutionHint') }}</p>
          </div>
        </div>
        <div class="solution-footer">
          <span class="footer-led"></span>
          <span>{{ player.storageError ? t('app.playerStorageError', { reason: player.storageError }) : t('app.privacy') }}</span>
        </div>
      </section>
    </section>

    <footer class="statusbar">
      <div class="status-left">
        <span class="status-ready"><i></i> {{ t('app.saved') }}</span>
        <span class="status-separator"></span>
        <span>
          {{ elementCount === 1 ? t('app.oneElement') : t('app.elements', { count: elementCount }) }}
        </span>
      </div>
      <div class="status-right">
        <span>{{ t('app.previewVersion') }}</span>
        <span class="status-separator"></span>
        <span>{{ t('app.localFirst') }}</span>
      </div>
    </footer>
    <div v-if="editor.storageError" class="storage-alert" role="alert">
      {{ editor.storageError === 'invalid' ? t('app.invalidProject') : t('app.storageError', { reason: editor.storageError }) }}
    </div>
  </main>
</template>
