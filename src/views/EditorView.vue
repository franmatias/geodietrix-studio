<script setup lang="ts">
import PolylineProperties from '../components/PolylineProperties.vue'
import { distance as polyDistance, polylineGeometry, samplePolyline } from '../domain/polyline'
import { loosePart } from '../domain/polyline-project'
import { usePolylineDraft } from '../domain/polyline-draft'
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import HatchDefinitions from '../components/HatchDefinitions.vue'
import ObjectSnapMarker from '../components/ObjectSnapMarker.vue'
import { angleReferenceAt, objectSnap, type AngleReference, type ObjectSnap } from '../domain/object-snap'
import { guideShapes, smartAlignment, trackObjectSnaps, type SmartGuide, type TrackingMode } from '../domain/smart-guides'
import TechnicalTools from '../components/TechnicalTools.vue'
import TechnicalGeometry from '../components/TechnicalGeometry.vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { FREE_DRAFT_ID, useEditorStore, type DrawingAnchor, type Tool } from '../stores/editor'
import { circularArc, clipStraightEntity, midpoint } from '../domain/geometry'
import { getExerciseSolutionState } from '../domain/exercise'
import { evaluateGeometryCheck } from '../domain/geometry-checks'
import { searchTerms } from '../domain/exercise-search'
import { stepHints } from '../domain/player-hints'
import { stepTerms } from '../content/glossary'
import { learningPaths } from '../content/learning-paths'
import { completedByDrawing, solutionCriteria } from '../domain/student-progress'
import { constrainIsometric, snapIsometric, visibleGridStep } from '../domain/isometric-grid'
import { circleIntersection, resolveDerivedPoints } from '../domain/construction'
import { centerCamera, drawingBounds, fitCamera, initialCamera, sheetBounds, viewport, zoomCamera, type AxesMode, type Camera } from '../domain/viewport'
import { locateOperation, playbackDelta, solutionTimeline } from '../domain/timeline'
import { operationLabels as operationNames, readOperationAnimation, recordExercise, type ExerciseNotes, type OperationNotes } from '../domain/recording'
import { readSnapshots } from '../domain/exercise-snapshots'
import { displayLength, usePreference, useReducedMotion, useStudioSettings } from '../preferences'
import { hatchIdFor, strokePaint, toneColor, type DrawingRole, type LineStyle } from '../domain/line-style'
import { closedCurvePath, constrainCurvePoint, containsPoint, directionIsLine, directedUnit, enclosesArea, fineCoordinates,
  isDirectionMode, sampleClosedCurve, segmentMetrics, snappedCurveAngle, type DirectionMode, type LabelMode, type SegmentMarks } from '../domain/annotations'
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
  linearAnnotation, segmentLabelMaps,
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
import DrawingExport from '../components/DrawingExport.vue'
import DihedralGeometry from '../components/DihedralGeometry.vue'
import CanvasOptions from '../components/CanvasOptions.vue'
import DrawingSheetSettings from '../components/DrawingSheetSettings.vue'
import DrawingNavigation from '../components/DrawingNavigation.vue'
import ConstructionMacros from '../components/ConstructionMacros.vue'
import ProtractorOverlay from '../components/ProtractorOverlay.vue'
import { canvasGestures } from '../domain/canvas-gestures'
import type { TechnicalPart } from '../domain/technical-scene'
import RecordExercise from '../components/RecordExercise.vue'
import LineStyleControls from '../components/LineStyleControls.vue'
import LayerPanel from '../components/LayerPanel.vue'
import DrawingLabels from '../components/DrawingLabels.vue'
import SegmentDimension from '../components/SegmentDimension.vue'
import SegmentProperties from '../components/SegmentProperties.vue'
import ObjectModifiers from '../components/ObjectModifiers.vue'
import ModifierAction from '../components/ModifierAction.vue'
import LabelModeSelector from '../components/LabelModeSelector.vue'
import { adjustCurve, curveGrips, type CurveGrip } from '../domain/curve-editing'
import { PolygonSchema, polygonPath, polygonSideLimit, polygonVertices, type Polygon } from '../domain/polygon'
import CanvasFullscreen from '../components/CanvasFullscreen.vue'
import DrawingToolbox from '../components/DrawingToolbox.vue'
import DrawingViewTools from '../components/DrawingViewTools.vue'
import RulerOverlay from '../components/RulerOverlay.vue'
import OrthographicStatement from '../components/OrthographicStatement.vue'
import { snapShortcut, toolKeys } from '../domain/tool-shortcuts'
import { ConicSchema, conicPath, ellipsePath, sampleConic, isocircle, type IsoPlane } from '../domain/conic'
import { sampleSpiral } from '../domain/spiral'
const DihedralViewer = defineAsyncComponent(() => import('../components/DihedralViewer.vue'))
const ExerciseSharing = defineAsyncComponent(() => import('../components/ExerciseSharing.vue'))

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const editor = useEditorStore()
const settings = useStudioSettings()
const { units } = settings
const reducedMotion = useReducedMotion()
const player = usePlayerStore()
const creating = computed(() => route.name === 'editor')
const localExercises = computed(() => player.exercises.filter(({ id }) => id.startsWith('local-')))
const itinerary = computed(() => learningPaths.find(path => path.id === route.query.itinerario))
const itineraryIndex = computed(() => itinerary.value?.exercises.findIndex(id => id === route.params.id) ?? -1)
const authoringExercise = computed(() => creating.value ? localExercises.value.find(({ id }) => id === route.params.id) : undefined)
const snapshots = computed(() => {
  const exercise = authoringExercise.value
  if (!exercise) return []
  try { return readSnapshots(exercise.id) } catch { return [] }
})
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
const frameEachStep = ref(false)
const followDrawing = ref(false)
const presentationMode = ref(false)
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
async function saveRecording(title: string, statement: string, notes: Record<string, OperationNotes>, extra: ExerciseNotes) {
  try {
    const camera = drawingCamera.value
    const project = {
      ...editor.project,
      canvas: { ...editor.project.canvas, view: { center: [...camera.center] as [number, number], zoom: camera.zoom } },
    }
    const revision = authoringExercise.value
    const exercise = recordExercise(project, editor.baseEntities, title, statement, notes, revision ?? activeExercise.value, revision, extra)
    for (const check of exercise.checks ?? []) {
      for (const solution of exercise.solutions.filter(solution => check.solution ? solution.id === check.solution : solution.kind === 'correct')) {
        const result = evaluateGeometryCheck(getExerciseSolutionState(exercise, solution.steps.length, solution.id), check.geometry)
        if (result) throw new Error(result)
      }
    }
    player.saveLocalExercise(exercise, !!revision)
    await router.push(`/ejercicio/${exercise.id}`)
    message.value = 'Ejercicio guardado en este dispositivo. Ya puedes reproducir su solución.'
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'No se pudo guardar el ejercicio.'
  }
}
function restoreSnapshot(index: number) {
  const saved = snapshots.value[index]?.exercise
  if (!saved || !confirm('¿Restaurar esta versión y reemplazar el borrador abierto?')) return
  try {
    const steps = saved.solutions.find(solution => solution.kind === 'correct')?.steps.length ?? 0
    const source = getExerciseSolutionState(saved, steps)
    player.saveLocalExercise(saved, true)
    editor.loadExercise(`author-${saved.id}`, localize(saved.meta.title), saved.scene.entities, saved.canvas, source, true)
    authoringFormVersion.value++
    resetView()
    message.value = 'Versión restaurada. La versión anterior sigue disponible en el historial.'
  } catch (error) { message.value = error instanceof Error ? error.message : 'No se pudo restaurar esta versión.' }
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
const showHidden = ref(true)
const foldProgress = ref(0)
const unfoldedPlane = ref(0)
const showFoldControls = ref(false)
let foldFrame = 0
const minimap = ref(settings.mapVisible.value==='on')
const magnifier = ref(settings.lensVisible.value==='on')
watch(settings.mapVisible,value=>{minimap.value=value==='on'})
watch(settings.lensVisible,value=>{magnifier.value=value==='on'})
const protractor = ref(false)
const protractorRadius=ref(25)
const measureLength=ref(25)
const measureAngle=ref(0)
const measureBaseline=ref(0)
const labelMode=ref<LabelMode>('upper')
const segmentMarks=ref<SegmentMarks>({})
const newSegmentMarks=computed<SegmentMarks>(()=>({...segmentMarks.value,labelMode:labelMode.value}))
const radiusOverride=ref(0)
const compassOpening = ref(0)
const compassCenterPointer = ref<Coordinates>([0, 0])
watch(() => editor.tool, () => { radiusOverride.value = 0 })
const lastCompassOpening = ref(0)
const effectiveCompassRadius = computed(() => compassOpening.value || Math.max(0,Number(radiusOverride.value)||0))
const isoCircle=ref(false)
const isoPlane=ref<IsoPlane>('xy')
const isoReduced=ref(false)
const isoReplace=ref(false)
const isoHover=ref<string|null>(null)
const moveAxis=ref<'free'|'x'|'y'|'z'>('free')
const moveValue=ref(10)
const moveRotate=ref(false)
const moveAxes=computed(() => moveRotate.value
  ? (dihedral.value ? ['x','y','z'] as const : ['z'] as const)
  : (dihedral.value ? ['free','x','y','z'] as const : ['free','x','y'] as const))
watch(moveAxes, axes => {
  if (!axes.some(axis => axis===moveAxis.value)) moveAxis.value=axes[0]
})
function transformSelection(){
  const id=editor.selectedId
  if(!id||moveAxis.value==='free')return
  const changed=editor.transformEntity(id,moveAxis.value,moveRotate.value?0:moveValue.value,moveRotate.value?moveValue.value:0)
  toolMessage.value=changed?'Transformación aplicada.':'Selecciona un elemento editable y un eje válido para la transformación.'
}
function constrainMove(from:Coordinates,to:Coordinates):Coordinates{
  if(editor.tool!=='move'||moveRotate.value)return to
  return [moveAxis.value==='y'||moveAxis.value==='z'?from[0]:to[0],moveAxis.value==='x'||moveAxis.value==='z'?from[1]:to[1]]
}
const arcDegrees=ref(0)
const arcDirection=ref<'after'|'before'|'both'>('after')
const fixedLength=ref(0)
const lockBearing=ref(false)
const bearingDegrees=ref(0)
const segmentTool = computed(() => editor.tool==='segment'||editor.tool==='angle-segment')
const linearTool = computed(() => segmentTool.value || editor.tool === 'line' || editor.tool === 'ray' || isDirectionMode(editor.tool))
const usesLabelMode = computed(() => linearTool.value ||
  ['point','d-point','d-plane','midpoint','intersect','circle','arc'].includes(editor.tool) ||
  (editor.tool === 'measure' && !dihedral.value))
const removeFill=ref(false)
const hatchPrefix = useId()
const fillMode = ref<'solid'|'hatch'>('solid')
const hatchAngle = ref(45)
const hatchSpacing = ref(3)
const objectReferences = usePreference('object-references','on',(value):value is 'on'|'off'=>value==='on'||value==='off')
const activeSnap = ref<ObjectSnap|null>(null)
const smartGuides = usePreference('smart-guides', 'on', (value): value is 'on' | 'off' => value === 'on' || value === 'off')
const trackingMode = usePreference('object-snap-tracking', 'orthogonal', (value): value is TrackingMode =>
  value === 'off' || value === 'orthogonal' || value === 'polar')
const activeGuides = ref<SmartGuide[]>([])
const trackingAnchors = ref<Coordinates[]>([])
const alignmentShapes = computed(() => guideShapes(editor.project))
let pendingAnchor: ObjectSnap | null = null
let trackingTimer: ReturnType<typeof setTimeout> | undefined

function cancelPendingAnchor() {
  clearTimeout(trackingTimer)
  pendingAnchor = null
}
function clearGuides() {
  cancelPendingAnchor()
  trackingAnchors.value = []
  activeGuides.value = []
}
function leaveDrawing() {
  cancelPendingAnchor()
  activeSnap.value = null
  activeGuides.value = []
  hoverAngleReference.value = null
  hudTarget.value = null
}
watch([trackingMode, objectReferences], clearGuides)
watch(smartGuides, () => { activeGuides.value = [] })
const hudTarget = ref<string|null>(null)
const hudPinned = ref<string|null>(null)
const eraseWithDependencies=ref(true)
function sizedEndpoint(from:Coordinates,toward:Coordinates):Coordinates{
  const dx=toward[0]-from[0],dy=toward[1]-from[1]
  const length=segmentTool.value&&Number.isFinite(fixedLength.value)&&fixedLength.value>0?fixedLength.value:Math.hypot(dx,dy)
  const bearing=lockBearing.value&&Number.isFinite(bearingDegrees.value)?bearingDegrees.value*Math.PI/180:Math.atan2(dy,dx)
  return [from[0]+length*Math.cos(bearing),from[1]+length*Math.sin(bearing)]
}
const planarStart = ref<DrawingAnchor | null>(null)
const exactLinearEnd=computed(()=>{
  const tool=editor.tool
  const requested=(tool==='segment'&&fixedLength.value>0)||lockBearing.value
  return requested && ['segment','line','ray'].includes(tool) ? planarStart.value?.at ?? null : null
})
function stopFold() { cancelAnimationFrame(foldFrame) }
const selectedFold = computed(() => {
  const entity = editor.selectedId && editor.project.scene.entities[editor.selectedId]
  return !!entity && entity.type === 'technical' && entity.recipe.mode === 'dFold'
})
watch(() => editor.selectedId, () => { cancelAnimationFrame(foldFrame); foldProgress.value = 0 })
function animateFold(target = foldProgress) {
  cancelAnimationFrame(foldFrame)
  const from = target.value
  const to = from >= .99 ? 0 : 1
  if (reducedMotion.value) { target.value = to; return }
  const start = performance.now()
  function draw(now: number) {
    const time = Math.min(1, (now-start)/1050)
    target.value = from + (to-from)*time
    if (time < 1) foldFrame = requestAnimationFrame(draw)
  }
  foldFrame = requestAnimationFrame(draw)
}
function animateHorizontalPlane() {
  showSpatial.value = true
  showFoldControls.value = true
  animateFold(unfoldedPlane)
}
function setDrawingBase(event: Event) {
  const base = (event.target as HTMLSelectElement).value === 'ground-line' ? 'ground-line' : 'blank'
  editor.setCanvasOptions({ base, axes: undefined, dihedral: base === 'ground-line' ? { profile: true, show3d: true } : undefined })
  editor.setTool('select')
  showProfile.value = base === 'ground-line'
  showSpatial.value = base === 'ground-line'
}
function fitDrawing(selected = false, fitSheet = false) {
  const sheet = editor.project.canvas.sheet
  const selection = editor.selectedId
  const bounds = selected && selection ? drawingBounds({
    ...editor.project, scene: { entities: Object.fromEntries(Object.entries(editor.project.scene.entities)
      .map(([id,e]) => [id, id === selection ? e : { ...e, visible: false }])) },
  }, showProfile.value) : fitSheet && sheet ? sheetBounds(sheet) : drawingBounds(editor.project, showProfile.value)
  if (bounds) drawingCamera.value = fitCamera(bounds, canvasSize.value)
}
function fitStep() {
  const project = frameEachStep.value && activeExercise.value && currentStep.value
    ? getExerciseSolutionState(activeExercise.value, stepNumber.value, activeSolution.value?.id)
    : solutionProject.value
  const surface = solutionSurface.value
  if (!project || !surface) return
  const highlights = new Set([
    ...currentStep.value?.highlight ?? [],
    ...currentStep.value?.operations.flatMap(operation => [...operation.inputs, ...operation.outputs.map(output => output.id)]) ?? [],
  ])
  const selected = { ...project, scene: { entities: Object.fromEntries(Object.entries(project.scene.entities)
    .map(([id,e]) => [id, highlights.has(id) ? e : { ...e, visible: false }])) } }
  const bounds = drawingBounds(selected, showProfile.value) ?? drawingBounds(project, showProfile.value)
  if (bounds) solutionCamera.value = fitCamera(bounds, {
    width: surface.clientWidth || 400, height: surface.clientHeight || 320,
  })
}
const spatialSource = ref<'drawing' | 'solution'>('solution')
const technicalPanel = ref<InstanceType<typeof TechnicalTools>>()
const selectedSolutionPoint = ref<string | null>(null)
const drawingPart = ref<TechnicalPart|null>(null)
const solutionPart = ref<TechnicalPart|null>(null)
const viewerDraft = ref<{id:string;coords:SpatialCoordinates}|null>(null)
const firstProjection = ref<Coordinates | null>(null)
const planePoints = ref<string[]>([])
const planeStatus = ref('')
watch(() => editor.tool, () => { planePoints.value = []; planeStatus.value = '' })
const conic = ref({ kind: 'ellipse', x: 0, y: 0, a: 42, b: 28, p: 12, limit: 1.4, span: 40, rotation: 0 })
const conicPlaced = ref(false)
const ellipseCursor = ref<Coordinates | null>(null)
watch(() => conic.value.kind, () => {
  conicPlaced.value = false
  ellipseCursor.value = null
  toolMessage.value = ''
})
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
const sizingEllipse = computed(() => conic.value.kind === 'ellipse' && conicPlaced.value)
function ellipseAt([x, y]: Coordinates) {
  const { x: cx, y: cy, a, b, rotation } = conic.value
  const radius = Math.hypot(x - cx, y - cy)
  return ConicSchema.safeParse({
    kind: 'ellipse', origin: [cx, cy], a: radius,
    b: a > 0 ? radius * (b / a) : 0, angle: rotation * Math.PI / 180,
  })
}
const conicPreview = computed(() => {
  if (editor.tool !== 'conic') return ''
  const parsed = conic.value.kind === 'ellipse'
    ? (sizingEllipse.value && ellipseCursor.value ? ellipseAt(ellipseCursor.value) : null)
    : conicParameters.value
  if (!parsed?.success) return ''
  return parsed.data.kind==='ellipse' ? ellipsePath(parsed.data) : conicPath(sampleConic(parsed.data),false)
})
function submitConic(parsed = conicParameters.value) {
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
const labelView = ref<'elevation'|'plan'|'profile'>('elevation')
const labelOffset = ref<[number,number]>([4,4])
watch([selectedSpatial,labelView],([point,view])=>{
  labelOffset.value = [...(point?.labelOffsets?.[view] ?? [4,4])]
})
function placeProjectionLabel(automatic = false) {
  const point=selectedSpatial.value
  const id=editor.selectedId
  if(!id||!point||!labelOffset.value.every(Number.isFinite)) return
  editor.updatePresentation(id,{ labelOffsets: { ...point.labelOffsets,
    [labelView.value]: automatic ? undefined : [...labelOffset.value] } })
}
watch(selectedSpatial, (point) => { if (point) numeric.value = [...point.coords] })
const dihedralEntities = computed(() => {
  const drag = spatialDrag.value
  const entities = movedProject.value?.scene.entities ?? editor.project.scene.entities
  const point = drag ? entities[drag.id] : null
  if (!drag || !spatialPreview.value || point?.type !== 'd-point') return entities
  return { ...entities, [drag.id]: { ...point, coords: [...spatialPreview.value] as [number, number, number] } }
})
const canvasDihedralEntities = computed(() => {
  const draft=viewerDraft.value
  const point=draft&&dihedralEntities.value[draft.id]
  return draft&&point?.type==='d-point'
    ?{...dihedralEntities.value,[draft.id]:{...point,coords:[...draft.coords] as [number,number,number]}}
    :dihedralEntities.value
})
function submitCoordinates(newPoint = false) {
  const [x, y, z] = numeric.value
  if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number' || ![x, y, z].every(Number.isFinite)) return
  const id = editor.selectedId
  if (!newPoint && id && selectedSpatial.value) editor.moveDihedralPoint(id, [x, y, z])
  else editor.setSelection(editor.addDihedralPoint([x, y, z],labelMode.value))
  firstProjection.value = null
}
watch(() => editor.tool, () => { firstProjection.value = null })
const pointer = ref<Coordinates>([0, 0])
const keyboardCursor = ref<Coordinates | null>(null)
let keyboardActivation = false

function operateCanvasWithKeyboard(event: KeyboardEvent) {
  const surface = canvas.value
  if (!surface || event.target !== surface || settings.keyboard.value === 'off' || event.ctrlKey || event.metaKey) return
  if (event.key === 'Enter' && polarOrigin.value) {
    event.preventDefault()
    event.stopPropagation()
    confirmPolar()
    return
  }
  const direction: Record<string, Coordinates> = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,1], ArrowDown: [0,-1] }
  const delta = direction[event.key]
  if (!delta && event.key !== 'Enter') return
  const matrix = surface.getScreenCTM()
  if (!matrix) return
  event.preventDefault()
  event.stopPropagation()
  const [x,y] = keyboardCursor.value ?? drawingCamera.value.center
  const step = event.shiftKey ? 10 : 1
  const at: Coordinates = delta ? [x + step*delta[0], y + step*delta[1]] : [x,y]
  keyboardCursor.value = at
  const position = surface.createSVGPoint()
  position.x = at[0]
  position.y = -at[1]
  const { x: clientX, y: clientY } = position.matrixTransform(matrix)
  const point = document.elementFromPoint(clientX, clientY)
  const target = point && surface.contains(point) ? point : surface
  const pointer = new PointerEvent(delta ? 'pointermove' : 'pointerdown', {
    bubbles: true, clientX, clientY, pointerType: 'mouse', button: 0, altKey: event.altKey,
  })
  keyboardActivation = true
  try { target.dispatchEvent(pointer) } finally { keyboardActivation = false }
}
const rawPointer = ref<Coordinates>([0, 0])
const panStart = ref<{ clientX: number; clientY: number; center: Coordinates } | null>(null)
const draggingPoint = ref<string | null>(null)
const dragPosition = ref<Coordinates | null>(null)
const dragOrigin = ref<{ clientX: number; clientY: number } | null>(null)
const dragMoved = ref(false)
const objectDrag = ref<{ id: string; origin: Coordinates } | null>(null)
const objectDelta = ref<Coordinates>([0, 0])
const objectAngle = ref(0)
const movedProject = computed(() => objectDrag.value ? translatedProject(editor.project, objectDrag.value.id, objectDelta.value,objectAngle.value) : null)
const closedDraft = ref<Coordinates[]>([])
const activeGrip=ref('')
const nurbsVertex=ref(0)
const polyDraft=usePolylineDraft(polyline=>{
  const id=editor.addPolyline(polyline)
  if(!id){toolMessage.value='Revisa que los vértices consecutivos sean distintos.';return false}
  editor.setSelection(id)
  editor.setTool('select')
  return true
},text=>{toolMessage.value=text})
const {shape:polyShape,mode:polyMode,lock:polyLock,length:polyLength,degrees:polyDegrees,
  middle:polyMiddle,active:polyActive,preview:polyPreview}=polyDraft
const selectedEntity=computed(()=>editor.selectedId?editor.project.scene.entities[editor.selectedId]:undefined)
const editableSpline=computed(()=>selectedEntity.value?.type==='closed-curve'&&editor.selectedId&&editor.canDeleteEntity(editor.selectedId)?selectedEntity.value:null)
watch(()=>editor.selectedId,()=>{activeGrip.value='';nurbsVertex.value=0})
function updateNurbs(event?:Event){
  const id=editor.selectedId,entity=editableSpline.value
  if(!id||!entity)return
  const weights=entity.vertices.map((_,i)=>entity.weights?.[i]??1)
  if(event){
    const field=event.target as HTMLInputElement
    if(!field.checkValidity()||!field.value){field.value=String(weights[nurbsVertex.value]);return}
    weights[nurbsVertex.value]=field.valueAsNumber
  }
  const handles=entity.handles?.map((handle,index)=>!event&&entity.weights&&index===nurbsVertex.value?null:handle)
  editor.editGeometry(id,{...entity,weights,handles})
}
function joinSelectedPolyline(){
  if(editor.selectedId&&!editor.joinPolyline(editor.selectedId))
    toolMessage.value='Selecciona un tramo de una cadena conectada sin bifurcaciones ni dependencias.'
}
const polygonDraft = ref<Coordinates[]>([])
const polygonMode = ref<Polygon['kind']>('regular')
const polygonSides = ref(5)
const rectangleRotation = ref(0)
const polygonLastRaw = ref<Coordinates>([0, 0])
watch(polygonMode,()=>{polygonDraft.value=[];toolMessage.value=''})
const labelText = ref('')
const labelDraft=ref<Coordinates|null>(null)
const labelField=ref<HTMLInputElement|null>(null)
function submitInlineLabel(){
  if(!labelDraft.value)return
  const id=editor.addLabel(labelText.value,labelDraft.value)
  if(id){editor.setSelection(id);labelDraft.value=null}
}
const directionReference = ref<LinearEntity | null>(null)
const directionOrigin = ref<{ at: Coordinates; id?: string } | null>(null)
const measureStart = ref<Coordinates | null>(null)
const measureEnd = ref<Coordinates | null>(null)
const angleReference = ref<AngleReference | null>(null)
const hoverAngleReference = ref<AngleReference | null>(null)
const polarOrigin = ref<{ at: Coordinates; id?: string } | null>(null)
const polarPointer = ref<Coordinates>([0,0])
const polarShift = ref(false)
const polarLength = ref('')
const polarAngle = ref('')
const polarLengthField = ref<HTMLInputElement>()
const polarHudAnchor = ref<Coordinates | null>(null)
const polarSnapPixels = 12
function cancelPolar() {
  angleReference.value=null
  hoverAngleReference.value=null
  polarOrigin.value=null
  polarLength.value=''
  polarAngle.value=''
  polarShift.value=false
  polarHudAnchor.value=null
  activeSnap.value=null
}
watch(() => editor.project, () => {
  cancelPolar()
  planarStart.value = null
})
watch(() => editor.tool, () => {
  cancelPolar()
  planarStart.value = null
  clearGuides()
  activeSnap.value = null
  hudTarget.value = null
  hudPinned.value = null
  closedDraft.value = []
  polyDraft.reset()
  isoHover.value=null
  polygonDraft.value = []
  directionReference.value = null
  directionOrigin.value = null
  conicPlaced.value = false
  ellipseCursor.value = null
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
const angleCarrier = computed(() => {
  const reference = angleReference.value ?? hoverAngleReference.value
  if (!reference) return null
  return editor.project.scene.entities[reference.id]?.type === 'line'
    ? clipStraightEntity(reference.from, reference.to, visibleBounds.value, 'line')
    : [reference.from, reference.to]
})
function aperture(pixels: number) {
  const matrix = canvas.value?.getScreenCTM?.()
  const scale = matrix ? Math.hypot(matrix.a, matrix.b) : 0
  return pixels * (scale ? 1 / scale : unitPerPixel.value)
}
function captureTrackingPoint(hit: ObjectSnap | null) {
  if (!hit || hit.kind === 'edge' || trackingMode.value === 'off' || objectReferences.value !== 'on') {
    cancelPendingAnchor()
    return
  }
  const coincides = (at: Coordinates) => Math.hypot(at[0] - hit.at[0], at[1] - hit.at[1]) < 1e-8
  if (pendingAnchor && coincides(pendingAnchor.at)) return
  cancelPendingAnchor()
  if (trackingAnchors.value.some(coincides)) return
  pendingAnchor = hit
  trackingTimer = setTimeout(() => {
    trackingAnchors.value = [...trackingAnchors.value.slice(-1), hit.at]
    pendingAnchor = null
  }, 350)
}
function assistedTarget(raw: Coordinates, hit: ObjectSnap | null, moving?: { id: string; start: Coordinates }) {
  activeGuides.value = []
  if (hit && hit.kind !== 'edge') return hit.at
  const tolerance = aperture(7)
  if (objectReferences.value === 'on' && trackingAnchors.value.length) {
    const tracking = trackObjectSnaps(trackingAnchors.value, raw, tolerance, trackingMode.value)
    if (tracking.guides.length) {
      activeGuides.value = tracking.guides
      return tracking.at
    }
  }
  if (smartGuides.value === 'on') {
    const excluded = moving ? movablePoints(editor.project, moving.id) ?? [] : []
    const alignment = smartAlignment(alignmentShapes.value, raw, tolerance, moving, excluded)
    activeGuides.value = alignment.guides
    if (alignment.guides.length) return alignment.at
  }
  return hit?.at ?? null
}
const polarDraft = computed(() => {
  const reference=angleReference.value
  const origin=polarOrigin.value?.at
  if(!reference||!origin)return null
  const dx=polarPointer.value[0]-origin[0], dy=polarPointer.value[1]-origin[1]
  const bearing=Math.hypot(dx,dy)>1e-8 ? (Math.atan2(dy,dx)-reference.bearing)*180/Math.PI : 0
  const cursorAngle=polarShift.value?Math.round(bearing/15)*15:bearing
  const length=polarLength.value===''?Math.hypot(dx,dy):Number(polarLength.value)
  const typedAngle=polarAngle.value===''?cursorAngle:Number(polarAngle.value)
  if(!Number.isFinite(length)||length<0||!Number.isFinite(typedAngle))return null
  const wrapped=((typedAngle%360)+360)%360
  const angle=360-wrapped<1e-8?0:wrapped
  const radians=reference.bearing+angle*Math.PI/180
  const end:Coordinates=[origin[0]+length*Math.cos(radians),origin[1]+length*Math.sin(radians)]
  const radius=18*unitPerPixel.value
  const [cos,sin]=[Math.cos(reference.bearing),Math.sin(reference.bearing)]
  const baseline: Coordinates = [origin[0]+44*unitPerPixel.value*cos, origin[1]+44*unitPerPixel.value*sin]
  const arc=angle>1e-8?`M${origin[0]+radius*cos} ${origin[1]+radius*sin}A${radius} ${radius} 0 ${Number(angle>180)} 1 ${origin[0]+radius*Math.cos(radians)} ${origin[1]+radius*Math.sin(radians)}`:null
  const middle = reference.bearing+angle*Math.PI/360
  const label: Coordinates = [origin[0]+28*unitPerPixel.value*Math.cos(middle), origin[1]+28*unitPerPixel.value*Math.sin(middle)]
  return {origin,end,length,angle,arc,baseline,label,bearingDegrees:reference.bearing*180/Math.PI}
})
const polarHudPosition = computed(() => {
  const {minX,maxY}=visibleBounds.value
  const scale=unitPerPixel.value
  const [x,y]=polarHudAnchor.value??polarPointer.value
  const cursorX=(x-minX)/scale, cursorY=(maxY-y)/scale
  const {width,height}=canvasSize.value
  return {
    left: `${Math.max(4,cursorX+175<=width?cursorX+13:cursorX-175)}px`,
    top: `${Math.max(4,cursorY+48<=height?cursorY+13:cursorY-48)}px`,
  }
})
function polarReferenceAt(at:Coordinates, bypass:boolean) {
  return angleReferenceAt(editor.project, at, aperture(polarSnapPixels), !bypass && objectReferences.value==='on')
}
function confirmPolar() {
  const origin=polarOrigin.value, draft=polarDraft.value
  if(!origin||!draft||draft.length<1e-8)return
  const id=editor.drawPolarSegment(origin,draft.end,newSegmentMarks.value)
  if(id) {
    cancelPolar()
    activeGuides.value = []
    editor.setSelection(null)
  }
}
function polarClick(at:Coordinates,event:PointerEvent) {
  polarShift.value=event.shiftKey
  if(polarOrigin.value){
    polarPointer.value=polarTarget(at,event.altKey)
    confirmPolar()
    return
  }
  if (angleReference.value) {
    const origin = polarTarget(at,event.altKey)
    polarOrigin.value = { at: origin, id: activeSnap.value?.id }
    polarPointer.value = origin
    activeSnap.value = null
    activeGuides.value = []
    return
  }
  const reference = polarReferenceAt(at,event.altKey)
  if (!reference) {
    toolMessage.value = 'Acércate a una recta o a un segmento existente y haz clic para usarlo como referencia.'
    return
  }
  toolMessage.value = ''
  angleReference.value=reference
  hoverAngleReference.value=null
  activeSnap.value=null
}
function polarTarget(at: Coordinates, bypass: boolean, hover = false) {
  const hit = !bypass && objectReferences.value === 'on' ? objectSnap(editor.project, at, aperture(8), polarOrigin.value?.at, smartGuides.value === 'on') : null
  if (hover) captureTrackingPoint(hit)
  activeSnap.value=hit
  const target = bypass ? at : assistedTarget(at,hit) ?? at
  if (hit && target !== hit.at) activeSnap.value = null
  return target
}
function releasePolarShift(event:KeyboardEvent) {
  if(event.key==='Shift'){polarShift.value=false;polyDraft.shift.value=false}
}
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
const coordinates2d = ref<[number,number]>([0,0])
watch(selectedPoint,(point)=>{ if(point) coordinates2d.value=[...point.at] })
function submitPlanarCoordinates() {
  if(!coordinates2d.value.every(Number.isFinite)) return
  if(selectedPoint.value && editor.selectedId && selectedPointCanMove.value) {
    editor.movePoint(editor.selectedId,coordinates2d.value)
  } else {
    editor.setSelection(editor.addPoint(coordinates2d.value,labelMode.value))
  }
}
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
  return (entity?.type==='polyline'&&entity.polyline.closed) || entity?.type === 'circle' || entity?.type === 'polygon' || entity?.type === 'closed-curve' || (entity?.type === 'conic' && entity.curve.kind === 'ellipse')
}
const showLinePaint = computed(() => !dihedral.value && (
  styleSelection.value || linearTool.value || ['circle','isocircle','arc','conic','polygon','polyline','closed-curve','fill'].includes(editor.tool)
  || (editor.tool==='select' && !editor.selectedId)
))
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
const alternativeId = ref('')
const activeSolution = computed(() => creating.value ? null :
  activeExercise.value?.solutions.find(solution => solution.id === alternativeId.value) ?? player.activeSolution)
const solutionSteps = computed(() => activeSolution.value?.steps ?? [])
const marks = computed(() => solutionTimeline(solutionSteps.value))
const time = ref(marks.value[player.completedSteps] ?? 0)
const position = computed(() => locateOperation(marks.value, time.value))
const completed = computed(() => position.value.completedSteps)
const operations = computed(() => position.value.operations)
const stepNumber = computed(() => Math.max(1, Math.min(solutionSteps.value.length,
  position.value.completedSteps + (position.value.operations || followDrawing.value ? 1 : 0))))
const currentStep = computed(() => solutionSteps.value[stepNumber.value - 1] ?? null)
const solutionProject = computed(() =>
  activeExercise.value
    ? getExerciseSolutionState(activeExercise.value, completed.value, activeSolution.value?.id, operations.value)
    : null,
)
const matchingCriteria = computed(() => followDrawing.value && activeExercise.value && activeSolution.value?.kind === 'correct'
  ? solutionCriteria(activeExercise.value, activeSolution.value.id) : null)
const matchedSteps = computed(() => matchingCriteria.value && completedByDrawing(matchingCriteria.value, editor.project))
watch([matchedSteps, matchingCriteria], ([matched]) => {
  if (matched !== null) jump(marks.value[matched] ?? 0)
})
watch([stepNumber, frameEachStep], () => { if (frameEachStep.value) fitStep() }, { flush: 'post' })
function chooseSolution() {
  if (activeSolution.value?.kind === 'common-error') followDrawing.value = false
  jump(0)
}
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
function selectSolutionPoint(id: string, part?:TechnicalPart) {
  selectedSolutionPoint.value = id
  solutionPart.value = part ?? null
  spatialSource.value = 'solution'
}
function selectViewerPoint(id: string, part?:TechnicalPart) {
  if (viewerSource.value === 'solution') selectSolutionPoint(id,part)
  else {
    editor.setTool('select')
    editor.setSelection(id)
    drawingPart.value = part ?? null
    technicalPanel.value?.acceptReference(id)
  }
}
watch(() => editor.selectedId, (id) => {
  if (dihedral.value && id && ['d-point', 'd-plane', 'technical'].includes(editor.project.scene.entities[id]?.type)) spatialSource.value = 'drawing'
})
const animation = computed(() => readOperationAnimation(solutionSteps.value[completed.value]?.operations[operations.value - 1]?.animation))
const durations = computed(() => solutionSteps.value.flatMap(({ operations }) =>
  operations.map((operation) => readOperationAnimation(operation.animation).durationMs ?? animationDuration.value)))
const exerciseQuery = ref('')
watch(exerciseQuery, value => { if (value.trim()) void player.loadSearchIndex().catch(() => undefined) })
const difficulty = ref('')
const visibleExercises = computed(() => {
  const terms = searchTerms(exerciseQuery.value)
  return player.catalog.filter(({ id, meta }) =>
    (!difficulty.value || difficulty.value === meta.difficulty) &&
    terms.every(term => player.searchIndex.get(id)?.includes(term)))
})
const currentHints = computed(() => currentStep.value ? stepHints(currentStep.value) : [])
const currentHint = computed(() => currentHints.value[hintIndex.value] ?? null)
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
function screenToWorld(event: Pick<MouseEvent,'clientX'|'clientY'>): Coordinates {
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
function drawingTarget(raw: Coordinates, event: CurveModifiers, hover = false) {
  activeSnap.value = null
  activeGuides.value = []
  if (hover && (event.altKey || (drawingCurve.value && (event.ctrlKey || event.shiftKey)))) cancelPendingAnchor()
  if (event.altKey) return { world: raw, existing: null }
  if (drawingCurve.value && (event.ctrlKey || event.shiftKey)) {
    const anchor = editor.tool === 'arc' ? arcDraft.value[0]?.at
      : editor.tool === 'circle' ? planarStart.value?.at : editor.tool === 'closed-curve' ? closedDraft.value.at(-1) : null
    if (event.shiftKey && anchor) {
      const start = editor.tool === 'arc' ? arcDraft.value[1]?.at : null
      const angle = start ? Math.atan2(start[1] - anchor[1], start[0] - anchor[0]) : 0
      return { world: constrainCurvePoint(anchor, raw, event.ctrlKey, angle), existing: null }
    }
    if (event.ctrlKey) return { world: fineCoordinates(raw), existing: null }
  }
  const anchor = planarStart.value?.at ??
    (editor.tool==='arc' ? arcDraft.value[0]?.at : editor.tool==='measure'&&!measureEnd.value?measureStart.value:null)
  const assist = !dihedral.value && !['move','erase','fill','pan'].includes(editor.tool)
  const hit = assist && objectReferences.value==='on'
    ? objectSnap(editor.project,raw,aperture(8),anchor,smartGuides.value === 'on') : null
  if (hover) captureTrackingPoint(hit)
  activeSnap.value = hit
  const existing = hit?.id ? [hit.id,editor.project.scene.entities[hit.id]] as [string,PointEntity] : hit ? null : nearestPoint(raw)
  const start = planarStart.value?.at
  if (!start || !isometricGrid.value || (!lockIsometric.value && !event.shiftKey) ||
    !['segment', 'line', 'ray'].includes(editor.tool)) {
    const assisted = assist && !existing ? assistedTarget(raw,hit) : null
    const world = existing?.[1].at ?? assisted ?? snap(raw)
    const center = editor.tool === 'circle' ? planarStart.value?.at
      : editor.tool === 'arc' ? arcDraft.value[0]?.at : undefined
    // A coarse grid can return the center even after the pointer has left its snap aperture.
    if (center && Math.hypot(world[0]-center[0],world[1]-center[1]) < 1e-8 &&
      Math.hypot(raw[0]-center[0],raw[1]-center[1]) > aperture(8) &&
      Math.hypot(raw[0]-compassCenterPointer.value[0],raw[1]-compassCenterPointer.value[1]) > aperture(8)) {
      activeSnap.value = null
      return { world: raw, existing: null }
    }
    return { world, existing }
  }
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
  planarStart.value = null
  onPointerCancel()
  if(tool!=='select'&&tool!=='move')editor.setSelection(null)
  editor.setTool(tool)
  if(tool==='measure')protractor.value=false
  if(tool!=='label')labelDraft.value=null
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
function polygonFromAnchor(first: Coordinates, cursor: Coordinates) {
  return polygonMode.value === 'regular'
    ? { kind: 'regular', center: first, vertex: cursor, sides: polygonSides.value }
    : { kind: 'rectangle', first, opposite: cursor, angle: Number(rectangleRotation.value) * Math.PI / 180 }
}
function polygonTarget(at:Coordinates, raw:Coordinates):Coordinates {
  const vertices=polygonDraft.value
  const minimum=4*unitPerPixel.value
  if(!vertices.length||Math.hypot(raw[0]-polygonLastRaw.value[0],raw[1]-polygonLastRaw.value[1])<=minimum)return at
  const crowding=vertices.some(([x,y])=>Math.hypot(x-at[0],y-at[1])<1e-8)
  return crowding&&Math.hypot(at[0]-raw[0],at[1]-raw[1])>minimum?raw:at
}
const pendingPolygon = computed(()=>{
  if(editor.tool!=='polygon')return ''
  const [first]=polygonDraft.value
  if(!first)return ''
  const cursor=polygonTarget(pointer.value,rawPointer.value)
  if(polygonMode.value==='free')return polygonPath([...polygonDraft.value,cursor],false)
  const shape=PolygonSchema.safeParse(polygonFromAnchor(first,cursor))
  return shape.success?polygonPath(polygonVertices(shape.data)):''
})
function finishPolygon(input:unknown={kind:'free',vertices:polygonDraft.value}){
  const parsed=PolygonSchema.safeParse(input)
  if(!parsed.success){
    toolMessage.value=polygonMode.value==='regular'
      ? 'Elige entre 3 y 360 lados y un radio mayor que cero.'
      : polygonMode.value==='rectangle'
        ? 'Marca la esquina opuesta de forma que el rectángulo tenga ancho y alto.'
        : 'El polígono debe tener al menos tres vértices, área y lados que no se crucen.'
    return
  }
  const id=editor.addPolygon(parsed.data)
  if(!id)return
  editor.setSelection(id)
  editor.setTool('select')
}
function placePolygon(at:Coordinates,raw:Coordinates){
  const vertices=polygonDraft.value
  const [first]=vertices
  if(polygonMode.value==='free'){
    if(vertices.length>=3&&Math.hypot(raw[0]-first[0],raw[1]-first[1])<=6*unitPerPixel.value) {finishPolygon();return}
    at=polygonTarget(at,raw)
    if(vertices.length<polygonSideLimit&&!vertices.some(([x,y])=>x===at[0]&&y===at[1])){
      vertices.push(at)
      polygonLastRaw.value=raw
      toolMessage.value=''
    }else toolMessage.value=vertices.length===polygonSideLimit?'Pulsa Intro para cerrar el polígono.':'Elige un vértice distinto.'
    return
  }
  if(!first){vertices.push(at);polygonLastRaw.value=raw;return}
  at=polygonTarget(at,raw)
  if(Math.hypot(first[0]-at[0],first[1]-at[1])<1e-8){
    toolMessage.value=polygonMode.value==='regular'?'Marca un vértice separado del centro.':'Marca un punto distinto de la primera esquina.'
    return
  }
  finishPolygon(polygonFromAnchor(first,at))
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
  const projected=(cursor[0] - origin[0]) * unit[0] + (cursor[1] - origin[1]) * unit[1]
  const length = directionIsLine(tool) ? 1 : fixedLength.value>0 ? (projected<0?-1:1)*fixedLength.value : projected
  const end: Coordinates = [origin[0] + length * unit[0], origin[1] + length * unit[1]]
  return { origin, end, length }
}
const directionPreview = computed(() => {
  const tool = editor.tool
  return isDirectionMode(tool) ? directedEnd(rawPointer.value, tool, directionIsLine(tool) ? pointer.value : undefined) : null
})
const parallelLinePreview = computed(() => (editor.tool === 'parallel-line' || editor.tool === 'perpendicular-line') && directionPreview.value
  ? clipStraightEntity(directionPreview.value.origin, directionPreview.value.end, visibleBounds.value, 'line') : null)
function finishDirectedStroke(tool: DirectionMode, cursor = rawPointer.value) {
  const reference = directionReference.value
  const draft = directionOrigin.value
  if (!reference || !draft) return
  const geometry = directedEnd(cursor, tool)
  if (!geometry || (!directionIsLine(tool) && Math.abs(geometry.length) < unitPerPixel.value)) {
    toolMessage.value = 'Aleja el cursor en la dirección del segmento antes de terminar.'
    return
  }
  const {ids:[origin],project} = editor.stageDrawingPoints([draft],'none',false)
  const marks = directionIsLine(tool) ? { labelMode: labelMode.value } : newSegmentMarks.value
  const id = editor.addDirectedStroke(tool, reference.from, reference.to, origin, geometry.length, marks, project)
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
    if (directionIsLine(tool)) finishDirectedStroke(tool, raw)
    return
  }
  finishDirectedStroke(tool, raw)
}
const measureTarget = computed(() => measureStart.value ? measureEnd.value ?? pointer.value : null)
function captureMeasurement(at:Coordinates){
  if(!measureStart.value)return
  const metrics=segmentMetrics(measureStart.value,at)
  measureLength.value=Number(metrics.length.toFixed(3))
  if(metrics.angle!==null){
    const relative=metrics.angle-(protractor.value?measureBaseline.value:0)
    measureAngle.value=Number((((relative%360)+360)%360).toFixed(3))
  }
}
function setMeasurement(){
  const start=measureStart.value
  if(!start||!Number.isFinite(measureLength.value)||measureLength.value<=0||!Number.isFinite(measureAngle.value)||!Number.isFinite(measureBaseline.value)) return
  const bearing=(measureAngle.value+(protractor.value?measureBaseline.value:0))*Math.PI/180
  const length=protractor.value?protractorRadius.value:measureLength.value
  measureEnd.value=[start[0]+length*Math.cos(bearing),start[1]+length*Math.sin(bearing)]
}
function markMeasurement(){
  setMeasurement()
  if(measureEnd.value)editor.setSelection(dihedral.value ? editor.addLabel('×',measureEnd.value) : editor.addPoint(measureEnd.value,labelMode.value))
}
const helperMetrics = computed(() => {
  if (editor.tool === 'measure' && measureStart.value && measureTarget.value) return segmentMetrics(measureStart.value, measureTarget.value)
  if (directionPreview.value && editor.tool !== 'parallel-line' && editor.tool !== 'perpendicular-line') return segmentMetrics(directionPreview.value.origin, directionPreview.value.end)
  if (planarStart.value && (segmentTool.value || editor.tool === 'line' || editor.tool === 'ray')) {
    const start = planarStart.value.at
    if (start) return segmentMetrics(start, pointer.value)
  }
  const item = selectedLinear.value
  const a = item && pointPosition(item.from), b = item && pointPosition(item.to)
  return a && b ? segmentMetrics(a, b) : null
})
const formatHelper = new Intl.NumberFormat('es', { maximumFractionDigits: 2 })
function hudHit(at:Coordinates, target:Element) {
  const marker = target.closest?.('[data-path-id],[data-projection-id]')
  const id = marker?.getAttribute('data-path-id') ?? marker?.getAttribute('data-projection-id')
  if(id)return id
  const tolerance=9*unitPerPixel.value
  const arc=arcPaths.value.find(({arc,center})=>{
    const dx=at[0]-center[0],dy=at[1]-center[1]
    const turn=2*Math.PI
    const delta=Math.sign(arc.sweep)*(Math.atan2(dy,dx)-arc.angle)
    const offset=((delta%turn)+turn)%turn
    return Math.hypot(at[0]-arc.start[0],at[1]-arc.start[1])<=tolerance
      || Math.hypot(at[0]-arc.end[0],at[1]-arc.end[1])<=tolerance
      || (offset<=Math.abs(arc.sweep)&&Math.abs(Math.hypot(dx,dy)-arc.radius)<=tolerance)
  })
  return arc?.id ?? nearestLinear(at)?.[0] ?? nearestCircle(at)?.[0] ?? nearestPoint(at)?.[0] ?? null
}
const hud = computed(() => {
  if(editor.tool!=='measurement-hud') return null
  const id=hudPinned.value??hudTarget.value
  const entity=id&&editor.project.scene.entities[id]
  if(!entity)return null
  const measure=(value:number)=>`${formatHelper.format(displayLength(value,units.value))} ${units.value}`
  const angle=(value:number)=>`${formatHelper.format(value)}°`
  if(entity.type==='segment'||entity.type==='line'||entity.type==='ray'){
    const ends=linearEndpoints(entity)
    if(ends){
      const {length,angle:direction}=segmentMetrics(...ends)
      return `${entity.type==='segment'?'Longitud':'Distancia entre referencias'} ${measure(length)} · Ángulo ${angle(direction??0)}`
    }
  }
  if(entity.type==='circle'){
    const radius=getCircleRadius(editor.project,entity)
    if(radius!==null)return `Radio ${measure(radius)} · Diámetro ${measure(2*radius)}`
  }
  if(entity.type==='arc'){
    const center=pointPosition(entity.center),start=pointPosition(entity.from),end=pointPosition(entity.to)
    const arc=center&&start&&end&&circularArc(center,start,end,entity.ccw,entity.arc)
    if(arc)return `Radio ${measure(arc.radius)} · Arco ${measure(arc.radius*Math.abs(arc.sweep))} · ${angle(Math.abs(arc.sweep)*180/Math.PI)}`
  }
  if(entity.type==='point')return `X ${measure(entity.at[0])} · Y ${measure(entity.at[1])}`
  if(entity.type==='d-point')return `X ${measure(entity.coords[0])} · Y ${measure(entity.coords[1])} · Z ${measure(entity.coords[2])}`
  if(entity.type==='conic'&&entity.curve.kind==='ellipse')return `Semiejes ${measure(entity.curve.a)} × ${measure(entity.curve.b)}`
  if(entity.type==='polygon'){
    const vertices=polygonVertices(entity.polygon)
    const perimeter=vertices.reduce((sum,[x,y],i)=>{
      const [a,b]=vertices[(i+1)%vertices.length]
      return sum+Math.hypot(a-x,b-y)
    },0)
    return `${vertices.length} lados · Perímetro ${measure(perimeter)}`
  }
  return null
})
function fillTarget(at: Coordinates, preferred?: string | null) {
  if (preferred && fillable(editor.project.scene.entities[preferred])) return preferred
  for (const [id, entity] of Object.entries(previewEntities.value).reverse()) {
    if (entity.visible === false || !editor.canDeleteEntity(id)) continue
    if(entity.type==='polyline' && entity.polyline.closed && containsPoint(samplePolyline(entity.polyline),at))return id
    if (entity.type === 'polygon' && containsPoint(polygonVertices(entity.polygon), at)) return id
    if (entity.type === 'closed-curve' && containsPoint(sampleClosedCurve(entity.vertices,entity.handles,entity.weights), at)) return id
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
  const start = planarStart.value?.at
  if ((type !== 'line' && type !== 'ray') || !start) return null
  return clipStraightEntity(start, pointer.value, visibleBounds.value, type)
})
const guideMeasurement = computed(() => {
  if (smartGuides.value !== 'on' || !['segment', 'line', 'ray'].includes(editor.tool)) return null
  const start = planarStart.value?.at
  if (!start) return null
  const { length, angle } = segmentMetrics(start, pointer.value)
  return angle === null ? null : `${guideLength(length)} · ${formatHelper.format(angle)}°`
})
function guideLength(mm: number) {
  return `${formatHelper.format(displayLength(mm, units.value))} ${units.value}`
}
const midpointPreview = computed(() => {
  const start = planarStart.value?.at
  if (editor.tool !== 'midpoint' || !start) return null
  return midpoint(start, pointer.value)
})
const intersectionInput = ref<string | null>(null)
const intersectionPair = ref<[string, string] | null>(null)
const toolMessage = ref('')
const arcDraft = ref<{ at: Coordinates; id?: string }[]>([])
const arcSense = ref<'auto'|'ccw'|'cw'>('auto')
const arcMotion = ref({ angle: 0, sweep: 0 })
const arcAngle = (center: Coordinates, at: Coordinates) => Math.atan2(at[1]-center[1], at[0]-center[0])
const arcStartReference = computed(() => arcDraft.value[1])
function trackArc(at: Coordinates) {
  const [center, start] = arcDraft.value
  if (!start || Math.hypot(at[0]-center.at[0],at[1]-center.at[1]) < 1e-8) return
  const angle = arcAngle(center.at, at)
  const delta = angle - arcMotion.value.angle
  const limit = 2*Math.PI - 1e-5
  arcMotion.value = { angle, sweep: Math.max(-limit, Math.min(limit,
    arcMotion.value.sweep + Math.atan2(Math.sin(delta), Math.cos(delta)))) }
}
function createSizedCircle(center:DrawingAnchor,radius:number,through?:string){
  const id = isoCircle.value&&isometricGrid.value&&radius>0
    ? editor.addConic(isocircle(center.at,radius,isoPlane.value,isoReduced.value))
    : editor.drawCircle(center,radius,labelMode.value,through)
  if (id) {
    lastCompassOpening.value = radius
    radiusOverride.value = 0
  }
  return id
}
function isoSource(at:Coordinates, pathId?:string|null){
  function read(id:string){
    const entity=editor.project.scene.entities[id]
    if(entity?.type!=='circle'||entity.visible===false)return null
    const center=pointPosition(entity.center),radius=getCircleRadius(editor.project,entity)
    return center&&radius?{id,center,radius}:null
  }
  const direct=pathId&&read(pathId)
  if(direct)return direct
  return editor.circles.map(([id])=>read(id)).filter(item=>item&&Math.abs(polyDistance(item.center,at)-item.radius)<10*unitPerPixel.value)
    .sort((a,b)=>Math.abs(polyDistance(a!.center,at)-a!.radius)-Math.abs(polyDistance(b!.center,at)-b!.radius))[0]??null
}
function convertIsocircle(at:Coordinates,pathId?:string|null){
  const source=isoSource(at,pathId)
  if(!source){toolMessage.value='Haz clic en el contorno de una circunferencia.';return}
  const id=editor.addConic(isocircle(source.center,source.radius,isoPlane.value,isoReduced.value),isoReplace.value?source.id:undefined)
  if(id){editor.setSelection(id);editor.setTool('select')}
  else toolMessage.value='La circunferencia está protegida o tiene construcciones dependientes. Desactiva Reemplazar para crear una copia.'
}
const isoPreview=computed(()=>{
  const id=isoHover.value
  if(!id||editor.tool!=='isocircle')return ''
  const source=isoSource(rawPointer.value,id)
  return source?ellipsePath(isocircle(source.center,source.radius,isoPlane.value,isoReduced.value)):''
})
watch(() => editor.tool, cancelIntersection)
function cancelIntersection() {
  intersectionInput.value = null
  intersectionPair.value = null
  toolMessage.value = ''
  arcDraft.value = []
}
function chooseArcPoint(world: Coordinates, existingId?: string) {
  const [center, start] = arcDraft.value
  if (!center) { arcDraft.value = [{ at: world, id: existingId }]; return }
  if (!start) {
    const radius = Math.hypot(world[0]-center.at[0], world[1]-center.at[1])
    if (radius < 1e-8) return
    const angle = arcAngle(center.at, world)
    const fixed = effectiveCompassRadius.value || radius
    const at: Coordinates = fixed === radius ? world : [center.at[0]+fixed*Math.cos(angle), center.at[1]+fixed*Math.sin(angle)]
    arcDraft.value = [center, { at, id: fixed === radius ? existingId : undefined }]
    arcMotion.value = { angle, sweep: 0 }
    return
  }
  trackArc(world)
  const result = pendingArc.value
  if (!result) return
  const end = existingId && Math.hypot(world[0]-result.curve.end[0], world[1]-result.curve.end[1]) < 1e-7 ? existingId : undefined
  const id = editor.drawCompassArc([center,start,{at:result.curve.end,id:end}],result.ccw,result.settings,labelMode.value)
  editor.setSelection(id)
  if (id) {
    lastCompassOpening.value = result.curve.radius
    radiusOverride.value = 0
  }
  arcDraft.value = []
}
const pendingArc = computed(() => {
  const [center] = arcDraft.value
  const start = arcStartReference.value
  if (editor.tool !== 'arc' || !start) return null
  const sweep = arcMotion.value.sweep
  const ccw = arcSense.value === 'auto' ? sweep >= 0 : arcSense.value === 'ccw'
  const automatic = arcSense.value === 'auto'
  const degrees = arcDegrees.value > 0 ? Math.min(359.999,arcDegrees.value)
    : automatic ? Math.abs(sweep)*180/Math.PI : undefined
  if (degrees === 0) return null
  const settings = { degrees, direction: arcDegrees.value > 0 ? arcDirection.value : 'after' as const }
  const curve = circularArc(center.at, start.at, pointer.value, ccw, settings)
  return curve && { curve, ccw, settings }
})
const arcRadiusPreview = computed(() => {
  const [center,start] = arcDraft.value
  return center && !start ? effectiveCompassRadius.value > 0 ? effectiveCompassRadius.value
    : Math.hypot(pointer.value[0]-center.at[0],pointer.value[1]-center.at[1]) : 0
})
const availableCompassOpening = computed(() => {
  const [center,start] = arcDraft.value
  if (editor.tool === 'arc' && center && start) return Math.hypot(start.at[0]-center.at[0],start.at[1]-center.at[1])
  if (radiusOverride.value > 0) return radiusOverride.value
  const draft = editor.tool === 'arc' ? arcRadiusPreview.value : circlePreviewRadius()
  return draft > 1e-8 ? draft : lastCompassOpening.value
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
      editor.setSelection(editor.addCircleIntersection(...intersectionPair.value, choice,labelMode.value))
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

const drawingGestures = canvasGestures(() => drawingCamera.value, camera => { drawingCamera.value = camera },
  () => unitPerPixel.value, (clientX,clientY) => screenToWorld({ clientX,clientY }))
function onPointerDown(event: PointerEvent, confirmedTap = false) {
  confirmedTap ||= keyboardActivation
  if (!confirmedTap && canvas.value && drawingGestures.down(event,canvas.value)) return
  if (editor.tool === 'pan' || event.button === 1) {
    if (confirmedTap) return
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
  if (editor.tool==='angle-segment'&&!dihedral.value) { polarClick(raw,event); return }
  const target = event.target as Element
  if (editor.tool==='measurement-hud') {
    hudTarget.value=hudHit(raw,target)
    hudPinned.value=hudPinned.value===hudTarget.value?null:hudTarget.value
    return
  }
  const pathId = target.closest?.('[data-path-id]')?.getAttribute('data-path-id')
  if(editor.tool==='isocircle'){convertIsocircle(raw,pathId);return}
  if (editor.tool === 'label') {
    labelDraft.value=drawingTarget(raw,event).world
    if(labelText.value.trim()) submitInlineLabel()
    else void nextTick(()=>labelField.value?.focus())
    return
  }
  if (editor.tool === 'measure') {
    const world = dihedral.value ? (event.altKey ? raw : snap(raw)) : drawingTarget(raw,event).world
    if (!measureStart.value || measureEnd.value) {
      measureStart.value = world
      measureEnd.value = null
      pointer.value = world
    } else {
      measureEnd.value = world
      captureMeasurement(world)
    }
    return
  }
  if (dihedral.value) {
    if (pathId && editor.tool === 'move') {
      editor.setSelection(pathId)
      if (!confirmedTap) startObjectDrag(pathId, raw, event.pointerId)
      return
    }
    if (editor.tool === 'd-point') {
      const world = event.altKey ? raw : snap(raw)
      if (!firstProjection.value) firstProjection.value = world
      else {
        editor.setSelection(editor.addDihedralPoint([firstProjection.value[0], -world[1], firstProjection.value[1]],labelMode.value))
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
          const plane = editor.addDihedralPlane([first, second, pointId],labelMode.value)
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
      const face=target.getAttribute('data-technical-face'), edge=target.getAttribute('data-technical-edge')
      drawingPart.value=id&&face?{id,kind:'face',key:face}:id&&edge?{id,kind:'edge',key:edge}:null
      if (!confirmedTap && hit && editor.selectedId === hit.id && hit.entity.role !== 'data' && !hit.entity.locked) {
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
      if (!confirmedTap) startObjectDrag(id, raw, event.pointerId)
      return
    }
    if (!confirmedTap && pointCandidate && editor.canMoveFreePoint(pointCandidate[0])) {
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
    const hatch = !removeFill.value && fillMode.value === 'hatch'
      ? { angle: Number(hatchAngle.value)||0, spacing: Math.max(.5,Math.min(100,Number(hatchSpacing.value)||3)) } : undefined
    editor.updatePresentation(id, { style: { ...entity.style, fill: !removeFill.value, fillColor:removeFill.value?undefined:fillColor, hatch } })
    editor.setSelection(id)
    toolMessage.value = ''
    return
  }
  if (editor.tool === 'intersect') {
    selectIntersection(raw)
    return
  }
  const targetPoint = drawingTarget(raw, event)
  const adjusted = exactLinearEnd.value && !event.altKey
  const existing = adjusted ? null : targetPoint.existing
  const world = exactLinearEnd.value && adjusted ? sizedEndpoint(exactLinearEnd.value,targetPoint.world) : targetPoint.world
  if (isDirectionMode(editor.tool)) {
    placeDirectedStroke(raw, world, existing?.[0], editor.tool)
    return
  }
  if(editor.tool==='polyline'){polyDraft.addPoint(world,event.shiftKey,9*unitPerPixel.value);return}
  if(editor.tool==='polygon'){pointer.value=world;placePolygon(world,raw);return}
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
    if (conicPlaced.value) {
      adjustConicRotation(raw, event)
      if (sizingEllipse.value) {
        ellipseCursor.value = world
        submitConic(ellipseAt(world))
      } else submitConic()
      return
    }
    const [x, y] = world
    conic.value.x = x
    conic.value.y = y
    conicPlaced.value = true
    toolMessage.value = ''
    return
  }
  if (editor.tool === 'arc') {
    if (!arcDraft.value.length) compassCenterPointer.value = raw
    pointer.value = world
    chooseArcPoint(world, existing?.[0])
    return
  }
  if (editor.tool === 'point') {
    editor.setSelection(existing?.[0] ?? editor.addPoint(world,labelMode.value))
    return
  }

  if (
    editor.tool !== 'segment' &&
    editor.tool !== 'midpoint' &&
    editor.tool !== 'line' &&
    editor.tool !== 'ray' &&
    editor.tool !== 'circle'
  ) return
  const snapped = editor.tool !== 'circle' && !activeSnap.value && !adjusted && !event.altKey && !isometricGrid.value && !(drawingCurve.value && (event.ctrlKey || event.shiftKey)) ? nearestPoint(world) : null
  const hit = existing ?? snapped
  const anchor: DrawingAnchor = { at: hit?.[1].at ?? world, id: hit?.[0] }
  const start = planarStart.value
  if (!start) {
    if (editor.tool === 'circle') compassCenterPointer.value = raw
    planarStart.value = anchor
    pointer.value = anchor.at
    return
  }
  const id = editor.tool==='circle'
    ? createSizedCircle(start, effectiveCompassRadius.value || Math.hypot(anchor.at[0]-start.at[0],anchor.at[1]-start.at[1]),
      effectiveCompassRadius.value ? undefined : anchor.id)
    : editor.drawBetween(editor.tool,start,anchor,labelMode.value,newSegmentMarks.value)
  if (id) {
    editor.setSelection(null)
    planarStart.value = null
  }
}

function onPointerMove(event: PointerEvent) {
  const grip=shapeDrag.value
  if(grip&&grip.pointer===event.pointerId){
    const world=screenToWorld(event)
    const source=editor.project.scene.entities[grip.id]
    if(source) grip.draft=adjustCurve(editor.project,source,grip.key,event.shiftKey?snap(world):world)
    return
  }
  if (drawingGestures.move(event)) return
  const world = screenToWorld(event)
  rawPointer.value = world
  activeGuides.value = []
  if(editor.tool==='angle-segment'&&!panStart.value) {
    if (angleReference.value) {
      polarPointer.value=polarTarget(world,event.altKey,true)
    } else {
      hoverAngleReference.value=polarReferenceAt(world,event.altKey)
      activeSnap.value=hoverAngleReference.value?.origin ?? null
      captureTrackingPoint(event.altKey ? null : activeSnap.value)
    }
    polarShift.value=event.shiftKey
    return
  }
  if(editor.tool==='measurement-hud') hudTarget.value=hudHit(world,event.target as Element)
  if(event.altKey) activeSnap.value=null
  pointer.value = panStart.value || ['select','pan','intersect','measurement-hud'].includes(editor.tool)
    ? world : drawingTarget(world, event, true).world
  if(editor.tool==='polyline')polyDraft.track(pointer.value,event.shiftKey)
  if(editor.tool==='isocircle')isoHover.value=isoSource(world)?.id??null
  if(exactLinearEnd.value&&!event.altKey)pointer.value=sizedEndpoint(exactLinearEnd.value,pointer.value)
  if(activeSnap.value && Math.hypot(activeSnap.value.at[0]-pointer.value[0],activeSnap.value.at[1]-pointer.value[1])>1e-8) activeSnap.value=null
  if (editor.tool === 'arc') trackArc(pointer.value)
  if (editor.tool === 'conic' && conicPlaced.value) {
    adjustConicRotation(world, event)
    if (sizingEllipse.value) ellipseCursor.value = pointer.value
  }
  if (objectDrag.value) {
    const { id, origin } = objectDrag.value
    if(moveRotate.value){
      objectDelta.value=[0,0]
      if(moveAxis.value==='z'&&Math.hypot(...origin)>unitPerPixel.value) {
        objectAngle.value=Math.atan2(world[1],world[0])-Math.atan2(origin[1],origin[0])
      }
      return
    }
    const entity = editor.project.scene.entities[id]
    if (!event.altKey && (event.ctrlKey || event.shiftKey) && entity &&
      ['circle', 'arc', 'closed-curve', 'conic'].includes(entity.type)) {
      const delta: Coordinates = [world[0] - origin[0], world[1] - origin[1]]
      objectDelta.value = event.shiftKey ? constrainCurvePoint([0, 0], delta, event.ctrlKey) : fineCoordinates(delta)
      return
    }
    const start = event.altKey ? origin : snap(origin)
    const constrained = constrainMove(origin,world)
    const aligned = !event.altKey && moveAxis.value === 'free' && !dihedral.value
      ? assistedTarget(constrained,null,{ id, start }) : null
    const end = constrainMove(origin,event.altKey ? world : aligned ?? snap(world))
    objectDelta.value = [end[0] - start[0], end[1] - start[1]]
    return
  }
  if (spatialDrag.value) {
    const {coords,view}=spatialDrag.value
    const next=moveProjection(coords,view,event.altKey ? world : snap(world))
    const axis=['x','y','z'].indexOf(moveAxis.value)
    spatialPreview.value=editor.tool==='move'&&axis>=0
      ?[axis===0?next[0]:coords[0],axis===1?next[1]:coords[1],axis===2?next[2]:coords[2]]:next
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
    const origin=pointPosition(draggingPoint.value)
    const aligned = origin && !event.altKey && moveAxis.value === 'free' && !dihedral.value
      ? assistedTarget(world,null,{ id: draggingPoint.value, start: origin }) : null
    dragPosition.value = origin ? constrainMove(origin,event.altKey?world:aligned??snap(world)) : world
    return
  }
  if (!panStart.value) return
  const deltaX = (event.clientX - panStart.value.clientX) * unitPerPixel.value
  const deltaY = (event.clientY - panStart.value.clientY) * unitPerPixel.value
  center.value = [panStart.value.center[0] - deltaX, panStart.value.center[1] + deltaY]
}

function onPointerUp(event: PointerEvent) {
  const grip=shapeDrag.value
  if(grip&&grip.pointer===event.pointerId){
    if(grip.draft) commitShape(grip.id,grip.draft)
    shapeDrag.value=null
    return
  }
  const touch = drawingGestures.end(event)
  if (touch.handled) {
    if (touch.tap) { onPointerDown(touch.tap,true); onPointerCancel() }
    return
  }
  if (dragMoved.value && draggingPoint.value && dragPosition.value) {
    editor.movePoint(draggingPoint.value, dragPosition.value)
  }
  if (spatialDrag.value && spatialPreview.value) editor.moveDihedralPoint(spatialDrag.value.id, spatialPreview.value)
  if (objectDrag.value) {
    if(objectAngle.value)editor.transformEntity(objectDrag.value.id,'z',0,objectAngle.value*180/Math.PI)
    else editor.translateEntity(objectDrag.value.id, objectDelta.value)
  }
  onPointerCancel()
}

function onPointerCancel(event?: PointerEvent) {
  if(!event||shapeDrag.value?.pointer===event.pointerId)shapeDrag.value=null
  if (event && drawingGestures.end(event).handled) return
  if (objectDrag.value || draggingPoint.value) activeGuides.value = []
  draggingPoint.value = null
  dragPosition.value = null
  dragOrigin.value = null
  dragMoved.value = false
  panStart.value = null
  spatialDrag.value = null
  spatialPreview.value = null
  objectDrag.value = null
  objectDelta.value = [0, 0]
  objectAngle.value=0
}
function eraseDrawingEntity(id: string | null) {
  if (!id) return
  if (!editor.canDeleteEntity(id)) {
    toolMessage.value = 'El elemento es un dato fijo o está bloqueado.'
    return
  }
  if(editor.tool==='erase'&&!eraseWithDependencies.value&&editor.project.operations.some(operation=>operation.inputs.includes(id))){
    toolMessage.value='El elemento tiene construcciones dependientes. Activa su borrado para eliminarlo.'
    return
  }
  toolMessage.value = editor.deleteEntity(id) ? '' : 'Hay una construcción dependiente bloqueada.'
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
  if(event.key==='Shift'&&editor.tool==='polyline')polyDraft.shift.value=true
  if (event.key === 'Escape') clearGuides()
  const target = event.target
  const isEditingText =
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName))

  const inControl = target instanceof Element && !!target.closest('input, select, textarea, [contenteditable], [role="separator"], .site-header')
  if (event.key === 'Escape' && angleReference.value) {
    event.preventDefault()
    cancelPolar()
    return
  }
  if (polarOrigin.value) {
    if(event.key==='Shift')polarShift.value=true
    if(event.key==='Enter'&&!inControl&&!(target instanceof HTMLButtonElement)) {
      event.preventDefault()
      confirmPolar()
      return
    }
    if(!inControl&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&/^\d$/.test(event.key)&&polarLengthField.value){
      event.preventDefault()
      polarLengthField.value.focus()
      polarLength.value=event.key
      return
    }
  }
  if (!event.defaultPrevented && !inControl && !event.ctrlKey && !event.altKey && !event.metaKey &&
    settings.keyboard.value === 'on' && (creating.value || layout.value.mode !== 'solution')) {
    const key = event.key.toLowerCase()
    const tool = toolKeys.get(key)
    if (key === snapShortcut || (tool && (dihedral.value ? !['polygon','polyline','isocircle','angle-segment'].includes(tool) : (tool !== 'd-point' && tool !== 'd-plane')))) {
      event.preventDefault()
      if (!event.repeat) {
        if (key === snapShortcut) editor.toggleSnap()
        else if (tool) chooseTool(tool)
      }
      return
    }
  }
  if(!isEditingText&&editor.tool==='polyline'&&polyActive.value){
    if(event.key==='Enter'){
      event.preventDefault()
      if(event.shiftKey)polyDraft.finish(true)
      else if(polyLength.value!==''||polyDegrees.value!=='')polyDraft.addPoint(polyDraft.cursor.value??polyShape.value.vertices.at(-1)!)
      else polyDraft.finish(false)
      return
    }
    if(event.key==='Backspace'||((event.ctrlKey||event.metaKey)&&!event.shiftKey&&event.key.toLowerCase()==='z')){
      event.preventDefault();polyDraft.undo();return
    }
  }
  if(!isEditingText&&event.key==='Enter'&&editor.tool==='polygon'&&polygonMode.value==='free'){
    event.preventDefault()
    finishPolygon()
  } else if (!isEditingText && event.key === 'Enter' && editor.tool === 'closed-curve') {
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
    if (!editor.deleteEntity(editor.selectedId)) toolMessage.value = 'Hay una construcción dependiente bloqueada.'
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
    planarStart.value = null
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

const shapeDrag=ref<{id:string;pointer:number;key:string;draft:Entity|null}|null>(null)
function commitShape(id:string,entity:Entity){
  if(entity.type==='technical') editor.updateTechnical(id,entity.recipe,entity.refs)
  else editor.editGeometry(id,entity)
}
function startShape(event:PointerEvent,grip:CurveGrip){
  const id=editor.selectedId
  if(!id||event.button!==0)return
  activeGrip.value=grip.id
  if(editableSpline.value&&/^(vertex|tangent)-/.test(grip.id))nurbsVertex.value=Number(grip.id.split('-')[1])
  shapeDrag.value={id,pointer:event.pointerId,key:grip.id,draft:null}
  canvas.value?.setPointerCapture?.(event.pointerId)
}
function nudgeShape(event:KeyboardEvent,grip:CurveGrip){
  const id=editor.selectedId
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[event.key]
  if(!id||!delta)return
  event.preventDefault()
  event.stopPropagation()
  const step=event.shiftKey?5:.5
  const source=editor.project.scene.entities[id]
  const draft=adjustCurve(editor.project,source,grip.id,[grip.at[0]+delta[0]*step,grip.at[1]+delta[1]*step])
  if(draft)commitShape(id,draft)
}

function pointLabelOffset(index: number) {
  return index % 2 === 0 ? -12 : 18
}

const previewEntities = computed(() => {
  const shape=shapeDrag.value
  if(shape?.draft) return resolveDerivedPoints({...editor.project,scene:{entities:{...editor.project.scene.entities,[shape.id]:shape.draft}}})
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
const visibleCircles = computed(() => Object.entries(previewEntities.value).filter(
  (entry):entry is [string,Extract<Entity,{type:'circle'}>]=>entry[1].type==='circle'&&entry[1].visible!==false))
const visibleCurveGrips=computed(()=>{
  const id=editor.selectedId
  if(dihedral.value||!id||!['select','move'].includes(editor.tool)||!editor.canDeleteEntity(id))return []
  const entity=previewEntities.value[id]
  return entity&&entity.visible!==false?curveGrips(editor.project,entity):[]
})
const visibleSegments = computed(() => editor.segments.filter(([, entity]) => entity.visible !== false))
const visibleLines = computed(() => editor.lines.filter(([, entity]) => entity.visible !== false))
const visibleRays = computed(() => editor.rays.filter(([, entity]) => entity.visible !== false))
const arcPaths = computed(() => Object.entries(previewEntities.value).flatMap(([id, entity]) => {
  if (entity.type !== 'arc' || entity.visible === false) return []
  const center = pointPosition(entity.center)
  const start = pointPosition(entity.from)
  const end = pointPosition(entity.to)
  if (!center || !start || !end) return []
  const arc = circularArc(center, start, end, entity.ccw, entity.arc)
  return arc ? [{ id, path: arc.path, style: entity.style, arc, center }] : []
}))
const curvePaths = computed(() => Object.entries(previewEntities.value).flatMap(([id, entity]) => {
  if (entity.visible === false) return []
  if(entity.type==='polyline'){
    const {path,widths,bare}=polylineGeometry(entity.polyline)
    const closed=entity.polyline.closed
    return [{id,path,widths,bare,style:closed?entity.style:{...entity.style,fill:false},closed}]
  }
  if (entity.type === 'polygon') return [{id,style:entity.style,widths:[],bare:'',path:polygonPath(polygonVertices(entity.polygon)),closed:true}]
  if (entity.type === 'closed-curve') return [{ id, style: entity.style, widths:[],bare:'',path: closedCurvePath(entity.vertices,entity.handles,entity.weights), closed: true }]
  if (entity.type === 'conic') {
    const closed = entity.curve.kind === 'ellipse'
    return [{ id, widths:[],bare:'',style: entity.style && !closed ? { ...entity.style, fill: false } : entity.style, path: entity.curve.kind==='ellipse'?ellipsePath(entity.curve):conicPath(sampleConic(entity.curve),false), closed }]
  }
  if (entity.type === 'spiral') return [{ id, widths:[],bare:'',style: entity.style && { ...entity.style, fill: false }, path: conicPath([sampleSpiral(entity.curve)], false), closed: false }]
  return []
}))
const markedPoints = computed(() => new Set(visibleSegments.value.flatMap(([, segment]) => [
  ...(segment.marks?.from ? [segment.from] : []), ...(segment.marks?.to ? [segment.to] : []),
])))
const visibleLinear = computed(() => [...visibleSegments.value,...visibleLines.value,...visibleRays.value])
const endLabels=computed(()=>segmentLabelMaps(previewEntities.value))
const dimensions = computed(() => new Map(visibleLinear.value.flatMap(([id, entity]) => {
  const annotation = linearAnnotation(entity, previewEntities.value, endLabels.value)
  return annotation ? [[id,annotation] as const] : []
})))
const letteredPoints = computed(() => new Set([...dimensions.value.values()].flatMap(annotation => annotation.managedIds)))
const orderedStrokes = computed(() => {
  const scene = previewEntities.value
  function looseWidths(id:string) {
    const part=loosePart({...editor.project,scene:{entities:scene}},id)
    return part&&(part.edge.startWidth||part.edge.endWidth)
      ? polylineGeometry({vertices:[part.a,part.b],edges:[part.edge],closed:false}).widths : []
  }
  const curves = [
    ...arcPaths.value.map(item=>({ ...item, widths:looseWidths(item.id),bare:'',arc:true, closed:false, style:item.style && { ...item.style,fill:false } })),
    ...curvePaths.value.map(item=>({ ...item, arc:false })),
  ].map(item=>({ ...item,kind:'path' as const }))
  const circles = visibleCircles.value.map(([id,item]) => ({
    id, kind:'circle' as const, style:item.style, center:circleCenter(item), radius:circleRadius(item),
  }))
  const lines = visibleLinear.value.map(([id,item]) => ({
    id, kind:'line' as const, style:item.style, type:item.type, ends:linearEndpoints(item), dimension:dimensions.value.get(id),widths:item.style?.widthProfile?looseWidths(id):[],
  }))
  const constructions = Object.entries(scene).flatMap(([id,item]) =>
    item.type==='technical'&&item.visible!==false ? [{id,kind:'technical' as const}] : [])
  return [...constructions,...curves,...circles,...lines].sort((a,b)=>(scene[a.id].order??0)-(scene[b.id].order??0))
})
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
  const center = planarStart.value?.at
  return center ? effectiveCompassRadius.value || Math.hypot(center[0] - pointer.value[0], center[1] - pointer.value[1]) : 0
}

function localize(text: Record<string, string>) {
  return text[locale.value] ?? text.es ?? Object.values(text)[0] ?? ''
}

function onExerciseChange(event: Event) {
  const target = event.target
  if (!(target instanceof HTMLSelectElement)) return
  void router.push(`/ejercicio/${target.value}`)
}

async function openRoute() {
  clearGuides()
  const id = route.params.id
  presentationMode.value = route.query.incrustado === '1' && !creating.value
  pausePlayback()
  message.value = ''
  if (creating.value) {
    if (id && !authoringExercise.value) message.value = 'No se ha encontrado ese ejercicio local.'
  } else if (typeof id === 'string') {
    const alreadyLoaded = player.exercises.some(exercise => exercise.id === id)
    if (!alreadyLoaded && player.catalog.some(exercise => exercise.id === id)) {
      const requestedPath = route.fullPath
      try { await player.loadExercise(id) } catch {
        if (route.fullPath === requestedPath) message.value = 'No se pudo cargar el ejercicio. Vuelve a abrirlo para reintentar.'
        return
      }
      if (route.fullPath !== requestedPath) return
    }
    if (player.exercises.some((exercise) => exercise.id === id)) {
      if (!alreadyLoaded || id !== player.exerciseId) player.selectExercise(id)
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
  alternativeId.value = ''
  onPointerCancel()
  stopFold()
  unfoldedPlane.value = 0
  showFoldControls.value = false
  if (authoringExercise.value) {
    const saved = authoringExercise.value
    const steps = saved.solutions.find(({ kind }) => kind === 'correct')?.steps.length ?? 0
    editor.loadExercise(`author-${saved.id}`, localize(saved.meta.title), saved.scene.entities, saved.canvas, getExerciseSolutionState(saved, steps))
  } else if (creating.value) editor.loadExercise(FREE_DRAFT_ID, 'Dibujo libre', {}, { base: 'blank' })
  else if (exercise) editor.loadExercise(exercise.id, localize(exercise.meta.title), exercise.scene.entities, exercise.canvas)
  resetView()
  independentCamera.value = drawingCamera.value
  showProfile.value = editor.project.canvas.dihedral?.profile ?? false
  showSpatial.value = editor.project.canvas.dihedral?.show3d ?? false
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
  if (activeSolution.value?.id === player.activeSolution?.id && activeSolution.value &&
      player.completedSteps !== completed.value) player.setCompletedSteps(completed.value)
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
  if (hintIndex.value < currentHints.value.length - 1) {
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
  window.addEventListener('keyup', releasePolarShift)
  window.addEventListener('pointerup', drawingGestures.endPen)
  window.addEventListener('pointercancel', drawingGestures.endPen)
})

onUnmounted(() => {
  clearGuides()
  cancelAnimationFrame(foldFrame)
  pausePlayback()
  narrowScreen.removeEventListener?.('change', onScreenChange)
  resizeObserver?.disconnect()
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('keyup', releasePolarShift)
  window.removeEventListener('pointerup', drawingGestures.endPen)
  window.removeEventListener('pointercancel', drawingGestures.endPen)
})
</script>

<template>
  <main class="app-shell" :class="{ 'presentation-mode': presentationMode }">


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
          <details v-if="snapshots.length">
            <summary>Versiones guardadas</summary>
            <ol>
              <li v-for="(snapshot, index) in snapshots" :key="snapshot.savedAt + index">
                <button type="button" class="studio-button" @click="restoreSnapshot(index)">
                  Restaurar {{ new Date(snapshot.savedAt).toLocaleString(locale) }}
                </button>
              </li>
            </ol>
          </details>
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
        <DrawingExport :project="editor.project" :profile="showProfile" />
        <button type="button" class="project-write" @click="fileInput?.click()">Importar dibujo JSON</button>
        <button v-if="activeExercise || authoringExercise" type="button" @click="exportExercise">Exportar ejercicio JSON</button>
        <button v-if="activeExercise || authoringExercise" type="button" @click="duplicateExercise">Duplicar ejercicio</button>
        <button v-if="activeExercise" type="button" :aria-pressed="player.favorites.includes(activeExercise.id)"
          @click="player.toggleFavorite(activeExercise.id)">{{ player.favorites.includes(activeExercise.id) ? 'Quitar de favoritos' : 'Añadir a favoritos' }}</button>
        <button v-if="activeExercise && !activeExercise.id.startsWith('local-')" type="button" @click="copyExerciseLink">Copiar enlace al ejercicio</button>
        <ExerciseSharing v-if="activeExercise" :key="activeExercise.id" :exercise="activeExercise" :step="completed" />
        <RouterLink v-if="activeExercise?.id.startsWith('local-')" :to="{ name: 'editor', params: { id: activeExercise.id } }">Editar ejercicio</RouterLink>
        <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="importProject" />
        <span v-if="message" role="status">{{ message }}</span>
        <span v-if="player.activityError" role="status">{{ player.activityError }}</span>
      </div>
    </section>

    <nav v-if="itinerary && itineraryIndex >= 0" class="catalog-actions" :aria-label="itinerary.name">
      <RouterLink v-if="itineraryIndex > 0" :to="{ path: `/ejercicio/${itinerary.exercises[itineraryIndex-1]}`, query: { itinerario: itinerary.id } }">Ejercicio anterior</RouterLink>
      <span>{{ itinerary.name }} · {{ itineraryIndex+1 }}/{{ itinerary.exercises.length }}</span>
      <RouterLink v-if="itineraryIndex+1 < itinerary.exercises.length" :to="{ path: `/ejercicio/${itinerary.exercises[itineraryIndex+1]}`, query: { itinerario: itinerary.id } }">Ejercicio siguiente</RouterLink>
    </nav>
    <div ref="workspaceShell" class="workspace-shell" :class="{ 'inspector-open': inspectorOpen }" :style="{ '--inspector-width': inspectorWidth + '%' }">
    <section ref="workspace" class="workspace" :class="[`layout-${creating ? 'drawing' : presentationMode ? 'solution' : layout.mode}`, { 'workspace-authoring': creating }]" :style="{ '--split': `${layout.split}%` }" aria-label="GeoDietrix Studio">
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
          <label v-if="creating && !Object.keys(editor.project.scene.entities).length">Espacio
            <select :value="dihedral ? 'ground-line' : 'blank'" @change="setDrawingBase">
              <option value="blank">Geometría plana</option><option value="ground-line">Sistema diédrico</option>
            </select>
          </label>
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
          <label v-if="!dihedral"><input type="checkbox" v-model="objectReferences" true-value="on" false-value="off" /> Referencia a objetos</label>
          <label v-if="!dihedral"><input type="checkbox" v-model="smartGuides" true-value="on" false-value="off" /> Guías inteligentes</label>
          <label v-if="!dihedral" title="Mantén el puntero sobre un punto notable para capturarlo sin hacer clic">Rastreo de objetos
            <select v-model="trackingMode" :disabled="objectReferences==='off'">
              <option value="off">Desactivado</option><option value="orthogonal">Ortogonal</option><option value="polar">Polar (15°)</option>
            </select>
          </label>
          <label v-if="dihedral"><input v-model="showHidden" type="checkbox" /> Aristas ocultas</label>
          <template v-if="selectedFold">
            <button type="button" class="studio-button" @click="animateFold()">Animar abatimiento</button>
            <label>Abatimiento <input v-model.number="foldProgress" type="range" min="0" max="1" step=".01" @pointerdown="stopFold" /></label>
          </template>
          <button type="button" class="studio-button" :aria-pressed="minimap" @click="minimap = !minimap">Minimapa</button>
          <button type="button" class="studio-button" :aria-pressed="magnifier" @click="magnifier = !magnifier">Lupa</button>
          <DrawingViewTools :tool="editor.tool" :protractor="protractor" @protractor="chooseTool('measure'); protractor=true" :snap="editor.snapToGrid" @tool="chooseTool" @snap="editor.toggleSnap" />
        </CanvasOptions>
        <div class="drawing-body">

          <div class="canvas-area">
            <div class="canvas-wrap">
              <svg
                ref="canvas"
                class="drawing-canvas"
                :class="[`tool-${editor.tool}`, { panning: panStart, dragging: draggingPoint }]"
                :viewBox="viewBox"
                role="application"
                tabindex="0"
                aria-describedby="canvas-keyboard-help"
                @keydown="operateCanvasWithKeyboard"
                @blur="keyboardCursor=null"
                :aria-label="`${pointCountLabel}, ${segmentCountLabel}, ${lineCountLabel}, ${rayCountLabel}, ${circleCountLabel}`"
                @pointerdown="onPointerDown"
                @pointerleave="leaveDrawing"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerCancel"
                @dblclick="editor.tool === 'closed-curve' ? finishClosedCurve() : editor.tool==='polygon' && polygonMode==='free' && finishPolygon()"
                @wheel="onWheel"
              >
                <g transform="scale(1 -1)">
                  <DrawingPaper :setup="editor.project.canvas" :bounds="visibleBounds" :scale="unitPerPixel" :grid="editor.gridVisible" :axes="drawingAxes" />
                  <DihedralGeometry
                    v-if="dihedral" :entities="canvasDihedralEntities" :scale="unitPerPixel" :selected="editor.selectedId" :profile="showProfile"
                    :hidden="showHidden" :fold="foldProgress" :unfolded-plane="unfoldedPlane" :part="drawingPart?.id === editor.selectedId ? drawingPart : null"
                    :bounds="visibleBounds" :highlighted="planePoints" pickable
                    :draft="firstProjection ? { elevation: firstProjection, plan: [firstProjection[0], pointer[1]] } : null"
                  />
                  <g v-else class="entity-layer">
                    <HatchDefinitions :entities="previewEntities" :prefix="hatchPrefix" />
                    <DrawingLabels :entities="previewEntities" :scale="unitPerPixel" :selected="editor.selectedId" pickable />
                    <template v-for="item in orderedStrokes" :key="item.id">
                      <TechnicalGeometry v-if="item.kind === 'technical'" :only="item.id" :entities="previewEntities"
                        :scale="unitPerPixel" :selected="editor.selectedId" interactive />
                      <path v-else-if="item.kind === 'path'" :d="item.path" :data-path-id="item.id" :style="strokePaint(item.style,hatchIdFor(hatchPrefix,item.id))"
                        :stroke-opacity="item.widths.length?0:undefined" :pointer-events="item.widths.length?'stroke':undefined"
                        :class="[item.arc ? 'entity-arc' : 'entity-conic', { selected: editor.selectedId === item.id, 'fillable-shape': item.closed }]" fill-rule="evenodd" />
                      <circle v-else-if="item.kind === 'circle'" :cx="item.center?.[0]" :cy="item.center?.[1]" :r="item.radius ?? 0"
                        :data-path-id="item.id" :class="['entity-circle', 'fillable-shape', { selected: editor.selectedId === item.id }]" :style="strokePaint(item.style,hatchIdFor(hatchPrefix,item.id))" />
                      <template v-else-if="item.ends">
                        <line :x1="item.ends[0][0]" :y1="item.ends[0][1]" :x2="item.ends[1][0]" :y2="item.ends[1][1]"
                          :class="[`entity-${item.type}`,{selected:editor.selectedId===item.id}]" :style="strokePaint(item.style)" :stroke-opacity="item.widths.length?0:undefined" />
                        <SegmentDimension v-if="item.dimension?.displayed" :ends="item.dimension.ends" :marks="item.dimension.marks"
                          :scale="unitPerPixel" :color="item.dimension.color" :labels="item.dimension.labels" />
                      </template>
                      <path v-if="item.kind==='path'&&item.bare&&item.widths.length" :d="item.bare"
                        :class="['entity-conic',{selected:editor.selectedId===item.id}]" :style="{...strokePaint(item.style),fill:'none'}" pointer-events="none" />
                      <path v-for="(width,i) in ('widths' in item ? item.widths : [])" :key="i" :d="width"
                        :fill="previewEntities[item.id].style?.color ?? ('var(--line-tone-'+(previewEntities[item.id].style?.tone??previewEntities[item.id].role)+')')"
                        :opacity="previewEntities[item.id].style?.opacity" :data-path-id="item.id" pointer-events="fill" />
                    </template>
                    <path v-if="isoPreview" :d="isoPreview" class="arc-preview" pointer-events="none" />
                    <path v-if="polyPreview" :d="polyPreview" class="arc-preview" :style="{...previewPaint,fill:'none'}" pointer-events="none" />
                    <circle v-for="([x,y],i) in polyShape.vertices" :key="'poly-vertex-'+i" :cx="x" :cy="y" :r="(i===0?5:3)*unitPerPixel" class="draft-vertex" pointer-events="none" />
                    <circle v-if="polyMiddle" :cx="polyMiddle[0]" :cy="polyMiddle[1]" :r="3*unitPerPixel" class="draft-vertex" pointer-events="none" />
                    <path v-if="conicPreview" :d="conicPreview" class="arc-preview" pointer-events="none" />
                    <circle v-if="editor.tool==='conic' && sizingEllipse" :cx="conic.x" :cy="conic.y" :r="5*unitPerPixel" class="draft-vertex" pointer-events="none" />
                    <path v-if="pendingPolygon" :d="pendingPolygon" class="arc-preview" :style="{...previewPaint,fill:'none'}" pointer-events="none" />
                    <circle v-for="([x,y],i) in polygonDraft" :key="`polygon-vertex-${i}`" :cx="x" :cy="y" :r="(i===0?5:3)*unitPerPixel" class="draft-vertex" />
                    <path v-if="closedDraft.length > 1" :d="closedDraft.length > 2 ? closedCurvePath(closedDraft,undefined,closedDraft.map(()=>1)) : `M${closedDraft[0]}L${closedDraft[1]}`" class="arc-preview" />
                    <circle v-for="([x, y], i) in closedDraft" :key="i" :cx="x" :cy="y" :r="(i === 0 ? 5 : 3) * unitPerPixel" class="draft-vertex" />
                    <circle v-if="arcRadiusPreview>0" class="arc-radius-guide" :cx="arcDraft[0].at[0]" :cy="arcDraft[0].at[1]" :r="arcRadiusPreview" />
                    <circle v-if="arcDraft[0]" class="draft-vertex" :cx="arcDraft[0].at[0]" :cy="arcDraft[0].at[1]" :r="3*unitPerPixel" />
                    <circle v-if="arcStartReference" class="draft-vertex" :cx="arcStartReference.at[0]" :cy="arcStartReference.at[1]" :r="3*unitPerPixel" />
                    <path v-if="pendingArc" data-arc-draft :d="pendingArc.curve.path" class="arc-preview" :style="{ ...previewPaint, fill: 'none' }" />
                    <g
                      v-for="[id, point], index in renderedPoints"
                      :key="id"
                      class="entity-point"
                      :class="{
                        selected: editor.selectedId === id,
                        'segment-start': planarStart?.id === id,
                        draggable: editor.canMoveFreePoint(id),
                      }"
                    >
                      <circle :cx="point.at[0]" :cy="point.at[1]" :r="5 * unitPerPixel" class="point-hit-area" />
                      <circle v-if="((point.label || point.showPoint) && !markedPoints.has(id)) || (editor.tool === 'point' && editor.selectedId === id) || planarStart?.id === id"
                        :cx="point.at[0]" :cy="point.at[1]" :r="3 * unitPerPixel" class="point-dot-shape" />
                      <text
                        v-if="point.label && !letteredPoints.has(id)"
                        :x="point.at[0] + 8 * unitPerPixel"
                        :y="-point.at[1] + pointLabelOffset(index) * unitPerPixel"
                        :style="{ fontSize: `${12 * unitPerPixel}px` }"
                        transform="scale(1 -1)"
                        class="point-label"
                      >{{ point.label }}</text>
                    </g>
                    <circle v-if="planarStart && !planarStart.id" class="draft-vertex"
                      :cx="planarStart.at[0]" :cy="planarStart.at[1]" :r="3 * unitPerPixel" />
                    <line
                      v-if="editor.tool==='segment' && planarStart"
                      :x1="planarStart.at[0]"
                      :y1="planarStart.at[1]"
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
                    <line v-else-if="directionPreview && editor.tool !== 'parallel-line' && editor.tool !== 'perpendicular-line'" class="segment-preview" :style="previewPaint"
                      :x1="directionPreview.origin[0]" :y1="directionPreview.origin[1]"
                      :x2="directionPreview.end[0]" :y2="directionPreview.end[1]" />
                    <circle
                      v-if="editor.tool === 'circle' && planarStart"
                      :cx="planarStart.at[0]"
                      :cy="planarStart.at[1]"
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
                  <template v-if="editor.tool === 'measure' && measureStart && measureTarget">
                    <ProtractorOverlay v-if="protractor" :center="measureStart" :target="measureTarget" :scale="unitPerPixel" :radius="Math.max(.1,Number(protractorRadius)||25)" :baseline="Number(measureBaseline)||0" />
                    <RulerOverlay v-else :from="measureStart" :to="measureTarget" :scale="unitPerPixel" />
                  </template>
                </g>
                <g transform="scale(1 -1)">
                  <template v-for="grip in visibleCurveGrips" :key="grip.id">
                  <line v-if="grip.anchor" class="spline-guide" :x1="grip.anchor[0]" :y1="grip.anchor[1]" :x2="grip.at[0]" :y2="grip.at[1]" />
                  <g class="curve-grip" :class="{ 'spline-grip': grip.anchor }" role="button" tabindex="0"
                    :data-curve-grip="grip.id" :aria-label="grip.label" :transform="`translate(${grip.at[0]} ${grip.at[1]})`"
                    @pointerdown.stop.prevent="startShape($event,grip)" @keydown="nudgeShape($event,grip)">
                    <title>{{ grip.label }} · Arrastra o usa las flechas</title>
                    <circle class="curve-grip-hit" :r="12*unitPerPixel" />
                    <circle class="curve-grip-dot" :r="4*unitPerPixel" />
                  </g>
                  </template>
                  <line v-if="angleCarrier" class="angle-carrier" :class="{ 'angle-carrier-fixed': angleReference }" aria-hidden="true"
                    :x1="angleCarrier[0][0]" :y1="angleCarrier[0][1]" :x2="angleCarrier[1][0]" :y2="angleCarrier[1][1]" />
                  <g v-if="polarDraft" class="polar-preview" aria-hidden="true">
                    <line class="polar-baseline" :x1="polarDraft.origin[0]" :y1="polarDraft.origin[1]"
                      :x2="polarDraft.baseline[0]" :y2="polarDraft.baseline[1]" />
                    <path class="polar-zero-arrow" d="M-6 -4L0 0 -6 4"
                      :transform="`translate(${polarDraft.baseline.join(' ')}) rotate(${polarDraft.bearingDegrees}) scale(${unitPerPixel})`" />
                    <text class="polar-zero-label" x="6" y="-6"
                      :transform="`translate(${polarDraft.baseline.join(' ')}) scale(${unitPerPixel} ${-unitPerPixel})`">0°</text>
                    <path v-if="polarDraft.arc" class="polar-angle-arc" :d="polarDraft.arc" />
                    <circle class="draft-vertex" :cx="polarDraft.origin[0]" :cy="polarDraft.origin[1]" :r="2.5*unitPerPixel" />
                    <text v-if="polarDraft.arc" class="polar-angle-label" y="4" text-anchor="middle"
                      :transform="`translate(${polarDraft.label.join(' ')}) scale(${unitPerPixel} ${-unitPerPixel})`">{{ formatHelper.format(polarDraft.angle) }}°</text>
                    <line class="segment-preview polar-ghost" :style="{ ...previewPaint, strokeDasharray: '6 4' }"
                      :x1="polarDraft.origin[0]" :y1="polarDraft.origin[1]" :x2="polarDraft.end[0]" :y2="polarDraft.end[1]" />
                  </g>
                  <g class="smart-guide-overlay" aria-hidden="true">
                    <g v-for="(at, index) in trackingAnchors" :key="`anchor-${index}`" class="tracking-anchor"
                      :transform="`translate(${at.join(' ')}) scale(${unitPerPixel})`">
                      <path d="M-5 0H5 M0 -5V5" />
                    </g>
                    <g v-for="(guide, index) in activeGuides" :key="index" :data-guide-kind="guide.kind">
                      <line :x1="guide.from[0]" :y1="guide.from[1]" :x2="guide.to[0]" :y2="guide.to[1]" />
                      <text v-if="guide.mm !== undefined"
                        :transform="`translate(${(guide.from[0]+guide.to[0])/2} ${(guide.from[1]+guide.to[1])/2}) scale(${unitPerPixel} ${-unitPerPixel})`"
                        x="5" y="-5">{{ guideLength(guide.mm) }}{{ guide.angle === undefined ? '' : ` · ${guide.angle}°` }}</text>
                    </g>
                    <text v-if="guideMeasurement" class="guide-measure"
                      :transform="`translate(${pointer.join(' ')}) scale(${unitPerPixel} ${-unitPerPixel})`"
                      x="10" y="-12">{{ guideMeasurement }}</text>
                  </g>
                  <ObjectSnapMarker v-if="objectReferences==='on'&&activeSnap" :target="activeSnap" :scale="unitPerPixel" />
                </g>
                <g class="canvas-center-mark" :transform="`translate(${center[0]} ${-center[1]})`">
                  <circle r="0.8" />
                </g>
                <path v-if="keyboardCursor" class="canvas-keyboard-cursor" aria-hidden="true"
                  :transform="`translate(${keyboardCursor[0]} ${-keyboardCursor[1]}) scale(${unitPerPixel})`"
                  d="M-8 0H8 M0 -8V8" />
              </svg>
              <form v-if="polarOrigin" class="polar-input" aria-label="Entrada dinámica del segmento" :style="polarHudPosition"
                @submit.prevent="confirmPolar"
                @focusin="polarHudAnchor ??= polarPointer"
                @focusout="!($event.currentTarget as HTMLElement).contains($event.relatedTarget as Node|null) && (polarHudAnchor=null)">
                <label><span class="sr-only">Longitud del segmento en milímetros</span>
                  <input ref="polarLengthField" :value="polarLength||polarDraft?.length.toFixed(1)" type="number" min="0" step="any"
                    @focus="($event.target as HTMLInputElement).select()" @input="polarLength=($event.target as HTMLInputElement).value" />
                  mm
                </label>
                <label><span class="sr-only">Ángulo del segmento en grados</span>
                  <input :value="polarAngle||(polarDraft?Number(polarDraft.angle.toFixed(1)):undefined)" type="number" step="any"
                    @focus="($event.target as HTMLInputElement).select()" @input="polarAngle=($event.target as HTMLInputElement).value" />
                  °
                </label>
                <button type="submit" class="sr-only">Confirmar segmento</button>
              </form>
              <output v-if="hud" class="measurement-hud">{{ hud }}</output>
              <span id="canvas-keyboard-help" class="sr-only">
                Usa las flechas para mover el cursor un milímetro y Mayús con las flechas para moverlo diez. Pulsa Intro para dibujar.
              </span>

              <DrawingToolbox :active="editor.tool" :spatial="dihedral" @choose="chooseTool" />
              <form v-if="labelDraft && editor.tool==='label'" class="canvas-label-editor coordinate-form"
                :style="{left:`${Math.min(72,Math.max(3,(labelDraft[0]-visibleBounds.minX)/(visibleBounds.maxX-visibleBounds.minX)*100))}%`,
                  top:`${Math.min(90,Math.max(3,(visibleBounds.maxY-labelDraft[1])/(visibleBounds.maxY-visibleBounds.minY)*100))}%`}"
                @submit.prevent="submitInlineLabel" @keydown.esc.stop="labelDraft=null">
                <input ref="labelField" v-model="labelText" aria-label="Escribir etiqueta en el lienzo" maxlength="120" required />
                <button type="submit" class="studio-button">Colocar</button>
              </form>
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
                <button type="button" title="Ajustar dibujo" aria-label="Ajustar dibujo" @click="fitDrawing()">
                  <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 6V2h4m6 0h4v4m0 6v4h-4m-6 0H2v-4M5 5h8v8H5z" /></svg>
                </button>
                <button type="button" title="Ajustar elemento" aria-label="Ajustar elemento" :disabled="!editor.selectedId" @click="fitDrawing(true)">
                  <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 6V2h4m6 0h4v4m0 6v4h-4m-6 0H2v-4M9 5l4 4-4 4-4-4Z" /></svg>
                </button>
                <CanvasFullscreen :surface="drawingSurface" label="Pantalla completa del dibujo" />
              </div>
              <div class="canvas-coordinate">
                <span>{{ displayLength(pointer[0], units).toFixed(1) }}</span>
                <span class="coordinate-separator">,</span>
                <span>{{ displayLength(pointer[1], units).toFixed(1) }}</span>
                <span class="coordinate-unit">{{ units }}</span>
              </div>
              <DrawingNavigation :project="editor.project" :current="visibleBounds" :cursor="rawPointer"
                :map="minimap" :lens="magnifier" :profile="showProfile" @center="center = $event" />
            </div>
            <section class="canvas-modifiers" aria-label="Modificadores del dibujo">
              <LineStyleControls v-if="showLinePaint" :fill-tool="editor.tool==='fill'" :style="activeLinePaint.style" :role="activeLinePaint.role === 'data' ? 'solution' : activeLinePaint.role"
                :target="styleSelection ? 'Trazo seleccionado' : 'Nuevos trazos'" :fillable="styleSelection ? fillable(styleSelection.entity) : ['circle','isocircle','closed-curve','polygon','polyline'].includes(editor.tool) || (editor.tool==='conic' && conic.kind==='ellipse')"
                @apply="applyLinePaint" />
              <LabelModeSelector v-if="usesLabelMode" v-model="labelMode" />
              <SegmentProperties v-if="segmentTool||['parallel-segment','perpendicular-segment'].includes(editor.tool)"
                :marks="segmentMarks" :locked="false" @apply="(end,mark)=>{
                  if(end!=='to') segmentMarks.from=mark
                  if(end!=='from') segmentMarks.to=mark
                }" />
              <div v-if="editor.tool==='measure'" class="coordinate-form" aria-label="Ajustes de medición">
                <label v-if="protractor">Radio del transportador (mm) <input v-model.number="protractorRadius" type="number" min=".1" step="any" @change="setMeasurement" /></label>
                <label v-else>Longitud de la regla (mm) <input v-model.number="measureLength" type="number" min=".1" step="any" @change="setMeasurement" /></label>
                <label v-if="protractor">Dirección del cero (°) <input v-model.number="measureBaseline" type="number" step="any" @change="setMeasurement" /></label>
                <label>Ángulo (°) <input v-model.number="measureAngle" type="number" step="any" @change="setMeasurement" /></label>
                <ModifierAction icon="mark" label="Marcar extremo" :disabled="!measureStart" @click="markMeasurement" />
                <ModifierAction icon="reset" label="Nueva medición" :disabled="!measureStart" @click="measureStart=null; measureEnd=null" />
              </div>
              <div v-if="['segment','parallel-segment','perpendicular-segment','line','ray','erase','fill'].includes(editor.tool)"
                class="coordinate-form" aria-label="Configuración de la herramienta">
                <label v-if="segmentTool||['parallel-segment','perpendicular-segment'].includes(editor.tool)">Longitud fija (mm, 0 libre)
                  <input v-model.number="fixedLength" type="number" min="0" step="any" />
                </label>
                <template v-if="['segment','line','ray'].includes(editor.tool)">
                  <label><input v-model="lockBearing" type="checkbox" /> Dirección fija</label>
                  <label v-if="lockBearing">Ángulo (°) <input v-model.number="bearingDegrees" type="number" step="any" /></label>
                </template>
                <label v-if="editor.tool==='erase'"><input v-model="eraseWithDependencies" type="checkbox" /> Borrar construcciones dependientes</label>
                <label v-if="editor.tool==='fill'"><input v-model="removeFill" type="checkbox" /> Quitar relleno</label>
                <template v-if="editor.tool==='fill'&&!removeFill">
                  <label>Relleno <select v-model="fillMode"><option value="solid">Sólido</option><option value="hatch">Líneas paralelas</option></select></label>
                  <template v-if="fillMode==='hatch'">
                    <label>Ángulo (°) <input v-model.number="hatchAngle" type="number" step="any" /></label>
                    <label>Separación (mm) <input v-model.number="hatchSpacing" type="number" min=".5" max="100" step=".1" /></label>
                  </template>
                </template>
              </div>
              <div v-if="editor.tool==='circle'||editor.tool==='arc'" class="coordinate-form" aria-label="Modificadores de la herramienta">
                <label title="Vacío o cero mide con el cursor. Un valor se aplica al siguiente trazado.">Radio exacto (mm) <input v-model.number="radiusOverride" :disabled="compassOpening > 0 || !!arcStartReference" type="number" min="0" step="any" placeholder="Con el cursor" /></label>
                <button v-if="compassOpening > 0" type="button" class="studio-button" @click="compassOpening=0">Liberar abertura de {{ guideLength(compassOpening) }}</button>
                <button v-else type="button" class="studio-button" :disabled="!availableCompassOpening"
                  @click="compassOpening=availableCompassOpening; radiusOverride=0">Fijar abertura del compás</button>
                <label v-if="editor.tool==='circle'&&isometricGrid"><input v-model="isoCircle" type="checkbox" /> Elipse isométrica</label>
                <template v-if="editor.tool==='arc'">
                  <label>Amplitud (°, 0 por puntos) <input v-model.number="arcDegrees" type="number" min="0" max="359.999" step="any" /></label>
                  <label>Sentido <select v-model="arcSense"><option value="auto">Automático por el cursor</option><option value="ccw">Antihorario</option><option value="cw">Horario</option></select></label>
                  <label v-if="arcDegrees">Desde la referencia <select v-model="arcDirection"><option value="before">Antes</option><option value="after">Después</option><option value="both">Ambos lados</option></select></label>
                  <output v-if="arcDraft[0]">Centro {{ arcDraft[0].at.map(value=>formatHelper.format(value)).join(', ') }}
                    <template v-if="arcRadiusPreview"> · Radio {{ formatHelper.format(arcRadiusPreview) }} mm</template>
                    <template v-if="arcStartReference"> · Inicio {{ arcStartReference.at.map(value=>formatHelper.format(value)).join(', ') }}</template>
                    <template v-if="pendingArc">
                      · Radio {{ formatHelper.format(pendingArc.curve.radius) }} mm
                      · Final {{ pendingArc.curve.end.map(value=>formatHelper.format(value)).join(', ') }}
                      · {{ formatHelper.format(Math.abs(pendingArc.curve.sweep)*180/Math.PI) }}°
                    </template>
                  </output>
                </template>
              </div>
              <div v-if="editor.tool==='isocircle' || (editor.tool==='circle'&&isometricGrid&&isoCircle)" class="coordinate-form" aria-label="Proyección del isocírculo">
                <label>Plano isométrico <select v-model="isoPlane"><option value="xy">XY · Planta</option><option value="xz">XZ · Alzado</option><option value="yz">YZ · Perfil</option></select></label>
                <label><input v-model="isoReduced" type="checkbox" /> Aplicar reducción isométrica</label>
                <label v-if="editor.tool==='isocircle'"><input v-model="isoReplace" type="checkbox" /> Reemplazar circunferencia</label>
              </div>
              <form v-if="editor.tool==='polyline'" class="coordinate-form" aria-label="Trazado de polilínea"
                @submit.prevent="polyActive && polyDraft.addPoint(polyDraft.cursor.value ?? polyShape.vertices.at(-1)!)">
                <label>Tramo <select v-model="polyMode" @change="polyMiddle=null"><option value="line">Línea</option><option value="tangent">Arco tangente</option><option value="three-point">Arco de 3 puntos</option></select></label>
                <label>Mayús <select v-model="polyLock"><option value="ortho">Ortogonal (90°)</option><option value="polar">Polar (45°)</option><option value="relative">Paralelo o perpendicular al tramo anterior</option></select></label>
                <label>Distancia entre vértices (mm) <input v-model.number="polyLength" type="number" min=".001" step="any" :disabled="!polyActive" /></label>
                <label>Ángulo relativo (°) <input v-model.number="polyDegrees" type="number" step="any" :disabled="!polyActive" /></label>
                <ModifierAction submit icon="apply" label="Confirmar tramo" :disabled="!polyActive || (polyLength===''&&polyDegrees==='')" />
                <ModifierAction icon="reset" label="Deshacer último vértice" :disabled="!polyActive" @click="polyDraft.undo()" />
                <button class="studio-button" type="button" :disabled="polyShape.vertices.length<2" @click="polyDraft.finish(false)">Terminar abierta</button>
                <button class="studio-button" type="button" :disabled="polyShape.vertices.length<3" @click="polyDraft.finish(true)">Cerrar polilínea</button>
              </form>
              <PolylineProperties v-if="editor.tool==='select'&&selectedEntity?.type==='polyline'&&editor.selectedId&&editor.canDeleteEntity(editor.selectedId)"
                :key="editor.selectedId" :id="editor.selectedId" :entity="selectedEntity" v-model:grip="activeGrip" />
              <div v-if="editor.tool==='select'&&editor.selectedId&&(selectedEntity?.type==='segment'||selectedEntity?.type==='arc')&&editor.canDeleteEntity(editor.selectedId)" class="coordinate-form">
                <button class="studio-button" type="button" @click="joinSelectedPolyline">Unir como polilínea</button>
                <p v-if="toolMessage" role="status">{{ toolMessage }}</p>
              </div>
              <div v-if="editor.tool==='select'&&editableSpline" class="coordinate-form" aria-label="Propiedades NURBS">
                <template v-if="editableSpline.weights">
                  <span>NURBS cúbica · nudos por longitud de cuerda</span>
                  <label>Vértice <select v-model.number="nurbsVertex"><option v-for="(_,i) in editableSpline.vertices" :key="i" :value="i">{{ i+1 }}</option></select></label>
                  <label>Peso <input type="number" min=".05" max="20" step="any" :value="editableSpline.weights[nurbsVertex] ?? 1" @change="updateNurbs" /></label>
                  <button class="studio-button" type="button" @click="updateNurbs()">Restablecer tangente</button>
                </template>
                <button v-else class="studio-button" type="button" @click="updateNurbs()">Convertir a NURBS</button>
              </div>
              <ObjectModifiers v-if="editor.tool==='select'||editor.tool==='move'" @erase="eraseDrawingEntity" @move="editor.setTool('move')" />
              <div v-if="editor.tool==='polygon'" class="coordinate-form" aria-label="Modificadores del polígono">
                <label>Tipo
                  <select v-model="polygonMode">
                    <option value="regular">Regular</option>
                    <option value="rectangle">Rectángulo</option>
                    <option value="free">Libre</option>
                  </select>
                </label>
                <label v-if="polygonMode==='regular'">Lados
                  <input v-model.number="polygonSides" type="number" min="3" :max="polygonSideLimit" step="1" />
                </label>
                <label v-if="polygonMode==='rectangle'">Giro (°)
                  <input v-model.number="rectangleRotation" type="number" step="any" />
                </label>
                <button v-if="polygonMode==='free'" class="studio-button" type="button" :disabled="polygonDraft.length<3" @click="finishPolygon()">Cerrar polígono</button>
                <ModifierAction v-if="polygonDraft.length" icon="reset" label="Reiniciar polígono" @click="polygonDraft=[]; toolMessage=''" />
              </div>
              <form v-if="editor.tool==='move'" class="coordinate-form" aria-label="Modificadores de movimiento" @submit.prevent="transformSelection">
                <label>Operación <select v-model="moveRotate"><option :value="false">Desplazar</option><option :value="true">Rotar</option></select></label>
                <label>Eje <select v-model="moveAxis"><option v-for="axis in moveAxes" :key="axis" :value="axis">{{ axis==='free' ? 'Libre al arrastrar' : axis.toUpperCase() }}</option></select></label>
                <label>{{ moveRotate ? 'Giro desde el origen (°)' : 'Distancia (mm)' }}
                  <input v-model.number="moveValue" type="number" step="any" required />
                </label>
                <ModifierAction submit icon="apply" label="Aplicar movimiento" :disabled="moveAxis==='free'||!editor.selectedId||(!dihedral&&(moveRotate?moveAxis!=='z':moveAxis==='z'))" />
              </form>
              <form v-if="editor.tool === 'conic'" class="coordinate-form conic-controls" aria-label="Parámetros de la cónica" @submit.prevent="submitConic()">
                <label>Tipo <select v-model="conic.kind"><option value="ellipse">Elipse</option><option value="parabola">Parábola</option><option value="hyperbola">Hipérbola</option></select></label>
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
                <ModifierAction submit icon="apply" label="Dibujar cónica" />
              </form>
              <div v-if="editor.tool === 'label'" class="coordinate-form">
                <label>Etiqueta <input v-model="labelText" aria-label="Texto de la etiqueta" type="text" maxlength="120" /></label>
              </div>
              <form v-if="dihedral && editor.tool === 'd-point'" class="coordinate-form" @submit.prevent="submitCoordinates()">
                <label>X <input v-model.number="numeric[0]" type="number" step="any" required :disabled="selectedSpatial?.role === 'data'" /></label>
                <label>Alejamiento <input v-model.number="numeric[1]" type="number" step="any" required :disabled="selectedSpatial?.role === 'data'" /></label>
                <label>Cota <input v-model.number="numeric[2]" type="number" step="any" required :disabled="selectedSpatial?.role === 'data'" /></label>
                <button v-if="selectedSpatial?.role !== 'data'" type="submit">{{ selectedSpatial ? 'Actualizar punto' : 'Crear punto' }}</button>
              </form>
              <form v-if="!dihedral && editor.tool === 'point'" class="coordinate-form" @submit.prevent="submitPlanarCoordinates">
                <label>X (mm) <input v-model.number="coordinates2d[0]" type="number" step="any" required /></label>
                <label>Y (mm) <input v-model.number="coordinates2d[1]" type="number" step="any" required /></label>
                <button type="submit">{{ selectedPointCanMove ? 'Actualizar coordenadas' : 'Crear punto por coordenadas' }}</button>
              </form>
              <button v-if="editor.tool === 'closed-curve'" class="studio-button" type="button" :disabled="!enclosesArea(closedDraft)" @click="finishClosedCurve">Cerrar curva</button>
              <button v-else-if="(editor.tool === 'parallel-segment' || editor.tool === 'perpendicular-segment') && directionOrigin"
                class="studio-button" type="button" :disabled="!directionPreview || Math.abs(directionPreview.length) < unitPerPixel" @click="finishDirectedStroke(editor.tool)">Terminar segmento</button>
            </section>
            <div class="canvas-footer">
              <div class="tool-instruction">
                <span class="instruction-indicator"></span>
                <span v-if="editor.tool === 'erase'">{{ toolMessage || 'Haz clic sobre el elemento que quieras borrar.' }}</span>
                <span v-else-if="editor.tool === 'move'">{{ toolMessage || 'Arrastra un elemento o un punto editable.' }}</span>
                <span v-else-if="editor.tool === 'label'">{{ toolMessage || 'Escribe la etiqueta y haz clic donde quieras colocarla.' }}</span>
                <span v-else-if="editor.tool==='isocircle'">{{ toolMessage || 'Selecciona el contorno de una circunferencia para proyectarla.' }}</span>
                <span v-else-if="editor.tool==='polyline'">{{ toolMessage || (!polyActive ? 'Marca el primer vértice.' : polyMode==='three-point'&&!polyMiddle ? 'Marca un punto intermedio del arco.' : 'Marca el siguiente vértice. Intro termina y Mayús + Intro cierra.') }}</span>
                <span v-else-if="editor.tool==='polygon'">{{ toolMessage || (polygonMode==='free'
                  ? 'Marca los vértices en orden. Pulsa Intro o vuelve al primero para cerrar.'
                  : polygonMode==='regular' ? (polygonDraft.length ? 'Mueve el cursor para ajustar el radio y haz clic para fijar un vértice.' : 'Haz clic para marcar el centro.')
                  : (polygonDraft.length ? 'Ajusta el tamaño con el cursor y haz clic para fijar la esquina opuesta.' : 'Haz clic para marcar una esquina.')) }}</span>
                <span v-else-if="editor.tool === 'closed-curve'">{{ toolMessage || 'Marca tres puntos o más. Pulsa Intro o vuelve al primero para cerrar.' }}</span>
                <span v-else-if="editor.tool === 'fill'">{{ toolMessage || 'Selecciona el color y haz clic dentro de una figura cerrada.' }}</span>
                <span v-else-if="isDirectionMode(editor.tool)">
                  {{ toolMessage || (!directionReference ? 'Selecciona la recta, semirrecta o segmento de referencia.' : (editor.tool === 'parallel-line' || editor.tool === 'perpendicular-line')
                    ? 'Marca el punto por el que debe pasar la recta.' : !directionOrigin ? 'Marca el punto de inicio.' : 'Marca el extremo con un clic o pulsa Intro para terminar.') }}
                </span>
                <span v-else-if="editor.tool === 'measure'">{{ !measureStart ? 'Marca el inicio de la medición.' : measureEnd ? 'Haz clic para empezar otra medición.' : 'Marca el final de la medición.' }}</span>
                <span v-else-if="editor.tool === 'd-point'">
                  {{ firstProjection ? 'Marca la planta en la misma línea de referencia.' : 'Marca el alzado. Después podrás fijar la planta.' }}
                </span>
                <span v-else-if="editor.tool === 'd-plane'" role="status">{{ planeStatus || `Selecciona tres puntos no alineados · ${planePoints.length}/3` }}</span>
                <span v-else-if="editor.tool === 'conic'">{{ toolMessage || (sizingEllipse
                  ? 'Mueve el cursor para escalar ambos semiejes en la proporción indicada. Mantén Mayús para girar y haz clic para confirmar.'
                  : conic.kind==='ellipse' ? 'Haz clic para marcar el centro o dibuja con los valores exactos de abajo.'
                  : conicPlaced ? 'Mantén Mayús para girar o haz clic para confirmar.' : 'Marca el centro o vértice, o usa los parámetros de abajo.') }}</span>
                <span v-else-if="dihedral && editor.tool === 'select'">
                  {{ selectedSpatial ? (dihedralQuadrant(selectedSpatial.coords) ? `Cuadrante ${dihedralQuadrant(selectedSpatial.coords)}` : 'Punto en un plano de proyección') : 'Selecciona o arrastra una proyección.' }}
                </span>
                <span v-else-if="editor.tool === 'measurement-hud'">Pasa el cursor por una figura. Haz clic para fijar o liberar sus cotas.</span>
                <span v-else-if="editor.tool==='angle-segment'" role="status">{{ toolMessage || (polarOrigin
                  ? 'Mueve el ratón para ajustar la inclinación y haz clic para dibujar. Mayús ajusta a 15°. También puedes introducir medidas y confirmar con Intro.'
                  : angleReference ? 'Haz clic en el punto donde debe empezar el nuevo segmento.'
                    : 'Haz clic en el segmento o la recta que quieres usar como referencia.') }}</span>
                <span v-else-if="segmentTool">
                  {{ planarStart ? t('app.selectEnd') : t('app.selectStart') }}
                </span>
                <span v-else-if="editor.tool === 'midpoint'">
                  {{ planarStart ? t('app.midpointEnd') : t('app.midpointStart') }}
                </span>
                <span v-else-if="editor.tool === 'line'">
                  {{ planarStart ? t('app.lineEnd') : t('app.lineStart') }}
                </span>
                <span v-else-if="editor.tool === 'ray'">
                  {{ planarStart ? t('app.rayEnd') : t('app.rayStart') }}
                </span>
                <span v-else-if="editor.tool === 'circle'">
                  {{ planarStart ? t('app.circleEnd') : t('app.circleStart') }}
                </span>
                <span v-else-if="editor.tool === 'arc'">
                  {{ !arcDraft.length ? 'Marca el centro.' : arcDraft.length === 1 ? 'Mueve el cursor para abrir el compás. Haz clic para fijar el inicio.' : 'Gira el compás con el cursor. Haz clic para fijar el extremo.' }}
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
              <span class="canvas-unit">{{ t('app.zoom') }} · {{ Math.round(zoom * 100) }}%</span>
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

        <TechnicalTools ref="technicalPanel" :spatial="dihedral" v-model="labelMode" />
        <DrawingSheetSettings v-if="creating" :setup="editor.project.canvas" :visible-length="measureEnd ? helperMetrics?.length : undefined"
          @apply="editor.setCanvasOptions" @fit="fitDrawing(false,true)" />
        <ConstructionMacros v-if="creating" />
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
          <label v-if="activeExercise && activeExercise.solutions.length > 1">Método
            <select v-model="alternativeId" @change="chooseSolution">
              <option value="">{{ localize(player.activeSolution?.name ?? { es: 'Método principal' }) }}</option>
              <option v-for="item in activeExercise.solutions.filter(solution => solution.id !== player.activeSolution?.id)" :key="item.id" :value="item.id">
                {{ item.kind === 'common-error' ? 'Error común · ' : '' }}{{ localize(item.name) }}
              </option>
            </select>
          </label>
          <label><input v-model="frameEachStep" type="checkbox" /> {{ t('ui.fitStep') }}</label>
          <label><input v-model="followDrawing" type="checkbox" :disabled="activeSolution?.kind==='common-error'" /> {{ t('ui.follow') }}</label>
          <button type="button" class="studio-button" :aria-pressed="presentationMode" @click="presentationMode=!presentationMode">
            {{ t(presentationMode ? 'ui.endPresentation' : 'ui.presentation') }}
          </button>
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
        <CanvasOptions v-if="!practice" v-model:grid="solutionGrid" v-model:axes="solutionAxes" label="Lienzo de la solución">
          <button class="studio-button" type="button" @click="fitStep">Ajustar al paso</button>
          <label v-if="dihedral"><input v-model="showHidden" type="checkbox" /> Aristas ocultas</label>
        </CanvasOptions>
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
              :secondary-instrument="animation.secondaryInstrument"
              :animated-ids="animatedOutputIds"
              :progress="reducedMotion ? 1 : position.progress"
              :instruments="instruments && !reducedMotion"
              :profile="showProfile"
              :hidden="showHidden"
              :unfolded-plane="unfoldedPlane"
              :selected="selectedSolutionPoint"
              :part="solutionPart?.id === selectedSolutionPoint ? solutionPart : null"
              @select="selectSolutionPoint"
              :highlighted="currentStep?.highlight ?? []"
              :display="display"
              :label="`${exerciseTitle}, ${t('app.stepProgress', { current: completed, total: solutionSteps.length })}`"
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
              <span>{{ t('app.stepProgress', { current: completed, total: solutionSteps.length }) }}</span>
              <span>{{ Math.round((time / Math.max(marks[marks.length - 1], 1)) * 100) }}%</span>
            </div>
            <input
              class="player-progress"
              type="range"
              min="0"
              :max="marks[marks.length - 1]"
              step="any"
              :value="time"
              :aria-label="t('app.stepProgress', { current: completed, total: solutionSteps.length })"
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
            <p v-if="activeSolution.summary" class="step-explanation">{{ localize(activeSolution.summary) }}</p>
            <nav v-if="stepTerms(stepInstruction).length" class="step-glossary" aria-label="Términos del paso">
              <RouterLink v-for="term in stepTerms(stepInstruction)" :key="term.id" :to="`/glosario/${term.id}`">{{ term.name }}</RouterLink>
            </nav>
            <p v-if="completed > 0 && stepExplanation" class="step-explanation">
              {{ stepExplanation }}
            </p>
            <div class="hint-area">
              <p v-if="currentHint" class="hint-text">
                <span class="hint-mark">?</span>{{ localize(currentHint) }}
              </p>
              <button
                v-if="hintIndex < currentHints.length - 1"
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
        <form v-if="selectedSpatial" class="coordinate-form" @submit.prevent="placeProjectionLabel()">
          <label>Rótulo de la vista <select v-model="labelView"><option value="elevation">Alzado</option><option value="plan">Planta</option><option value="profile">Perfil</option></select></label>
          <label>Desplazamiento X <input v-model.number="labelOffset[0]" type="number" step="any" required /></label>
          <label>Desplazamiento Y <input v-model.number="labelOffset[1]" type="number" step="any" required /></label>
          <button type="submit" class="studio-button">Colocar rótulo</button>
          <button type="button" class="studio-button" @click="placeProjectionLabel(true)">Posición automática</button>
        </form>
        <LayerPanel v-model:open="layersOpen" :entities="editor.project.scene.entities" :selected-id="editor.selectedId" :spatial="dihedral"
          @select="(id) => { editor.setTool('select'); editor.setSelection(id) }" @change="editor.updatePresentation"
          @duplicate="editor.setSelection(editor.duplicateSelected() ?? editor.selectedId)" @reorder="editor.reorderSelected"
          @group="editor.groupEntities" @visibility="editor.setLayerVisibility" />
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
        <button type="button" class="studio-button" @click="showSpatial = false; viewerDraft = null">Cerrar visor</button>
      </header>
      <div v-if="viewerSource === 'drawing'" class="catalog-actions">
        <button type="button" class="studio-button" :aria-pressed="!!technicalPanel?.captureLabel"
          @click="technicalPanel?.captureFromViewer()">Tomar referencias del visor</button>
        <button v-if="technicalPanel?.selection" type="button" class="studio-button"
          @click="technicalPanel?.editFromViewer()">Editar construcción seleccionada</button>
        <span v-if="technicalPanel?.captureLabel" role="status">Selecciona {{ technicalPanel.captureLabel }} en el visor.</span>
      </div>
      <div class="coordinate-form">
        <button type="button" class="studio-button" @click="animateHorizontalPlane">Abatir PH sobre PV</button>
        <label v-if="showFoldControls">Giro sobre LT <input v-model.number="unfoldedPlane" type="range" min="0" max="1" step=".01" @pointerdown="stopFold" /></label>
      </div>
      <form v-if="viewerSource === 'drawing'" class="coordinate-form" @submit.prevent="submitCoordinates(true)">
        <label>X espacial <input v-model.number="numeric[0]" type="number" step="any" required /></label>
        <label>Alejamiento espacial <input v-model.number="numeric[1]" type="number" step="any" required /></label>
        <label>Cota espacial <input v-model.number="numeric[2]" type="number" step="any" required /></label>
        <button type="submit" class="studio-button">Crear punto en el visor</button>
        <button v-if="editor.selectedId && editor.canDeleteEntity(editor.selectedId)" type="button" class="studio-button"
          @click="eraseDrawingEntity(editor.selectedId)">Borrar selección</button>
      </form>
      <DihedralViewer :entities="viewerEntities" :selected="viewerSelection" :editable="viewerSource === 'drawing'"
        :hidden="showHidden" :fold="foldProgress" :unfolded-plane="unfoldedPlane" :part="viewerSource === 'drawing' ? drawingPart : solutionPart"
        @select="selectViewerPoint" @move="editor.moveDihedralPoint" @preview="viewerDraft = $event" />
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
