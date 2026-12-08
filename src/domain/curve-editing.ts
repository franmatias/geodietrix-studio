import { bulgeFromGrip, edgeAt } from './polyline'
import { circularArc } from './geometry'
import { getCircleRadius, type Coordinates, type Entity, type Project } from './project'
import { movePolygonVertex, polygonVertices } from './polygon'
import { splineHandle } from './annotations'

export type CurveGrip = { id:string; label:string; at:Coordinates; anchor?: Coordinates }
const bearing = (center:Coordinates, point:Coordinates) => Math.atan2(point[1]-center[1],point[0]-center[0])
const polar = (center:Coordinates, angle:number, radius:number):Coordinates =>
  [center[0]+radius*Math.cos(angle),center[1]+radius*Math.sin(angle)]
const minimum = (n:number) => Math.max(.01,Math.abs(n))

function point(project:Project,id:string):Coordinates|null{
  const entity=project.scene.entities[id]
  return entity?.type==='point'&&entity.available!==false?entity.at:null
}

export function curveGrips(project:Project,entity:Entity):CurveGrip[]{
  if(entity.type==='conic'){
    const c=entity.curve, angle=c.angle??0
    const major=c.kind==='parabola'?c.p:c.a
    const minor=c.kind==='parabola'?c.extent:c.b
    const across=angle+Math.PI/2
    return [{id:'center',label:c.kind==='parabola'?'Mover vértice':'Mover centro',at:c.origin},
      {id:'major',label:c.kind==='parabola'?'Ajustar distancia al foco':'Ajustar semieje A',at:polar(c.origin,angle,major)},
      {id:'minor',label:c.kind==='parabola'?'Ajustar semiancho':'Ajustar semieje B',at:polar(c.origin,across,minor)},
      {id:'angle',label:'Girar cónica',at:polar(c.origin,angle,major+Math.max(3,major*.25))}]
  }
  if(entity.type==='circle'){
    const center=point(project,entity.center), radius=getCircleRadius(project,entity)
    if(center&&radius) return [{id:'radius',label:'Ajustar radio',at:polar(center,Math.PI/4,radius)}]
  }
  if(entity.type==='arc'){
    const center=point(project,entity.center), start=point(project,entity.from), end=point(project,entity.to)
    const arc=center&&start&&end?circularArc(center,start,end,entity.ccw,entity.arc):null
    if(center&&arc)return [
      {id:'radius',label:'Ajustar radio del arco',at:polar(center,arc.angle+arc.sweep/2,arc.radius)},
      {id:'sweep',label:'Ajustar amplitud del arco',at:entity.arc?.direction==='before'?arc.start:arc.end},
    ]
  }
  if(entity.type==='polyline'){
    const {vertices,edges}=entity.polyline
    return [
      ...vertices.map((at,i)=>({id:'vertex-'+i,label:'Mover vértice '+(i+1),at})),
      ...edges.map((edge,i)=>({id:'edge-'+i,label:'Ajustar flecha del tramo '+(i+1),at:edgeAt(vertices[i],vertices[(i+1)%vertices.length],edge.bulge,.5)})),
    ]
  }
  if(entity.type==='closed-curve'||entity.type==='polygon'){
    const vertices=entity.type==='polygon'?polygonVertices(entity.polygon):entity.vertices
    const grips: CurveGrip[] = vertices.map((at,i)=>({id:`vertex-${i}`,label:`Mover vértice ${i+1}`,at}))
    if (entity.type === 'closed-curve') vertices.forEach((at,index) => grips.push({
      id: `tangent-${index}`, label: `Ajustar tangente del vértice ${index+1}`,
      anchor: at, at: splineHandle(vertices,index,entity.handles),
    }))
    return grips
  }
  if(entity.type==='technical'&&(entity.recipe.mode==='ellipseIsometric'||entity.recipe.mode==='ovoid')){
    const a=point(project,entity.refs[0]),b=point(project,entity.refs[1])
    if(a&&b){
      const angle=bearing(a,b)+(entity.recipe.mode==='ovoid'?Math.PI/2:0)
      return [{id:'size',label:'Ajustar tamaño del óvalo',at:polar(a,angle,entity.recipe.values[0])}]
    }
  }
  return []
}

export function adjustCurve(project:Project,entity:Entity,handle:string,at:Coordinates):Entity|null{
  if(!at.every(Number.isFinite))return null
  if(entity.type==='conic'){
    const c=entity.curve, angle=c.angle??0
    const [dx,dy]=[at[0]-c.origin[0],at[1]-c.origin[1]]
    const major=minimum(dx*Math.cos(angle)+dy*Math.sin(angle))
    const minor=minimum(-dx*Math.sin(angle)+dy*Math.cos(angle))
    if(handle==='center')return {...entity,curve:{...c,origin:[...at]}}
    if(handle==='angle')return {...entity,curve:{...c,angle:bearing(c.origin,at)}}
    if(handle==='major')return {...entity,curve:c.kind==='parabola'?{...c,p:major}:{...c,a:major}}
    if(handle==='minor')return {...entity,curve:c.kind==='parabola'?{...c,extent:minor}:{...c,b:minor}}
  }
  if(entity.type==='circle'||entity.type==='arc'){
    const center=point(project,entity.center)
    if(!center)return null
    const radius=minimum(Math.hypot(at[0]-center[0],at[1]-center[1]))
    if(entity.type==='circle'&&handle==='radius')return {...entity,radius}
    if(entity.type==='arc'&&handle==='radius')return {...entity,arc:{...entity.arc,radius}}
    const anchor=entity.type==='arc'&&point(project,entity.from)
    if(entity.type==='arc'&&handle==='sweep'&&anchor){
      const side=entity.arc?.direction??'after'
      const sign=(entity.ccw?1:-1)*(side==='before'?-1:1)
      const raw=(bearing(center,at)-bearing(center,anchor))*180/Math.PI*sign
      const sweep=((raw%360)+360)%360*(side==='both'?2:1)
      return {...entity,arc:{...entity.arc,direction:side,degrees:Math.max(.01,Math.min(359.99,sweep))}}
    }
  }
  if(entity.type==='polyline'){
    const {vertices,edges}=entity.polyline
    const index=Number(handle.split('-')[1])
    if(handle.startsWith('vertex-')&&vertices[index])
      return {...entity,polyline:{...entity.polyline,vertices:vertices.map((p,i)=>i===index?[...at]:p)}}
    if(handle.startsWith('edge-')&&edges[index]){
      const bulge=bulgeFromGrip(vertices[index],vertices[(index+1)%vertices.length],at)
      return {...entity,polyline:{...entity.polyline,edges:edges.map((edge,i)=>i===index?{...edge,bulge}:edge)}}
    }
  }
  if(entity.type==='polygon'&&handle.startsWith('vertex-')){
    const polygon=movePolygonVertex(entity.polygon,Number(handle.slice(7)),at)
    return polygon?{...entity,polygon}:null
  }
  if(entity.type==='closed-curve'&&(handle.startsWith('vertex-')||handle.startsWith('tangent-'))){
    const index=Number(handle.split('-')[1])
    const vertex=entity.vertices[index]
    if (!vertex) return null
    const handles=entity.vertices.map((_, i) => entity.handles?.[i] ?? null)
    if (handle.startsWith('tangent-')) {
      handles[index]=[...at]
      return {...entity,handles}
    }
    const previous=handles[index]
    if(previous) handles[index]=[previous[0]+at[0]-vertex[0],previous[1]+at[1]-vertex[1]]
    return {...entity,handles,vertices:entity.vertices.map((point,i)=>i===index?[...at]:point)}
  }
  if(entity.type==='technical'&&handle==='size'){
    const anchor=point(project,entity.refs[0])
    const direction=point(project,entity.refs[1])
    if(anchor&&direction){
      const angle=bearing(anchor,direction)+(entity.recipe.mode==='ovoid'?Math.PI/2:0)
      const size=minimum((at[0]-anchor[0])*Math.cos(angle)+(at[1]-anchor[1])*Math.sin(angle))
      return {...entity,recipe:{...entity.recipe,values:[Math.min(10000,size)]}}
    }
  }
  return null
}
