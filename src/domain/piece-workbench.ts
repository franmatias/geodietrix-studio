import { PolygonSchema, polygonSideLimit } from './polygon'
import { axisIndices, cellKey, displaced, size, unique, type Axis, type Cell } from './solid'

export const solids = {
  cube:'Cubo', slab:'Losa', wedge:'Cuña', corner:'Tetraedro de esquina', pyramid:'Pirámide',
  cylinder:'Cilindro', cone:'Cono', sphere:'Esfera', hemisphere:'Semiesfera',
  quarter:'Cuarto de cilindro', hex:'Prisma hexagonal', tube:'Tubo',
} as const
export const traces={segment:'Segmento', axis:'Eje', circle:'Circunferencia', triangle:'Triángulo', arc:'Arco'} as const
export type SolidKind=keyof typeof solids
export type TraceKind=keyof typeof traces
export const modelingTools={select:'Selector',extrude:'Empujar/Tirar',follow:'Sígueme',move:'Mover'} as const
export type Tool=SolidKind|TraceKind|keyof typeof modelingTools|'erase'|'orbit'
export type BlockFace={shapeId?:string;cell:Cell;axis:Axis;dir:1|-1}
export type ExtrusionProfile={points:Cell[];axis:Axis;traces:number[];color:string}
export type Placement={extrusion?:{id:string;outline:Cell[];depth:number};scale?:number;rotation?:Cell;inverted?:boolean;cell:Cell;kind:SolidKind;axis:Axis;turn:number;color:string}
export type Trace={scale?:number;angle?:number;kind:TraceKind;start:Cell;end?:Cell;axis:Axis;turn:number;color:string}
export type PieceSelection={cell:Cell;shapeId?:string;trace?:never}|{trace:number;cell?:never}
export const isGridCube=(shape:Placement)=>shape.kind==='cube'&&!shape.extrusion&&(shape.scale??1)===1&&(!shape.rotation||shape.rotation.every(n=>n%90===0))
export type Piece={blocks:Cell[];shapes:Placement[];traces:Trace[];dimensions:Cell}
export const defaultDimensions:Cell=[size,size,size]
export const emptyPiece=(blocks:Cell[]=[]):Piece=>({blocks,shapes:[],traces:[],dimensions:[...defaultDimensions]})
export const inGrid=(p:Cell,dimensions:Cell,vertex=false)=>p.every((n,i)=>Number.isInteger(n)&&n>=0&&n<dimensions[i]+Number(vertex))
export const otherAxes=(axis:Axis)=>axisIndices.filter(i=>i!==axis)
export const colorValues=['#38856d','#3282ac','#a16928','#a35270','#7765a8','#687585'] as const
const validColor=(value:string)=>/^#[0-9a-f]{6}$/i.test(value)
const isPoint=(p:Cell)=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)
export const validScale=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=.1&&n<=10
const isAxis=(axis:Axis)=>axisIndices.includes(axis)
function validOutline(points:Cell[],axis:Axis){
  if(points.length<3||points.length>polygonSideLimit||!points.every(p=>isPoint(p)&&Math.abs(p[axis]-points[0][axis])<1e-7))return false
  const [u,v]=otherAxes(axis)
  return PolygonSchema.safeParse({kind:'free',vertices:points.map(p=>[p[u],p[v]])}).success
}
function validExtrusion(placement:Placement){
  const solid=placement.extrusion
  return !solid || (typeof solid.id==='string'&&Number.isFinite(solid.depth)&&Math.abs(solid.depth)>0&&Math.abs(solid.depth)<=12&&
    Array.isArray(solid.outline)&&validOutline(solid.outline,placement.axis))
}
export function planarProfiles(traces:Trace[]):ExtrusionProfile[]{
  const profiles:ExtrusionProfile[]=[]
  const planes=new Map<string,Map<string,{point:Cell;edges:{index:number;to:string}[]}>>()
  const key=(point:Cell)=>point.map(n=>Math.round(n*1e7)).join(',')
  for(const [index,trace] of traces.entries()){
    if(trace.kind==='circle'||trace.kind==='triangle'){
      profiles.push({points:tracePath(trace).slice(0,-1),axis:trace.axis,traces:[index],color:trace.color})
      continue
    }
    if(trace.kind!=='segment'||!trace.end)continue
    const [a,b]=tracePath(trace)
    const plane=trace.axis+':'+a[trace.axis]
    const graph=planes.get(plane)??new Map()
    planes.set(plane,graph)
    for(const [p,q] of [[a,b],[b,a]]){
      const id=key(p),to=key(q)
      if(id===to)continue
      const vertex=graph.get(id)??{point:p,edges:[]}
      vertex.edges.push({index,to})
      graph.set(id,vertex)
    }
  }
  for(const graph of planes.values()){
    const used=new Set<number>()
    for(const [start,vertex] of graph){
      if(vertex.edges.length!==2||used.has(vertex.edges[0].index))continue
      const points:Cell[]=[],indices:number[]=[]
      let current=start
      while(points.length<=polygonSideLimit){
        const node=graph.get(current)
        if(node?.edges.length!==2)break
        const edge=node.edges.find(edge=>!used.has(edge.index))
        if(!edge)break
        points.push(node.point)
        indices.push(edge.index)
        used.add(edge.index)
        current=edge.to
        if(current===start){
          const trace=traces[indices[0]]
          if(validOutline(points,trace.axis))profiles.push({points,axis:trace.axis,traces:indices,color:trace.color})
          break
        }
      }
    }
  }
  return profiles
}
export function profileCenter(profile:ExtrusionProfile):Cell {
  return axisIndices.map(i=>profile.points.reduce((sum,p)=>sum+p[i]/profile.points.length,0)) as Cell
}
export function extrudeProfile(profile:ExtrusionProfile,depth:number,dimensions:Cell,id:string):Placement|null {
  if(!Number.isFinite(depth)||Math.abs(depth)<.01||Math.abs(depth)>12)return null
  const cell=profileCenter(profile).map((n,i)=>Math.max(0,Math.min(dimensions[i]-1,Math.floor(n)))) as Cell
  return {cell,kind:'cube',axis:profile.axis,turn:0,color:profile.color,
    extrusion:{id,depth,outline:profile.points.map(point=>point.map((n,i)=>n-cell[i]) as Cell)}}
}
export const matchesPlacement=(item:{cell:Cell;shapeId?:string},shape:Placement)=>
  item.shapeId ? shape.extrusion?.id===item.shapeId : !shape.extrusion&&cellKey(item.cell)===cellKey(shape.cell)

export function readPiece(data:unknown):Piece|null {
  if(Array.isArray(data))return data.every(p=>isPoint(p)&&inGrid(p,defaultDimensions))?emptyPiece(data):null
  if(!data||typeof data!=='object')return null
  const p=data as Piece
  if(!isPoint(p.dimensions)||!p.dimensions.every(n=>Number.isInteger(n)&&n>=2&&n<=12)||
    !Array.isArray(p.blocks)||!Array.isArray(p.shapes)||!Array.isArray(p.traces)||p.traces.length>1000)return null
  const {dimensions}=p
  if(!p.blocks.every(c=>isPoint(c)&&inGrid(c,dimensions))||
    !p.shapes.every(s=>s&&Object.hasOwn(solids,s.kind)&&isPoint(s.cell)&&inGrid(s.cell,dimensions)&&isAxis(s.axis)&&Number.isInteger(s.turn)&&validColor(s.color)&&validExtrusion(s)&&(s.scale===undefined||validScale(s.scale))&&(s.rotation===undefined||isPoint(s.rotation)))||
    !p.traces.every(t=>t&&Object.hasOwn(traces,t.kind)&&isAxis(t.axis)&&Number.isInteger(t.turn)&&validColor(t.color)&&(t.scale===undefined||validScale(t.scale))&&(t.angle===undefined||Number.isFinite(t.angle))&&isPoint(t.start)&&
      inGrid(t.start,dimensions,t.kind==='axis'||t.kind==='segment')&&
      (t.kind==='axis'||t.kind==='segment'?!!t.end&&isPoint(t.end)&&inGrid(t.end,dimensions,true)&&t.start[t.axis]===t.end[t.axis]&&cellKey(t.start)!==cellKey(t.end):!t.end)))return null
  return p
}

type Mesh={faces:Cell[][]; lines:Cell[][]}
function ring(count:number,radius:number,height:number,from=0,sweep=2*Math.PI){
  return Array.from({length:count},(_,i):Cell=>[.5+radius*Math.cos(from+sweep*i/(sweep===2*Math.PI?count:count-1)),.5+radius*Math.sin(from+sweep*i/(sweep===2*Math.PI?count:count-1)),height])
}
function between(a:Cell[],b:Cell[]):Cell[][]{
  return a.map((p,i)=>{const j=(i+1)%a.length;return [p,a[j],b[j],b[i]]})
}
const closed=(points:Cell[])=>[...points,points[0]]
function prism(a:Cell[],b:Cell[],showSides=true):Mesh{
  return {faces:[a,b,...between(a,b)],lines:[closed(a),closed(b),...(showSides?a.map((p,i)=>[p,b[i]]):[])]}
}
function template(kind:SolidKind):Mesh{
  const a:Cell[]=[[0,0,0],[1,0,0],[1,1,0],[0,1,0]]
  if(kind==='cube'||kind==='slab'||kind==='wedge'){
    const b=a.map(([x,y]):Cell=>[x,y,kind==='slab'?.5:kind==='wedge'?x:1])
    return prism(a,b)
  }
  if(kind==='corner'||kind==='pyramid'){
    const base=kind==='corner'?[a[0],a[1],a[3]]:a
    const peak:Cell=kind==='corner'?[0,0,1]:[.5,.5,1]
    return {faces:[base,...base.map((p,i)=>[p,base[(i+1)%base.length],peak])],lines:[closed(base),...base.map(p=>[p,peak])]}
  }
  if(kind==='sphere'||kind==='hemisphere'){
    const full=kind==='sphere'
    const rings=Array.from({length:9},(_,i)=>{
      const phi=(full?i/8-.5:i/16)*Math.PI
      return ring(20,.5*Math.cos(phi),(full?.5:0)+.5*Math.sin(phi))
    })
    return {faces:[...(!full?[rings[0]]:[]),...rings.slice(1).flatMap((b,i)=>between(rings[i],b))],
      lines:full?[]:[closed(rings[0])]}
  }
  if(kind==='quarter'){
    const cap=(z:number):Cell[]=>[[0,0,z],...Array.from({length:17},(_,i):Cell=>[Math.cos(i*Math.PI/32),Math.sin(i*Math.PI/32),z])]
    const low=cap(0),high=cap(1)
    const result=prism(low,high,false)
    result.lines.push(...[0,1,17].map(i=>[low[i],high[i]]))
    return result
  }
  const count=kind==='hex'?6:24
  const low=ring(count,.5,0),high=ring(count,kind==='cone'?0:.5,1)
  if(kind==='tube'){
    const a=ring(count,.28,0),b=ring(count,.28,1)
    return {faces:[...between(low,high),...between(a,b),...between(low,a),...between(high,b)],
      lines:[closed(low),closed(high),closed(a),closed(b)]}
  }
  return prism(low,high,kind==='hex')
}
const meshes=new Map<SolidKind,Mesh>()
function orient(p:Cell,origin:Cell,axis:Axis,turn:number):Cell{
  const [u,v]=otherAxes(axis)
  let [x,y]=p
  for(let i=0;i<((turn%4+4)%4);i++)[x,y]=[1-y,x]
  const out:Cell=[...origin]
  out[u]+=x;out[v]+=y;out[axis]+=p[2]
  return out
}
function transform(point:Cell,pivot:Cell,scale=1,rotation?:Cell):Cell {
  const offset=point.map((n,i)=>(n-pivot[i])*scale) as Cell
  if(rotation)for(const axis of axisIndices){
    if(!rotation[axis])continue
    const u=(axis+1)%3,v=(axis+2)%3
    const angle=rotation[axis]*Math.PI/180
    const a=offset[u],b=offset[v]
    offset[u]=a*Math.cos(angle)-b*Math.sin(angle)
    offset[v]=a*Math.sin(angle)+b*Math.cos(angle)
  }
  return offset.map((n,i)=>n+pivot[i]) as Cell
}
export function traceRotation(axis:Axis,angle:number):Cell {
  return axisIndices.map(i=>i===axis?angle:0) as Cell
}
export function shapeMesh(shape:Placement):Mesh{
  if(shape.extrusion){
    const base=shape.extrusion.outline.map(p=>p.map((n,i)=>n+shape.cell[i]) as Cell)
    const cap=base.map(p=>displaced(p,shape.axis,shape.extrusion!.depth))
    const pivot=axisIndices.map(i=>base.reduce((sum,p)=>sum+p[i]/base.length,0)+(i===shape.axis?shape.extrusion!.depth/2:0)) as Cell
    const mesh=prism(base,cap,base.length<=12)
    const convert=(paths:Cell[][])=>paths.map(path=>path.map(p=>transform(p,pivot,shape.scale,shape.rotation)))
    return {faces:convert(mesh.faces),lines:convert(mesh.lines)}
  }
  let mesh=meshes.get(shape.kind)
  if(!mesh){mesh=template(shape.kind);meshes.set(shape.kind,mesh)}
  const pivot=shape.cell.map(n=>n+.5) as Cell
  const convert=(paths:Cell[][])=>paths.map(path=>path.map(p=>
    transform(orient(shape.inverted?[p[0],p[1],1-p[2]]:p,shape.cell,shape.axis,shape.turn),pivot,shape.scale,shape.rotation)))
  return {faces:convert(mesh.faces),lines:convert(mesh.lines)}
}
export function tracePath(trace:Trace):Cell[]{
  if(trace.end){
    const end=trace.end
    const pivot=trace.start.map((n,i)=>(n+end[i])/2) as Cell
    return [trace.start,end].map(p=>transform(p,pivot,trace.scale,traceRotation(trace.axis,trace.angle??0)))
  }
  const points=trace.kind==='triangle'?closed(ring(3,.46,0,Math.PI/2)):
    trace.kind==='arc'?ring(25,.46,0,0,Math.PI*1.5):closed(ring(32,.46,0))
  const pivot=trace.start.map((n,i)=>n+(i===trace.axis?0:.5)) as Cell
  return points.map(p=>transform(orient(p,trace.start,trace.axis,trace.turn),pivot,trace.scale,traceRotation(trace.axis,trace.angle??0)))
}

/** Compare the occupied geometry, including equivalent rotations of symmetric solids. */
export function samePlacements(expected:Placement[], actual:Placement[]) {
  if(expected.length!==actual.length)return false
  function signature(shape:Placement) {
    const points=shapeMesh(shape).faces.flat().map(p=>p.map(n=>Math.round(n*1e6)).join(','))
    return shape.kind+':'+[...new Set(points)].sort().join(';')
  }
  const keys=actual.map(signature).sort()
  return expected.map(signature).sort().every((key,i)=>key===keys[i])
}

export function preferredPathPlane(face:BlockFace):Axis {
  return face.axis===2?1:2
}

function occupied(piece:Piece) {
  return new Set([...piece.blocks,...piece.shapes.filter(shape=>!shape.extrusion).map(shape=>shape.cell)].map(cellKey))
}

export function moveSolid(piece:Piece, origin:Cell, destination:Cell, axis?:Axis, shapeId?:string):Piece|null {
  const target=axis===undefined?destination:displaced(origin,axis,destination[axis]-origin[axis])
  if(!inGrid(target,piece.dimensions)||cellKey(target)===cellKey(origin))return null
  if(shapeId)return {...piece,shapes:piece.shapes.map(shape=>shape.extrusion?.id===shapeId?{...shape,cell:target}:shape)}
  if(occupied(piece).has(cellKey(target)))return null
  const key=cellKey(origin)
  if(!occupied(piece).has(key))return null
  return {...piece,blocks:piece.blocks.map(cell=>cellKey(cell)===key?target:cell),
    shapes:piece.shapes.map(shape=>!shape.extrusion&&cellKey(shape.cell)===key?{...shape,cell:target}:shape)}
}

export function extrudedCells(piece:Piece,face:BlockFace,distance:number,wholeFace:boolean):Cell[]|null {
  if(!Number.isInteger(distance)||!distance||Math.abs(distance)>piece.dimensions[face.axis])return null
  const {cell,axis,dir}=face
  const cubes=new Set([...piece.blocks,...piece.shapes.filter(isGridCube).map(shape=>shape.cell)].map(cellKey))
  const filled=occupied(piece)
  const exposed=(point:Cell)=>cubes.has(cellKey(point))&&!filled.has(cellKey(displaced(point,axis,dir)))
  if(!exposed(cell))return null
  const patch=new Map([[cellKey(cell),cell]])
  if(wholeFace)for(const point of patch.values())for(const lateral of otherAxes(axis))for(const step of [-1,1]){
    const neighbor=displaced(point,lateral,step)
    if(!patch.has(cellKey(neighbor))&&exposed(neighbor))patch.set(cellKey(neighbor),neighbor)
  }
  const cells=[...patch.values()].flatMap(point=>Array.from({length:Math.abs(distance)},(_,i)=>
    displaced(point,axis,(distance>0?i+1:-i)*dir)))
  return cells.every(point=>inGrid(point,piece.dimensions)&&(distance>0?!filled.has(cellKey(point)):cubes.has(cellKey(point))))?cells:null
}

export function sweptCells(piece:Piece,face:BlockFace,waypoints:Cell[]):Cell[]|null {
  let last=face.cell
  const cells:Cell[]=[]
  const filled=occupied(piece)
  for(const [index,next] of waypoints.entries()){
    if(!inGrid(next,piece.dimensions))return null
    const changes=axisIndices.filter(axis=>next[axis]!==last[axis])
    if(changes.length!==1)return null
    const axis=changes[0],step=Math.sign(next[axis]-last[axis])
    if(index===0&&(axis!==face.axis||step!==face.dir))return null
    while(last[axis]!==next[axis]){
      last=displaced(last,axis,step)
      if(filled.has(cellKey(last)))return null
      cells.push(last)
    }
  }
  return unique(cells)
}
