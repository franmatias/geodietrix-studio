import { circularArc } from './geometry'
import { canDeleteEntity, type Coordinates, type Entity, type Operation, type Project } from './project'
import { distance, emptyEdge, polyArc, PolylineSchema, type PolyEdge, type Polyline } from './polyline'

const tolerance=1e-5
const near=(a:Coordinates,b:Coordinates)=>distance(a,b)<=tolerance
type Part={id:string; a:[number,number]; b:[number,number]; edge:PolyEdge}

export function loosePart(project:Project,id:string):Part|null {
  const entity=project.scene.entities[id]
  if(entity?.type!=='segment'&&entity?.type!=='arc')return null
  const point=(key:string)=>{
    const point=project.scene.entities[key]
    return point?.type==='point'&&point.available!==false?point.at:null
  }
  const a=point(entity.from),b=point(entity.to)
  if(!a||!b)return null
  const edge={...emptyEdge,...entity.style?.widthProfile}
  if(entity.type==='segment')return {id,a,b,edge}
  const center=point(entity.center), arc=center&&circularArc(center,a,b,entity.ccw,entity.arc)
  return arc?{id,a:[...arc.start],b:[...arc.end],edge:{...edge,bulge:Math.tan(arc.sweep/4)}}:null
}

export function collectPolyline(project:Project,seed:string) {
  const source=project.scene.entities[seed]
  const first=loosePart(project,seed)
  if(!first||!canDeleteEntity(project,seed))return null
  // Joining must not erase a construction that consumes one of the source strokes.
  const available=Object.keys(project.scene.entities).flatMap(id=>{
    const item=project.scene.entities[id]
    if(id===seed||item.visible===false||item.layer!==source.layer||!canDeleteEntity(project,id))return []
    const part=loosePart(project,id)
    return part?[part]:[]
  })
  const ids=[seed], vertices=[first.a,first.b], edges=[first.edge]
  function extend(front:boolean){
    while(!near(vertices[0],vertices.at(-1)!)){
      const at=front?vertices[0]:vertices.at(-1)!
      const matches=available.filter(({id,a,b})=>!ids.includes(id)&&(near(a,at)||near(b,at)))
      if(matches.length>1)return false
      if(!matches.length)return true
      const part=matches[0]
      const reverse=front?near(part.a,at):near(part.b,at)
      const edge=reverse?{bulge:-part.edge.bulge,startWidth:part.edge.endWidth,endWidth:part.edge.startWidth}:part.edge
      const tip=front?(reverse?part.b:part.a):(reverse?part.a:part.b)
      if(front){vertices.unshift(tip);edges.unshift(edge)}
      else{vertices.push(tip);edges.push(edge)}
      ids.push(part.id)
    }
    return true
  }
  if(!extend(false)||!extend(true)||edges.length<2)return null
  if(available.some(part=>!ids.includes(part.id)&&vertices.some(p=>near(part.a,p)||near(part.b,p))))return null
  const closed=near(vertices[0],vertices.at(-1)!)
  if(closed)vertices.pop()
  const polyline=PolylineSchema.safeParse({vertices,edges,closed}).data
  if(!polyline||project.operations.some(op=>op.inputs.some(id=>ids.includes(id))))return null
  return {polyline,ids,source}
}

export function explodeParts(poly:Polyline, source:Extract<Entity,{type:'polyline'}>) {
  const entities:Record<string,Entity>={}, operations:Operation[]=[]
  function append(entity:Entity, type:Operation['type'], inputs:string[], params?:Operation['params']) {
    const id=entity.type+'-'+crypto.randomUUID()
    entities[id]=entity
    operations.push({id:'op-'+crypto.randomUUID(),type,inputs,params,outputs:[{...entity,id,role:entity.role==='data'?'result':entity.role}]})
    return id
  }
  const point=(at:Coordinates)=>append({type:'point',role:'aux',label:'',at:[...at],showPoint:false,constructionAnchor:true},'create-point',[],{at})
  const vertices=poly.vertices.map(point)
  const ids=poly.edges.map((edge,i)=>{
    const next=(i+1)%vertices.length, from=vertices[i], to=vertices[next]
    const paint={role:source.role,layer:source.layer,style:{...source.style,fill:false,widthProfile:{startWidth:edge.startWidth,endWidth:edge.endWidth}}}
    const arc=polyArc(poly.vertices[i],poly.vertices[next],edge.bulge)
    if(!arc)return append({...paint,type:'segment',from,to},'segment',[from,to])
    const center=point(arc.center), ccw=arc.sweep>0
    return append({...paint,type:'arc',from,to,center,ccw},'arc',[center,from,to],{ccw})
  })
  return {entities,operations,ids}
}
