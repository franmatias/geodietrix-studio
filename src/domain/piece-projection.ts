import { ortho, orthoPoint, type Axis, type Cell, type OrthoView, type Point2 } from './solid'
import { otherAxes, shapeMesh, tracePath, type Placement, type Trace } from './piece-workbench'

const points=(path:Point2[])=>path.map(p=>p.join(',')).join(' ')
export const svgPath=(path:Point2[])=>path.map((p,i)=>(i?'L':'M')+p.join(' ')).join('')
export function planePoint(axis:Axis,layer:number,u:number,v:number):Cell {
  const [a,b]=otherAxes(axis),p:Cell=[0,0,0]
  p[axis]=layer;p[a]=u;p[b]=v
  return p
}
export function pointOnPlane(target:Point2,project:(p:Cell)=>Point2,axis:Axis,layer:number):Cell|null {
  const o=project(planePoint(axis,layer,0,0)), a=project(planePoint(axis,layer,1,0)), b=project(planePoint(axis,layer,0,1))
  const dx=target[0]-o[0],dy=target[1]-o[1], ax=a[0]-o[0],ay=a[1]-o[1],bx=b[0]-o[0],by=b[1]-o[1]
  const determinant=ax*by-ay*bx
  return Math.abs(determinant)<1e-8?null:planePoint(axis,layer,(dx*by-dy*bx)/determinant,(ax*dy-ay*dx)/determinant)
}
function hull(points:Point2[]) {
  const sorted=[...points].sort(([x,y],[a,b])=>x-a||y-b)
  function half(list:Point2[]){
    const chain:Point2[]=[]
    for(const p of list){
      while(chain.length>1){
        const [a,b]=chain.slice(-2)
        if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>1e-8)break
        chain.pop()
      }
      chain.push(p)
    }
    return chain.slice(0,-1)
  }
  return [...half(sorted),...half(sorted.reverse())]
}
export function placementOutline(shape:Placement,project:(p:Cell)=>Point2) {
  const outline=hull(shapeMesh(shape).faces.flat().map(project))
  return outline.length>2 ? svgPath(outline)+'Z' : ''
}
export function projectShapes(shapes:Placement[],project:(p:Cell)=>Point2,depth:(p:Cell)=>number,view?:OrthoView){
  return shapes.flatMap<{polygon:string;depth:number;cell:Cell;color:string;path?:string;shapeId?:string}>(shape=>{
    const mesh=shapeMesh(shape)
    const faces=mesh.faces.flatMap(face=>{
      const projected=face.map(project)
      const area=projected.reduce((sum,[x,y],i)=>{
        const [u,v]=projected[(i+1)%projected.length]
        return sum+x*v-y*u
      },0)
      if(Math.abs(area)<1e-8)return []
      const [a,b,c]=face
      const u=b.map((n,i)=>n-a[i]),v=c.map((n,i)=>n-a[i])
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
      const light=.67+.31*Math.abs(.48*n[0]-.36*n[1]+.8*n[2])/(Math.hypot(...n)||1)
      const color='#'+[1,3,5].map(i=>Math.round(parseInt(shape.color.slice(i,i+2),16)*light).toString(16).padStart(2,'0')).join('')
      return [{polygon:points(projected),depth:face.reduce((sum,p)=>sum+depth(p)/face.length,0),cell:shape.cell,color,shapeId:shape.extrusion?.id}]
    })
    if(shape.extrusion){
      const lines=mesh.lines.map(line=>svgPath(line.map(project))).join('')
      return [...faces,{polygon:'',depth:Math.max(...faces.map(face=>face.depth))+1e-6,
        cell:shape.cell,color:shape.color,shapeId:shape.extrusion.id,path:lines}]
    }
    if(!view)return faces
    const outline=hull(mesh.faces.flat().map(project))
    return [{polygon:points(outline),depth:depth(shape.cell),cell:shape.cell,color:shape.color,
      path:svgPath([...outline,outline[0]])+mesh.lines.map(line=>svgPath(line.map(project))).join('')}]
  }).sort((a,b)=>a.depth-b.depth)
}
export function projectTraces(traces:Trace[],project:(p:Cell)=>Point2){
  return traces.map(trace=>({path:svgPath(tracePath(trace).map(project)),color:trace.color,dashed:trace.kind==='axis'}))
}
export function orthoProject(view:OrthoView,dimensions:Cell) {
  const {depth,sign}=ortho[view]
  return {project:(p:Cell)=>orthoPoint(view,p,dimensions),depth:(p:Cell)=>p[depth]*sign}
}
