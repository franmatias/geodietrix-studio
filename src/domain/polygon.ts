import { z } from 'zod'
import { CoordinateSchema } from './annotations'
import type { Coordinates } from './project'

export const polygonSideLimit = 360
const epsilon = 1e-8
type Point = [number, number]
const distance = (a: Coordinates, b: Coordinates) => Math.hypot(a[0]-b[0], a[1]-b[1])
const cross = (a: Coordinates, b: Coordinates, c: Coordinates) =>
  (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])

function isSimple(vertices: Coordinates[]) {
  const orient = (a: Coordinates, b: Coordinates, c: Coordinates) => {
    const value = cross(a,b,c)
    return Math.abs(value) <= epsilon ? 0 : Math.sign(value)
  }
  const on = (a: Coordinates, b: Coordinates, p: Coordinates) =>
    p[0] >= Math.min(a[0],b[0])-epsilon && p[0] <= Math.max(a[0],b[0])+epsilon &&
    p[1] >= Math.min(a[1],b[1])-epsilon && p[1] <= Math.max(a[1],b[1])+epsilon
  let twiceArea = 0
  for (const [i,a] of vertices.entries()) {
    const b = vertices[(i+1)%vertices.length]
    if (distance(a,b)<=epsilon) return false
    const previous = vertices[(i+vertices.length-1)%vertices.length]
    if (orient(previous,a,b)===0 && (b[0]-a[0])*(previous[0]-a[0])+(b[1]-a[1])*(previous[1]-a[1])>0) return false
    twiceArea += cross(vertices[0],a,b)
    for(let j=i+2;j<vertices.length;j++){
      if(i===0&&j===vertices.length-1) continue
      const c=vertices[j],d=vertices[(j+1)%vertices.length]
      const p=orient(a,b,c),q=orient(a,b,d),r=orient(c,d,a),s=orient(c,d,b)
      if(p*q<0&&r*s<0 || p===0&&on(a,b,c) || q===0&&on(a,b,d) || r===0&&on(c,d,a) || s===0&&on(c,d,b))return false
    }
  }
  return Math.abs(twiceArea)>epsilon
}

function frame(angle: number) {
  const c=Math.cos(angle),s=Math.sin(angle)
  return {
    local: ([x,y]: Coordinates): Point => [x*c+y*s,-x*s+y*c],
    world: ([x,y]: Coordinates): Point => [x*c-y*s,x*s+y*c],
  }
}

export const PolygonSchema = z.discriminatedUnion('kind',[
  z.object({kind:z.literal('free'),vertices:z.array(CoordinateSchema).min(3).max(polygonSideLimit)}),
  z.object({kind:z.literal('regular'),center:CoordinateSchema,vertex:CoordinateSchema,sides:z.number().int().min(3).max(polygonSideLimit)}),
  z.object({kind:z.literal('rectangle'),first:CoordinateSchema,opposite:CoordinateSchema,angle:z.number()}),
]).refine(shape=>{
  if(shape.kind==='free')return isSimple(shape.vertices)
  if(shape.kind==='regular')return distance(shape.center,shape.vertex)>epsilon
  const [x,y]=frame(shape.angle).local([shape.opposite[0]-shape.first[0],shape.opposite[1]-shape.first[1]])
  return Math.abs(x)>epsilon&&Math.abs(y)>epsilon
}, 'El polígono debe tener área y sus lados no pueden cruzarse.')
export type Polygon = z.infer<typeof PolygonSchema>

export function polygonVertices(shape: Polygon): Point[] {
  if(shape.kind==='free')return shape.vertices
  if(shape.kind==='regular'){
    const angle=Math.atan2(shape.vertex[1]-shape.center[1],shape.vertex[0]-shape.center[0])
    const radius=distance(shape.vertex,shape.center)
    return Array.from({length:shape.sides},(_,i):Point=>{
      const t=angle+2*Math.PI*i/shape.sides
      return [shape.center[0]+radius*Math.cos(t),shape.center[1]+radius*Math.sin(t)]
    })
  }
  const axes=frame(shape.angle)
  const [x0,y0]=axes.local(shape.first),[x1,y1]=axes.local(shape.opposite)
  return [shape.first,axes.world([x1,y0]),shape.opposite,axes.world([x0,y1])]
}

export function rectangleOnSide(first:Coordinates, second:Coordinates, height:Coordinates): Polygon {
  const angle=Math.atan2(second[1]-first[1],second[0]-first[0])
  const axes=frame(angle)
  const [x]=axes.local(second),[,y]=axes.local(height)
  return {kind:'rectangle',first:[...first],opposite:axes.world([x,y]),angle}
}

export function movePolygonVertex(shape:Polygon,index:number,at:Coordinates):Polygon|null{
  const vertices=polygonVertices(shape)
  if(!vertices[index])return null
  let next:Polygon
  if(shape.kind==='free')next={...shape,vertices:vertices.map((vertex,i)=>i===index?[...at]:vertex)}
  else if(shape.kind==='regular'){
    const [x,y]=frame(-2*Math.PI*index/shape.sides).world([at[0]-shape.center[0],at[1]-shape.center[1]])
    next={...shape,vertex:[shape.center[0]+x,shape.center[1]+y]}
  }else if(index===0)next={...shape,first:[...at]}
  else if(index===2)next={...shape,opposite:[...at]}
  else{
    const axes=frame(shape.angle)
    const [x,y]=axes.local(at)
    const [x0,y0]=axes.local(shape.first),[x1,y1]=axes.local(shape.opposite)
    next={...shape,first:index===1?axes.world([x0,y]):axes.world([x,y0]),
      opposite:index===1?axes.world([x,y1]):axes.world([x1,y])}
  }
  return PolygonSchema.safeParse(next).success?next:null
}

export function transformPolygon(shape:Polygon,point:(at:Coordinates)=>Point,angle=0): Polygon {
  if(shape.kind==='free')return {...shape,vertices:shape.vertices.map(point)}
  if(shape.kind==='regular')return {...shape,center:point(shape.center),vertex:point(shape.vertex)}
  return {...shape,first:point(shape.first),opposite:point(shape.opposite),angle:shape.angle+angle}
}

export function polygonPath(vertices: Coordinates[], closed=true) {
  if(!vertices.length)return ''
  return vertices.map(([x,y],i)=>`${i?'L':'M'}${x} ${y}`).join('')+(closed?'Z':'')
}
