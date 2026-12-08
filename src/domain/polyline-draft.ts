import { computed, ref } from 'vue'
import type { Coordinates } from './project'
import { add, distance, edgeTangent, emptyEdge, polylineGeometry, scale, sub, throughBulge, type Polyline } from './polyline'

export function usePolylineDraft(save:(polyline:Polyline)=>boolean, report:(text:string)=>void) {
  const shape=ref<Polyline>({vertices:[],edges:[],closed:false})
  const mode=ref<'line'|'three-point'|'tangent'>('line')
  const lock=ref<'ortho'|'polar'|'relative'>('polar')
  const length=ref<number|string>('')
  const degrees=ref<number|string>('')
  const middle=ref<Coordinates|null>(null)
  const cursor=ref<Coordinates|null>(null)
  const shift=ref(false)
  const active=computed(()=>shape.value.vertices.length>0)
  function reset(){
    shape.value={vertices:[],edges:[],closed:false}
    cursor.value=null; middle.value=null; length.value=''; degrees.value=''
  }
  function previousDirection(){
    const {vertices,edges}=shape.value, edge=edges.at(-1)
    return edge ? edgeTangent(vertices.at(-2)!,vertices.at(-1)!,edge.bulge,true) : 0
  }
  function target(at:Coordinates) {
    const start=shape.value.vertices.at(-1)!
    const delta=sub(at,start), base=previousDirection()
    let bearing=delta.some(Boolean)?Math.atan2(delta[1],delta[0]):base
    if(degrees.value!=='' && Number.isFinite(+degrees.value))bearing=base+Number(degrees.value)*Math.PI/180
    else if(shift.value){
      const offset=lock.value==='relative'?base:0, step=lock.value==='polar'?Math.PI/4:Math.PI/2
      bearing=offset+Math.round((bearing-offset)/step)*step
    }
    const size=Number(length.value)>0?Number(length.value):Math.hypot(...delta)
    return add(start,scale([Math.cos(bearing),Math.sin(bearing)],size))
  }
  function edgeFor(end:Coordinates) {
    const start=shape.value.vertices.at(-1)!
    if(mode.value==='line')return emptyEdge
    if(mode.value==='three-point'){
      const bulge=middle.value&&throughBulge(start,middle.value,end)
      return bulge===null?null:{...emptyEdge,bulge}
    }
    const delta=Math.atan2(end[1]-start[1],end[0]-start[0])-previousDirection()
    const half=Math.atan2(Math.sin(delta),Math.cos(delta))
    const bulge=Math.tan(half/2)
    return Math.abs(bulge)>100?null:{...emptyEdge,bulge}
  }
  function track(at:Coordinates,shiftDown:boolean){cursor.value=at;shift.value=shiftDown}
  function finish(close:boolean, closeByClick=false) {
    const {vertices,edges}=shape.value
    if(vertices.length<(close?3:2))return
    const closing=closeByClick ? edgeFor(vertices[0]) : emptyEdge
    if(close&&!closing){report('Ajusta el arco de cierre o usa Cerrar polilínea para unir con una recta.');return}
    if(save({vertices:[...vertices],edges:close?[...edges,closing!]:[...edges],closed:close}))reset()
  }
  function addPoint(at:Coordinates,shiftDown=false, hitRadius=0) {
    track(at,shiftDown)
    const {vertices,edges}=shape.value
    if(!vertices.length){vertices.push([...at]);return}
    if(vertices.length>=3&&hitRadius>0&&distance(at,vertices[0])<=hitRadius&&(mode.value!=='three-point'||middle.value)){
      finish(true,true);return
    }
    const start=vertices.at(-1)!
    if(mode.value==='three-point'&&!middle.value){
      if(distance(start,at)>1e-7)middle.value=at
      return
    }
    const end=target(at)
    if(distance(start,end)<=1e-7)return
    if(vertices.length>=3&&distance(vertices[0],end)<=1e-7){
      finish(true,true);return
    }
    if(vertices.length>=500){report('Has alcanzado el límite de vértices. Termina o cierra la polilínea.');return}
    const edge=edgeFor(end)
    if(!edge){report('Elige un punto que defina un arco válido.');return}
    vertices.push(end);edges.push({...edge})
    middle.value=null;length.value='';degrees.value=''
    report('')
  }
  function undo(){
    if(middle.value)middle.value=null
    else if(shape.value.vertices.length){shape.value.vertices.pop();shape.value.edges.pop()}
    report('')
  }
  const preview=computed(()=>{
    const {vertices,edges}=shape.value
    if(!vertices.length)return ''
    if(!cursor.value)return polylineGeometry(shape.value).path
    const end=mode.value==='three-point'&&!middle.value?cursor.value:target(cursor.value)
    if(distance(vertices.at(-1)!,end)<=1e-7)return polylineGeometry(shape.value).path
    return polylineGeometry({vertices:[...vertices,[...end]],edges:[...edges,edgeFor(end)??emptyEdge],closed:false}).path
  })
  return {shape,mode,lock,length,degrees,middle,cursor,shift,active,reset,track,finish,addPoint,undo,preview}
}
