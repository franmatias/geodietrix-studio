import { z } from 'zod'
import type { Coordinates as Point } from './project'

const epsilon = 1e-7
const point = z.tuple([z.number(), z.number()])
const edge = z.object({
  bulge: z.number().min(-100).max(100),
  startWidth: z.number().min(0).max(100),
  endWidth: z.number().min(0).max(100),
})
export const emptyEdge = { bulge: 0, startWidth: 0, endWidth: 0 }
export type PolyEdge = z.infer<typeof edge>
export const PolylineSchema = z.object({
  vertices: z.array(point).min(2).max(500),
  edges: z.array(edge).min(1).max(500),
  closed: z.boolean(),
}).refine(({vertices,edges,closed}) =>
  (!closed || vertices.length>=3) && edges.length === vertices.length - (closed ? 0 : 1)
  && edges.every((_,i)=>distance(vertices[i],vertices[(i+1)%vertices.length])>epsilon))
export type Polyline = z.infer<typeof PolylineSchema>

export const add = (a:Point,b:Point):[number,number] => [a[0]+b[0],a[1]+b[1]]
export const sub = (a:Point,b:Point):[number,number] => [a[0]-b[0],a[1]-b[1]]
export const scale = (a:Point,n:number):[number,number] => [a[0]*n,a[1]*n]
export const distance = (a:Point,b:Point) => Math.hypot(...sub(a,b))
const turn = (a:Point):[number,number] => [-a[1],a[0]]
const cross = (a:Point,b:Point) => a[0]*b[1]-a[1]*b[0]
const dot = (a:Point,b:Point) => a[0]*b[0]+a[1]*b[1]
const angle = (a:Point) => Math.atan2(a[1],a[0])
const polar = (rad:number):[number,number] => [Math.cos(rad), Math.sin(rad)]
const unit = (a:Point) => scale(a,1/Math.hypot(...a))
const tau = Math.PI*2
const positive = (n:number) => (n%tau+tau)%tau

export function bulgeFromGrip(a:Point,b:Point,grip:Point) {
  const chord=sub(b,a)
  return Math.max(-100,Math.min(100,-2*cross(chord,sub(grip,a))/dot(chord,chord)))
}

export function throughBulge(a:Point,m:Point,b:Point) {
  const u=sub(m,a),v=sub(b,a),d=2*cross(u,v)
  if (Math.abs(d)<epsilon) return null
  const center=add(a,[(dot(u,u)*v[1]-dot(v,v)*u[1])/d,(u[0]*dot(v,v)-v[0]*dot(u,u))/d])
  const start=angle(sub(a,center)), end=angle(sub(b,center))
  const ccw=positive(end-start)
  const sweep=positive(angle(sub(m,center))-start)<ccw ? ccw : ccw-tau
  const result=Math.tan(sweep/4)
  return Math.abs(result)<=100 ? result : null
}

export function polyArc(a:Point,b:Point,bulge:number) {
  if(Math.abs(bulge)<epsilon) return null
  const chord=sub(b,a)
  const center=add(scale(add(a,b),.5),scale(turn(chord),(1-bulge*bulge)/(4*bulge)))
  return {center,radius:distance(a,center), start:angle(sub(a,center)), sweep:4*Math.atan(bulge)}
}

export function edgeAt(a:Point,b:Point,bulge:number,t:number):[number,number] {
  const arc=polyArc(a,b,bulge)
  return arc ? add(arc.center,scale(polar(arc.start+t*arc.sweep),arc.radius)) : add(a,scale(sub(b,a),t))
}

export function edgeTangent(a:Point,b:Point,bulge:number,end:boolean) {
  return angle(sub(b,a))+(end?2:-2)*Math.atan(bulge)
}

export function polylineGeometry(poly:Polyline, map:(p:Point)=>Point = p=>p, flip=false) {
  const {vertices,edges,closed}=poly
  let path=vertices.length ? 'M'+map(vertices[0]).join(' ') : ''
  let bare=''
  const widths:string[]=[]
  edges.forEach(({bulge,startWidth,endWidth},i)=>{
    const a=vertices[i],b=vertices[(i+1)%vertices.length]
    const arc=polyArc(a,b,bulge)
    const radius=arc ? distance(map(arc.center),map(a)) : 0
    const command=arc ? 'A'+[radius,radius,0,Math.abs(arc.sweep)>Math.PI?1:0,(bulge>0)!==flip?1:0,...map(b)].join(' ') : 'L'+map(b).join(' ')
    path+=command
    if (!(startWidth||endWidth)) {bare+='M'+map(a).join(' ')+command;return}
    const n=arc ? Math.max(12,Math.ceil(Math.abs(arc.sweep)*24)) : 1
    const sides:[Point[],Point[]]=[[],[]]
    for(let j=0;j<=n;j++){
      const t=j/n,p=edgeAt(a,b,bulge,t)
      const normal=turn(polar(edgeTangent(a,b,bulge,false)+(arc?.sweep??0)*t))
      const half=scale(normal,((1-t)*startWidth+t*endWidth)/2)
      sides[0].push(map(add(p,half)));sides[1].push(map(sub(p,half)))
    }
    widths.push('M'+[...sides[0],...sides[1].reverse()].map(p=>p.join(' ')).join('L')+'Z')
  })
  return {path:path+(closed?'Z':''),widths,bare}
}

export function samplePolyline(poly:Polyline) {
  return poly.edges.flatMap(({bulge},i)=>{
    const a=poly.vertices[i],b=poly.vertices[(i+1)%poly.vertices.length]
    const steps=Math.abs(bulge)<epsilon ? 1 : Math.max(12,Math.ceil(Math.abs(4*Math.atan(bulge))*20))
    return Array.from({length:steps+1},(_,j)=>edgeAt(a,b,bulge,j/steps))
  })
}
export function splitPolyEdge(poly:Polyline,i:number) {
  const source=poly.edges[i]
  if(!source || poly.vertices.length===500) return null
  const vertices=[...poly.vertices], edges=[...poly.edges]
  vertices.splice(i+1,0,edgeAt(vertices[i],vertices[(i+1)%vertices.length],source.bulge,.5))
  const middle=(source.startWidth+source.endWidth)/2, bulge=Math.tan(Math.atan(source.bulge)/2)
  edges.splice(i,1,{...source,bulge,endWidth:middle},{...source,bulge,startWidth:middle})
  return {...poly,vertices,edges}
}
export function removePolyVertex(poly:Polyline,i:number) {
  const {closed}=poly
  const vertices=[...poly.vertices], edges=[...poly.edges]
  if(!vertices[i]||vertices.length<=(closed?3:2))return null
  if(i===0&&closed){
    vertices.push(vertices.shift()!)
    edges.push(edges.shift()!)
    i=vertices.length-1
  }
  vertices.splice(i,1)
  if(!closed&&i===0)edges.shift()
  else if(!closed&&i===vertices.length)edges.pop()
  else edges.splice(i-1,2,{bulge:0,startWidth:edges[i-1].startWidth,endWidth:edges[i].endWidth})
  return {...poly,vertices,edges}
}

export function roundPolyline(poly:Polyline,selected:number|null,size:number,round:boolean) {
  if(!Number.isFinite(size)||size<=0)return null
  const {vertices,edges,closed}=poly,n=vertices.length
  const spans=edges.map((edge,i)=>{
    const a=vertices[i],b=vertices[(i+1)%n],arc=polyArc(a,b,edge.bulge)
    return {a,b,edge,arc,length:arc?arc.radius*Math.abs(arc.sweep):distance(a,b)}
  })
  let impossible=false
  const corners=vertices.map((vertex,i)=>{
    if((selected!==null&&selected!==i)||(!closed&&(i===0||i===n-1)))return null
    const left=spans[(i+n-1)%n],right=spans[i]
    if(!round){
      if(size>=Math.min(left.length,right.length)-epsilon){impossible=true;return null}
      return {leave:1-size/left.length,enter:size/right.length,bulge:0}
    }
    const before=edgeTangent(left.a,left.b,left.edge.bulge,true),after=edgeTangent(right.a,right.b,right.edge.bulge,false)
    const bend=Math.atan2(Math.sin(after-before),Math.cos(after-before))
    if(Math.abs(bend)<epsilon||Math.PI-Math.abs(bend)<epsilon)return null
    const side=Math.sign(bend)
    const a=offsetSupport(left.a,left.b,left.edge,side*size), b=offsetSupport(right.a,right.b,right.edge,side*size)
    if(!a||!b){impossible=true;return null}
    const parameter=(span:typeof left, center:Point)=>{
      if(!span.arc)return dot(sub(center,span.a),unit(sub(span.b,span.a)))/span.length
      const {arc}=span
      const delta=Math.sign(arc.sweep)*(angle(sub(center,arc.center))-arc.start)
      const directed=Math.abs(delta)<epsilon ? 0 : positive(delta)
      return directed/Math.abs(arc.sweep)
    }
    for(const center of supportIntersections(a,b).sort((a,b)=>distance(a,vertex)-distance(b,vertex))){
      const leave=parameter(left,center),enter=parameter(right,center)
      if(leave<=epsilon||leave>=1-epsilon||enter<=epsilon||enter>=1-epsilon)continue
      const start=edgeAt(left.a,left.b,left.edge.bulge,leave),end=edgeAt(right.a,right.b,right.edge.bulge,enter)
      const turn=positive(side*(angle(sub(end,center))-angle(sub(start,center))))
      if(turn>epsilon&&turn<Math.PI+epsilon)return {leave,enter,bulge:Math.tan(side*turn/4)}
    }
    impossible=true
    return null
  })
  if(impossible||!corners.some(Boolean)||spans.some((_,i)=>(corners[i]?.enter??0)>=(corners[(i+1)%n]?.leave??1)-epsilon))return null
  const widthAt=(e:PolyEdge,t:number)=>e.startWidth+(e.endWidth-e.startWidth)*t
  const result:Polyline={closed,vertices:[],edges:[]}
  vertices.forEach((v,i)=>{
    const next=(i+1)%n, prior=(i+n-1)%n, corner=corners[i], span=spans[i]
    const from=corner?.enter??0,to=corners[next]?.leave??1
    if(corner){
      const inSpan=spans[prior]
      result.vertices.push(edgeAt(inSpan.a,inSpan.b,inSpan.edge.bulge,corner.leave))
      result.edges.push({bulge:corner.bulge,startWidth:widthAt(inSpan.edge,corner.leave),endWidth:widthAt(span.edge,from)})
    }
    result.vertices.push(span?edgeAt(span.a,span.b,span.edge.bulge,from):v)
    if(span)result.edges.push({bulge:Math.tan(Math.atan(span.edge.bulge)*(to-from)),startWidth:widthAt(span.edge,from),endWidth:widthAt(span.edge,to)})
  })
  return PolylineSchema.safeParse(result).data??null
}

type OffsetSupport={a:[number,number];b:[number,number];edge:PolyEdge;center?:Point;radius?:number}
function circleLine(center:Point,r:number,a:Point,b:Point):[number,number][] {
  const u=unit(sub(b,a)), h=dot(sub(center,a),u), foot=add(a,scale(u,h))
  const square=r*r-dot(sub(foot,center),sub(foot,center))
  return square<0?[]:[add(foot,scale(u,Math.sqrt(square))),add(foot,scale(u,-Math.sqrt(square)))]
}
function supportIntersections(p:OffsetSupport,q:OffsetSupport):[number,number][] {
  if(p.center&&q.center){
    const vector=sub(q.center,p.center),d=Math.hypot(...vector),r=p.radius!,s=q.radius!
    if(d<epsilon||d>r+s||d<Math.abs(r-s))return []
    const u=unit(vector),x=(r*r-s*s+d*d)/(2*d),h=Math.sqrt(Math.max(0,r*r-x*x)),foot=add(p.center,scale(u,x))
    return [add(foot,scale(turn(u),h)),add(foot,scale(turn(u),-h))]
  }
  if(p.center)return circleLine(p.center,p.radius!,q.a,q.b)
  if(q.center)return circleLine(q.center,q.radius!,p.a,p.b)
  const u=sub(p.b,p.a),v=sub(q.b,q.a),d=cross(u,v)
  return Math.abs(d)<epsilon?[]:[add(p.a,scale(u,cross(sub(q.a,p.a),v)/d))]
}

function offsetSupport(a:Point,b:Point,edge:PolyEdge,shift:number):OffsetSupport|null {
  const arc=polyArc(a,b,edge.bulge)
  if(arc){
    const radius=arc.radius-Math.sign(arc.sweep)*shift
    if(radius<=epsilon)return null
    const resize=(p:Point)=>add(arc.center,scale(sub(p,arc.center),radius/arc.radius))
    return {a:resize(a),b:resize(b),edge,center:arc.center,radius}
  }
  const delta=scale(turn(unit(sub(b,a))),shift)
  return {a:add(a,delta),b:add(b,delta),edge}
}

export function offsetPolyline(poly:Polyline,amount:number):Polyline|null {
  if(!Number.isFinite(amount)||Math.abs(amount)<epsilon)return null
  const {vertices,edges,closed}=poly
  const area=closed?edges.reduce((sum,edge,i)=>{
    const a=vertices[i],b=vertices[(i+1)%vertices.length],arc=polyArc(a,b,edge.bulge)
    return sum+cross(a,b)+(arc?arc.radius**2*(arc.sweep-Math.sin(arc.sweep)):0)
  },0):0
  if(closed&&Math.abs(area)<epsilon)return null
  const shift=closed ? -Math.sign(area)*amount : amount
  const supports=edges.map((edge,i)=>offsetSupport(vertices[i],vertices[(i+1)%vertices.length],edge,shift))
  if(supports.some(p=>!p))return null
  const result:Polyline={vertices:[],edges:[],closed}
  const chain=supports as OffsetSupport[]
  const joints=vertices.map((p,i)=>{
    const left=closed ? chain[(i+chain.length-1)%chain.length] : chain[i-1], right=chain[i]
    if(!left)return {in:right.a,out:right.a}
    if(!right)return {in:left.b,out:left.b}
    if(distance(left.b,right.a)<epsilon)return {in:right.a,out:right.a}
    const nearest=supportIntersections(left,right).sort((a,b)=>distance(a,p)-distance(b,p))[0]
    return nearest&&distance(nearest,p)<Math.abs(shift)*20 ? {in:nearest,out:nearest} : {in:left.b,out:right.a}
  })
  for(const [i,support] of chain.entries()){
    const joint=joints[i],next=joints[(i+1)%vertices.length]
    if(distance(joint.in,joint.out)>epsilon){
      result.vertices.push(joint.in)
      result.edges.push({...emptyEdge})
    }
    const a=joint.out,b=next.in
    if(!support.center&&dot(sub(support.b,support.a),sub(b,a))<=epsilon)return null
    const sweep=support.center ? angle(sub(b,support.center))-angle(sub(a,support.center)) : 0
    const bulge=support.center ? Math.tan((support.edge.bulge>0?positive(sweep):-positive(-sweep))/4) : 0
    result.vertices.push(a);result.edges.push({...support.edge,bulge})
  }
  if(!closed)result.vertices.push(joints.at(-1)!.out)
  return PolylineSchema.safeParse(result).data??null
}
