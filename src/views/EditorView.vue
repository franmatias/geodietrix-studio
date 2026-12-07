<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { FREE_DRAFT_ID, useEditorStore, type Tool } from '../stores/editor'
import { circularArc, clipStraightEntity, midpoint } from '../domain/geometry'
import { getExerciseSolutionState } from '../domain/exercise'
import { searchTerms } from '../domain/exercise-search'
import { constrainIsometric, snapIsometric, visibleGridStep } from '../domain/isometric-grid'
import { circleIntersection, resolveDerivedPoints } from '../domain/construction'
import { centerCamera, initialCamera, viewport, zoomCamera, type AxesMode, type Camera } from '../domain/viewport'
import { locateOperation, playbackDelta, solutionTimeline } from '../domain/timeline'
import { operationLabels as operationNames, readOperationAnimation, recordExercise, type OperationNotes } from '../domain/recording'
import { displayLength, usePreference, useReducedMotion, useStudioSettings } from '../preferences'
import { strokePaint, toneColor, type DrawingRole, type LineStyle } from '../domain/line-style'
import { closedCurvePath, constrainCurvePoint, containsPoint, directedUnit, enclosesArea, fineCoordinates,
  isDirectionMode, sampleClosedCurve, segmentMetrics, snappedCurveAngle, type DirectionMode } from '../domain/annotations'
import { movablePoints, translatedProject } from '../domain/translation'
import { dihedralQuadrant, moveProjection, profileOrigin, projectDihedralPoint, type Projection } from '../domain/dihedral'
import { usePlayerStore } from '../stores/player'
import { advancedIsometricModels } from '../content/advanced-isometric-models'
import { isometricPreviewModels } from '../content/isometric-preview-models'
import IsometricExercisePreview from '../components/IsometricExercisePreview.vue'
import { chessTechnicalModels } from '../content/chess-technical-models'
import ChessTechnicalSheet from '../components/ChessTechnicalSheet.vue'
import SymbolTechnicalSheet from '../components/SymbolTechnicalSheet.vue'
import { symbolDrawings } from '../content/symbol-exercises'
import { appliedSheets } from '../content/applied-sheets'
import AppliedTechnicalSheet from '../components/AppliedTechnicalSheet.vue'
import PrintableExerciseSheet from '../components/PrintableExerciseSheet.vue'
import {
  getCircleRadius,
  isStroke,
  type CircleEntity,
  type Coordinates,
  type Entity,
  type LineEntity,
  type PointEntity,
  type RayEntity,
  type SegmentEntity,
  type SpatialCoordinates,
} from '../domain/project'
import SolutionCanvas from '../components/SolutionCanvas.vue'
import SolutionGeometry from '../components/SolutionGeometry.vue'
import DrawingPaper from '../components/DrawingPaper.vue'
import DihedralGeometry from '../components/DihedralGeometry.vue'
import CanvasOptions from '../components/CanvasOptions.vue'
import RecordExercise from '../components/RecordExercise.vue'
import LineStyleControls from '../components/LineStyleControls.vue'
import LayerPanel from '../components/LayerPanel.vue'
import DrawingLabels from '../components/DrawingLabels.vue'
import SegmentDimension from '../components/SegmentDimension.vue'
import SegmentProperties from '../components/SegmentProperties.vue'
import CanvasFullscreen from '../components/CanvasFullscreen.vue'
import FloatingTools from '../components/FloatingTools.vue'
import DrawingViewTools from '../components/DrawingViewTools.vue'
import RulerOverlay from '../components/RulerOverlay.vue'
import OrthographicStatement from '../components/OrthographicStatement.vue'
import { shortcuts, snapShortcut, toolKeys } from '../domain/tool-shortcuts'
import { ConicSchema, conicPath, sampleConic } from '../domain/conic'
import { sampleSpiral } from '../domain/spiral'
const DihedralViewer = defineAsyncComponent(() => import('../components/DihedralViewer.vue'))

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const editor = useEditorStore()
const settings = useStudioSettings()
const { units } = settings
const reducedMotion = useReducedMotion()
function toolBinding(tool: Tool, name: string = shortcuts[tool][1]) {
  const key = shortcuts[tool][0].toUpperCase()
  return { title: name + ' (' + key + ')', 'aria-keyshortcuts': key, 'data-shortcut': key }
}
const editTools = [
  { id: 'erase', name: 'Borrar', icon: 'm4 14 9-9 7 7-7 7H9Zm4-4 7 7m-2 2h8' },
  { id: 'move', name: 'Mover', icon: 'M12 3v18M3 12h18M9 6l3-3 3 3M6 9l-3 3 3 3m12-6 3 3-3 3m-9 3 3 3 3-3' },
  { id: 'label', name: 'Etiqueta', icon: 'M4 5h16M12 5v14m-4 0h8M4 5v4m16-4v4' },
] as const
const constructionTools = [
  { id: 'parallel-segment', name: 'Segmento paralelo', icon: 'm4 16 11-11m-6 14 11-11' },
  { id: 'parallel-line', name: 'Recta paralela', icon: 'M2 16 16 2M8 22 22 8M2 12v4h4m6-14h4v4m-8 12v4h4m6-14h4v4' },
  { id: 'perpendicular-segment', name: 'Segmento perpendicular', icon: 'M4 19h16m-8 0V4m0 11h4v4' },
  { id: 'closed-curve', name: 'Curva cerrada', icon: 'M4 12C3 5 16 3 19 9s-1 12-6 11-8-3-9-8Z' },
  { id: 'fill', name: 'Relleno', icon: 'm4 12 7-7 8 8-7 7Zm2 2h11m3 2c-2 3-2 4 0 4s2-1 0-4' },
] as const
const player = usePlayerStore()
const creating = computed(() => route.name === 'editor')
const localExercises = computed(() => player.exercises.filter(({ id }) => id.startsWith('local-')))
const authoringExercise = computed(() => creating.value ? localExercises.value.find(({ id }) => id === route.params.id) : undefined)
const canvas = ref<SVGSVGElement | null>(null)
const drawingSurface = ref<HTMLElement | null>(null)
const solutionSurface = ref<HTMLElement | null>(null)
const inspectorOpen = ref(settings.layers.value === 'expanded')
const layersOpen = ref(inspectorOpen.value)
watch([settings.layers, () => route.name, () => route.params.id], () => {
  inspectorOpen.value = settings.layers.value === 'expanded'
  layersOpen.value = inspectorOpen.value
})
const workspaceShell = ref<HTMLElement | null>(null)
const inspectorWidth = usePreference('inspector-width', 24, (value): value is number =>
  typeof value === 'number' && value >= 18 && value <= 45)
function resizeInspector(event: PointerEvent) {
  const bounds = workspaceShell.value?.getBoundingClientRect()
  if (bounds?.width) inspectorWidth.value = Math.max(18, Math.min(45, Math.round((bounds.right - event.clientX) / bounds.width * 100)))
}
const canvasSize = ref({ width: 900, height: 620 })
const center = ref<Coordinates>([0, 0])
const zoom = ref(1)
const drawingCamera = computed<Camera>({
  get: () => ({ center: center.value, zoom: zoom.value }),
  set: (camera) => { center.value = camera.center; zoom.value = camera.zoom },
})
const independentCamera = ref<Camera>({ center: [0, 0], zoom: 1 })
const linked = ref(true)
const solutionCamera = computed<Camera>({
  get: () => linked.value ? drawingCamera.value : independentCamera.value,
  set: (camera) => { if (linked.value) drawingCamera.value = camera; else independentCamera.value = camera },
})
function toggleLink() {
  independentCamera.value = drawingCamera.value
  linked.value = !linked.value
}
const layoutKey = 'geodietrix-studio:layout:v1'
type Layout = 'split' | 'drawing' | 'solution' | 'swap'
function readLayout(): { mode: Layout; split: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(layoutKey) ?? '{}')
    return {
      mode: ['split', 'drawing', 'solution', 'swap'].includes(saved.mode) ? saved.mode : 'split',
      split: Number.isFinite(saved.split) ? Math.min(65, Math.max(35, saved.split)) : 50,
    }
  } catch { return { mode: 'split', split: 50 } }
}
const layout = ref(readLayout())
const layoutModes = [
  { id: 'split', label: 'Dividida', icon: 'M3 4h14v12H3Zm7 0v12' },
  { id: 'drawing', label: 'Solo dibujo', icon: 'M3 4h14v12H3Zm4 8 5-5m-6 7 2-.5' },
  { id: 'solution', label: 'Solo solución', icon: 'M3 4h14v12H3Zm5 3 5 3-5 3Z' },
  { id: 'swap', label: 'Intercambiar paneles', icon: 'M4 7h12l-3-3m3 9H4l3 3' },
] as const
watch(layout, (value) => {
  try { localStorage.setItem(layoutKey, JSON.stringify(value)) } catch { /* Optional preference */ }
}, { deep: true })
const workspace = ref<HTMLElement | null>(null)
const message = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const recorder = ref<InstanceType<typeof RecordExercise> | null>(null)
const authoringFormVersion = ref(0)
async function newExercise() {
  try {
    if (editor.hasFreeDraftOperations() && !window.confirm('¿Empezar un ejercicio nuevo? Puedes deshacer la limpieza del borrador mientras sigas en el editor.')) return
    if (route.params.id) await router.push({ name: 'editor', params: { id: '' } })
    editor.clearProject()
    editor.setTool('select')
    cancelIntersection()
    firstProjection.value = null
    authoringFormVersion.value++
    resetView()
    message.value = 'Borrador nuevo listo para dibujar.'
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'No se pudo iniciar un borrador nuevo.'
  }
}
async function removeExercise() {
  const exercise = authoringExercise.value
  if (!exercise || !window.confirm(`¿Eliminar «${localize(exercise.meta.title)}» del banco de este navegador?`)) return
  try {
    player.deleteLocalExercise(exercise.id)
    await router.push({ name: 'editor', params: { id: '' } })
    message.value = 'Ejercicio eliminado del banco local.'
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'No se pudo eliminar el ejercicio.'
  }
}
async function saveRecording(title: string, statement: string, notes: Record<string, OperationNotes>) {
  try {
    const camera = drawingCamera.value
    const project = {
      ...editor.project,
      canvas: { ...editor.project.canvas, view: { center: [...camera.center] as [number, number], zoom: camera.zoom } },
    }
    const revision = authoringExercise.value
    const exercise = recordExercise(project, editor.baseEntities, title, statement, notes, revision ?? activeExercise.value, revision)
    player.saveLocalExercise(exercise, !!revision)
    await router.push(`/ejercicio/${exercise.id}`)
    message.value = 'Ejercicio guardado en este dispositivo. Ya puedes reproducir su solución.'
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'No se pudo guardar el ejercicio.'
  }
}
function exportProject() {
  downloadJson(editor.project, `${editor.project.exerciseId ?? 'dibujo'}.json`)
}
function exportExercise() {
  const exercise = authoringExercise.value ?? activeExercise.value
  if (exercise) downloadJson(exercise, `${exercise.id}.ejercicio.json`)
}
function downloadJson(value: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
async function duplicateExercise() {
  const exercise = authoringExercise.value ?? activeExercise.value
  if (!exercise) return
  try {
    const id = player.importExercise(exercise, true)
    await router.push({ name: 'editor', params: { id } })
    message.value = 'Copia guardada. Puedes editarla en este navegador.'
  } catch {
    message.value = 'No se pudo guardar la copia del ejercicio.'
  }
}
async function importProject(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  try {
    const contents: unknown = JSON.parse(await file.text())
    editor.importProject(contents)
    cancelIntersection()
    firstProjection.value = null
    message.value = 'Proyecto importado. Puedes deshacer la importación.'
  } catch (error) {
    message.value = error instanceof SyntaxError ? 'El archivo no contiene JSON válido.'
      : error instanceof Error ? error.message : 'No se pudo importar el archivo.'
  }
}
async function copyExerciseLink() {
  if (!player.exerciseId) return
  const url = new URL(location.href)
  url.hash = `/ejercicio/${player.exerciseId}${player.completedSteps ? `/paso/${player.completedSteps}` : ''}`
  try {
    await navigator.clipboard.writeText(url.href)
    message.value = 'Enlace copiado.'
  } catch {
    message.value = url.href
  }
}
function resizePanels(event: PointerEvent) {
  const bounds = workspace.value?.getBoundingClientRect()
  if (!bounds) return
  layout.value.split = Math.min(65, Math.max(35, (event.clientX - bounds.left) / bounds.width * 100))
}
const narrowScreen = window.matchMedia('(max-width: 640px)')
const mobile = ref(narrowScreen.matches)
const onScreenChange = (event: MediaQueryListEvent) => { mobile.value = event.matches }
const practice = ref(false)
const overlay = ref(false)
const opacity = ref(50)
const instruments = ref(true)
const display = ref<'all' | 'result' | 'focus'>('all')
const drawingAxes = ref<AxesMode>('exercise')
const solutionAxes = ref<AxesMode>('exercise')
const solutionGrid = ref(false)
const dihedral = computed(() => editor.project.canvas.base === 'ground-line')
const showProfile = ref(false)
const showSpatial = ref(false)
const spatialSource = ref<'drawing' | 'solution'>('solution')
const selectedSolutionPoint = ref<string | null>(null)
const firstProjection = ref<Coordinates | null>(null)
const planePoints = ref<string[]>([])
const planeStatus = ref('')
watch(() => editor.tool, () => { planePoints.value = []; planeStatus.value = '' })
const conic = ref({ kind: 'ellipse', x: 0, y: 0, a: 42, b: 28, p: 12, limit: 1.4, span: 40, rotation: 0 })
const conicPlaced = ref(false)
type CurveModifiers = Pick<PointerEvent, 'altKey' | 'ctrlKey' | 'shiftKey'>
function adjustConicRotation([x, y]: Coordinates, event: CurveModifiers) {
  if (!event.shiftKey || event.altKey) return
  const dx = x - conic.value.x, dy = y - conic.value.y
  if (Math.hypot(dx, dy) < 1e-8) return
  conic.value.rotation = Math.round(snappedCurveAngle(Math.atan2(dy, dx), event.ctrlKey) * 180 / Math.PI)
}
const conicParameters = computed(() => {
  const { kind, x, y, a, b, p, limit, span, rotation } = conic.value
  return ConicSchema.safeParse({ kind, origin: [x, y], a, b, p, extent: kind === 'parabola' ? span : limit, angle: rotation * Math.PI / 180 })
})
const conicPreview = computed(() => {
  const parsed = conicParameters.value
  if (editor.tool !== 'conic' || !parsed.success) return ''
  return conicPath(sampleConic(parsed.data), parsed.data.kind === 'ellipse')
})
function submitConic() {
  const parsed = conicParameters.value
  const id = parsed.success ? editor.addConic(parsed.data) : null
  if (!id) {
    toolMessage.value = 'Comprueba que los parámetros de la cónica sean válidos.'
    return
  }
  editor.setSelection(id)
  editor.setTool('select')
  message.value = ''
}
const spatialDrag = ref<{ id: string; view: Projection; coords: SpatialCoordinates } | null>(null)
const spatialPreview = ref<SpatialCoordinates | null>(null)
const numeric = ref<[number | string, number | string, number | string]>([0, 0, 0])
const selectedSpatial = computed(() => {
  const entity = editor.selectedId ? editor.project.scene.entities[editor.selectedId] : null
  return entity?.type === 'd-point' ? entity : null
})
watch(selectedSpatial, (point) => { if (point) numeric.value = [...point.coords] })
const dihedralEntities = computed(() => {
  const drag = spatialDrag.value
  const entities = movedProject.value?.scene.entities ?? editor.project.scene.entities
  const point = drag ? entities[drag.id] : null
  if (!drag || !spatialPreview.value || point?.type !== 'd-point') return entities
  return { ...entities, [drag.id]: { ...point, coords: [...spatialPreview.value] as [number, number, number] } }
})
function submitCoordinates() {
  const [x, y, z] = numeric.value
  if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number' || ![x, y, z].every(Number.isFinite)) return
  const id = editor.selectedId
  if (id && selectedSpatial.value) editor.moveDihedralPoint(id, [x, y, z])
  else editor.setSelection(editor.addDihedralPoint([x, y, z]))
  firstProjection.value = null
}
watch(() => editor.tool, () => { firstProjection.value = null })
const pointer = ref<Coordinates>([0, 0])
const rawPointer = ref<Coordinates>([0, 0])
const panStart = ref<{ clientX: number; clientY: number; center: Coordinates } | null>(null)
const draggingPoint = ref<string | null>(null)
const dragPosition = ref<Coordinates | null>(null)
const dragOrigin = ref<{ clientX: number; clientY: number } | null>(null)
const dragMoved = ref(false)
const objectDrag = ref<{ id: string; origin: Coordinates } | null>(null)
const objectDelta = ref<Coordinates>([0, 0])
const movedProject = computed(() => objectDrag.value ? translatedProject(editor.project, objectDrag.value.id, objectDelta.value) : null)
const closedDraft = ref<Coordinates[]>([])
const labelText = ref('')
const directionReference = ref<LinearEntity | null>(null)
const directionOrigin = ref<{ at: Coordinates; id?: string } | null>(null)
const measureStart = ref<Coordinates | null>(null)
const measureEnd = ref<Coordinates | null>(null)
watch(() => editor.tool, () => {
  closedDraft.value = []
  directionReference.value = null
  directionOrigin.value = null
  conicPlaced.value = false
  measureStart.value = null
  measureEnd.value = null
  toolMessage.value = ''
}, { flush: 'sync' })
const hintIndex = ref(-1)
const playbackSpeed = usePreference('speed', 1, (value): value is number => [.5, 1, 1.5, 2].includes(Number(value)) && typeof value === 'number')
const animationDuration = usePreference('duration', 1200, (value): value is number => typeof value === 'number' && value >= 300 && value <= 4000)
const isPlaying = ref(false)
const frame = computed(() => viewport(drawingCamera.value, canvasSize.value))
const unitPerPixel = computed(() => frame.value.scale)
const visibleBounds = computed(() => frame.value.bounds)
const viewBox = computed(() => frame.value.viewBox)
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
const styleSelection = computed(() => {
  const id = editor.tool === 'select' || editor.tool === 'move' ? editor.selectedId : null
  const entity = id ? editor.project.scene.entities[id] : null
  return id && entity && isStroke(entity) && entity.role !== 'data' && !entity.locked ? { id, entity } : null
})
function fillable(entity: Entity | undefined) {
  return entity?.type === 'circle' || entity?.type === 'closed-curve' || (entity?.type === 'conic' && entity.curve.kind === 'ellipse')
}
const activeLinePaint = computed(() => styleSelection.value?.entity ?? editor.strokePaint)
const previewPaint = computed(() => strokePaint(editor.strokePaint.style))
function applyLinePaint(style: LineStyle | undefined, role: DrawingRole) {
  editor.setStrokePaint(style, role, styleSelection.value?.id)
}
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
const activeExercise = computed(() => creating.value ? null : player.activeExercise)
const chessTechnical = computed(() => chessTechnicalModels.find(piece => piece.id === activeExercise.value?.id))
const symbolDrawing = computed(() => symbolDrawings.find(drawing => drawing.id === activeExercise.value?.id))
const appliedSheet = computed(() => appliedSheets.find(drawing => drawing.id === activeExercise.value?.id))
const isometricPreview = computed(() => activeExercise.value?.meta.category === 'axonometria'
  ? isometricPreviewModels.get(activeExercise.value.id) : undefined)
const activeSolution = computed(() => creating.value ? null : player.activeSolution)
const solutionSteps = computed(() => activeSolution.value?.steps ?? [])
const marks = computed(() => solutionTimeline(solutionSteps.value))
const time = ref(marks.value[player.completedSteps] ?? 0)
const position = computed(() => locateOperation(marks.value, time.value))
const completed = computed(() => position.value.completedSteps)
const operations = computed(() => position.value.operations)
const stepNumber = computed(() => Math.max(1, position.value.completedSteps + (position.value.operations ? 1 : 0)))
const currentStep = computed(() => solutionSteps.value[stepNumber.value - 1] ?? null)
const solutionProject = computed(() =>
  activeExercise.value
    ? getExerciseSolutionState(activeExercise.value, completed.value, activeSolution.value?.id, operations.value)
    : null,
)
const animatedOutputIds = computed(() =>
  solutionSteps.value[position.value.completedSteps]?.operations[position.value.operations - 1]?.outputs.map(({ id }) => id) ?? [],
)
const viewerSource = computed(() => creating.value || practice.value || layout.value.mode === 'drawing' ? 'drawing'
  : layout.value.mode === 'solution' ? 'solution' : spatialSource.value)
const viewerEntities = computed(() => {
  if (viewerSource.value === 'drawing') return dihedralEntities.value
  return Object.fromEntries(Object.entries(solutionProject.value?.scene.entities ?? {}).filter(([id, entity]) =>
    (display.value !== 'result' || entity.role !== 'aux') &&
    (position.value.progress > 0 || !animatedOutputIds.value.includes(id)),
  ))
})
const viewerSelection = computed(() => viewerSource.value === 'drawing' ? editor.selectedId : selectedSolutionPoint.value)
function selectSolutionPoint(id: string) {
  selectedSolutionPoint.value = id
  spatialSource.value = 'solution'
}
function selectViewerPoint(id: string) {
  if (viewerSource.value === 'solution') selectSolutionPoint(id)
  else {
    editor.setTool('select')
    editor.setSelection(id)
  }
}
watch(() => editor.selectedId, (id) => {
  if (dihedral.value && id && ['d-point', 'd-plane'].includes(editor.project.scene.entities[id]?.type)) spatialSource.value = 'drawing'
})
const animation = computed(() => readOperationAnimation(solutionSteps.value[completed.value]?.operations[operations.value - 1]?.animation))
const durations = computed(() => solutionSteps.value.flatMap(({ operations }) =>
  operations.map((operation) => readOperationAnimation(operation.animation).durationMs ?? animationDuration.value)))
const exerciseQuery = ref('')
const difficulty = ref('')
const visibleExercises = computed(() => {
  const terms = searchTerms(exerciseQuery.value)
  return player.exercises.filter(({ id, meta }) =>
    (!difficulty.value || difficulty.value === meta.difficulty) &&
    terms.every(term => player.searchIndex.get(id)?.includes(term)))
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
function screenToWorld(event: MouseEvent): Coordinates {
  const svg = canvas.value
  const matrix = svg?.getScreenCTM?.()
  if (matrix && svg?.createSVGPoint) {
    const point = svg.createSVGPoint()
    point.x = event.clientX
    point.y = event.clientY
    const projected = point.matrixTransform(matrix.inverse())
    return [projected.x, -projected.y]
  }
  const bounds = canvas.value?.getBoundingClientRect()
  if (!bounds) return [0, 0]
  const x = visibleBounds.value.minX + (event.clientX - bounds.left) * unitPerPixel.value
  const y = visibleBounds.value.maxY - (event.clientY - bounds.top) * unitPerPixel.value
  return [x, y]
}

function snap(point: Coordinates): Coordinates {
  if (!editor.snapToGrid) return point
  const step = editor.project.canvas.grid?.step ?? 10
  if (editor.project.canvas.grid?.style === 'isometric') {
    return snapIsometric(point, isometricSnapStep(step), editor.project.canvas.grid.orientation === 'vertical')
  }
  return [
    Math.round(point[0] / step) * step,
    Math.round(point[1] / step) * step,
  ]
}

const isometricGrid = computed(() => editor.project.canvas.grid?.style === 'isometric')
const drawingCurve = computed(() => ['circle', 'arc', 'closed-curve', 'conic'].includes(editor.tool))
const lockIsometric = ref(true)
function isometricSnapStep(base: number) {
  return editor.gridVisible ? visibleGridStep(base, unitPerPixel.value) : base
}
function applyDrawingGrid() {
  const grid = editor.project.canvas.grid
  editor.gridVisible = !!grid
  editor.snapToGrid = grid?.snap ?? false
}
function changeGridStyle(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  const step = editor.project.canvas.grid?.step ?? 10
  if (value === 'isometric') editor.setGrid({ style: 'isometric', orientation: 'vertical', step, snap: true })
  else editor.setGrid(value === 'lines' || value === 'dots' ? { style: value, step, snap: true } : undefined)
  applyDrawingGrid()
}
function changeGridStep(event: Event) {
  const input = event.target as HTMLInputElement
  const step = input.valueAsNumber
  const grid = editor.project.canvas.grid
  if (grid && Number.isFinite(step) && input.validity.valid) editor.setGrid({ ...grid, step })
  else input.value = String(grid?.step ?? 10)
}
function drawingTarget(raw: Coordinates, event: CurveModifiers) {
  if (event.altKey) return { world: raw, existing: null }
  const existing = nearestPoint(raw)
  if (drawingCurve.value && (event.ctrlKey || event.shiftKey)) {
    const anchorId = editor.tool === 'arc' ? arcDraft.value[0] : editor.tool === 'circle' ? editor.segmentStartId : null
    const anchor = anchorId ? pointPosition(anchorId) : editor.tool === 'closed-curve' ? closedDraft.value.at(-1) : null
    if (event.shiftKey && anchor) {
      const start = editor.tool === 'arc' && arcDraft.value[1] ? pointPosition(arcDraft.value[1]) : null
      const angle = start ? Math.atan2(start[1] - anchor[1], start[0] - anchor[0]) : 0
      return { world: constrainCurvePoint(anchor, raw, event.ctrlKey, angle), existing: null }
    }
    if (event.ctrlKey) return { world: fineCoordinates(raw), existing: null }
  }
  const start = editor.segmentStartId && pointPosition(editor.segmentStartId)
  if (!start || !isometricGrid.value || (!lockIsometric.value && !event.shiftKey) ||
    !['segment', 'line', 'ray'].includes(editor.tool)) return { world: existing?.[1].at ?? snap(raw), existing }
  const grid = editor.project.canvas.grid!
  const vertical = grid.orientation === 'vertical'
  const target = existing?.[1].at ?? raw
  const constrained = constrainIsometric(start, target, vertical)
  if (existing && Math.hypot(constrained[0] - target[0], constrained[1] - target[1]) < 1e-6) return { world: target, existing }
  return { world: constrainIsometric(start, raw, vertical, editor.snapToGrid ? isometricSnapStep(grid.step) : undefined), existing: null }
}

function nearestPoint(point: Coordinates): [string, PointEntity] | null {
  const radius = 9 * unitPerPixel.value
  let nearest: [string, PointEntity] | null = null
  let distance = radius
  for (const candidate of editor.points) {
    if (candidate[1].visible === false) continue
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
    if (candidate[1].visible === false) continue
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

function nearestLinear(point: Coordinates, onlySegments = false): [string, LinearEntity] | null {
  const tolerance = 9 * unitPerPixel.value
  let nearest: [string, LinearEntity] | null = null
  let nearestDistance = tolerance
  const candidates: [string, LinearEntity][] = onlySegments ? editor.segments : [
    ...editor.segments,
    ...editor.lines,
    ...editor.rays,
  ]
  for (const candidate of candidates) {
    if (candidate[1].visible === false) continue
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
function chooseTool(tool: Tool) {
  onPointerCancel()
  editor.setSelection(null)
  editor.setTool(tool)
}

function finishClosedCurve() {
  const id = editor.addClosedCurve(closedDraft.value)
  if (!id) {
    toolMessage.value = 'Marca al menos tres puntos no alineados antes de cerrar la curva.'
    return
  }
  editor.setSelection(id)
  editor.setTool('select')
}

function directedEnd(cursor: Coordinates, tool: DirectionMode, through?: Coordinates) {
  const reference = directionReference.value
  const draft = directionOrigin.value
  const origin = through ?? (draft?.id ? pointPosition(draft.id) : draft?.at)
  if (!reference || !origin) return null
  const a = pointPosition(reference.from)
  const b = pointPosition(reference.to)
  const unit = a && b ? directedUnit(a, b, tool) : null
  if (!unit) return null
  const length = tool === 'parallel-line' ? 1 : (cursor[0] - origin[0]) * unit[0] + (cursor[1] - origin[1]) * unit[1]
  const end: Coordinates = [origin[0] + length * unit[0], origin[1] + length * unit[1]]
  return { origin, end, length }
}
const directionPreview = computed(() => {
  const tool = editor.tool
  return isDirectionMode(tool) ? directedEnd(rawPointer.value, tool, tool === 'parallel-line' ? pointer.value : undefined) : null
})
const parallelLinePreview = computed(() => editor.tool === 'parallel-line' && directionPreview.value
  ? clipStraightEntity(directionPreview.value.origin, directionPreview.value.end, visibleBounds.value, 'line') : null)
function finishDirectedStroke(tool: DirectionMode, cursor = rawPointer.value) {
  const reference = directionReference.value
  const draft = directionOrigin.value
  if (!reference || !draft) return
  const geometry = directedEnd(cursor, tool)
  if (!geometry || (tool !== 'parallel-line' && Math.abs(geometry.length) < unitPerPixel.value)) {
    toolMessage.value = 'Aleja el cursor en la dirección del segmento antes de terminar.'
    return
  }
  const origin = draft.id ?? editor.addPoint(draft.at, false)
  const id = editor.addDirectedStroke(tool, reference.from, reference.to, origin, geometry.length)
  if (!id) { toolMessage.value = 'Elige una referencia válida para el segmento.'; return }
  editor.setSelection(id)
  editor.setTool('select')
}
function placeDirectedStroke(raw: Coordinates, world: Coordinates, existing: string | undefined, tool: DirectionMode) {
  if (!directionReference.value) {
    const hit = nearestLinear(raw)
    if (hit) {
      directionReference.value = hit[1]
      editor.setSelection(hit[0])
      toolMessage.value = ''
    } else toolMessage.value = 'Haz clic sobre un segmento, recta o semirrecta de referencia.'
    return
  }
  if (!directionOrigin.value) {
    directionOrigin.value = { at: world, id: existing }
    toolMessage.value = ''
    if (tool === 'parallel-line') finishDirectedStroke(tool, raw)
    return
  }
  finishDirectedStroke(tool, raw)
}
const selectedSegment = computed(() => {
  const item = editor.selectedId ? editor.project.scene.entities[editor.selectedId] : undefined
  return item?.type === 'segment' ? item : undefined
})
const measureTarget = computed(() => measureStart.value ? measureEnd.value ?? pointer.value : null)
const helperMetrics = computed(() => {
  if (editor.tool === 'measure' && measureStart.value && measureTarget.value) return segmentMetrics(measureStart.value, measureTarget.value)
  if (directionPreview.value && editor.tool !== 'parallel-line') return segmentMetrics(directionPreview.value.origin, directionPreview.value.end)
  if (editor.segmentStartId && (editor.tool === 'segment' || editor.tool === 'line' || editor.tool === 'ray')) {
    const start = pointPosition(editor.segmentStartId)
    if (start) return segmentMetrics(start, pointer.value)
  }
  const item = selectedLinear.value
  const a = item && pointPosition(item.from), b = item && pointPosition(item.to)
  return a && b ? segmentMetrics(a, b) : null
})
const formatHelper = new Intl.NumberFormat('es', { maximumFractionDigits: 2 })
function fillTarget(at: Coordinates, preferred?: string | null) {
  if (preferred && fillable(editor.project.scene.entities[preferred])) return preferred
  for (const [id, entity] of Object.entries(previewEntities.value).reverse()) {
    if (entity.visible === false || !editor.canDeleteEntity(id)) continue
    if (entity.type === 'closed-curve' && containsPoint(sampleClosedCurve(entity.vertices), at)) return id
    if (entity.type === 'circle') {
      const center = circleCenter(entity)
      const radius = circleRadius(entity)
      if (center && radius && Math.hypot(at[0] - center[0], at[1] - center[1]) <= radius) return id
    }
    if (entity.type === 'conic' && entity.curve.kind === 'ellipse' && containsPoint(sampleConic(entity.curve)[0], at)) return id
  }
  return null
}
function startObjectDrag(id: string, origin: Coordinates, pointerId: number) {
  if (!movablePoints(editor.project, id)) {
    toolMessage.value = 'El elemento o alguno de sus puntos de referencia está fijo.'
    return
  }
  toolMessage.value = ''
  objectDrag.value = { id, origin }
  objectDelta.value = [0, 0]
  canvas.value?.setPointerCapture(pointerId)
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
const intersectionInput = ref<string | null>(null)
const intersectionPair = ref<[string, string] | null>(null)
const toolMessage = ref('')
const arcDraft = ref<string[]>([])
const arcCounterclockwise = ref(true)
watch(() => editor.tool, cancelIntersection)
function cancelIntersection() {
  intersectionInput.value = null
  intersectionPair.value = null
  toolMessage.value = ''
  arcDraft.value = []
}
function chooseArcPoint(world: Coordinates, existingId?: string) {
  const [centerId, startId] = arcDraft.value
  const center = centerId ? pointPosition(centerId) : null
  const start = startId ? pointPosition(startId) : null
  if (!center) {
    arcDraft.value = [existingId ?? editor.addPoint(world)]
    return
  }
  if (!start) {
    if (Math.hypot(center[0] - world[0], center[1] - world[1]) > 1e-9) arcDraft.value = [centerId, existingId ?? editor.addPoint(world)]
    return
  }
  if (!circularArc(center, start, world, arcCounterclockwise.value)) return
  const endId = existingId ?? editor.addPoint(world)
  editor.setSelection(editor.addArc(centerId, startId, endId, arcCounterclockwise.value))
  arcDraft.value = []
}
const arcPreview = computed(() => {
  if (editor.tool !== 'arc' || arcDraft.value.length !== 2) return null
  const [center, start] = arcDraft.value.map(pointPosition)
  return center && start ? circularArc(center, start, pointer.value, arcCounterclockwise.value)?.path : null
})
const choices = computed(() => {
  if (!intersectionPair.value) return []
  const [first, second] = intersectionPair.value
  const a = circleIntersection(editor.project, first, second, 0)
  const b = circleIntersection(editor.project, first, second, 1)
  if (!a || !b) return []
  return Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-8 ? [a] : [a, b]
})
function selectIntersection(world: Coordinates) {
  toolMessage.value = ''
  if (intersectionPair.value) {
    const choice = choices.value.findIndex(([x, y]) => Math.hypot(x - world[0], y - world[1]) <= 14 * unitPerPixel.value)
    if (choice >= 0) {
      editor.setSelection(editor.addCircleIntersection(...intersectionPair.value, choice))
      cancelIntersection()
    }
    return
  }
  const circle = nearestCircle(world)?.[0]
  if (!circle || circle === intersectionInput.value) return
  if (!intersectionInput.value) {
    intersectionInput.value = circle
    editor.setSelection(circle)
  } else if (circleIntersection(editor.project, intersectionInput.value, circle, 0)) {
    intersectionPair.value = [intersectionInput.value, circle]
  } else {
    toolMessage.value = 'Las circunferencias no tienen una intersección definida.'
  }
}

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
  if (event.button !== 0) return
  const raw = screenToWorld(event)
  rawPointer.value = raw
  const target = event.target as Element
  const pathId = target.closest?.('[data-path-id]')?.getAttribute('data-path-id')
  if (editor.tool === 'label') {
    const id = editor.addLabel(labelText.value, event.altKey ? raw : snap(raw))
    if (id) {
      editor.setSelection(id)
      toolMessage.value = ''
    } else toolMessage.value = 'Escribe el texto en el campo Etiqueta.'
    return
  }
  if (editor.tool === 'measure') {
    const world = event.altKey ? raw : (dihedral.value ? snap(raw) : nearestPoint(raw)?.[1].at ?? snap(raw))
    if (!measureStart.value || measureEnd.value) {
      measureStart.value = world
      measureEnd.value = null
      pointer.value = world
    } else {
      measureEnd.value = world
    }
    return
  }
  if (dihedral.value) {
    if (pathId && editor.tool === 'move') {
      editor.setSelection(pathId)
      startObjectDrag(pathId, raw, event.pointerId)
      return
    }
    if (editor.tool === 'd-point') {
      const world = event.altKey ? raw : snap(raw)
      if (!firstProjection.value) firstProjection.value = world
      else {
        editor.setSelection(editor.addDihedralPoint([firstProjection.value[0], -world[1], firstProjection.value[1]]))
        firstProjection.value = null
      }
    } else {
      const hit = Object.entries(editor.project.scene.entities).flatMap(([id, entity]) => {
        if (entity.type !== 'd-point' || entity.visible === false) return []
        const { elevation, plan, profile } = projectDihedralPoint(entity.coords)
        const distance = (at: Coordinates) => Math.hypot(at[0] - raw[0], at[1] - raw[1])
        return [
          { id, entity, view: 'elevation' as const, distance: distance(elevation) },
          { id, entity, view: 'plan' as const, distance: distance(plan) },
          ...(showProfile.value ? [{ id, entity, view: 'profile' as const, distance: distance([profileOrigin + profile[0], profile[1]]) }] : []),
        ]
      }).sort((a, b) => a.distance - b.distance)[0]
      const pointId = hit?.distance <= 12 * unitPerPixel.value ? hit.id : null
      if (editor.tool === 'd-plane') {
        if (!pointId || planePoints.value.includes(pointId)) return
        const [first, second] = planePoints.value
        if (!second) planePoints.value.push(pointId)
        else {
          const plane = editor.addDihedralPlane([first, second, pointId])
          if (!plane) { planeStatus.value = 'Los tres puntos pertenecen a la misma recta. Selecciona otro punto.'; return }
          editor.setSelection(plane)
          editor.setTool('select')
        }
        return
      }
      const trace = (event.target as Element).closest?.('[data-projection-id]')?.getAttribute('data-projection-id')
      const id = pathId ?? pointId ?? trace ?? null
      if (editor.tool === 'erase') { eraseDrawingEntity(id); return }
      editor.setSelection(id)
      if (hit && editor.selectedId === hit.id && hit.entity.role !== 'data' && !hit.entity.locked) {
        spatialDrag.value = { id: hit.id, view: hit.view, coords: hit.entity.coords }
        canvas.value?.setPointerCapture(event.pointerId)
      }
    }
    return
  }
  if (editor.tool === 'select' || editor.tool === 'move' || editor.tool === 'erase') {
    const pointCandidate = nearestPoint(raw)
    const candidate = pointCandidate ?? nearestLinear(raw) ?? nearestCircle(raw)
    const id = pointCandidate?.[0] ?? pathId ?? candidate?.[0] ?? null
    if (editor.tool === 'erase') { eraseDrawingEntity(id); return }
    editor.setSelection(id)
    if (editor.tool === 'move' && id) {
      startObjectDrag(id, raw, event.pointerId)
      return
    }
    if (pointCandidate && editor.canMoveFreePoint(pointCandidate[0])) {
      draggingPoint.value = pointCandidate[0]
      dragPosition.value = pointCandidate[1].at
      dragOrigin.value = { clientX: event.clientX, clientY: event.clientY }
      dragMoved.value = false
      canvas.value?.setPointerCapture(event.pointerId)
    }
    return
  }

  if (editor.tool === 'fill') {
    const id = fillTarget(raw, pathId)
    const entity = id ? editor.project.scene.entities[id] : undefined
    if (!id || !entity || !fillable(entity) || !editor.canDeleteEntity(id)) {
      toolMessage.value = 'Selecciona una figura cerrada editable.'
      return
    }
    const brush = editor.strokePaint
    const fillColor = brush.style?.color ?? toneColor[brush.style?.tone ?? brush.role]
    editor.updatePresentation(id, { style: { ...entity.style, fill: true, fillColor } })
    editor.setSelection(id)
    toolMessage.value = ''
    return
  }
  if (editor.tool === 'intersect') {
    selectIntersection(raw)
    return
  }
  const { existing, world } = drawingTarget(raw, event)
  if (isDirectionMode(editor.tool)) {
    placeDirectedStroke(raw, world, existing?.[0], editor.tool)
    return
  }
  if (editor.tool === 'closed-curve') {
    const points = closedDraft.value
    if (points.length >= 3 && (Math.hypot(raw[0] - points[0][0], raw[1] - points[0][1]) <= (event.ctrlKey ? 3 : 12) * unitPerPixel.value ||
      (world[0] === points[0][0] && world[1] === points[0][1]))) {
      finishClosedCurve()
    } else if (points.length < 500 && !points.some(([x, y]) => world[0] === x && world[1] === y)) {
      points.push(world)
      toolMessage.value = ''
    }
    return
  }
  if (editor.tool === 'conic') {
    if (conicPlaced.value) { adjustConicRotation(raw, event); submitConic(); return }
    conic.value.x = Math.round(world[0] * 100) / 100
    conic.value.y = Math.round(world[1] * 100) / 100
    conicPlaced.value = true
    toolMessage.value = ''
    return
  }
  if (editor.tool === 'arc') {
    chooseArcPoint(world, existing?.[0])
    return
  }
  if (editor.tool === 'point') {
    editor.setSelection(existing?.[0] ?? editor.addPoint(world))
    return
  }

  if (
    editor.tool !== 'segment' &&
    editor.tool !== 'midpoint' &&
    editor.tool !== 'line' &&
    editor.tool !== 'ray' &&
    editor.tool !== 'circle'
  ) return

  const snapped = !event.altKey && !isometricGrid.value && !(drawingCurve.value && (event.ctrlKey || event.shiftKey)) ? nearestPoint(world) : null
  const pointId = existing?.[0] ?? snapped?.[0] ?? (editor.segmentStartId && pointPosition(editor.segmentStartId)?.every((value, i) => value === world[i])
    ? editor.segmentStartId : editor.addPoint(world, editor.tool !== 'segment'))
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
  const world = screenToWorld(event)
  rawPointer.value = world
  pointer.value = editor.tool === 'select' || editor.tool === 'pan' || editor.tool === 'intersect' || event.altKey
    ? world : drawingTarget(world, event).world
  if (editor.tool === 'conic' && conicPlaced.value) adjustConicRotation(world, event)
  if (objectDrag.value) {
    const { id, origin } = objectDrag.value
    const entity = editor.project.scene.entities[id]
    if (!event.altKey && (event.ctrlKey || event.shiftKey) && entity &&
      ['circle', 'arc', 'closed-curve', 'conic'].includes(entity.type)) {
      const delta: Coordinates = [world[0] - origin[0], world[1] - origin[1]]
      objectDelta.value = event.shiftKey ? constrainCurvePoint([0, 0], delta, event.ctrlKey) : fineCoordinates(delta)
      return
    }
    const end = event.altKey ? world : snap(world)
    const start = event.altKey ? origin : snap(origin)
    objectDelta.value = [end[0] - start[0], end[1] - start[1]]
    return
  }
  if (spatialDrag.value) {
    spatialPreview.value = moveProjection(spatialDrag.value.coords, spatialDrag.value.view, event.altKey ? world : snap(world))
    return
  }
  if (draggingPoint.value) {
    if (!dragOrigin.value) return
    const distance = Math.hypot(
      event.clientX - dragOrigin.value.clientX,
      event.clientY - dragOrigin.value.clientY,
    )
    if (distance < 3) return
    dragMoved.value = true
    dragPosition.value = event.altKey ? world : snap(world)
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
  if (spatialDrag.value && spatialPreview.value) editor.moveDihedralPoint(spatialDrag.value.id, spatialPreview.value)
  if (objectDrag.value) editor.translateEntity(objectDrag.value.id, objectDelta.value)
  onPointerCancel()
}

function onPointerCancel() {
  draggingPoint.value = null
  dragPosition.value = null
  dragOrigin.value = null
  dragMoved.value = false
  panStart.value = null
  spatialDrag.value = null
  spatialPreview.value = null
  objectDrag.value = null
  objectDelta.value = [0, 0]
}
function eraseDrawingEntity(id: string | null) {
  if (!id) return
  if (!editor.canDeleteEntity(id)) {
    toolMessage.value = 'El elemento es un dato fijo o está bloqueado.'
    return
  }
  editor.deleteEntity(id)
  toolMessage.value = ''
}

function onWheel(event: WheelEvent) {
  event.preventDefault()
  drawingCamera.value = zoomCamera(drawingCamera.value, event.deltaY < 0 ? 1.12 : 1 / 1.12, screenToWorld(event))
}

function resetView() {
  drawingCamera.value = initialCamera(editor.project.canvas)
}
function centerSolutionView() {
  const project = solutionProject.value
  if (!project) return
  const entities = display.value === 'result'
    ? Object.fromEntries(Object.entries(project.scene.entities).map(([id, entity]) => [id, entity.role === 'aux' ? { ...entity, visible: false as const } : entity]))
    : project.scene.entities
  solutionCamera.value = centerCamera(solutionCamera.value, { ...project, scene: { entities } }, showProfile.value)
}

function onKeydown(event: KeyboardEvent) {
  const target = event.target
  const isEditingText =
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName))

  const inControl = target instanceof Element && !!target.closest('input, select, textarea, [contenteditable], [role="separator"], .site-header')
  if (!event.defaultPrevented && !inControl && !event.ctrlKey && !event.altKey && !event.metaKey &&
    settings.keyboard.value === 'on' && (creating.value || layout.value.mode !== 'solution')) {
    const key = event.key.toLowerCase()
    const tool = toolKeys.get(key)
    if (key === snapShortcut || (tool && (dihedral.value || (tool !== 'd-point' && tool !== 'd-plane')))) {
      event.preventDefault()
      if (!event.repeat) {
        if (key === snapShortcut) editor.toggleSnap()
        else if (tool) chooseTool(tool)
      }
      return
    }
  }
  if (!isEditingText && event.key === 'Enter' && editor.tool === 'closed-curve') {
    event.preventDefault()
    finishClosedCurve()
  } else if (!isEditingText && event.key === 'Enter' && isDirectionMode(editor.tool)) {
    event.preventDefault()
    finishDirectedStroke(editor.tool)
  } else if (!isEditingText && event.key === 'Enter' && editor.tool === 'conic') {
    event.preventDefault()
    submitConic()
  } else if (!isEditingText && event.key === 'ArrowRight') {
    event.preventDefault()
    if (event.shiftKey) moveOperation(1)
    else advanceStep()
  } else if (!isEditingText && event.key === 'ArrowLeft') {
    event.preventDefault()
    if (event.shiftKey) moveOperation(-1)
    else previousStep()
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
  } else if (!isEditingText && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    event.shiftKey ? editor.redo() : editor.undo()
  } else if (!isEditingText && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
    event.preventDefault()
    editor.redo()
  } else if (event.key === 'Escape') {
    onPointerCancel()
    cancelIntersection()
    firstProjection.value = null
    editor.segmentStartId = null
    editor.setSelection(null)
    editor.setTool('select')
  }
}

function clearCanvas() {
  if (!window.confirm(t('app.clearConfirm'))) return
  editor.clearProject()
  cancelIntersection()
  firstProjection.value = null
}

function pointLabelOffset(index: number) {
  return index % 2 === 0 ? -12 : 18
}

const previewEntities = computed(() => {
  if (movedProject.value) return movedProject.value.scene.entities
  const id = draggingPoint.value
  const position = dragPosition.value
  const current = id ? editor.project.scene.entities[id] : null
  if (!id || !position || current?.type !== 'point') return editor.project.scene.entities
  const entities = { ...editor.project.scene.entities, [id]: { ...current, at: [...position] as [number, number] } }
  return resolveDerivedPoints({ ...editor.project, scene: { entities } })
})
const renderedPoints = computed(() => Object.entries(previewEntities.value).filter(
  (entry): entry is [string, PointEntity] => entry[1].type === 'point' && entry[1].available !== false && entry[1].visible !== false,
))
const visibleCircles = computed(() => editor.circles.filter(([, entity]) => entity.visible !== false))
const visibleSegments = computed(() => editor.segments.filter(([, entity]) => entity.visible !== false))
const visibleLines = computed(() => editor.lines.filter(([, entity]) => entity.visible !== false))
const visibleRays = computed(() => editor.rays.filter(([, entity]) => entity.visible !== false))
const arcPaths = computed(() => Object.entries(previewEntities.value).flatMap(([id, entity]) => {
  if (entity.type !== 'arc' || entity.visible === false) return []
  const center = pointPosition(entity.center)
  const start = pointPosition(entity.from)
  const end = pointPosition(entity.to)
  if (!center || !start || !end) return []
  const arc = circularArc(center, start, end, entity.ccw)
  return arc ? [{ id, path: arc.path, style: entity.style }] : []
}))
const curvePaths = computed(() => Object.entries(previewEntities.value).flatMap(([id, entity]) => {
  if (entity.visible === false) return []
  if (entity.type === 'closed-curve') return [{ id, style: entity.style, path: closedCurvePath(entity.vertices), closed: true }]
  if (entity.type === 'conic') {
    const closed = entity.curve.kind === 'ellipse'
    return [{ id, style: entity.style && !closed ? { ...entity.style, fill: false } : entity.style, path: conicPath(sampleConic(entity.curve), closed), closed }]
  }
  if (entity.type === 'spiral') return [{ id, style: entity.style && { ...entity.style, fill: false }, path: conicPath([sampleSpiral(entity.curve)], false), closed: false }]
  return []
}))
const markedPoints = computed(() => new Set(visibleSegments.value.flatMap(([, segment]) => [
  ...(segment.marks?.from ? [segment.from] : []), ...(segment.marks?.to ? [segment.to] : []),
])))
const dimensions = computed(() => visibleSegments.value.flatMap(([id, entity]) => {
  if (!entity.marks) return []
  const ends = linearEndpoints(entity)
  return ends ? [{ id, ends, marks: entity.marks, color: entity.style?.color }] : []
}))
const unavailableCount = computed(() => Object.values(previewEntities.value).filter(
  (entity) => entity.type === 'point' && entity.available === false,
).length)
function pointPosition(id: string): Coordinates | null {
  const entity = previewEntities.value[id]
  return entity?.type === 'point' && entity.available !== false ? entity.at : null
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
  void router.push(`/ejercicio/${target.value}`)
}

function openRoute() {
  const id = route.params.id
  pausePlayback()
  message.value = ''
  if (creating.value) {
    if (id && !authoringExercise.value) message.value = 'No se ha encontrado ese ejercicio local.'
  } else if (typeof id === 'string') {
    if (player.exercises.some((exercise) => exercise.id === id)) {
      if (id !== player.exerciseId) player.selectExercise(id)
      player.markOpened(id)
    } else {
      message.value = 'No se ha encontrado el ejercicio del enlace.'
    }
  }
  loadActiveExercise()
  const step = Number(route.params.step)
  if (id === player.exerciseId && Number.isSafeInteger(step) && step > 0) {
    practice.value = false
    jump(marks.value[Math.min(step, solutionSteps.value.length)] ?? 0)
  }
}

function loadActiveExercise() {
  const exercise = authoringExercise.value ?? activeExercise.value
  onPointerCancel()
  if (authoringExercise.value) {
    const saved = authoringExercise.value
    const steps = saved.solutions.find(({ kind }) => kind === 'correct')?.steps.length ?? 0
    editor.loadExercise(`author-${saved.id}`, localize(saved.meta.title), saved.scene.entities, saved.canvas, getExerciseSolutionState(saved, steps))
  } else if (creating.value) editor.loadExercise(FREE_DRAFT_ID, 'Dibujo libre', {}, { base: 'blank' })
  else if (exercise) editor.loadExercise(exercise.id, localize(exercise.meta.title), exercise.scene.entities, exercise.canvas)
  resetView()
  independentCamera.value = drawingCamera.value
  showProfile.value = exercise?.canvas.dihedral?.profile ?? false
  showSpatial.value = exercise?.canvas.dihedral?.show3d ?? false
  spatialSource.value = creating.value ? 'drawing' : 'solution'
  selectedSolutionPoint.value = null
  planePoints.value = []
  planeStatus.value = ''
  applyPaperSettings()
  time.value = creating.value ? 0 : marks.value[player.completedSteps] ?? 0
  overlay.value = false
  cancelIntersection()
  firstProjection.value = null
  hintIndex.value = -1
}

function applyPaperSettings() {
  const setup = editor.project.canvas
  const grid = settings.grid.value
  drawingAxes.value = solutionAxes.value = settings.axes.value
  editor.gridVisible = solutionGrid.value = grid === 'exercise' ? !!setup.grid || setup.base === 'cartesian' : grid === 'on'
  const snap = settings.snap.value
  editor.snapToGrid = snap === 'exercise' ? (setup.grid?.snap ?? setup.base === 'cartesian') : snap === 'on'
  if (creating.value && setup.grid?.style === 'isometric') applyDrawingGrid()
}
watch([settings.axes, settings.grid, settings.snap], applyPaperSettings)
watch(() => editor.project.canvas.grid, (grid, previous) => {
  if (grid?.style === previous?.style) return
  if (creating.value) applyDrawingGrid()
})

function pausePlayback() {
  isPlaying.value = false
  cancelAnimationFrame(playbackFrame)
}

function seek(next: number) {
  time.value = Math.max(0, Math.min(next, marks.value.at(-1) ?? 0))
  if (activeSolution.value && player.completedSteps !== completed.value) player.setCompletedSteps(completed.value)
}

function jump(next: number) {
  pausePlayback()
  seek(next)
  hintIndex.value = -1
}

function advanceStep() {
  if (practice.value) return
  const next = marks.value.find((mark) => mark > time.value)
  if (next === undefined) return
  pausePlayback()
  if (reducedMotion.value) jump(next)
  else playUntil(next)
}
function playStep(index: number) {
  jump(marks.value[index])
  if (reducedMotion.value) jump(marks.value[index + 1])
  else playUntil(marks.value[index + 1])
}

function previousStep() {
  if (practice.value) return
  jump(marks.value.filter((mark) => mark < time.value).at(-1) ?? 0)
}

function moveOperation(direction: -1 | 1) {
  if (practice.value || !activeSolution.value) return
  jump(direction === -1 ? Math.ceil(time.value) - 1 : Math.floor(time.value) + 1)
}

function togglePlayback() {
  if (practice.value) return
  if (isPlaying.value) {
    pausePlayback()
    return
  }

  const end = marks.value.at(-1) ?? 0
  if (!end) return
  if (time.value >= end) jump(0)
  playUntil(end)
}

function playUntil(end: number) {
  isPlaying.value = true
  let last = performance.now()
  function tick(now: number) {
    seek(playbackDelta(time.value, Math.min(now - last, 80) * playbackSpeed.value, end, durations.value))
    last = now
    if (time.value >= end) pausePlayback()
    else playbackFrame = requestAnimationFrame(tick)
  }
  playbackFrame = requestAnimationFrame(tick)
}

function onProgressChange(event: Event) {
  const target = event.target
  if (!(target instanceof HTMLInputElement)) return
  jump(Number(target.value))
}

function showNextHint() {
  if (currentStep.value && hintIndex.value < currentStep.value.hints.length - 1) {
    hintIndex.value += 1
  }
}

let playbackFrame = 0
let resizeObserver: ResizeObserver | null = null
watch(stepNumber, () => { hintIndex.value = -1 })
watch(() => route.fullPath, openRoute)
watch(mobile, (value) => { if (value) practice.value = false })
watch(practice, (hidden) => {
  if (hidden) {
    if (layout.value.mode === 'solution') layout.value.mode = 'split'
    jump(0)
    overlay.value = false
  }
})
watch(overlay, (shown) => {
  if (shown && layout.value.mode === 'solution') layout.value.mode = 'split'
})

onMounted(() => {
  narrowScreen.addEventListener?.('change', onScreenChange)
  openRoute()
  if (canvas.value) {
    resizeObserver = new ResizeObserver(([entry]) => {
      if (!entry.contentRect.width || !entry.contentRect.height) return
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
  narrowScreen.removeEventListener?.('change', onScreenChange)
  resizeObserver?.disconnect()
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <main class="app-shell">


    <section class="studio-context">
      <details class="exercise-library">
        <summary>Banco de ejercicios</summary>
        <label>Buscar <input v-model="exerciseQuery" type="search" placeholder="Título, tema o técnica" /></label>
        <label>Dificultad
          <select v-model="difficulty">
            <option value="">Todas</option><option value="basico">Básico</option>
            <option value="intermedio">Intermedio</option><option value="avanzado">Avanzado</option>
          </select>
        </label>
        <label>Ejercicio
          <select :value="player.exerciseId ?? ''" :disabled="!visibleExercises.length" @change="onExerciseChange">
            <option v-if="!visibleExercises.some(({ id }) => id === player.exerciseId)" value="" disabled>Elige un resultado</option>
            <option v-for="exercise in visibleExercises" :key="exercise.id" :value="exercise.id">{{ localize(exercise.meta.title) }}</option>
          </select>
        </label>
        <p v-if="!visibleExercises.length" role="status">No hay ejercicios con esos filtros.</p>
        <p v-if="player.bankErrors.length" role="alert">{{ player.bankErrors.join(' · ') }}</p>
      </details>
      <div class="workspace-actions">
        <div v-if="!creating" class="button-segments layout-control" role="group" aria-label="Disposición de los paneles">
          <button v-for="mode in layoutModes" :key="mode.id" type="button" :aria-pressed="layout.mode === mode.id"
            :title="mode.label" :aria-label="mode.label" @click="layout.mode = mode.id">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path :d="mode.icon" /></svg>
          </button>
        </div>
        <label v-if="!creating" class="layout-control layout-check"><input type="checkbox" :checked="linked" @change="toggleLink" /> Vista enlazada</label>
        <label v-if="activeExercise && !mobile" class="layout-check"><input v-model="practice" type="checkbox" /> Inténtalo tú</label>
        <label v-if="!practice && activeExercise" class="layout-control layout-check"><input v-model="overlay" type="checkbox" /> Superponer</label>
        <label v-if="overlay && !practice" class="layout-control">Opacidad <input v-model.number="opacity" type="range" min="10" max="90" /></label>
        <label v-if="dihedral" class="layout-check"><input v-model="showProfile" type="checkbox" /> Perfil</label>
        <button v-if="dihedral" class="studio-button" type="button" :aria-pressed="showSpatial" aria-controls="visor-diedrico"
          @click="showSpatial = !showSpatial">Visor 3D</button>
      </div>
      <details v-if="activeExercise" class="shared-statement" open>
        <summary>{{ exerciseTitle }}</summary>
        <p>{{ exerciseStatement }}</p>
        <OrthographicStatement v-if="activeExercise.statement.views" :views="activeExercise.statement.views" />
        <ChessTechnicalSheet v-if="chessTechnical" :key="chessTechnical.id" :piece="chessTechnical" />
        <SymbolTechnicalSheet v-else-if="symbolDrawing" :key="symbolDrawing.id" :drawing="symbolDrawing" />
        <AppliedTechnicalSheet v-else-if="appliedSheet" :key="appliedSheet.id" :drawing="appliedSheet" />
        <PrintableExerciseSheet v-else :key="activeExercise.id" :exercise="activeExercise" :locale="locale" />
        <p v-if="advancedIsometricModels.some(model => model.id === activeExercise?.id)">
          <RouterLink :to="{ name: 'pieces', params: { id: activeExercise.id } }">Reconstruir en el estudio 3D</RouterLink>
        </p>
      </details>
      <div v-if="creating" class="shared-statement editor-intro">
        <strong>{{ authoringExercise ? localize(authoringExercise.meta.title) : 'Editor de dibujo' }}</strong>
        <p>Dibuja libremente. En «Guardar como ejercicio animado» podrás organizar las operaciones y preparar la solución.</p>
        <OrthographicStatement v-if="authoringExercise?.statement.views" :views="authoringExercise.statement.views" />
        <div class="exercise-management" role="group" aria-label="Gestionar ejercicios">
          <button type="button" class="studio-button" @click="newExercise()">Nuevo</button>
          <button type="button" class="studio-button" :disabled="!editor.project.operations.length" @click="recorder?.openAndSave()">Guardar</button>
          <button type="button" class="studio-button delete-exercise" :disabled="!authoringExercise" @click="removeExercise()">Eliminar</button>
          <label v-if="localExercises.length">Ejercicio local
            <select :value="authoringExercise?.id ?? ''"
              @change="router.push({ name: 'editor', params: { id: ($event.target as HTMLSelectElement).value } })">
              <option value="">Borrador nuevo</option>
              <option v-for="item in localExercises" :key="item.id" :value="item.id">{{ localize(item.meta.title) }}</option>
            </select>
          </label>
        </div>
      </div>
      <div class="project-actions">
        <button type="button" class="project-write" @click="exportProject">Exportar dibujo JSON</button>
        <button type="button" class="project-write" @click="fileInput?.click()">Importar dibujo JSON</button>
        <button v-if="activeExercise || authoringExercise" type="button" @click="exportExercise">Exportar ejercicio JSON</button>
        <button v-if="activeExercise || authoringExercise" type="button" @click="duplicateExercise">Duplicar ejercicio</button>
        <button v-if="activeExercise" type="button" :aria-pressed="player.favorites.includes(activeExercise.id)"
          @click="player.toggleFavorite(activeExercise.id)">{{ player.favorites.includes(activeExercise.id) ? 'Quitar de favoritos' : 'Añadir a favoritos' }}</button>
        <button v-if="activeExercise" type="button" @click="copyExerciseLink">Copiar enlace al ejercicio</button>
        <RouterLink v-if="activeExercise?.id.startsWith('local-')" :to="{ name: 'editor', params: { id: activeExercise.id } }">Editar ejercicio</RouterLink>
        <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="importProject" />
        <span v-if="message" role="status">{{ message }}</span>
        <span v-if="player.activityError" role="status">{{ player.activityError }}</span>
      </div>
    </section>

    <div ref="workspaceShell" class="workspace-shell" :class="{ 'inspector-open': inspectorOpen }" :style="{ '--inspector-width': inspectorWidth + '%' }">
    <section ref="workspace" class="workspace" :class="[`layout-${creating ? 'drawing' : layout.mode}`, { 'workspace-authoring': creating }]" :style="{ '--split': `${layout.split}%` }" aria-label="GeoDietrix Studio">
      <section ref="drawingSurface" class="drawing-panel panel">
        <div class="panel-heading">
          <div class="panel-title-wrap">
            <div>
              <h1>{{ t('app.personalDrawing') }}</h1>
            </div>
          </div>
          <div class="drawing-actions">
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
        <button class="clear-button" :title="t('app.clear')" :disabled="!editor.project.operations.length" @click="clearCanvas">
          <svg viewBox="0 0 18 18" aria-hidden="true">
            <path d="M3.5 5h11M7 5V3.5h4V5m2.5 0-.6 9h-5.8l-.6-9M7.5 7.5v4m3-4v4" />
          </svg>
          <span>{{ t('app.clear') }}</span>
        </button>
      </div>
        </div>

        <CanvasOptions v-model:grid="editor.gridVisible" v-model:axes="drawingAxes" label="Lienzo de tu construcción">
          <label v-if="creating && !dihedral">Retícula
            <select :value="editor.project.canvas.grid?.style ?? ''" @change="changeGridStyle">
              <option value="">Sin retícula</option><option value="lines">Cuadrada</option>
              <option value="dots">Puntos</option>
              <option value="isometric">Isométrica</option>
            </select>
          </label>
          <label v-if="creating && editor.project.canvas.grid">Paso (mm)
            <input :value="editor.project.canvas.grid.step" type="number" min=".01" step="any" @change="changeGridStep" />
          </label>
          <label v-if="isometricGrid" title="Limita segmentos, rectas y semirrectas a los ejes isométricos. Alt permite un trazo libre.">
            <input v-model="lockIsometric" type="checkbox" /> Direcciones isométricas
          </label>
          <DrawingViewTools :tool="editor.tool" :snap="editor.snapToGrid" @tool="chooseTool" @snap="editor.toggleSnap" />
        </CanvasOptions>
        <LineStyleControls v-if="!dihedral" :style="activeLinePaint.style" :role="activeLinePaint.role === 'data' ? 'solution' : activeLinePaint.role"
          :target="styleSelection ? 'Trazo seleccionado' : 'Nuevos trazos'" :fillable="styleSelection ? fillable(styleSelection.entity) : editor.tool === 'circle' || editor.tool === 'closed-curve'"
          @apply="applyLinePaint" />
        <div class="drawing-body">

          <div class="canvas-area">
            <form v-if="editor.tool === 'conic'" class="coordinate-form conic-controls" aria-label="Parámetros de la cónica" @submit.prevent="submitConic">
              <label>Curva <select v-model="conic.kind"><option value="ellipse">Elipse</option><option value="parabola">Parábola</option><option value="hyperbola">Hipérbola</option></select></label>
              <label>X <input v-model.number="conic.x" type="number" step="any" required /></label>
              <label>Y <input v-model.number="conic.y" type="number" step="any" required /></label>
              <label>Giro (°) <input v-model.number="conic.rotation" type="number" step="any" required /></label>
              <template v-if="conic.kind === 'parabola'">
                <label>Vértice–foco <input v-model.number="conic.p" type="number" step="any" min=".01" required /></label>
                <label>Semiancho <input v-model.number="conic.span" type="number" step="any" min=".01" required /></label>
              </template>
              <template v-else>
                <label>Semieje a <input v-model.number="conic.a" type="number" step="any" min=".01" required /></label>
                <label>Semieje b <input v-model.number="conic.b" type="number" step="any" min=".01" required /></label>
                <label v-if="conic.kind === 'hyperbola'">Intervalo t <input v-model.number="conic.limit" type="number" step="any" min=".01" max="4" required /></label>
              </template>
              <button type="submit" class="studio-button">Dibujar cónica</button>
            </form>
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
                @dblclick="editor.tool === 'closed-curve' && finishClosedCurve()"
                @wheel="onWheel"
              >
                <g transform="scale(1 -1)">
                  <DrawingPaper :setup="editor.project.canvas" :bounds="visibleBounds" :scale="unitPerPixel" :grid="editor.gridVisible" :axes="drawingAxes" />
                  <DihedralGeometry
                    v-if="dihedral" :entities="dihedralEntities" :scale="unitPerPixel" :selected="editor.selectedId" :profile="showProfile"
                    :bounds="visibleBounds" :highlighted="planePoints" pickable
                    :draft="firstProjection ? { elevation: firstProjection, plan: [firstProjection[0], pointer[1]] } : null"
                  />
                  <g v-else class="entity-layer">
                    <DrawingLabels :entities="previewEntities" :scale="unitPerPixel" :selected="editor.selectedId" pickable />
                    <path v-for="arc in arcPaths" :key="arc.id" :d="arc.path" :data-path-id="arc.id" :style="strokePaint(arc.style && { ...arc.style, fill: false })"
                      :class="['entity-arc', { selected: editor.selectedId === arc.id }]" />
                    <path v-for="curve in curvePaths" :key="curve.id" :d="curve.path" :data-path-id="curve.id" :style="strokePaint(curve.style)"
                      :class="['entity-conic', { selected: editor.selectedId === curve.id, 'fillable-shape': curve.closed }]" fill-rule="evenodd" />
                    <path v-if="conicPreview" :d="conicPreview" class="arc-preview" pointer-events="none" />
                    <path v-if="closedDraft.length > 1" :d="closedDraft.length > 2 ? closedCurvePath(closedDraft) : `M${closedDraft[0]}L${closedDraft[1]}`" class="arc-preview" />
                    <circle v-for="([x, y], i) in closedDraft" :key="i" :cx="x" :cy="y" :r="(i === 0 ? 5 : 3) * unitPerPixel" class="draft-vertex" />
                    <path v-if="arcPreview" :d="arcPreview" class="arc-preview" :style="{ ...previewPaint, fill: 'none' }" />
                    <circle
                      v-for="[id, circle] in visibleCircles"
                      :key="id"
                      :cx="circleCenter(circle)?.[0]"
                      :cy="circleCenter(circle)?.[1]"
                      :r="circleRadius(circle) ?? 0"
                      :data-path-id="id"
                      :class="{ 'entity-circle': true, 'fillable-shape': true, selected: editor.selectedId === id }"
                      :style="strokePaint(circle.style)"
                    />
                    <line
                      v-for="[id, segment] in visibleSegments"
                      :key="id"
                      :x1="pointPosition(segment.from)?.[0]"
                      :y1="pointPosition(segment.from)?.[1]"
                      :x2="pointPosition(segment.to)?.[0]"
                      :y2="pointPosition(segment.to)?.[1]"
                      :class="{ 'entity-segment': true, selected: editor.selectedId === id }"
                      :style="strokePaint(segment.style)"
                    />
                    <SegmentDimension v-for="dimension in dimensions" :key="dimension.id" :ends="dimension.ends"
                      :marks="dimension.marks" :scale="unitPerPixel" :color="dimension.color" />
                    <line
                      v-for="[id, line] in visibleLines"
                      :key="id"
                      :x1="linearEndpoints(line)?.[0][0]"
                      :y1="linearEndpoints(line)?.[0][1]"
                      :x2="linearEndpoints(line)?.[1][0]"
                      :y2="linearEndpoints(line)?.[1][1]"
                      :class="{ 'entity-line': true, selected: editor.selectedId === id }"
                      :style="strokePaint(line.style)"
                    />
                    <line
                      v-for="[id, ray] in visibleRays"
                      :key="id"
                      :x1="linearEndpoints(ray)?.[0][0]"
                      :y1="linearEndpoints(ray)?.[0][1]"
                      :x2="linearEndpoints(ray)?.[1][0]"
                      :y2="linearEndpoints(ray)?.[1][1]"
                      :class="{ 'entity-ray': true, selected: editor.selectedId === id }"
                      :style="strokePaint(ray.style)"
                    />
                    <g
                      v-for="[id, point], index in renderedPoints"
                      :key="id"
                      class="entity-point"
                      :class="{
                        selected: editor.selectedId === id,
                        'segment-start': editor.segmentStartId === id,
                        draggable: editor.canMoveFreePoint(id),
                      }"
                    >
                      <circle :cx="point.at[0]" :cy="point.at[1]" :r="5 * unitPerPixel" class="point-hit-area" />
                      <circle v-if="(point.label && !markedPoints.has(id)) || (editor.tool === 'point' && editor.selectedId === id) || editor.segmentStartId === id"
                        :cx="point.at[0]" :cy="point.at[1]" :r="3 * unitPerPixel" class="point-dot-shape" />
                      <text
                        :x="point.at[0] + 8 * unitPerPixel"
                        :y="-point.at[1] + pointLabelOffset(index) * unitPerPixel"
                        :style="{ fontSize: `${12 * unitPerPixel}px` }"
                        transform="scale(1 -1)"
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
                      :style="previewPaint"
                    />
                    <line
                      v-if="linearPreview"
                      :x1="linearPreview[0][0]"
                      :y1="linearPreview[0][1]"
                      :x2="linearPreview[1][0]"
                      :y2="linearPreview[1][1]"
                      :class="editor.tool === 'line' ? 'line-preview' : 'ray-preview'"
                      :style="previewPaint"
                    />
                    <line v-if="parallelLinePreview" class="line-preview" :style="previewPaint"
                      :x1="parallelLinePreview[0][0]" :y1="parallelLinePreview[0][1]"
                      :x2="parallelLinePreview[1][0]" :y2="parallelLinePreview[1][1]" />
                    <line v-else-if="directionPreview && editor.tool !== 'parallel-line'" class="segment-preview" :style="previewPaint"
                      :x1="directionPreview.origin[0]" :y1="directionPreview.origin[1]"
                      :x2="directionPreview.end[0]" :y2="directionPreview.end[1]" />
                    <circle
                      v-if="editor.tool === 'circle' && editor.segmentStartId && pointer"
                      :cx="pointPosition(editor.segmentStartId)?.[0]"
                      :cy="pointPosition(editor.segmentStartId)?.[1]"
                      :r="circlePreviewRadius()"
                      class="circle-preview"
                      :style="previewPaint"
                    />
                    <circle
                      v-if="midpointPreview"
                      :cx="midpointPreview[0]"
                      :cy="midpointPreview[1]"
                      r="1.8"
                      class="midpoint-preview"
                    />
                    <circle
                      v-for="([x, y], index) in choices" :key="index"
                      :cx="x" :cy="y" :r="5 * unitPerPixel" class="intersection-choice"
                    />
                  </g>
                  <SolutionGeometry
                    v-if="overlay && !practice && solutionProject && !dihedral"
                    :project="solutionProject" :bounds="visibleBounds" :scale="unitPerPixel"
                    :style="{ opacity: opacity / 100 }" :display="display"
                    :animated-ids="animatedOutputIds" :progress="reducedMotion ? 1 : position.progress" overlay
                  />
                  <DihedralGeometry
                    v-if="overlay && !practice && solutionProject && dihedral"
                    :entities="solutionProject.scene.entities" :scale="unitPerPixel" :profile="showProfile"
                    :bounds="visibleBounds"
                    :style="{ opacity: opacity / 100 }" :display="display" :highlighted="currentStep?.highlight" overlay
                  />
                  <RulerOverlay v-if="editor.tool === 'measure' && measureStart && measureTarget" :from="measureStart" :to="measureTarget" :scale="unitPerPixel" />
                </g>
                <g class="canvas-center-mark" :transform="`translate(${center[0]} ${-center[1]})`">
                  <circle r="0.8" />
                </g>
              </svg>

              <FloatingTools>
                <div class="tool-group" role="group" aria-label="Edición">
                  <p>Edición</p>
                  <button
                    class="tool-button"
                    :class="{ active: editor.tool === 'select' }"
                    :aria-label="t('app.select')"
                    :aria-pressed="editor.tool === 'select'"
                    v-bind="toolBinding('select', t('app.select'))"
                    @click="editor.setTool('select')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m6 3 12 10-6 .7-3 5.3L6 3Z" />
                    </svg>
                  </button>
                  <button v-for="tool in editTools" :key="tool.id" type="button" class="tool-button"
                    :class="{ active: editor.tool === tool.id }" :aria-pressed="editor.tool === tool.id" :aria-label="tool.name" v-bind="toolBinding(tool.id, tool.name)" @click="chooseTool(tool.id)">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tool.icon" /></svg>
                  </button>
                </div>
                <div class="rail-separator"></div>
                <div class="tool-group" role="group" aria-label="Geometría">
                  <p>Geometría</p>
                  <button
                    v-if="dihedral" class="tool-button" :class="{ active: editor.tool === 'd-point' }"
                    :aria-pressed="editor.tool === 'd-point'" aria-label="Punto diédrico" v-bind="toolBinding('d-point')"
                    @click="editor.setTool('d-point'); editor.setSelection(null)"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18M12 6v12" /><circle cx="12" cy="5" r="2" /><circle cx="12" cy="19" r="2" /></svg>
                  </button>
                  <button v-if="dihedral" type="button" class="tool-button" :class="{ active: editor.tool === 'd-plane' }"
                    aria-label="Plano por tres puntos" v-bind="toolBinding('d-plane')" :aria-pressed="editor.tool === 'd-plane'" @click="editor.setTool('d-plane')">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19 9 5l11 11Z" /><circle cx="4" cy="19" r="1.5" /><circle cx="9" cy="5" r="1.5" /><circle cx="20" cy="16" r="1.5" /></svg>
                  </button>
                  <template v-if="!dihedral">
                  <button v-for="tool in constructionTools" :key="tool.id" type="button" class="tool-button"
                    :class="{ active: editor.tool === tool.id }" :aria-pressed="editor.tool === tool.id" :aria-label="tool.name" v-bind="toolBinding(tool.id, tool.name)" @click="chooseTool(tool.id)">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tool.icon" /></svg>
                  </button>
                  <button type="button" class="tool-button" :class="{ active: editor.tool === 'conic' }"
                    aria-label="Cónica" v-bind="toolBinding('conic')" :aria-pressed="editor.tool === 'conic'" @click="editor.setTool('conic')">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="8" ry="5" transform="rotate(-25 12 12)" /></svg>
                  </button>
                  <button
                    class="tool-button"
                    :class="{ active: editor.tool === 'point' }"
                    :aria-label="t('app.point')"
                    :aria-pressed="editor.tool === 'point'"
                    v-bind="toolBinding('point', t('app.point'))"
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
                    v-bind="toolBinding('midpoint', t('app.midpoint'))"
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
                    v-bind="toolBinding('segment', t('app.segment'))"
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
                    v-bind="toolBinding('circle', t('app.circle'))"
                    @click="editor.setTool('circle')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="7.5" />
                      <circle cx="12" cy="12" r="1.5" />
                      <path d="M12 12 18 7" />
                    </svg>
                  </button>
                  <button
                    class="tool-button" :class="{ active: editor.tool === 'arc' }" :aria-pressed="editor.tool === 'arc'"
                    aria-label="Arco de compás" v-bind="toolBinding('arc')" @click="editor.setTool('arc')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13a8 8 0 0 1 16-2m-8 2-6 7m6-7 6 7" /><circle cx="12" cy="12" r="1.5" /></svg>
                  </button>
                  <button
                    class="tool-button"
                    :class="{ active: editor.tool === 'intersect' }"
                    aria-label="Intersección de circunferencias"
                    :aria-pressed="editor.tool === 'intersect'"
                    v-bind="toolBinding('intersect')"
                    @click="editor.setTool('intersect')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="8" cy="12" r="6" /><circle cx="16" cy="12" r="6" />
                      <circle cx="12" cy="7.5" r="1" /><circle cx="12" cy="16.5" r="1" />
                    </svg>
                  </button>
                  <button
                    class="tool-button"
                    :class="{ active: editor.tool === 'line' }"
                    :aria-label="t('app.line')"
                    :aria-pressed="editor.tool === 'line'"
                    v-bind="toolBinding('line', t('app.line'))"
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
                    v-bind="toolBinding('ray', t('app.ray'))"
                    @click="editor.setTool('ray')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="5" cy="18" r="1.8" />
                      <path d="M6.5 16.5 20 3m-6 0h6v6" />
                    </svg>
                  </button>
                  </template>
                </div>
              </FloatingTools>
              <div v-if="!Object.keys(editor.project.scene.entities).length && !dihedral && editor.tool === 'select'" class="canvas-empty-state" aria-hidden="true">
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
                <button aria-label="Centrar vista del dibujo" title="Centrar vista" type="button"
                  @click="drawingCamera = centerCamera(drawingCamera, editor.project, showProfile)">
                  <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="3.1" /><path d="M9 2v3m0 8v3M2 9h3m8 0h3" /></svg>
                </button>
                <CanvasFullscreen :surface="drawingSurface" label="Pantalla completa del dibujo" />
              </div>
              <div class="canvas-coordinate">
                <span>{{ displayLength(pointer[0], units).toFixed(1) }}</span>
                <span class="coordinate-separator">,</span>
                <span>{{ displayLength(pointer[1], units).toFixed(1) }}</span>
                <span class="coordinate-unit">{{ units }}</span>
              </div>
            </div>
            <div class="canvas-footer">
              <div class="tool-instruction">
                <span class="instruction-indicator"></span>
                <span v-if="editor.tool === 'erase'">{{ toolMessage || 'Haz clic sobre el elemento que quieras borrar.' }}</span>
                <span v-else-if="editor.tool === 'move'">{{ toolMessage || 'Arrastra un elemento o un punto editable.' }}</span>
                <span v-else-if="editor.tool === 'label'">{{ toolMessage || 'Escribe la etiqueta y haz clic donde quieras colocarla.' }}</span>
                <span v-else-if="editor.tool === 'closed-curve'">{{ toolMessage || 'Marca tres puntos o más. Pulsa Intro o vuelve al primero para cerrar.' }}</span>
                <span v-else-if="editor.tool === 'fill'">{{ toolMessage || 'Selecciona el color y haz clic dentro de una figura cerrada.' }}</span>
                <span v-else-if="isDirectionMode(editor.tool)">
                  {{ toolMessage || (!directionReference ? 'Selecciona la recta, semirrecta o segmento de referencia.' : editor.tool === 'parallel-line'
                    ? 'Marca el punto por el que debe pasar la paralela.' : !directionOrigin ? 'Marca el punto de inicio.' : 'Marca el extremo con un clic o pulsa Intro para terminar.') }}
                </span>
                <span v-else-if="editor.tool === 'measure'">{{ !measureStart ? 'Marca el inicio de la medición.' : measureEnd ? 'Haz clic para empezar otra medición.' : 'Marca el final de la medición.' }}</span>
                <span v-else-if="editor.tool === 'd-point'">
                  {{ firstProjection ? 'Marca la planta en la misma línea de referencia.' : 'Marca el alzado. Después podrás fijar la planta.' }}
                </span>
                <span v-else-if="editor.tool === 'd-plane'" role="status">{{ planeStatus || `Selecciona tres puntos no alineados · ${planePoints.length}/3` }}</span>
                <span v-else-if="editor.tool === 'conic'">{{ toolMessage || (conicPlaced ? 'Mantén Mayús para girar o haz clic para confirmar.' : 'Marca el centro o vértice, o usa los parámetros de arriba.') }}</span>
                <span v-else-if="dihedral && editor.tool === 'select'">
                  {{ selectedSpatial ? (dihedralQuadrant(selectedSpatial.coords) ? `Cuadrante ${dihedralQuadrant(selectedSpatial.coords)}` : 'Punto en un plano de proyección') : 'Selecciona o arrastra una proyección.' }}
                </span>
                <span v-else-if="editor.tool === 'segment'">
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
                <span v-else-if="editor.tool === 'arc'">
                  {{ !arcDraft.length ? 'Marca el centro.' : arcDraft.length === 1 ? 'Marca el inicio y la abertura del compás.' : 'Marca la dirección del extremo del arco.' }}
                </span>
                <span v-else-if="editor.tool === 'intersect'" aria-live="polite">
                  {{ toolMessage || (intersectionPair ? 'Elige uno de los cruces marcados.' : intersectionInput ? 'Selecciona la segunda circunferencia.' : 'Selecciona la primera circunferencia.') }}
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
              <button v-if="editor.tool === 'arc'" class="studio-button" type="button" @click="arcCounterclockwise = !arcCounterclockwise">{{ arcCounterclockwise ? '↺ Antihorario' : '↻ Horario' }}</button>
              <button v-else-if="editor.tool === 'closed-curve'" class="studio-button" type="button" :disabled="!enclosesArea(closedDraft)" @click="finishClosedCurve">Cerrar curva</button>
              <button v-else-if="(editor.tool === 'parallel-segment' || editor.tool === 'perpendicular-segment') && directionOrigin"
                class="studio-button" type="button" :disabled="!directionPreview || Math.abs(directionPreview.length) < unitPerPixel" @click="finishDirectedStroke(editor.tool)">Terminar segmento</button>
              <span v-else class="canvas-unit">{{ t('app.zoom') }} · {{ Math.round(zoom * 100) }}%</span>
            </div>
            <p v-if="drawingCurve" class="curve-key-help">
              <kbd>Ctrl</kbd> posición fina · <kbd>Mayús</kbd> ángulos de 15° · <kbd>Ctrl</kbd> + <kbd>Mayús</kbd> ángulos de 1°
            </p>
            <dl class="measurement-info" aria-label="Ayudas de dibujo">
              <div><dt>Longitud</dt><dd>{{ helperMetrics ? `${formatHelper.format(displayLength(helperMetrics.length, units))} ${units}` : '—' }}</dd></div>
              <div><dt>Ángulo</dt><dd>{{ helperMetrics?.angle != null ? `${formatHelper.format(helperMetrics.angle)}°` : '—' }}</dd></div>
            </dl>
          </div>
        </div>

        <div v-if="editor.tool === 'label'" class="coordinate-form">
          <label>Etiqueta <input v-model="labelText" aria-label="Texto de la etiqueta" type="text" maxlength="120" /></label>
        </div>
        <form v-if="dihedral && (editor.tool === 'd-point' || selectedSpatial)" class="coordinate-form" @submit.prevent="submitCoordinates">
          <label>X <input v-model.number="numeric[0]" type="number" step="any" required :disabled="selectedSpatial?.role === 'data'" /></label>
          <label>Alejamiento <input v-model.number="numeric[1]" type="number" step="any" required :disabled="selectedSpatial?.role === 'data'" /></label>
          <label>Cota <input v-model.number="numeric[2]" type="number" step="any" required :disabled="selectedSpatial?.role === 'data'" /></label>
          <button v-if="selectedSpatial?.role !== 'data'" type="submit">{{ selectedSpatial ? 'Actualizar punto' : 'Crear punto' }}</button>
        </form>
        <p v-if="unavailableCount" class="construction-state" role="status">
          Hay puntos derivados sin solución con los datos actuales.
        </p>
        <RecordExercise ref="recorder" :key="`${editor.project.id}-${authoringFormVersion}`" :operations="editor.project.operations"
          :exercise="authoringExercise" @save="saveRecording" />
      </section>

      <div
        class="workspace-divider" role="separator" aria-label="Ancho relativo del panel izquierdo"
        aria-orientation="vertical" aria-valuemin="35" aria-valuemax="65" :aria-valuenow="Math.round(layout.split)" tabindex="0"
        @pointerdown="(event) => { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); resizePanels(event) }"
        @pointermove="(event) => { if ((event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) resizePanels(event) }"
        @keydown.left.stop.prevent="layout.split = Math.max(35, layout.split - 2)"
        @keydown.right.stop.prevent="layout.split = Math.min(65, layout.split + 2)"
      ></div>
      <section v-if="!creating" class="solution-panel panel">
        <div class="panel-heading solution-heading">
          <div class="panel-title-wrap">
            <div>
              <h2>{{ t('app.solution') }}</h2>
            </div>
          </div>
        </div>
        <div v-if="!practice" class="solution-tools">
          <div v-if="!dihedral" class="button-segments" role="group" aria-label="Modo de animación">
            <button type="button" :aria-pressed="!instruments" @click="instruments = false">Trazos</button>
            <button type="button" :aria-pressed="instruments" @click="instruments = true">Instrumentos</button>
          </div>
          <div class="button-segments" role="group" aria-label="Visualización">
            <button type="button" :aria-pressed="display === 'all'" title="Construcción completa" @click="display = 'all'">Completa</button>
            <button type="button" :aria-pressed="display === 'result'" title="Solo resultado" @click="display = 'result'">Resultado</button>
            <button type="button" :aria-pressed="display === 'focus'" title="Enfocar el paso actual" @click="display = 'focus'">Paso actual</button>
          </div>
        </div>
        <CanvasOptions v-if="!practice" v-model:grid="solutionGrid" v-model:axes="solutionAxes" label="Lienzo de la solución" />
        <div v-if="practice" class="practice-panel">
            <p>La solución está oculta. Construye en el panel de dibujo y revela los pasos cuando quieras compararlos.</p>
            <button type="button" @click="practice = false; advanceStep()">Revelar primer paso</button>
        </div>
        <div v-else-if="activeExercise && activeSolution && solutionProject" class="solution-content player-content">
          <div ref="solutionSurface" class="solution-canvas-wrap">
            <SolutionCanvas
              v-model="solutionCamera"
              :project="solutionProject"
              :grid="solutionGrid"
              :axes="solutionAxes"
              :instrument="animation.instrument"
              :animated-ids="animatedOutputIds"
              :progress="reducedMotion ? 1 : position.progress"
              :instruments="instruments && !reducedMotion"
              :profile="showProfile"
              :selected="selectedSolutionPoint"
              @select="selectSolutionPoint"
              :highlighted="currentStep?.highlight ?? []"
              :display="display"
              :label="`${exerciseTitle}, ${t('app.stepProgress', { current: player.completedSteps, total: solutionSteps.length })}`"
            />
            <div class="canvas-zoom">
              <button aria-label="Reducir zoom de la solución" @click="solutionCamera = zoomCamera(solutionCamera, 1 / 1.2)">−</button>
              <span>{{ Math.round(solutionCamera.zoom * 100) }}%</span>
              <button aria-label="Aumentar zoom de la solución" @click="solutionCamera = zoomCamera(solutionCamera, 1.2)">+</button>
              <button aria-label="Restablecer vista de la solución" title="Restablecer vista" @click="solutionCamera = initialCamera(solutionProject.canvas)">↺</button>
              <button type="button" aria-label="Centrar vista de la solución" title="Centrar vista" @click="centerSolutionView">
                <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="3.1" /><path d="M9 2v3m0 8v3M2 9h3m8 0h3" /></svg>
              </button>
              <CanvasFullscreen :surface="solutionSurface" label="Pantalla completa de la solución" />
            </div>
          </div>

          <div class="player-controls">
            <div class="player-buttons">
              <button
                class="player-icon-button"
                :aria-label="t('app.restart')"
                :title="t('app.restart')"
                :disabled="time === 0"
                @click="jump(0)"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M4.5 5.5V10h4.2M5 9a6 6 0 1 1-.2 2" />
                </svg>
              </button>
              <button
                class="player-icon-button"
                :aria-label="t('app.previousStep')"
                :title="t('app.previousStep')"
                :disabled="time === 0"
                @click="previousStep"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m12.5 4-6 6 6 6M6.5 4v12" />
                </svg>
              </button>
              <button class="player-icon-button" type="button" aria-label="Operación anterior"
                title="Operación anterior (Mayús + ←)" aria-keyshortcuts="Shift+ArrowLeft"
                :disabled="time === 0" @click="moveOperation(-1)">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 4-6 6 6 6" /></svg>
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
              <button class="player-icon-button" type="button" aria-label="Operación siguiente"
                title="Operación siguiente (Mayús + →)" aria-keyshortcuts="Shift+ArrowRight"
                :disabled="time >= marks[marks.length - 1]" @click="moveOperation(1)">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 4 6 6-6 6" /></svg>
              </button>
              <button
                class="player-icon-button"
                :aria-label="t('app.nextStep')"
                :title="t('app.nextStep')"
                :disabled="time >= marks[marks.length - 1]"
                @click="advanceStep"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m7.5 4 6 6-6 6m6-12v12" />
                </svg>
              </button>
              <button
                class="player-icon-button" aria-label="Ir al final" title="Ir al final"
                :disabled="time >= marks[marks.length - 1]" @click="jump(marks[marks.length - 1])"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 4 6 6-6 6m8-12v12m2-12v12" /></svg>
              </button>
              <details class="timing-options">
                <summary title="Tiempo y velocidad de la animación"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="M10 6v4l3 2" /></svg> Tiempo</summary>
                <div class="timing-popover">
                  <label>Duración base <output>{{ (animationDuration / 1000).toFixed(2) }} s</output>
                    <input v-model.number="animationDuration" type="range" min="300" max="4000" step="50" />
                  </label>
                  <div class="button-segments" role="group" aria-label="Velocidad de reproducción">
                    <button v-for="speed in [0.5, 1, 1.5, 2]" :key="speed" type="button" :aria-pressed="speed === playbackSpeed" @click="playbackSpeed = speed">{{ speed }}×</button>
                  </div>
                </div>
              </details>
            </div>
            <div class="progress-label">
              <span>{{ t('app.stepProgress', { current: player.completedSteps, total: solutionSteps.length }) }}</span>
              <span>{{ Math.round((time / Math.max(marks[marks.length - 1], 1)) * 100) }}%</span>
            </div>
            <input
              class="player-progress"
              type="range"
              min="0"
              :max="marks[marks.length - 1]"
              step="any"
              :value="time"
              :aria-label="t('app.stepProgress', { current: player.completedSteps, total: solutionSteps.length })"
              @input="onProgressChange"
            />
            <ol class="step-navigation" aria-label="Pasos de la solución">
              <li v-for="(step, index) in solutionSteps" :key="step.id">
                <button :title="localize(step.title ?? step.instruction)"
                  :aria-label="`${index + 1}. ${localize(step.title ?? step.instruction)}`"
                  :aria-current="time > 0 && stepNumber === index + 1 ? 'step' : undefined"
                  @click="playStep(index)">{{ index + 1 }}</button>
              </li>
            </ol>
          </div>

          <div v-if="currentStep" class="step-copy" aria-live="polite">
            <div class="step-copy-heading">
              <div>
                <span class="step-kicker">{{ t('app.stepOf', { current: stepNumber, total: solutionSteps.length }) }}</span>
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

    <div v-if="inspectorOpen" class="inspector-divider" role="separator" aria-label="Anchura del panel derecho"
      aria-orientation="vertical" aria-controls="panel-inspector" :aria-valuenow="inspectorWidth" :aria-valuemin="18" :aria-valuemax="45" tabindex="0"
      @pointerdown.left="(event) => { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); resizeInspector(event) }"
      @pointermove="(event) => { if ((event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) resizeInspector(event) }"
      @keydown.left.stop.prevent="inspectorWidth = Math.min(45, inspectorWidth + 2)"
      @keydown.right.stop.prevent="inspectorWidth = Math.max(18, inspectorWidth - 2)" />
    <aside class="workspace-inspector panel" aria-label="Panel derecho">
      <button type="button" class="studio-button inspector-toggle" :aria-expanded="inspectorOpen" aria-controls="panel-inspector"
        @click="inspectorOpen = !inspectorOpen">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h14v12H3zm9 0v12" /></svg>
        <span>{{ inspectorOpen ? 'Plegar panel' : 'Abrir panel' }}</span>
      </button>
      <div v-show="inspectorOpen" id="panel-inspector" class="inspector-content">
        <SegmentProperties v-if="selectedSegment && editor.selectedId" :marks="selectedSegment.marks"
          :locked="!editor.canDeleteEntity(editor.selectedId)" @apply="(end, mark) => editor.setSegmentMarks(editor.selectedId!, end, mark)" />
        <LayerPanel v-model:open="layersOpen" :entities="editor.project.scene.entities" :selected-id="editor.selectedId"
          @select="(id) => { editor.setTool('select'); editor.setSelection(id) }" @change="editor.updatePresentation" />
        <details class="construction-log" open>
          <summary>Construcción · {{ editor.project.operations.length }}</summary>
          <p v-if="!editor.project.operations.length">Aún no hay operaciones.</p>
          <ol v-else>
            <li v-for="operation in editor.project.operations" :key="operation.id">
              <button type="button" @click="editor.setTool('select'); editor.setSelection(operation.outputs.at(-1)?.id ?? null)">
                {{ operationNames[operation.type] }} {{ operation.outputs.at(-1)?.label ?? '' }}
              </button>
            </li>
          </ol>
        </details>
      </div>
    </aside>
    </div>

    <section v-if="dihedral && showSpatial" id="visor-diedrico" class="panel spatial-panel" aria-label="Visor diédrico 3D">
      <header class="panel-heading">
        <h2>Visor diédrico 3D</h2>
        <div v-if="!creating && !practice && layout.mode !== 'drawing' && layout.mode !== 'solution'"
          class="button-segments" role="group" aria-label="Modelo del visor 3D">
          <button type="button" :aria-pressed="spatialSource === 'drawing'" @click="spatialSource = 'drawing'">Tu construcción</button>
          <button type="button" :aria-pressed="spatialSource === 'solution'" @click="spatialSource = 'solution'">Solución guiada</button>
        </div>
        <button type="button" class="studio-button" @click="showSpatial = false">Cerrar visor</button>
      </header>
      <DihedralViewer :entities="viewerEntities" :selected="viewerSelection" @select="selectViewerPoint" />
    </section>

    <IsometricExercisePreview v-if="isometricPreview" :key="activeExercise?.id" :model="isometricPreview" />

    <footer class="statusbar">
      <div class="status-left">
        <span v-if="!editor.storageError" class="status-ready"><i></i> {{ t('app.saved') }}</span>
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
