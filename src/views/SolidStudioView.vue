<script setup lang="ts">
import { usePreference } from '../preferences'
import { drawingStorage } from '../domain/technical-storage'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PieceToolbox from '../components/PieceToolbox.vue'
import SolidProjection from '../components/SolidProjection.vue'
import CanvasFullscreen from '../components/CanvasFullscreen.vue'
import PrintableExerciseSheet from '../components/PrintableExerciseSheet.vue'
import { solidExercises } from '../content/solid-exercises'
import { colorValues, emptyPiece, extrudedCells, extrudeProfile, inGrid, isGridCube, matchesPlacement, modelingTools, moveSolid, planarProfiles, preferredPathPlane, profileCenter, readPiece, samePlacements, solids, sweptCells, traces, validScale, type BlockFace, type ExtrusionProfile, type PieceSelection, type Piece, type SolidKind, type Tool, type TraceKind } from '../domain/piece-workbench'
import {
  axes, axisIndices, cellKey, displaced, kept, sameSolid, size, solidSurface, block,
  type Axis, type Cell, type OrthoView, type Section,
} from '../domain/solid'

const route = useRoute()
const router = useRouter()
const exercise = computed(() => solidExercises.find(({ id }) => id === route.params.id))
const storage = computed(() => `geodietrix-studio:solid:${exercise.value?.id ?? 'draft'}`)
const piece=ref<Piece>(emptyPiece())
const drawing=computed(()=>[...piece.value.blocks,...piece.value.shapes.filter(isGridCube).map(shape=>shape.cell)])
const cubeColors=computed(()=>new Map(source.value==='drawing'?piece.value.shapes.filter(isGridCube).map(shape=>[cellKey(shape.cell),shape.color]):[]))
const undoStack = ref<Piece[]>([])
const redoStack = ref<Piece[]>([])
const source = ref<'drawing' | 'reference' | 'solution'>('drawing')
const guideIndex = ref(0)
const guide = computed(() => source.value === 'solution' ? exercise.value?.guide?.[guideIndex.value] : undefined)
const remove = computed(() => tool.value === 'erase')
const overlay = ref(false)
const hidden = ref(false)
const cut = ref(false)
const axis = ref<Axis>(2)
const at = ref(2)
const keep = ref<Section['keep']>('low')
const section = computed<Section | null>(() => cut.value ? { axis: axis.value, at: at.value, keep: keep.value } : null)
const layers = ref({ front: 0, top: 0, left: 0 })
const planeAxis=ref<Axis>(2)
const planeLayer=computed({
  get:()=>[layers.value.left,layers.value.front,layers.value.top][planeAxis.value],
  set:(value:number)=>{ layers.value[(['left','front','top'] as const)[planeAxis.value]]=value },
})
const tool=ref<Tool>('cube')
const library=ref<'solids'|'traces'>('solids')
const color=ref<string>(colorValues[0])
const turn=ref(0)
const axial=computed(()=>['cylinder','cone','hex','tube'].includes(tool.value))
const reversible=computed(()=>['slab','pyramid','hemisphere','cone'].includes(tool.value))
const orientationAxis=ref<Axis>()
const inverted=ref(false)
function rotateTool(){
  if(axial.value){
    const active=orientationAxis.value??preview.value?.axis??planeAxis.value
    orientationAxis.value=axisIndices[(active+2)%3]
  }
  if(reversible.value)inverted.value=!inverted.value
  else if(!axial.value)turn.value=(turn.value+1)%4
}
const rotationLabel=computed(()=>{
  const direction=inverted.value?'invertida':'normal'
  if(axial.value)return 'Eje '+axes[orientationAxis.value??preview.value?.axis??planeAxis.value]+(reversible.value?' · '+direction:'')
  return reversible.value?direction:turn.value*90+'°'
})
watch([tool,planeAxis,storage],()=>{orientationAxis.value=undefined;inverted.value=false;turn.value=0},{flush:'sync'})
const preview=ref<{cell:Cell;axis:Axis}|null>(null)
function showPreview(cell:Cell|null, axis:Axis=planeAxis.value){
  preview.value=cell?{cell,axis}:null
  if(tool.value==='extrude'&&selectedFace.value&&cell){
    const distance=extrusionDistance(cell,selectedFace.value)
    if(distance)extrusion.value=distance
  }
}
const start=ref<Cell|null>(null)
const showGrid=ref(true)
const showPlane=ref(true)
const showAxes=ref(true)
const vertex=computed(()=>tool.value==='segment'||tool.value==='axis')
const limit=computed(()=>piece.value.dimensions[planeAxis.value]-Number(!vertex.value))
const gridDimensions=ref<Cell>([size,size,size])
const coordinates = ref<Cell>([0, 0, 0])
const status = ref('')
const surfaceElement = ref<HTMLElement | null>(null)
const layout=usePreference('pieces-layout','actual',(value):value is 'actual'|'isosync'=>value==='actual'||value==='isosync')
const selectedFace=ref<BlockFace|null>(null)
const profiles=computed(()=>tool.value==='extrude'?planarProfiles(piece.value.traces):[])
const activeProfile=ref<ExtrusionProfile|null>(null)
const profilePreview=computed(()=>activeProfile.value?extrudeProfile(activeProfile.value,extrusion.value,piece.value.dimensions,'preview'):null)
const selectionView=ref<OrthoView|'iso'>('iso')
const transformCanvas=computed(()=>surfaceElement.value?.querySelector(`.solid-projection.solid-${selectionView.value}`))
function pickProfile(profile:ExtrusionProfile) {
  activeProfile.value=profile
  selectedFace.value=null
  extrusion.value=1
  status.value=''
}

const extrusion=ref(1)
const wholeFace=ref(true)
const moveAxis=ref<Axis>()
const waypoints=ref<Cell[]>([])
const modeling=computed(()=>tool.value in modelingTools)
const selection=ref<PieceSelection|null>(null)
const transformScale=ref(1)
const transformRotation=ref<Cell>([0,0,0])
const transformAngle=ref(0)
const selectionLabel=computed(()=>{
  const item=selection.value
  if(item?.trace!==undefined){
    const trace=piece.value.traces[item.trace]
    return trace?traces[trace.kind]:''
  }
  if(!item?.cell)return ''
  const shape=piece.value.shapes.find(shape=>matchesPlacement(item,shape))
  return shape?.extrusion?'Sólido extruido':shape?solids[shape.kind]:'Cubo'
})
function selectGeometry(item:PieceSelection|null, view?:OrthoView|'iso') {
  if(view)selectionView.value=view
  selection.value=item
  const trace=item?.trace!==undefined?piece.value.traces[item.trace]:undefined
  const shape=item?.cell?piece.value.shapes.find(shape=>matchesPlacement(item,shape)):undefined
  transformScale.value=trace?.scale??shape?.scale??1
  transformRotation.value=shape?.rotation?[...shape.rotation]:[0,0,0]
  transformAngle.value=trace?.angle??0
}
function applyTransform(){
  const item=selection.value
  if(!item||!validScale(transformScale.value)||!Number.isFinite(transformAngle.value)||!transformRotation.value.every(Number.isFinite)){
    status.value='Introduce un factor de escala de 0,1 a 10 y ángulos válidos.'
    return
  }
  const scale=transformScale.value
  if(item.trace!==undefined){
    const index=item.trace
    const angle=transformAngle.value%360
    const trace=piece.value.traces[index]
    if(trace&&((trace.scale??1)!==scale||(trace.angle??0)!==angle)){
      commit({...piece.value,traces:piece.value.traces.map((trace,i)=>i===index?{...trace,scale,angle}:trace)})
    }
    return
  }
  const cell=item.cell
  const key=cellKey(cell)
  const shape=piece.value.shapes.find(shape=>matchesPlacement(item,shape))
  const rotation=transformRotation.value.map(n=>n%360) as Cell
  if((shape?.scale??1)===scale && (shape?.rotation??[0,0,0]).every((n,i)=>n===rotation[i]))return
  const base=shape??{cell,kind:'cube' as const,axis:2 as const,turn:0,color:colorValues[0]}
  commit({...piece.value,blocks:item.shapeId?piece.value.blocks:piece.value.blocks.filter(p=>cellKey(p)!==key),
    shapes:[...piece.value.shapes.filter(shape=>!matchesPlacement(item,shape)),{...base,scale,rotation}]})
}
function cancelModeling(){
  activeProfile.value=null
  selectedFace.value=null
  waypoints.value=[]
  selection.value=null
}
watch([storage,source,cut,tool],cancelModeling)
function pick(face:BlockFace) {
  if(tool.value==='select'){selectGeometry({cell:face.cell});return}
  if(tool.value!=='move'&&!extrudedCells(piece.value,face,-1,false)){
    status.value='Selecciona una cara exterior de un cubo.'
    return
  }
  const adjacent=displaced(face.cell,face.axis,face.dir)
  if(tool.value==='follow'&&!sweptCells(piece.value,face,[adjacent])){
    status.value='La cara apunta fuera de la malla o está obstruida. Elige otra.'
    return
  }
  selectedFace.value=face
  extrusion.value=1
  waypoints.value=tool.value==='follow'?[adjacent]:[]
  status.value=''
  if(tool.value==='follow')planeAxis.value=preferredPathPlane(face)
  if(tool.value==='move'||tool.value==='follow')planeLayer.value=face.cell[planeAxis.value]
}
function extrusionDistance(cell:Cell,face:BlockFace){
  return (cell[face.axis]-face.cell[face.axis])*face.dir
}
const operationCells=computed(()=>{
  const face=selectedFace.value
  if(!face)return []
  if(tool.value==='extrude')return extrudedCells(piece.value,face,extrusion.value,wholeFace.value)??[]
  const cursor=preview.value?.cell
  if(tool.value==='follow'){
    const path=waypoints.value
    return (cursor?sweptCells(piece.value,face,[...path,cursor]):null)??sweptCells(piece.value,face,path)??[]
  }
  if(tool.value==='move'&&cursor&&moveSolid(piece.value,face.cell,cursor,moveAxis.value,face.shapeId)){
    const axis=moveAxis.value
    return [axis===undefined?cursor:displaced(face.cell,axis,cursor[axis]-face.cell[axis])]
  }
  return []
})
function modifyVolume(cells:Cell[],removeCells=false){
  const affected=new Set(cells.map(cellKey))
  const {blocks,shapes}=piece.value
  const next=removeCells ? {...piece.value,blocks:blocks.filter(cell=>!affected.has(cellKey(cell))),
    shapes:shapes.filter(shape=>shape.extrusion||!affected.has(cellKey(shape.cell)))} : color.value===colorValues[0]
    ? {...piece.value,blocks:[...blocks,...cells]}
    : {...piece.value,shapes:[...shapes,...cells.map((cell):Piece['shapes'][number]=>({kind:'cube',cell,axis:2,turn:0,color:color.value}))]}
  commit(next)
  cancelModeling()
}
function applyExtrusion(){
  if(activeProfile.value){
    const solid=extrudeProfile(activeProfile.value,extrusion.value,piece.value.dimensions,globalThis.crypto?.randomUUID?.()??`extrusión-${Date.now()}-${Math.random()}`)
    if(!solid){status.value='Introduce una profundidad entre 0,01 y 12 módulos, positiva o negativa.';return}
    const consumed=new Set(activeProfile.value.traces)
    commit({...piece.value,shapes:[...piece.value.shapes,solid],traces:piece.value.traces.filter((_,i)=>!consumed.has(i))})
    cancelModeling()
    return
  }
  if(!selectedFace.value)return
  const cells=extrudedCells(piece.value,selectedFace.value,extrusion.value,wholeFace.value)
  if(cells)modifyVolume(cells,extrusion.value<0)
  else status.value='Ajusta la distancia. El recorrido debe quedar dentro de la malla y encontrar espacio libre al tirar o material al empujar.'
}
function setExtrusion(distance:number,confirm=false) {
  extrusion.value=Math.max(-12,Math.min(12,distance))
  if(confirm)applyExtrusion()
}
function finishFollow(){
  const face=selectedFace.value
  const cells=face&&sweptCells(piece.value,face,waypoints.value)
  if(cells?.length)modifyVolume(cells)
}
function modelAt(cell:Cell){
  const face=selectedFace.value
  if(!face)return
  if(tool.value==='extrude'){
    const distance=extrusionDistance(cell,face)
    if(distance){extrusion.value=distance;applyExtrusion()}
    return
  }
  if(tool.value==='follow'){
    const last=waypoints.value.at(-1)
    if(last&&cellKey(last)===cellKey(cell))return
    if(sweptCells(piece.value,face,[...waypoints.value,cell])){
      waypoints.value.push(cell)
      status.value=''
    }else status.value='Marca un tramo recto sobre un eje, libre de obstáculos. El primer tramo debe salir perpendicularmente de la cara.'
    return
  }
  const next=moveSolid(piece.value,face.cell,cell,moveAxis.value,face.shapeId)
  if(!next){status.value='Elige una celda libre dentro de la malla y distinta de la posición inicial.';return}
  commit(next)
  cancelModeling()
}

watch(storage, () => {
  piece.value=emptyPiece(exercise.value?.section ? exercise.value.model : [])
  try {
    const saved = readPiece(JSON.parse(drawingStorage.getItem(storage.value) ?? 'null'))
    if(saved && (!exercise.value || saved.dimensions.every(n => n === size))) piece.value=saved
  } catch { /* Start from the exercise when there is no usable draft. */ }
  source.value = 'drawing'
  guideIndex.value = 0
  undoStack.value = []
  redoStack.value = []
  cut.value = false
  axis.value = 2
  at.value = 2
  keep.value = 'low'
  layers.value = { front: 0, top: 0, left: 0 }
  planeAxis.value=2
  gridDimensions.value=[...piece.value.dimensions]
  tool.value='cube'
  library.value='solids'
  start.value=null
  overlay.value=false
  turn.value=0
  preview.value=null
  status.value = ''
}, { immediate: true })

const model = computed(() => source.value === 'drawing' ? drawing.value : guide.value?.cells ?? exercise.value?.model ?? [])
const modelSection = computed(() => source.value === 'solution' ? (guide.value ? guide.value.section : exercise.value?.section) ?? null :
  source.value === 'reference' ? null : section.value)
const referenceSurface=computed(()=>exercise.value && overlay.value && editable.value ? solidSurface(exercise.value.model,null):undefined)
const surface = computed(() => solidSurface(model.value, modelSection.value))
const visibleCells = computed(() => new Set(model.value.filter(cell => kept(cell, modelSection.value)).map(cellKey)))
const editable = computed(() => source.value === 'drawing' && !cut.value)
const displayedShapes=computed(()=>source.value==='drawing'?piece.value.shapes.filter(shape=>!isGridCube(shape)):
  guide.value ? guide.value.shapes??[] : exercise.value?.shapes??[])
const workshop=computed(()=>({
  dimensions:piece.value.dimensions,shapes:displayedShapes.value.filter(shape=>kept(shape.cell,modelSection.value)),
  traces:(source.value==='drawing'?piece.value.traces:[]).filter(trace=>kept(trace.start,modelSection.value)&&(!trace.end||kept(trace.end,modelSection.value))),
  axis:planeAxis.value,level:planeLayer.value,grid:showGrid.value,plane:showPlane.value,axes:showAxes.value,
  vertex:vertex.value,orbit:tool.value==='orbit',start:start.value,color:color.value,turn:turn.value,shapeAxis:orientationAxis.value,inverted:inverted.value,
  kind:Object.hasOwn(solids,tool.value)?tool.value as SolidKind:undefined,
}))

const projectionOptions=computed(()=>({
  surface:surface.value,cells:visibleCells.value,editable:editable.value,remove:remove.value,section:modelSection.value,
  workshop:workshop.value,reference:referenceSurface.value,referenceShapes:exercise.value?.shapes,
  cubeColors:cubeColors.value,stackFaces:!!exercise.value&&(tool.value==='cube'||remove.value)&&planeAxis.value===2&&planeLayer.value===0,
  pickMode:editable.value&&modeling.value&&!selectedFace.value&&!activeProfile.value?(tool.value==='select'?'select':tool.value==='move'?'solid':'cube') as 'select'|'solid'|'cube':undefined,
  selection:editable.value?selection.value:null,
  profiles:editable.value?profiles.value:[], activeProfile:editable.value?activeProfile.value:null,
  profilePreview:editable.value?profilePreview.value:null,
  extrusionAnchor:activeProfile.value?{point:profileCenter(activeProfile.value),axis:activeProfile.value.axis,dir:1}:null,

  selectedFace:editable.value?selectedFace.value:null,operationCells:editable.value?operationCells.value:[],
  operationRemoves:tool.value==='extrude'&&extrusion.value<0,directExtrusion:tool.value==='extrude'&&!!(selectedFace.value||activeProfile.value),
  preview:editable.value?preview.value:null,
}))

function save(next: Piece) {
  piece.value = next
  gridDimensions.value=[...next.dimensions]
  status.value = ''
  try { drawingStorage.setItem(storage.value, JSON.stringify((!next.shapes.length&&!next.traces.length&&next.dimensions.every(n=>n===size))?next.blocks:next)) }
  catch { status.value = 'El navegador no ha podido guardar el dibujo.' }
}
function commit(next: Piece) {
  undoStack.value.push(piece.value)
  redoStack.value = []
  save(next)
}
function edit(cell: Cell, originAxis=planeAxis.value) {
  if (!editable.value || tool.value==='orbit' || !inGrid(cell,piece.value.dimensions,vertex.value)) return
  if(modeling.value){modelAt(cell);return}
  const {blocks,shapes,traces:strokes}=piece.value
  if(Object.hasOwn(traces,tool.value)&&strokes.length>=1000){status.value='La pieza admite hasta 1.000 trazos.';return}
  const key = cellKey(cell)
  const same=(point:Cell)=>cellKey(point)===key
  if(remove.value||tool.value==='erase'){
    const next={...piece.value,blocks:blocks.filter(p=>!same(p)),shapes:shapes.filter(p=>p.extrusion||!same(p.cell)),
      traces:strokes.filter(trace=>!same(trace.start)&&!(trace.end&&same(trace.end)))}
    if(next.blocks.length!==blocks.length||next.shapes.length!==shapes.length||next.traces.length!==strokes.length)commit(next)
    return
  }
  if(Object.hasOwn(traces,tool.value)){
    const kind=tool.value as TraceKind
    if(vertex.value){
      if(!start.value||originAxis!==planeAxis.value||start.value[originAxis]!==cell[originAxis]){
        planeAxis.value=originAxis
        planeLayer.value=cell[originAxis]
        start.value=cell
        return
      }
      if(same(start.value))return
      commit({...piece.value,traces:[...strokes,{kind,start:start.value,end:cell,axis:originAxis,turn:turn.value,color:color.value}]})
      start.value=null
    }else{
      commit({...piece.value,traces:[...strokes,{kind,start:cell,axis:originAxis,turn:turn.value,color:color.value}]})
    }
    return
  }
  const remaining=shapes.filter(shape=>shape.extrusion||!same(shape.cell))
  if(tool.value==='cube'&&color.value===colorValues[0]){
    if(!blocks.some(same))commit({...piece.value,blocks:[...blocks,cell],shapes:remaining})
  }else{
    commit({...piece.value,blocks:blocks.filter(p=>!same(p)),shapes:[...remaining,{cell,kind:tool.value as SolidKind,axis:orientationAxis.value??originAxis,inverted:inverted.value,turn:turn.value,color:color.value}]})
  }
}
function eraseExtrusion(id:string) {
  if(editable.value&&remove.value)commit({...piece.value,shapes:piece.value.shapes.filter(shape=>shape.extrusion?.id!==id)})
}
function eraseTrace(index:number){
  if(tool.value==='erase'&&editable.value&&piece.value.traces[index])
    commit({...piece.value,traces:piece.value.traces.filter((_,i)=>i!==index)})
}
function clear(){
  if(!blocksPresent.value||!window.confirm('¿Vaciar la pieza? Puedes deshacer esta acción.'))return
  cancelModeling()
  commit({...emptyPiece(),dimensions:[...piece.value.dimensions]})
}
const blocksPresent=computed(()=>!!(piece.value.blocks.length||piece.value.shapes.length||piece.value.traces.length))
function resize(){
  const dimensions=[...gridDimensions.value] as Cell
  if(!dimensions.every(n=>Number.isInteger(n)&&n>=2&&n<=12)||cellKey(dimensions)===cellKey(piece.value.dimensions))return
  const {blocks,shapes,traces}=piece.value
  if(blocks.some(p=>!inGrid(p,dimensions))||shapes.some(p=>!inGrid(p.cell,dimensions))||
    traces.some(t=>!inGrid(t.start,dimensions,!!t.end)||(t.end&&!inGrid(t.end,dimensions,true)))){
    status.value='Amplía la malla o borra la geometría que quedaría fuera.'
    return
  }
  cancelModeling()
  commit({...piece.value,dimensions})
}
function example(value:string){
  if(!value)return
  const next=emptyPiece()
  const place=(kind:SolidKind,cell:Cell,axis:Axis=2,rotation=0)=>next.shapes.push({kind,cell,axis,turn:rotation,color:color.value})
  if(value==='elbow')next.blocks=block(4,4,2).filter(([x,y,z])=>(x<2||y<2)&&(!z||x<2&&y<2))
  if(value==='bridge'){
    next.blocks=block(5,2,3).filter(([x,,z])=>x===0||x===4||z===2)
    next.traces.push({kind:'arc',start:[2,0,1],axis:1,turn:0,color:color.value})
  }
  if(value==='mechanical'){next.blocks=block(4,3,1);place('hex',[1,1,1]);place('tube',[2,1,1]);place('wedge',[3,1,1],2,2)}
  if(value==='tower'){next.blocks=block(3,3,1);place('cylinder',[1,1,1]);place('cylinder',[1,1,2]);place('cone',[1,1,3]);place('hemisphere',[1,1,4])}
  if(value==='pavilion'){next.blocks=block(3,3,1);place('pyramid',[1,1,1]);place('sphere',[1,1,2])}
  cancelModeling()
  commit(next)
}
function undo() {
  const previous = undoStack.value.pop()
  if (!previous) return
  cancelModeling()
  redoStack.value.push(piece.value)
  save(previous)
}
function redo() {
  const next = redoStack.value.pop()
  if (!next) return
  cancelModeling()
  undoStack.value.push(piece.value)
  save(next)
}
function check() {
  const task = exercise.value
  if (!task) return
  if (!samePlacements(task.shapes??[],piece.value.shapes.filter(shape=>!isGridCube(shape)))) {
    status.value=task.shapes?.length ? 'Revisa el tipo, la posición y la orientación de las figuras sobre la base.' : 'Esta pieza se construye con cubos completos. Revisa las formas colocadas.'
    return
  }
  if (!sameSolid(task.model, drawing.value)) {
    const target=new Set(task.model.map(cellKey))
    const placed=new Set(drawing.value.map(cellKey))
    const missing=task.model.filter(cell=>!placed.has(cellKey(cell))).length
    const extra=drawing.value.filter(cell=>!target.has(cellKey(cell))).length
    status.value = `Bloques por colocar: ${missing}. Bloques fuera del modelo: ${extra}. Superpón las vistas de referencia para localizar las diferencias.`
    return
  }
  const expected = task.section
  const current = section.value
  status.value = !expected || (current && current.axis === expected.axis && current.at === expected.at && current.keep === expected.keep)
    ? 'Ejercicio resuelto.'
    : 'La pieza es correcta. Revisa el eje, la posición y el lado conservado del plano de corte.'
}
watch([source, cut, axis, at, keep], () => { status.value = '';preview.value=null })
watch([tool,planeAxis,planeLayer],()=>{start.value=null;preview.value=null},{flush:'sync'})
watch(axis,()=>{at.value=Math.min(at.value,piece.value.dimensions[axis.value]-1)})
watch([vertex,()=>piece.value.dimensions],()=>{
  for(const [key,i] of [['left',0],['front',1],['top',2]] as const)
    layers.value[key]=Math.min(layers.value[key],piece.value.dimensions[i]-Number(!vertex.value))
  at.value=Math.min(at.value,piece.value.dimensions[axis.value]-1)
  start.value=null
})
function keyboard(event:KeyboardEvent){
  if(event.defaultPrevented||(event.target as Element|null)?.closest?.('textarea,[contenteditable],input:not([type="range"]):not([type="color"]),select'))return
  const key=event.key.toLowerCase(),mod=event.ctrlKey||event.metaKey
  if(mod&&source.value==='drawing'&&(key==='z'||key==='y')){event.preventDefault();key==='y'||event.shiftKey?redo():undo()}
  if(!mod&&key==='escape'){start.value=null;cancelModeling()}
  if(!mod&&key==='enter'&&tool.value==='extrude'&&(selectedFace.value||activeProfile.value)&&editable.value&&!(event.target as Element|null)?.closest?.('button,[role=button]')){
    event.preventDefault()
    applyExtrusion()
  }
  if(!mod&&key==='enter'&&tool.value==='follow'&&editable.value&&waypoints.value.length&&
    !(event.target as Element|null)?.closest?.('button,[role="button"]')){
    event.preventDefault()
    finishFollow()
  }
  if(!mod&&!event.altKey&&tool.value==='move'&&editable.value&&['x','y','z'].includes(key)){
    event.preventDefault()
    const axis=axisIndices['xyz'.indexOf(key)]
    moveAxis.value=moveAxis.value===axis?undefined:axis
  }
  if(!mod&&!event.altKey&&!event.repeat&&key==='r'&&editable.value&&!modeling.value){
    event.preventDefault()
    rotateTool()
  }
}
onMounted(()=>window.addEventListener('keydown',keyboard))
onUnmounted(()=>window.removeEventListener('keydown',keyboard))
</script>

<template>
  <main class="home-shell solid-studio">
    <header class="solid-heading">
      <div>
        <h1>Estudio de piezas</h1>
        <p>Construye por capas y comprueba la pieza en alzado, planta, perfil izquierdo e isométrica.</p>
      </div>
      <label>Ejercicio
        <select :value="exercise?.id ?? ''"
          @change="router.push('/piezas' + (($event.target as HTMLSelectElement).value ? '/' + ($event.target as HTMLSelectElement).value : ''))">
          <option value="">Dibujo libre</option>
          <option v-for="task in solidExercises" :key="task.id" :value="task.id">{{ task.level }} · {{ task.title }}</option>
        </select>
      </label>
    </header>
    <section v-if="exercise" class="solid-statement panel">
      <h2>{{ exercise.title }}</h2>
      <p>{{ exercise.statement }}</p>
      <RouterLink v-if="exercise.section" to="/glosario/seccion">Sección en el glosario</RouterLink>
      <PrintableExerciseSheet :key="exercise.id" :solid="exercise" />
    </section>
    <div ref="surfaceElement" class="solid-workbench">
      <div class="solid-actions">
        <div v-if="exercise" class="button-segments" role="group" aria-label="Modelo mostrado">
          <button type="button" :aria-pressed="source === 'drawing'" @click="source = 'drawing'">Tu pieza</button>
          <button type="button" :aria-pressed="source === 'reference'" @click="source = 'reference'">Vistas de referencia</button>
          <button type="button" :aria-pressed="source === 'solution'" @click="source = 'solution'">Solución</button>
        </div>
        <div v-if="source === 'drawing'" class="button-segments" role="group" aria-label="Edición de bloques">
          <button type="button" :disabled="!undoStack.length" @click="undo">Deshacer</button>
          <button type="button" :disabled="!redoStack.length" @click="redo">Rehacer</button>
          <button type="button" :disabled="!blocksPresent" @click="clear">Vaciar</button>
        </div>
        <button type="button" class="studio-button" :aria-pressed="hidden" @click="hidden = !hidden">Aristas ocultas</button>
        <button v-if="source === 'drawing'" type="button" class="studio-button" :aria-pressed="cut" @click="cut = !cut">Corte</button>
        <button v-if="exercise && source === 'drawing'" type="button" class="studio-button solid-check" @click="check">Comprobar</button>
        <label class="piece-layout-option">Disposición
          <select v-model="layout" aria-label="Disposición"><option value="actual">Actual</option><option value="isosync">IsoSync</option></select>
        </label>
        <span class="solid-fullscreen"><CanvasFullscreen :surface="surfaceElement" label="Pantalla completa de las cuatro vistas" /></span>
      </div>
      <div v-if="editable" class="piece-toolbar panel">
        <div class="solid-coordinates">
          <div class="button-segments" role="group" aria-label="Plano de trabajo">
            <button v-for="(label,i) in ['YZ','XZ','XY']" :key="label" type="button" :aria-pressed="planeAxis===i"
              @click="planeAxis=axisIndices[i]">{{ label }}</button>
          </div>
          <button type="button" class="studio-button" aria-label="Bajar capa activa" :disabled="planeLayer===0" @click="planeLayer--">−</button>
          <label>Capa {{ axes[planeAxis] }}
            <input v-model.number="planeLayer" class="piece-layer" type="range" min="0" :max="limit" /> {{ planeLayer }}
          </label>
          <button type="button" class="studio-button" aria-label="Subir capa activa" :disabled="planeLayer===limit" @click="planeLayer++">+</button>
          <button v-if="exercise" type="button" class="studio-button" :aria-pressed="overlay" @click="overlay=!overlay">Superponer vistas de referencia</button>
          <button v-if="!modeling" type="button" class="studio-button" title="Atajo R" aria-keyshortcuts="R" @click="rotateTool">Girar figura · {{ rotationLabel }}</button>
          <div class="button-segments" role="group" aria-label="Visibilidad de guías">
            <button type="button" :aria-pressed="showGrid" @click="showGrid=!showGrid">Malla</button>
            <button type="button" :aria-pressed="showPlane" @click="showPlane=!showPlane">Plano</button>
            <button type="button" :aria-pressed="showAxes" @click="showAxes=!showAxes">Ejes</button>
          </div>
        </div>
        <form v-if="!exercise" class="solid-coordinates" @submit.prevent="resize">
          <label v-for="i in axisIndices" :key="i">Malla {{ axes[i] }}
            <input v-model.number="gridDimensions[i]" type="number" min="2" max="12" required />
          </label>
          <button type="submit" class="studio-button">Ajustar malla</button>
          <label>Ejemplo
            <select value="" @change="example(($event.target as HTMLSelectElement).value);($event.target as HTMLSelectElement).value=''">
              <option value="">Cargar ejemplo</option><option value="elbow">Pieza en L</option>
              <option value="mechanical">Pieza mecánica</option><option value="bridge">Puente</option>
              <option value="tower">Torre</option><option value="pavilion">Pabellón</option>
            </select>
          </label>
        </form>
      </div>
      <div v-if="editable && modeling" class="solid-coordinates piece-modeling" role="group" :aria-label="modelingTools[tool as keyof typeof modelingTools]">
        <template v-if="tool==='extrude'">
          <label v-if="!activeProfile"><input v-model="wholeFace" type="checkbox" /> Cara coplanaria completa</label>
          <label>Distancia (módulos) <input v-model.number="extrusion" type="number" :min="-12" :max="12" :step="activeProfile ? 'any' : 1" :disabled="!selectedFace&&!activeProfile" /></label>
          <button type="button" class="studio-button" :disabled="!selectedFace&&!activeProfile" @click="applyExtrusion">Aplicar extrusión</button>
          <span>{{ activeProfile ? 'Mueve el puntero en la isométrica o introduce la profundidad. Confirma con un clic o con Intro.' : selectedFace ? 'Indica la distancia. Positiva para tirar, negativa para empujar.' : 'Pulsa dentro de un círculo, un triángulo o un contorno cerrado con segmentos. También puedes pulsar la cara de un cubo.' }}</span>
        </template>
        <template v-if="tool==='follow'">
          <button type="button" class="studio-button" :disabled="waypoints.length<2" @click="waypoints.pop()">Quitar último tramo</button>
          <button type="button" class="studio-button" :disabled="!waypoints.length" @click="finishFollow">Completar recorrido</button>
          <span>{{ selectedFace ? 'El primer módulo sale de la cara. Marca los giros sobre la malla y pulsa Completar recorrido.' : 'Selecciona una cara de cubo como sección inicial.' }}</span>
        </template>
        <template v-if="tool==='move'">
          <label>Bloquear eje <select v-model="moveAxis"><option :value="undefined">Libre</option><option v-for="i in axisIndices" :key="i" :value="i">{{ axes[i] }}</option></select></label>
          <span>{{ selectedFace ? 'Marca el destino. Pulsa X, Y o Z para bloquear o liberar ese eje.' : 'Selecciona un cubo o sólido para moverlo.' }}</span>
        </template>
        <template v-if="tool==='select'">
          <span>{{ selectionLabel || 'Selecciona un sólido o un trazo en cualquiera de las vistas.' }}</span>
          <Teleport v-if="selection && transformCanvas" :to="transformCanvas">
          <form class="piece-transform" aria-label="Transformar en el lienzo" @submit.prevent="applyTransform">
            <strong>{{ selectionLabel }}</strong>
            <label>Escala <input v-model.number="transformScale" type="number" min=".1" max="10" step="any" required /></label>
            <label v-if="selection.trace!==undefined">Giro (°) <input v-model.number="transformAngle" type="number" step="any" required /></label>
            <template v-else>
              <label v-for="i in axisIndices" :key="i">Giro {{ axes[i] }} (°)
                <input v-model.number="transformRotation[i]" type="number" step="any" required />
              </label>
            </template>
            <button type="submit" class="studio-button">Aplicar transformación</button>
            <button type="button" class="studio-button" @click="selectGeometry(null)">Deseleccionar</button>
          </form>
          </Teleport>
        </template>
        <button v-if="selectedFace||activeProfile" type="button" class="studio-button" @click="cancelModeling">Cancelar</button>
      </div>
      <form v-if="editable && (!modeling || selectedFace)" class="solid-coordinates" @submit.prevent="edit([...coordinates])">
        <label v-for="index in axisIndices" :key="index">{{ axes[index] }}
          <input v-model.number="coordinates[index]" type="number" min="0" :max="piece.dimensions[index]-Number(!vertex)" required />
        </label>
        <button type="submit" class="studio-button" :disabled="tool==='orbit'">{{ remove ? 'Quitar bloque' : tool==='cube' ? 'Añadir bloque' : 'Aplicar herramienta' }}</button>
        <span v-if="!modeling">{{ vertex ? (start ? 'Marca el segundo vértice en el mismo plano y capa.' : 'Marca el primer vértice.') : 'Coloca la figura en el plano activo o en una vista ortogonal.' }}</span>
      </form>
      <div v-if="source === 'drawing' && cut" class="solid-coordinates" role="group" aria-label="Plano de corte">
        <label>Eje <select v-model.number="axis"><option v-for="index in axisIndices" :key="index" :value="index">{{ axes[index] }}</option></select></label>
        <label>Posición <select v-model.number="at"><option v-for="position in piece.dimensions[axis] - 1" :key="position" :value="position">{{ position }}</option></select></label>
        <label>Conservar <select v-model="keep"><option value="low">{{ axes[axis] }} &lt; {{ at }}</option><option value="high">{{ axes[axis] }} ≥ {{ at }}</option></select></label>
        <span>Las caras cortadas se rayan. Desactiva el corte para seguir editando la pieza.</span>
      </div>
      <p v-if="status" class="solid-status" role="status">{{ status }}</p>
      <section v-if="guide && exercise?.guide" class="solid-statement solid-guide panel" aria-label="Solución guiada de la pieza">
        <div class="button-segments">
          <button type="button" aria-label="Paso anterior de la pieza" :disabled="guideIndex === 0" @click="guideIndex--">←</button>
          <button type="button" aria-label="Paso siguiente de la pieza" :disabled="guideIndex === exercise.guide.length - 1" @click="guideIndex++">→</button>
          <button type="button" @click="guideIndex = exercise.guide.length - 1">Ver final</button>
        </div>
        <p aria-live="polite"><strong>Paso {{ guideIndex + 1 }} de {{ exercise.guide.length }}.</strong> {{ guide.text }}</p>
      </section>
      <div class="solid-views" :class="{'piece-free-views':layout==='actual' && source!=='reference','piece-isosync':layout==='isosync'}" aria-label="Vistas de la pieza" :data-guided-view="guide?.view">
      <div v-if="editable || layout==='isosync'" class="piece-inspector" :class="{panel:layout==='isosync'}">
        <h2 v-if="layout==='isosync'">Inspector 3D</h2>
        <span v-if="editable">{{ tool in modelingTools ? modelingTools[tool as keyof typeof modelingTools] : tool in solids ? solids[tool as SolidKind] : tool in traces ? traces[tool as TraceKind] : remove ? 'Borrar' : 'Orbitar' }}</span>
        <span v-if="preview">X {{ preview.cell[0] }} · Y {{ preview.cell[1] }} · Z {{ preview.cell[2] }}</span>
        <span>{{ drawing.length + piece.shapes.filter(s=>!isGridCube(s)).length }} sólidos · {{ piece.traces.length }} trazos</span>
      </div>
        <SolidProjection v-model:layer="layers.front" view="front" v-bind="projectionOptions"
          :hidden="hidden || !!guide?.hidden" @pick="pick" @select-geometry="selectGeometry($event,'front')" @pick-profile="pickProfile" @extrude="setExtrusion" @preview="showPreview" @edit="edit" @erase-trace="eraseTrace" @erase-extrusion="eraseExtrusion" />
        <SolidProjection v-model:layer="layers.left" view="left" v-bind="projectionOptions"
          :hidden="hidden || !!guide?.hidden" @pick="pick" @select-geometry="selectGeometry($event,'left')" @pick-profile="pickProfile" @extrude="setExtrusion" @preview="showPreview" @edit="edit" @erase-trace="eraseTrace" @erase-extrusion="eraseExtrusion" />
        <SolidProjection v-model:layer="layers.top" view="top" v-bind="projectionOptions"
          :hidden="hidden || !!guide?.hidden" @pick="pick" @select-geometry="selectGeometry($event,'top')" @pick-profile="pickProfile" @extrude="setExtrusion" @preview="showPreview" @edit="edit" @erase-trace="eraseTrace" @erase-extrusion="eraseExtrusion" />
        <SolidProjection v-if="source !== 'reference'" view="iso" v-bind="projectionOptions"
          :hidden="hidden" @pick="pick" @select-geometry="selectGeometry($event,'iso')" @pick-profile="pickProfile" @extrude="setExtrusion" @preview="showPreview" @edit="edit" @erase-trace="eraseTrace" @erase-extrusion="eraseExtrusion" />
        <section v-else class="solid-iso solid-reference-note panel">
          <h2>Isométrica</h2><p>Construye la pieza a partir de las tres vistas.</p>
        </section>
        <PieceToolbox v-if="editable" :docked="layout==='isosync'" :tool="tool" v-model:library="library" v-model:color="color" @choose="tool=$event" />
      </div>
    </div>
  </main>
</template>
