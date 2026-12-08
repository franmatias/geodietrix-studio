<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue'
import { defaultDimensions, inGrid, matchesPlacement, otherAxes, shapeMesh, tracePath, type BlockFace, type ExtrusionProfile, type PieceSelection, type Placement, type Trace } from '../domain/piece-workbench'
import { orthoProject, placementOutline, planePoint, pointOnPlane, projectShapes, projectTraces, svgPath } from '../domain/piece-projection'
import {
  axes, cellKey, displaced, initialSolidOrbit, isometricDrawing, solidCamera, ortho, orthoCell, orthographicDrawing, solidSurface, validCell,
  type Axis, type Cell, type OrthoView, type Section,
} from '../domain/solid'

const props = defineProps<{
  view: OrthoView | 'iso'; surface: ReturnType<typeof solidSurface>; cells: Set<string>
  hidden: boolean; editable: boolean; remove: boolean; section: Section | null; autoFit?: boolean
  referenceShapes?:Placement[]; reference?:ReturnType<typeof solidSurface>; cubeColors?:Map<string,string>; stackFaces?:boolean
  pickMode?:'cube'|'solid'|'select'; selection?:PieceSelection|null; selectedFace?:BlockFace|null; operationCells?:Cell[]; operationRemoves?:boolean; directExtrusion?:boolean
  profiles?:ExtrusionProfile[]; activeProfile?:ExtrusionProfile|null; profilePreview?:Placement|null
  extrusionAnchor?:{point:Cell;axis:Axis;dir:number}|null
  preview?: {cell:Cell;axis:Axis}|null
  workshop?: { dimensions:Cell; shapes:Placement[]; traces:Trace[]; axis:Axis; level:number;
    grid:boolean; plane:boolean; axes:boolean; vertex:boolean; orbit:boolean; start:Cell|null;
    color:string; turn:number; shapeAxis?:Axis; inverted?:boolean; kind?:Placement['kind'] }
}>()
const emit = defineEmits<{ pick:[face:BlockFace]; pickProfile:[profile:ExtrusionProfile]; selectGeometry:[item:PieceSelection|null]; extrude:[distance:number,confirm?:boolean]; edit: [cell: Cell, axis?:Axis]; eraseTrace:[index:number]; eraseExtrusion:[id:string]; preview:[cell:Cell|null, axis?:Axis] }>()
const layer = defineModel<number>('layer', { default: 0 })
const focusCell = ref(0)
const projection = computed(() => props.view === 'iso' ? null : ortho[props.view])
const dimensions=computed(()=>props.workshop?.dimensions??defaultDimensions)
const columns=computed(()=>dimensions.value[projection.value?.u??0])
const rows=computed(()=>dimensions.value[projection.value?.v??1])
const maxLayer=computed(()=>dimensions.value[projection.value?.depth??2]-Number(!props.workshop?.vertex))
const drawing = computed(() => props.view === 'iso' ? null : orthographicDrawing(props.surface, props.view,dimensions.value))
const flip = computed(() => props.section?.keep === 'high' ? props.section.axis : undefined)
const orbit = ref({ ...initialSolidOrbit })
const azimuthDegrees=computed({
  get:()=>((Math.round(orbit.value.azimuth*180/Math.PI)%360)+360)%360,
  set:(degrees:number)=>{orbit.value={...orbit.value,azimuth:degrees*Math.PI/180}},
})
const camera = computed(() => solidCamera(orbit.value, flip.value,dimensions.value))
const iso = computed(() => props.view === 'iso' ? isometricDrawing(props.surface, flip.value, orbit.value,dimensions.value) : [])
const projector=computed(()=>props.view==='iso'?{project:camera.value.point,depth:camera.value.depth}:orthoProject(props.view,dimensions.value))
const customFaces=computed(()=>projectShapes(props.workshop?.shapes??[],projector.value.project,projector.value.depth,props.view==='iso'?undefined:props.view))
const traceLines=computed(()=>projectTraces(props.workshop?.traces??[],projector.value.project))
const isoFaces=computed(()=>[
  ...iso.value.map(face=>({key:face.key,polygon:face.polygon,outline:face.outline,cell:face.cell,color:undefined,face,shapeId:undefined,path:undefined,
    depth:face.corners.reduce((sum,p)=>sum+camera.value.depth(p)/4,0)})),
  ...customFaces.value.map((face,i)=>({...face,key:'shape-'+i,outline:'',face:undefined}))
].sort((a,b)=>a.depth-b.depth))
const activePlane=computed(()=>{
  const w=props.workshop
  if(!props.editable||w?.plane===false||w?.orbit)return null
  const preview=props.preview
  if(preview)return {axis:preview.axis,level:preview.cell[preview.axis]}
  return w?{axis:w.axis,level:w.level}:null
})
const planeOutline=computed(()=>{
  const plane=activePlane.value
  if(!plane)return ''
  const [u,v]=otherAxes(plane.axis),a=dimensions.value[u],b=dimensions.value[v]
  return svgPath([[0,0],[a,0],[a,b],[0,b]].map(([x,y])=>projector.value.project(planePoint(plane.axis,plane.level,x,y))))+'Z'
})
const planeGrid=computed(()=>{
  const plane=activePlane.value
  if(!plane||props.workshop?.grid===false)return ''
  const [u,v]=otherAxes(plane.axis),a=dimensions.value[u],b=dimensions.value[v]
  const at=(x:number,y:number)=>camera.value.point(planePoint(plane.axis,plane.level,x,y))
  return Array.from({length:a-1},(_,i)=>svgPath([at(i+1,0),at(i+1,b)])).join('')+
    Array.from({length:b-1},(_,i)=>svgPath([at(0,i+1),at(a,i+1)])).join('')
})
const isoAxes=computed(()=>axes.map((name,i)=>{
  const p:Cell=[0,0,0];p[i]=dimensions.value[i]+.35
  return {name,end:camera.value.point(p),path:svgPath([camera.value.point([0,0,0]),camera.value.point(p)])}
}))
const standardFloor=computed(()=>!props.workshop||(props.workshop.axis===2&&props.workshop.level===0&&!props.workshop.vertex&&!props.workshop.orbit))
const facePicking=computed(()=>!props.workshop || props.stackFaces)
const referenceEdges=computed(()=>{
  if(!props.reference||props.view==='iso')return ''
  const outlines=projectShapes(props.referenceShapes??[],projector.value.project,projector.value.depth,props.view)
  return outlines.map(s=>s.path).join('')+orthographicDrawing(props.reference,props.view,dimensions.value).lines
    .filter(edge=>!edge.hidden).map(edge=>svgPath([edge.a,edge.b])).join('')
})
const hiddenEdges=computed(()=>props.view==='iso'&&props.hidden
  ?[...props.surface.edges.values()].map(edge=>svgPath(edge.map(camera.value.point))).join(''):'')
const marker=computed(()=>props.preview&&props.workshop?.vertex?projector.value.project(props.preview.cell):null)
const draftLine=computed(()=>{
  const start=props.workshop?.start,preview=props.preview
  return start&&preview&&preview.axis===props.workshop?.axis&&start[preview.axis]===preview.cell[preview.axis]
    ?svgPath([start,preview.cell].map(projector.value.project)):''
})
const cellOutline=computed(()=>{
  const preview=props.preview
  if(!preview||props.workshop?.vertex)return ''
  return placementOutline({cell:preview.cell,axis:preview.axis,kind:'cube',turn:0,color:''},projector.value.project)
})
const selectedOutline=computed(()=>{
  const face=props.selectedFace
  if(!face)return ''
  const [u,v]=otherAxes(face.axis)
  const base=displaced(face.cell,face.axis,Number(face.dir===1))
  const a=displaced(base,u,1),b=displaced(base,v,1)
  const path=svgPath([base,a,displaced(a,v,1),b].map(projector.value.project))
  // Edge-on projections still show the selected cell.
  return new Set([base,a,displaced(a,v,1),b].map(p=>projector.value.project(p).join(','))).size>2
    ? path+'Z':cellPath(face.cell)
})
function cellPath(cell:Cell) {
  return placementOutline({cell,axis:2,kind:'cube',turn:0,color:''},projector.value.project)
}
const profilePaths=computed(()=>(props.profiles??[]).map(profile=>({
  profile,path:svgPath(profile.points.map(projector.value.project))+'Z',
})))
const extrusionOutline=computed(()=>{
  const draft=props.profilePreview
  if(!draft)return ''
  return shapeMesh(draft).faces.map(face=>svgPath(face.map(projector.value.project))+'Z').join('')
})
function pickProfile(profile:ExtrusionProfile) {
  if(!dragging.value&&!panMode.value&&(!discardClick||props.view!=='iso'))emit('pickProfile',profile)
}
const orthoBox=computed(()=>{
  const bounds=[-.65,-.65,columns.value+.65,rows.value+.65]
  for(const shape of customFaces.value){
    for(const pair of shape.polygon.split(' ')){
      if(!pair)continue
      const [x,y]=pair.split(',').map(Number)
      bounds[0]=Math.min(bounds[0],x-.35)
      bounds[1]=Math.min(bounds[1],y-.35)
      bounds[2]=Math.max(bounds[2],x+.35)
      bounds[3]=Math.max(bounds[3],y+.35)
    }
  }
  return [bounds[0],bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]].join(' ')
})
const selectionOutline=computed(()=>{
  const item=props.selection
  if(item?.trace!==undefined)return traceLines.value[item.trace]?.path??''
  if(!item?.cell)return ''
  const shape=props.workshop?.shapes.find(shape=>matchesPlacement(item,shape))
  return shape?placementOutline(shape,projector.value.project):cellPath(item.cell)
})
const operationOutline=computed(()=>{
  const cells=props.operationCells??[]
  if(!cells.length)return ''
  const surface=solidSurface(cells,null)
  const lines=props.view==='iso'
    ?isometricDrawing(surface,flip.value,orbit.value,dimensions.value).map(face=>face.outline)
    :orthographicDrawing(surface,props.view,dimensions.value).lines.filter(line=>!line.hidden).map(line=>svgPath([line.a,line.b]))
  return lines.join('')
})
function pick(event:MouseEvent,face:BlockFace, custom=false) {
  if(!props.editable||!props.pickMode||(custom&&props.pickMode==='cube')||panMode.value||
    (props.view==='iso'&&discardClick))return
  event.preventDefault()
  event.stopPropagation()
  if(props.pickMode==='select')emit('selectGeometry',{cell:face.cell,shapeId:face.shapeId})
  else emit('pick',face)
}
function eraseExtrusion(event:MouseEvent,id:string) {
  if(!props.editable||!props.remove||panMode.value||(props.view==='iso'&&discardClick))return
  event.stopPropagation()
  emit('eraseExtrusion',id)
}
function selectOrEdit(u:number,v:number){
  const cell=fromView(u,v)
  if(props.pickMode&&projection.value){
    const {u:uAxis,v:vAxis,depth,sign}=projection.value
    const visible=drawing.value?.faces.find(face=>face.cell[uAxis]===u&&face.cell[vAxis]===v)?.cell
    const custom=props.pickMode==='cube'?[]:customFaces.value.filter(shape=>!shape.shapeId&&shape.cell[uAxis]===u&&shape.cell[vAxis]===v)
    const shape=custom.at(-1)
    const frontmost=shape?.cell
    const target=frontmost&&(!visible||(frontmost[depth]-visible[depth])*sign>0)?frontmost:visible
    if(target&&props.pickMode==='select')emit('selectGeometry',{cell:target,shapeId:target===frontmost?shape?.shapeId:undefined})
    else if(target)emit('pick',{cell:target,axis:depth,dir:sign})
    else if(props.pickMode==='select')emit('selectGeometry',null)
    return
  }
  emit('edit',cell,projection.value?.depth)
}
const shapeOutline=computed(()=>{
  const w=props.workshop,p=props.preview
  return w?.kind&&p&&w.kind!=='cube'&&!props.remove
    ?placementOutline({cell:p.cell,axis:w.shapeAxis??p.axis,inverted:w.inverted,kind:w.kind,turn:w.turn,color:w.color},projector.value.project):''
})
const isoSvg = ref<SVGSVGElement | null>(null)
const panMode = ref(false)
const dragging = ref(false)
const viewCenter = ref<[number, number]>([0, 0])
const span = ref(13)
const viewBox = computed(() => `${viewCenter.value[0] - span.value / 2} ${viewCenter.value[1] - span.value / 2} ${span.value} ${span.value}`)
let drag: { id: number; x: number; y: number; mode: 'orbit' | 'pan' } | undefined
let discardClick = false
function zoom(factor: number) {
  span.value = Math.max(.7, Math.min(42, span.value / factor))
}
function fit() {
  const pts = [...iso.value.flatMap(face => face.corners),...(props.workshop?.shapes??[]).flatMap(shape=>shapeMesh(shape).faces.flat()),
    ...(props.workshop?.traces??[]).flatMap(tracePath)].map(camera.value.point)
  if (!pts.length) {
    viewCenter.value = [0, 0]
    span.value = Math.max(...dimensions.value)*2.15
    return
  }
  let [minX,minY]=pts[0],maxX=minX,maxY=minY
  for(const [x,y] of pts){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
  viewCenter.value = [(minX + maxX) / 2, (minY + maxY) / 2]
  span.value = Math.max(1.5, maxX - minX, maxY - minY) * 1.2
}
function resetOrbit() {
  orbit.value = { ...initialSolidOrbit }
  fit()
}
watch(flip, resetOrbit)
watch(dimensions,fit)
onMounted(() => { if (props.autoFit) fit() })
function moveCamera(dx: number, dy: number, pan: boolean) {
  if (pan) {
    const bounds = isoSvg.value?.getBoundingClientRect()
    if (!bounds || !bounds.width || !bounds.height) return
    const unit = span.value / Math.min(bounds.width, bounds.height)
    viewCenter.value = [viewCenter.value[0] - dx * unit, viewCenter.value[1] - dy * unit]
  } else {
    orbit.value = { azimuth: orbit.value.azimuth + dx * .012,
      elevation: Math.max(-1.45, Math.min(1.45, orbit.value.elevation + dy * .012)) }
  }
}
function navigateCamera(event: KeyboardEvent) {
  const directions = { ArrowLeft: [-18, 0], ArrowRight: [18, 0], ArrowUp: [0, -18], ArrowDown: [0, 18] } as const
  const direction = directions[event.key as keyof typeof directions]
  if (!direction) return
  event.preventDefault()
  moveCamera(direction[0], direction[1], panMode.value || event.shiftKey)
}
function startDrag(event: PointerEvent) {
  discardClick = false
  if (![0, 1, 2].includes(event.button)) return
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
    mode: panMode.value || event.shiftKey || event.button !== 0 ? 'pan' : 'orbit' }
  event.preventDefault()
}
function moveDrag(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId || !event.buttons) return
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y
  if (!dragging.value && Math.hypot(dx, dy) < 4) return
  if (!dragging.value) isoSvg.value?.setPointerCapture?.(event.pointerId)
  dragging.value = discardClick = true
  drag.x = event.clientX
  drag.y = event.clientY
  moveCamera(dx, dy, drag.mode === 'pan')
}
function endDrag() {
  drag = undefined
  dragging.value = false
}
function editIso(cell: Cell, originAxis:Axis=2) {
  if (!props.editable || discardClick || panMode.value || !validCell(cell) ||
    props.cells.has(cellKey(cell)) !== props.remove) return
  emit('edit', cell,originAxis)
}
const hatch = useId()
const grid = computed(() => Array.from({ length: columns.value * rows.value }, (_, i) => {
  const row = Math.floor(i / columns.value)
  return { u: i % columns.value, v: props.view === 'top' ? row : rows.value - 1 - row, row }
}))
function fromView(u: number, v: number) {
  return props.view === 'iso' ? [u, v, 0] as Cell : orthoCell(props.view, u, v, layer.value)
}
function occupied(u: number, v: number) {
  return props.cells.has(cellKey(fromView(u, v)))
}
function navigate(event: KeyboardEvent, index: number, u: number, v: number) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    selectOrEdit(u,v)
    return
  }
  const deltas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns.value, ArrowDown: columns.value }
  const delta = deltas[event.key as keyof typeof deltas]
  if (delta === undefined) return
  event.preventDefault()
  const next = index + delta
  if (next < 0 || next >= grid.value.length || (delta === 1 && u === columns.value - 1) || (delta === -1 && u === 0)) return
  focusCell.value = next
  const svg = (event.currentTarget as SVGElement).ownerSVGElement
  svg?.querySelector<SVGElement>(`[data-cell-index="${next}"]`)?.focus()
}
function gridTile(u: number, v: number) {
  const cell: Cell = [u, v, 0]
  return [cell, displaced(cell, 0, 1), [u + 1, v + 1, 0] as Cell, displaced(cell, 1, 1)]
    .map(point => camera.value.point(point).join(',')).join(' ')
}
function changeFace(face: (typeof iso.value)[number]) {
  const cell = props.remove ? face.cell : displaced(face.cell, face.axis, face.dir)
  editIso(cell,face.axis)
}
function cellAt(event:MouseEvent):Cell|null {
  const w=props.workshop
  const svg=event.currentTarget as SVGSVGElement
  const matrix=svg.getScreenCTM?.()
  if(!matrix||(!w&&props.view==='iso'))return null
  const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse())
  const axis=projection.value?.depth??w?.axis??2
  const point=props.view==='iso'?pointOnPlane([p.x,p.y],camera.value.point,axis,w?.level??0):
    orthoCell(props.view,p.x,props.view==='top'?p.y:rows.value-p.y,layer.value)
  if(!point)return null
  const snapped=point.map(n=>w?.vertex?Math.round(n):Math.floor(n+1e-8)) as Cell
  return inGrid(snapped,dimensions.value,w?.vertex)?snapped:null
}
function pointerExtrusion(event:MouseEvent) {
  const face=props.selectedFace
  const transform=isoSvg.value?.getScreenCTM?.()
  const anchor=props.extrusionAnchor
  if(!props.directExtrusion||props.view!=='iso'||(!face&&!anchor)||!transform)return null
  const direction=anchor??{axis:face!.axis,dir:face!.dir,
    point:face!.cell.map((n,i)=>n+(i===face!.axis?Number(face!.dir===1):.5)) as Cell}
  const center=direction.point
  const [x,y]=camera.value.point(center)
  const [a,b]=camera.value.point(displaced(center,direction.axis,direction.dir))
  const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(transform.inverse())
  const length=(a-x)**2+(b-y)**2
  if(length<1e-6)return null
  const depth=((point.x-x)*(a-x)+(point.y-y)*(b-y))/length
  return anchor?Math.round(depth*10)/10:Math.round(depth)
}
function workClick(event:MouseEvent){
  if(props.pickMode==='select'&&!event.defaultPrevented&&!discardClick&&!panMode.value)emit('selectGeometry',null)
  if(event.defaultPrevented||props.pickMode||!props.workshop||!props.editable||props.workshop.orbit||discardClick||panMode.value)return
  const distance=pointerExtrusion(event)
  if(distance!==null){if(distance)emit('extrude',distance,true);return}
  if((event.target as Element).closest('.iso-floor')&&standardFloor.value)return
  if(facePicking.value&&(event.target as Element).closest('[data-hover-axis]'))return
  const point=cellAt(event)
  if(point)emit('edit',point,projection.value?.depth??props.workshop.axis)
}
function inspect(event:PointerEvent){
  if(!props.editable||dragging.value||panMode.value||props.workshop?.orbit){emit('preview',null);return}
  const distance=pointerExtrusion(event)
  if(distance!==null){
    emit('preview',null)
    emit('extrude',distance)
    return
  }
  const hit=(event.target as Element).closest('[data-hover-cell]')
  const faceAxis=hit?.getAttribute('data-hover-axis')
  const axis=projection.value?.depth??(faceAxis==null?props.workshop?.axis??2:Number(faceAxis) as Axis)
  const key=hit?.getAttribute('data-hover-cell')
  const cell=key?key.split(',').map(Number) as Cell:cellAt(event)
  emit('preview',cell&&inGrid(cell,dimensions.value,props.workshop?.vertex)?cell:null,axis)
}
</script>

<template>
  <section class="solid-projection panel" :class="`solid-${view}`">
    <header>
      <h2>{{ projection?.name ?? 'Isométrica' }}</h2>
      <div v-if="view === 'iso'" class="button-segments iso-controls" role="group" aria-label="Cámara de la vista isométrica">
        <button type="button" aria-label="Alejar isométrica" @click="zoom(1 / 1.25)">−</button>
        <button type="button" aria-label="Acercar isométrica" @click="zoom(1.25)">+</button>
        <button v-if="workshop" type="button" aria-label="Girar cámara menos 90 grados" @click="azimuthDegrees-=90">↶ 90°</button>
        <button v-if="workshop" type="button" aria-label="Girar cámara 90 grados" @click="orbit={...orbit,azimuth:orbit.azimuth+Math.PI/2}">↻ 90°</button>
        <label v-if="workshop" class="piece-angle">Azimut <input v-model.number="azimuthDegrees" type="range" min="0" max="359" /> {{ azimuthDegrees }}°</label>
        <button type="button" @click="fit">Ajustar</button>
        <button type="button" :aria-pressed="panMode" @click="panMode = !panMode">Mano</button>
        <button type="button" title="Volver a la orientación isométrica" @click="resetOrbit">Isométrica</button>
      </div>
      <label v-if="editable && projection" class="solid-layer-control">
        <span>Capa {{ axes[projection.depth] }}</span>
        <input v-model.number="layer" type="range" min="0" :max="maxLayer" step="1" />
        <span class="solid-layer-value" aria-hidden="true">{{ layer }}</span>
      </label>
    </header>
    <svg v-if="drawing" :viewBox="orthoBox" class="solid-drawing" :aria-label="`Dibujo de ${projection?.name.toLowerCase()}`"
      @dragstart.prevent @contextmenu.prevent @pointermove="inspect" @pointerleave="emit('preview',null)" @click="workClick">
      <defs>
        <pattern :id="hatch" width=".18" height=".18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width=".18" height=".18" class="solid-cap-base" /><path d="M0 0v.18" class="solid-hatch-line" />
        </pattern>
      </defs>
      <g aria-hidden="true">
        <template v-if="workshop?.grid!==false">
          <path v-for="(_, i) in columns + 1" :key="'column'+i" :d="`M${i} 0v${rows}`" class="solid-grid-line" />
          <path v-for="(_, i) in rows + 1" :key="'row'+i" :d="`M0 ${i}h${columns}`" class="solid-grid-line" />
        </template>
        <polygon v-for="face in drawing.faces" :key="face.polygon" :points="face.polygon"
          :fill="face.cap ? `url(#${hatch})` : undefined" :style="!face.cap ? {fill:cubeColors?.get(cellKey(face.cell))} : undefined" :class="{ 'solid-paper-face': !face.cap }" />
        <template v-if="editable">
          <rect v-for="({ u, v, row }, i) in grid" :key="i" :x="u" :y="row" width="1" height="1"
             :class="{ 'solid-active-cell': occupied(u, v) }" fill="none" />
        </template>
        <line v-for="({ a, b, hidden: blocked }, index) in drawing.lines" v-show="!blocked || hidden" :key="index"
          :x1="a[0]" :y1="a[1]" :x2="b[0]" :y2="b[1]" :class="blocked ? 'solid-hidden-edge' : 'solid-edge'" />
        <text v-if="workshop?.axes!==false" :x="columns + .2" :y="rows + .2">{{ projection && axes[projection.u] }}</text>
        <text v-if="workshop?.axes!==false" x="-.24" :y="view === 'top' ? rows + .22 : -.21">{{ projection && axes[projection.v] }}</text>
      </g>
      <path v-if="referenceEdges" :d="referenceEdges" class="piece-reference-outline" />
      <path v-if="planeOutline" :d="planeOutline" class="piece-plane" />
      <g v-for="(shape,i) in customFaces" :key="i" class="piece-geometry">
        <polygon v-if="shape.polygon" :points="shape.polygon" :fill="shape.color" fill-opacity=".26" />
        <path v-if="shape.path" :d="shape.path" class="solid-edge" />
      </g>
      <path v-for="(trace,i) in traceLines" :key="i" :d="trace.path" :style="{color:trace.color}" :class="trace.dashed?'solid-hidden-edge':'solid-edge'" class="piece-geometry" />
      <path v-for="(trace,i) in (editable&&remove&&workshop?traceLines:[])" :key="'erase'+i" :d="trace.path" class="piece-trace-hit piece-trace-erase-hit"
        @click.stop="!discardClick&&!panMode&&emit('eraseTrace',i)" />
      <path v-if="extrusionOutline" :d="extrusionOutline" class="piece-operation-preview piece-extrusion-preview" />
      <path v-if="selectionOutline" :d="selectionOutline" class="piece-geometry-selection" />
      <path v-if="selectedOutline" :d="selectedOutline" class="piece-operation-origin" />
      <path v-if="operationOutline" :d="operationOutline" class="piece-operation-preview" :class="{'piece-target-remove':operationRemoves}" />
      <path v-if="cellOutline" :d="cellOutline" class="piece-target" :class="{'piece-target-remove':remove}" />
      <path v-if="shapeOutline" :d="shapeOutline" class="piece-shape-preview" :style="{color:workshop?.color}" />
      <path v-if="draftLine" :d="draftLine" class="solid-hidden-edge piece-geometry" />
      <rect v-if="marker" :x="marker[0]-.045" :y="marker[1]-.045" width=".09" height=".09" class="piece-cursor" />
      <g v-if="editable&&!workshop?.vertex&&!workshop?.orbit">
        <rect v-for="({ u, v, row }, i) in grid" :key="i" :x="u" :y="row" width="1" height="1"
          class="solid-cell-hit" :data-cell-index="i" :data-hover-cell="cellKey(fromView(u,v))" role="button" :tabindex="focusCell === i ? 0 : -1"
          :aria-label="`${remove ? 'Quitar' : 'Añadir'} bloque ${fromView(u, v).join(', ')}`"
          :aria-pressed="occupied(u, v)" @pointerdown.prevent @focus="focusCell = i;emit('preview',fromView(u,v),projection?.depth)" @blur="emit('preview',null)"
          @click.stop="focusCell = i; selectOrEdit(u,v)"
          @keydown="navigate($event, i, u, v)" />
      </g>
      <template v-if="editable && (pickMode==='select'||pickMode==='solid'||remove)">
        <template v-for="(shape,i) in customFaces" :key="'select-shape'+i">
          <polygon v-if="shape.polygon&&(!remove||shape.shapeId)" :points="shape.polygon" class="piece-select-hit"
            @click="remove&&shape.shapeId ? eraseExtrusion($event,shape.shapeId) : pick($event,{cell:shape.cell,axis:projection!.depth,dir:projection!.sign,shapeId:shape.shapeId},true)" />
        </template>
        <path v-for="(trace,i) in (pickMode==='select'?traceLines:[])" :key="'select-trace'+i" :d="trace.path" class="piece-trace-hit"
          @click.stop="emit('selectGeometry',{trace:i})" />
      </template>
      <path v-for="({profile,path},i) in (pickMode==='cube'||activeProfile?profilePaths:[])" :key="'profile'+i"
        :d="path" :class="['piece-profile-hit',{'piece-profile-active':activeProfile?.traces[0]===profile.traces[0],'piece-profile-inactive':!!activeProfile&&activeProfile.traces[0]!==profile.traces[0]}]"
        :tabindex="activeProfile ? -1 : 0" :role="activeProfile ? undefined : 'button'"
        :aria-label="`Perfil cerrado ${i+1}, plano perpendicular a ${axes[profile.axis]}`"
        @click="!activeProfile&&($event.stopPropagation(),pickProfile(profile))"
        @keydown.enter.prevent.stop="!activeProfile&&pickProfile(profile)"
        @keydown.space.prevent.stop="!activeProfile&&pickProfile(profile)" />
    </svg>
    <svg v-else ref="isoSvg" :viewBox="viewBox" class="solid-drawing iso-drawing"
      :class="{ 'iso-moving': dragging, 'iso-pan': panMode }" aria-label="Perspectiva isométrica"
      tabindex="0" @keydown="navigateCamera"
      @wheel.prevent="zoom($event.deltaY < 0 ? 1.15 : 1 / 1.15)" @contextmenu.prevent @dragstart.prevent
      @click="workClick" @pointerleave="emit('preview',null)" @pointerdown="startDrag" @pointermove="moveDrag($event);inspect($event)" @pointerup="endDrag"
      @pointercancel="endDrag" @lostpointercapture="endDrag">
      <defs>
        <pattern :id="hatch" width=".19" height=".19" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <rect width=".19" height=".19" class="solid-cap-base" /><path d="M0 0v.19" class="solid-hatch-line" />
        </pattern>
      </defs>
      <polygon v-for="({ u, v }, index) in (workshop?.grid===false?[]:grid)" :key="index" :points="gridTile(u, v)" :data-hover-cell="standardFloor?cellKey(fromView(u,v)):undefined"
        :class="['iso-floor', { 'iso-editable': editable && !panMode && standardFloor }]" @click="!pickMode&&!directExtrusion&&standardFloor&&(workshop ? (!discardClick&&!panMode&&emit('edit',fromView(u,v),2)) : editIso(fromView(u,v)))" />
      <path v-if="planeOutline" :d="planeOutline" class="piece-plane" />
      <path v-if="planeGrid" :d="planeGrid" class="solid-grid-line piece-geometry" />
      <g v-if="workshop?.axes" class="piece-geometry">
        <g v-for="axis in isoAxes" :key="axis.name" :data-axis="axis.name"><path :d="axis.path" class="piece-axis" /><text :x="axis.end[0]" :y="axis.end[1]">{{ axis.name }}</text></g>
      </g>
      <g v-for="item in isoFaces" :key="item.key">
        <polygon v-if="item.polygon" :points="item.polygon" :data-hover-cell="pickMode ? cellKey(item.cell) : facePicking&&item.face?cellKey(remove?item.face.cell:displaced(item.face.cell,item.face.axis,item.face.dir)):undefined"
          :data-hover-axis="facePicking||pickMode?item.face?.axis:undefined" :fill="item.face?.cap ? `url(#${hatch})` : undefined"
          :class="[item.face?.cap ? 'iso-cap' : item.face ? `iso-axis-${item.face.axis}` : 'piece-face', { 'iso-editable': editable && !panMode && (facePicking || (pickMode && (item.face || pickMode!=='cube'))) }]"
          :style="!item.face?.cap ? {fill:item.color ?? cubeColors?.get(cellKey(item.cell))} : undefined" @click="remove&&item.shapeId ? eraseExtrusion($event,item.shapeId) : pickMode ? pick($event,item.face??{cell:item.cell,axis:2,dir:1,shapeId:item.shapeId},!item.face) : facePicking&&item.face&&changeFace(item.face)" />
        <path :d="item.path??item.outline" class="solid-edge" pointer-events="none" />
      </g>
      <path v-if="hiddenEdges" :d="hiddenEdges" class="solid-hidden-edge piece-hidden piece-geometry" />
      <path v-for="(trace,i) in traceLines" :key="i" :d="trace.path" :style="{color:trace.color}" :class="trace.dashed?'solid-hidden-edge':'solid-edge'" class="piece-geometry" />
      <path v-for="(trace,i) in (editable&&remove&&workshop?traceLines:[])" :key="'erase'+i" :d="trace.path" class="piece-trace-hit piece-trace-erase-hit"
        @click.stop="!discardClick&&!panMode&&emit('eraseTrace',i)" />
      <path v-if="extrusionOutline" :d="extrusionOutline" class="piece-operation-preview piece-extrusion-preview" />
      <path v-if="selectionOutline" :d="selectionOutline" class="piece-geometry-selection" />
      <path v-if="selectedOutline" :d="selectedOutline" class="piece-operation-origin" />
      <path v-if="operationOutline" :d="operationOutline" class="piece-operation-preview" :class="{'piece-target-remove':operationRemoves}" />
      <path v-if="cellOutline" :d="cellOutline" class="piece-target" :class="{'piece-target-remove':remove}" />
      <path v-if="shapeOutline" :d="shapeOutline" class="piece-shape-preview" :style="{color:workshop?.color}" />
      <path v-if="draftLine" :d="draftLine" class="solid-hidden-edge piece-geometry" />
      <rect v-if="marker" :x="marker[0]-.045" :y="marker[1]-.045" width=".09" height=".09" class="piece-cursor" />
      <path v-for="(trace,i) in (editable&&pickMode==='select'?traceLines:[])" :key="'select-trace'+i" :d="trace.path"
        class="piece-trace-hit" @click.stop="!discardClick&&!panMode&&emit('selectGeometry',{trace:i})" />
      <path v-for="({profile,path},i) in (pickMode==='cube'||activeProfile?profilePaths:[])" :key="'profile'+i"
        :d="path" :class="['piece-profile-hit',{'piece-profile-active':activeProfile?.traces[0]===profile.traces[0],'piece-profile-inactive':!!activeProfile&&activeProfile.traces[0]!==profile.traces[0]}]"
        :tabindex="activeProfile ? -1 : 0" :role="activeProfile ? undefined : 'button'"
        :aria-label="`Perfil cerrado ${i+1}, plano perpendicular a ${axes[profile.axis]}`"
        @click="!activeProfile&&($event.stopPropagation(),pickProfile(profile))"
        @keydown.enter.prevent.stop="!activeProfile&&pickProfile(profile)"
        @keydown.space.prevent.stop="!activeProfile&&pickProfile(profile)" />
    </svg>
  </section>
</template>
