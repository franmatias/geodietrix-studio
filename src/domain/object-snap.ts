import { edgeAt } from './polyline'
import { circularArc, intersectCircles } from './geometry'
import { getCircleRadius, type Coordinates, type Project } from './project'
import { polygonVertices } from './polygon'

export type SnapKind = 'endpoint'|'midpoint'|'center'|'intersection'|'tangent'|'perpendicular'|'edge'
export type ObjectSnap = { at: Coordinates; kind: SnapKind; id?: string }
type Line = { a: Coordinates; b: Coordinates; minimum: number; maximum: number }
type Circle = { center: Coordinates; radius: number; accepts(at:Coordinates): boolean }
const minus = (a: Coordinates, b: Coordinates): Coordinates => [a[0]-b[0],a[1]-b[1]]
const dot = (a: Coordinates,b: Coordinates) => a[0]*b[0]+a[1]*b[1]
const cross = (a: Coordinates,b: Coordinates) => a[0]*b[1]-a[1]*b[0]
const distance = (a: Coordinates,b: Coordinates) => Math.hypot(...minus(a,b))
const lineAt = ({a,b}: Line,t:number):Coordinates => [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
const between = (line: Line,t:number) => t >= line.minimum-1e-8 && t <= line.maximum+1e-8
const projection = (line:Line,point:Coordinates) => {
  const axis=minus(line.b,line.a)
  return dot(minus(point,line.a),axis)/dot(axis,axis)
}

export type AngleReference = { id: string; from: Coordinates; to: Coordinates; origin: ObjectSnap; bearing: number }

export function angleReferenceAt(project: Project, cursor: Coordinates, aperture: number, snapPoints: boolean): AngleReference | null {
  const entities = project.scene.entities
  let best: AngleReference | null = null
  let closest = aperture
  for (const [id, entity] of Object.entries(entities)) {
    if ((entity.type !== 'segment' && entity.type !== 'line') || entity.visible === false) continue
    const a = entities[entity.from], b = entities[entity.to]
    if (a?.type !== 'point' || b?.type !== 'point' || a.available === false || b.available === false) continue
    if (distance(a.at, b.at) < 1e-8) continue
    const line = { a: a.at, b: b.at, minimum: entity.type === 'line' ? -Infinity : 0, maximum: entity.type === 'line' ? Infinity : 1 }
    const t = Math.max(line.minimum, Math.min(line.maximum, projection(line, cursor)))
    const foot = lineAt(line, t)
    const proximity = distance(foot, cursor)
    if (proximity > closest || (best && proximity === closest)) continue
    let origin: ObjectSnap = { kind: 'edge', at: foot }
    if (snapPoints) {
      const points: ObjectSnap[] = [{ kind: 'endpoint', at: a.at, id: entity.from }, { kind: 'endpoint', at: b.at, id: entity.to }]
      if (entity.type === 'segment') points.push({ kind: 'midpoint', at: lineAt(line, .5) })
      const nearest = points.map(point => ({ point, distance: distance(point.at, cursor) })).sort((a,b) => a.distance - b.distance)[0]
      if (nearest.distance <= aperture) origin = nearest.point
    }
    const [dx, dy] = minus(b.at, a.at)
    best = { id, from: a.at, to: b.at, origin, bearing: Math.atan2(dy, dx) }
    closest = proximity
  }
  return best
}

export function objectSnap(project:Project, cursor:Coordinates, tolerance:number, anchor?:Coordinates|null, includeEdges = false) {
  const candidates: ObjectSnap[] = []
  const lines: Line[] = [], circles: Circle[] = []
  const entities = project.scene.entities
  const knownKind = new Map<string,SnapKind>()
  for (const operation of project.operations) {
    if(operation.type==='midpoint'||operation.type==='intersect') {
      for (const output of operation.outputs) knownKind.set(output.id,operation.type==='midpoint'?'midpoint':'intersection')
    }
  }
  const point = (id: string) => {
    const entity=entities[id]
    return entity?.type==='point'&&entity.available!==false?entity.at:null
  }
  function offer(kind:SnapKind,at:Coordinates,id?:string) {
    if(distance(at,cursor)<=tolerance) candidates.push({kind,at,id})
  }
  function addLine(line:Line) {
    if(distance(line.a,line.b)<1e-8) return
    const t=projection(line,cursor)
    const foot = lineAt(line, Math.max(line.minimum, Math.min(t, line.maximum)))
    if(distance(cursor,foot)<=tolerance) {
      lines.push(line)
      if (includeEdges) offer('edge', foot)
    }
    if(anchor) {
      const foot=projection(line,anchor)
      if(between(line,foot)&&distance(anchor,lineAt(line,foot))>1e-8) offer('perpendicular',lineAt(line,foot))
    }
  }
  for (const [id,entity] of Object.entries(entities)) {
    if (entity.visible===false) continue
    if (entity.type==='point'&&entity.available!==false) offer(knownKind.get(id)??'endpoint',entity.at,id)
    else if (entity.type==='segment'||entity.type==='line'||entity.type==='ray') {
      const a=point(entity.from),b=point(entity.to)
      if(!a||!b) continue
      addLine({a,b,minimum:entity.type==='line'?-Infinity:0,maximum:entity.type==='segment'?1:Infinity})
      if(entity.type==='segment') offer('midpoint',[(a[0]+b[0])/2,(a[1]+b[1])/2])
    } else if (entity.type==='polyline') {
      const {vertices,edges}=entity.polyline
      vertices.forEach(at=>offer('endpoint',at))
      edges.forEach(({bulge},i)=>{
        const a=vertices[i],b=vertices[(i+1)%vertices.length]
        offer('midpoint',edgeAt(a,b,bulge,.5))
        if(!bulge)addLine({a,b,minimum:0,maximum:1})
      })
    } else if (entity.type==='polygon') {
      const vertices=polygonVertices(entity.polygon)
      vertices.forEach((a,i)=>{
        const b=vertices[(i+1)%vertices.length]
        offer('endpoint',a)
        offer('midpoint',[(a[0]+b[0])/2,(a[1]+b[1])/2])
        addLine({a,b,minimum:0,maximum:1})
      })
    } else if (entity.type==='closed-curve') {
      for (const vertex of entity.vertices) offer('endpoint',vertex)
    } else if (entity.type==='circle'||entity.type==='arc') {
      const center=point(entity.center)
      if(!center) continue
      offer('center',center,entity.center)
      const start=entity.type==='arc'&&point(entity.from), end=entity.type==='arc'&&point(entity.to)
      const arc=entity.type==='arc'&&start&&end?circularArc(center,start,end,entity.ccw,entity.arc):null
      const radius=entity.type==='circle'?getCircleRadius(project,entity):arc?.radius
      if(!radius) continue
      const polar=(angle:number): Coordinates=>[center[0]+radius*Math.cos(angle),center[1]+radius*Math.sin(angle)]
      const accepts = (at:Coordinates) => {
        if(!arc)return true
        const turn=2*Math.PI
        const angle=Math.atan2(at[1]-center[1],at[0]-center[0])
        const offset=((Math.sign(arc.sweep)*(angle-arc.angle)%turn)+turn)%turn
        return offset<=Math.abs(arc.sweep)+1e-8||turn-offset<1e-8
      }
      if(arc){
        offer('endpoint',arc.start)
        offer('endpoint',arc.end)
        offer('midpoint',polar(arc.angle+arc.sweep/2))
      }
      if(Math.abs(distance(cursor,center)-radius)<=tolerance) {
        circles.push({center,radius,accepts})
        const edge = polar(Math.atan2(cursor[1] - center[1], cursor[0] - center[0]))
        if (includeEdges && accepts(edge)) offer('edge', edge)
      }
      if(anchor&&distance(anchor,center)>radius) {
        const bearing=Math.atan2(anchor[1]-center[1],anchor[0]-center[0])
        const delta=Math.acos(radius/distance(anchor,center))
        for(const angle of [bearing+delta,bearing-delta]) {
          const at=polar(angle)
          if(accepts(at)) offer('tangent',at)
        }
      }
    } else if (entity.type==='conic') offer('center',entity.curve.origin)
  }
  // Only nearby carriers contribute intersections.
  const localLines=lines.slice(0,20), localCircles=circles.slice(0,20)
  localLines.forEach((line,i)=>{
    const r=minus(line.b,line.a)
    for (const other of localLines.slice(i+1)) {
      const s=minus(other.b,other.a), divisor=cross(r,s)
      if(Math.abs(divisor)<1e-8) continue
      const d=minus(other.a,line.a), t=cross(d,s)/divisor, u=cross(d,r)/divisor
      if (between(line,t)&&between(other,u)) offer('intersection',lineAt(line,t))
    }
    for (const {center,radius,accepts} of localCircles) {
      const t=projection(line,center), gap=radius**2-distance(lineAt(line,t),center)**2
      if(gap<0) continue
      const offset=Math.sqrt(gap/dot(r,r))
      for (const at of [t-offset,t+offset]) if(between(line,at)) {
        const intersection=lineAt(line,at)
        if(accepts(intersection))offer('intersection',intersection)
      }
    }
  })
  localCircles.forEach((circle,i)=>{
    for (const other of localCircles.slice(i+1)) {
      for (const at of intersectCircles(circle.center,circle.radius,other.center,other.radius)??[]) {
        if(circle.accepts(at)&&other.accepts(at))offer('intersection',at)
      }
    }
  })
  const priority: Record<SnapKind,number> = { intersection:0, tangent:1, perpendicular:2, center:3, midpoint:4, endpoint:5, edge:6 }
  return candidates.sort((a,b)=>Number(a.kind==='edge')-Number(b.kind==='edge')||
    distance(a.at,cursor)-distance(b.at,cursor)||priority[a.kind]-priority[b.kind])[0]??null
}
