import type { Coordinates, SpatialCoordinates } from './project'
import type { TechnicalDrawing, TechnicalMode } from './technical-tools'
import { polyhedronNet } from './polyhedron-net'
import { curvedSection } from './curved-section'

export const solidPerspectives = ['Isométrica','Dimétrica','Trimétrica','Caballera','Militar','Cónica oblicua'] as const

const subtract = (a: SpatialCoordinates,b:SpatialCoordinates):SpatialCoordinates => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot = (a:SpatialCoordinates,b:SpatialCoordinates) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross = ([x,y,z]:SpatialCoordinates,[a,b,c]:SpatialCoordinates):SpatialCoordinates=>[y*c-z*b,z*a-x*c,x*b-y*a]
const unit = (vector:SpatialCoordinates):SpatialCoordinates|null=>{
  const magnitude=Math.hypot(...vector)
  return magnitude>1e-8?[vector[0]/magnitude,vector[1]/magnitude,vector[2]/magnitude]:null
}
const radians=(degrees:number)=>degrees*Math.PI/180

function faceHull(face: SpatialCoordinates[], origin: SpatialCoordinates, axis: SpatialCoordinates, normal: SpatialCoordinates) {
  const vertical = cross(normal, axis)
  const vertices = face.map(point => {
    const vector = subtract(point, origin)
    return { point, x: dot(vector, axis), y: dot(vector, vertical) }
  }).sort((a, b) => a.x - b.x || a.y - b.y)
  const half = (items: typeof vertices) => {
    const result: typeof vertices = []
    for (const point of items) {
      while (result.length >= 2) {
        const [a, b] = result.slice(-2)
        if ((b.x-a.x)*(point.y-a.y)-(b.y-a.y)*(point.x-a.x) > 1e-8) break
        result.pop()
      }
      result.push(point)
    }
    return result.slice(0, -1)
  }
  return [...half(vertices), ...half([...vertices].reverse())].map(vertex => vertex.point)
}

export function convexSolid(vertices:SpatialCoordinates[]):TechnicalDrawing {
  vertices = [...new Map(vertices.map(point => [point.join(':'), point])).values()]
  const facets=new Map<string,SpatialCoordinates[]>()
  for(let i=0;i<vertices.length-2;i++){
    const origin=vertices[i]
    for(let j=i+1;j<vertices.length-1;j++){
      const axis=unit(subtract(vertices[j],origin))
      if(!axis) continue
      for(let k=j+1;k<vertices.length;k++){
        const n=unit(cross(axis,subtract(vertices[k],origin)))
        if(!n) continue
        const distances=vertices.map(point=>dot(n,subtract(point,origin)))
        if(distances.some(d=>d>1e-7)&&distances.some(d=>d<-1e-7)) continue
        const indices=distances.flatMap((d,index)=>Math.abs(d)<1e-7?[index]:[])
        const signature=indices.join(',')
        if(facets.has(signature)) continue
        const face=indices.map(index=>vertices[index])
        facets.set(signature,faceHull(face, origin, axis, n))
      }
    }
  }
  const edges=new Map<string,SpatialCoordinates[]>()
  for(const face of facets.values()) face.forEach((point,i)=>{
    const next=face[(i+1)%face.length]
    edges.set([vertices.indexOf(point),vertices.indexOf(next)].sort().join(','),[point,next])
  })
  return {faces:[...facets.values()],spatial:[...edges.values()]}
}

export function sphereMesh(center:SpatialCoordinates,radius:number):TechnicalDrawing {
  const slices=24, parallels=12
  const sample=(latitude:number,longitude:number):SpatialCoordinates=>[
    center[0]+radius*Math.cos(latitude)*Math.cos(longitude),
    center[1]+radius*Math.cos(latitude)*Math.sin(longitude),
    center[2]+radius*Math.sin(latitude),
  ]
  const rings=Array.from({length:parallels+1},(_,i)=>Array.from({length:slices},(_,j)=>
    sample(i*Math.PI/parallels-Math.PI/2,j*2*Math.PI/slices)))
  const faces=rings.slice(0,-1).flatMap((ring,i)=>ring.map((p,j)=>{
    const top=rings[i+1], next=(j+1)%slices
    if(i===0) return [p,top[next],top[j]]
    if(i===parallels-1) return [p,ring[next],top[j]]
    return [p,ring[next],top[next],top[j]]
  }))
  const equator=rings[parallels/2]
  const meridians=[0,slices/4].map(j=>[...rings.map(ring=>ring[j]),...rings.slice().reverse().map(ring=>ring[j+slices/2])])
  return {faces,spatial:[[...equator,equator[0]],...meridians],curvedSurface:{kind:'sphere',center,radius}}
}

export function projectSolid(shape:TechnicalDrawing, [kind,bearing,reduction,distance]:number[]):TechnicalDrawing|null {
  const paths=shape.spatial
  const title=solidPerspectives[kind]
  if(!paths?.length||!title||((kind===3||kind===4)&&reduction<=0)) return null
  const vertices=paths.flat()
  const maxX=Math.max(...vertices.map(p=>p[0])), maxZ=Math.max(...vertices.map(p=>p[2]))
  const center:SpatialCoordinates=[(maxX+Math.min(...vertices.map(p=>p[0])))/2,
    (Math.max(...vertices.map(p=>p[1]))+Math.min(...vertices.map(p=>p[1])))/2,
    (maxZ+Math.min(...vertices.map(p=>p[2])))/2]
  const azimuth=radians(kind<2?45:kind===3||kind===4?bearing:31)
  const elevation=kind===0?Math.atan(1/Math.sqrt(2)):radians(kind===1?23:34)
  const c=Math.cos(azimuth),s=Math.sin(azimuth)
  const depth=([x,y]:SpatialCoordinates)=>-x*s+y*c
  if(kind===5&&(distance<=0||vertices.some(p=>distance+depth(subtract(p,center))<=1))) return null
  const origin:Coordinates=[maxX+Math.max(28,maxX-center[0]+12),maxZ+15]
  const project=(point:SpatialCoordinates):Coordinates=>{
    const relative=subtract(point,center), [x,y,z]=relative
    if(kind===3) return [origin[0]+x+y*reduction*c,origin[1]+z+y*reduction*s]
    if(kind===4) return [origin[0]+x*c-y*s,origin[1]+x*s+y*c+z*reduction]
    const horizontal=x*c+y*s, depthValue=depth(relative)
    if(kind===5) {
      const factor=distance/(distance+depthValue)
      return [origin[0]+factor*horizontal,origin[1]+factor*z]
    }
    return [origin[0]+horizontal,origin[1]+z*Math.cos(elevation)-depthValue*Math.sin(elevation)]
  }
  const drawing:TechnicalDrawing={paths:paths.map(path=>path.map(project)),labels:[{at:origin,text:title}]}
  if(kind===5){
    const left=origin[0]-distance*c/s, right=origin[0]+distance*s/c, horizon=origin[1]
    drawing.auxiliary=[
      [[left,horizon],[right,horizon]],
      [[left,horizon-2],[left,horizon+2]],
      [[right,horizon-2],[right,horizon+2]],
    ]
    drawing.labels=[{at:[left,horizon],text:'F₁'},{at:[right,horizon],text:'F₂'},
      {at:[(left+right)/2,horizon],text:'LH'}]
  }
  return drawing
}

export function sectionSolid(shape:TechnicalDrawing,points:SpatialCoordinates[]):TechnicalDrawing|null {
  if(points.length!==3||!shape.faces?.length||!shape.spatial?.length) return null
  const [a,b,c]=points
  const u=unit(subtract(b,a))
  const n=u&&unit(cross(u,subtract(c,a)))
  if(!u||!n) return null
  const v=cross(n,u)
  const intersections=shape.curvedSurface ? curvedSection(shape.curvedSurface,a,n,u,v) : intersectFaces(shape.faces,a,n)
  if(intersections.length<3) return null
  const center=intersections.reduce<SpatialCoordinates>((sum,p)=>[
    sum[0]+p[0]/intersections.length,sum[1]+p[1]/intersections.length,sum[2]+p[2]/intersections.length,
  ],[0,0,0])
  const vertices=intersections.map(point=>{
    const local=subtract(point,center)
    return { point, at:[dot(u,local),dot(v,local)] as Coordinates }
  }).sort((a,b)=>Math.atan2(a.at[1],a.at[0])-Math.atan2(b.at[1],b.at[0]))
  const maxX=Math.max(...shape.spatial.flat().map(p=>p[0]))
  const origin:Coordinates=[maxX+20+Math.max(...vertices.map(p=>Math.abs(p.at[0]))),center[2]+18]
  const form=vertices.map(({at})=>[at[0]+origin[0],at[1]+origin[1]] as Coordinates)
  const ring=vertices.map(({point})=>point)
  return {spatial:[[...ring,ring[0]]],paths:[close(form)],auxiliary:hatchSection(form),labels:[{at:origin,text:'Verdadera forma'}]}
}

function intersectFaces(faces: SpatialCoordinates[][], origin: SpatialCoordinates, normal: SpatialCoordinates) {
  const intersections:SpatialCoordinates[]=[]
  const admit=(point:SpatialCoordinates)=>{
    if(intersections.every(other=>Math.hypot(...subtract(point,other))>1e-7)) intersections.push(point)
  }
  for(const face of faces) {
    face.forEach((p,i)=>{
      const q=face[(i+1)%face.length]
      const first=dot(normal,subtract(p,origin)), last=dot(normal,subtract(q,origin))
      if(Math.abs(first)<1e-8) admit(p)
      if(first*last<0) {
        const ratio=first/(first-last)
        admit([p[0]+(q[0]-p[0])*ratio,p[1]+(q[1]-p[1])*ratio,p[2]+(q[2]-p[2])*ratio])
      }
    })
  }
  return intersections
}

function hatchSection(form:Coordinates[]):Coordinates[][] {
  const coordinates=form.map(([x,y])=>x-y)
  const low=Math.min(...coordinates), high=Math.max(...coordinates)
  const step=Math.max(2.8,(high-low)/160)
  const lines:Coordinates[][]=[]
  for(let offset=low+step/2;offset<high;offset+=step){
    const hits=form.flatMap((first,i)=>{
      const j=(i+1)%form.length, next=form[j], a=coordinates[i], b=coordinates[j]
      if(offset<Math.min(a,b)||offset>=Math.max(a,b)) return []
      const fraction=(offset-a)/(b-a)
      return [[first[0]+(next[0]-first[0])*fraction,first[1]+(next[1]-first[1])*fraction] as Coordinates]
    }).sort((a,b)=>a[0]-b[0])
    if(hits.length>=2) lines.push([hits[0],hits[hits.length-1]])
  }
  return lines
}

const distanceBetween=(a:SpatialCoordinates,b:SpatialCoordinates)=>Math.hypot(...subtract(a,b))
const close = (loop:Coordinates[]) => [...loop,loop[0]]
const unfoldable = new Set<TechnicalMode>(['dBox','dPrism','dPolyPrism','dPyramid','dCylinder','dCone','dPlatonic','dConvexHull'])
export const supportsSolidUnfold = (mode: TechnicalMode) => unfoldable.has(mode)

export function unfoldSolid(shape:TechnicalDrawing,mode:TechnicalMode):TechnicalDrawing|null {
  const faces=shape.faces
  if(!faces?.length||!shape.spatial?.length) return null
  const base=faces[0]
  const vertices=shape.spatial.flat()
  const origin:Coordinates=[Math.max(...vertices.map(p=>p[0]))+15,Math.max(...vertices.map(p=>p[2]))+8]
  if(mode==='dPlatonic'||mode==='dConvexHull'){
    const net = polyhedronNet(faces)
    if (!net) return null
    const all = net.faces.flat()
    const offsetX = origin[0]-Math.min(...all.map(([x])=>x))
    const offsetY = origin[1]-Math.min(...all.map(([,y])=>y))
    const place = (path: Coordinates[]): Coordinates[] => path.map(([x,y])=>[x+offsetX,y+offsetY])
    return { paths:net.cuts.map(place), foldLines:net.folds.map(place), labels:[{at:origin,text:'Desarrollo'}] }
  }
  const segmentLengths=base.map((p,i)=>distanceBetween(p,base[(i+1)%base.length]))
  const layout=base.flatMap((p,i)=>{
    const relative=subtract(p,base[0]), u=unit(subtract(base[1],base[0]))
    if(!u) return []
    const n=unit(cross(u,subtract(base[2],base[0])))
    if(!n) return []
    const v=cross(n,u)
    return [{ i,at:[dot(relative,u),dot(relative,v)] as Coordinates }]
  }).map(item=>item.at)
  let paths:Coordinates[][]
  if(mode==='dBox'||mode==='dPrism'||mode==='dPolyPrism') {
    const along=faces[1][0]
    const height=distanceBetween(base[0],along)
    const width=segmentLengths.reduce((sum,size)=>sum+size,0)
    const seams=segmentLengths.slice(0,-1).map((_,i)=>segmentLengths.slice(0,i+1).reduce((sum,length)=>sum+length,0))
    paths=[close([[0,0],[width,0],[width,height],[0,height]]),...seams.map((x):Coordinates[]=>[[x,0],[x,height]]),
      close(layout.map(([x,y])=>[x,-y])),close(layout.map(([x,y])=>[x,height+y]))]
  } else if(mode==='dPyramid'){
    paths=[close(layout),...base.map((p,i)=>{
      const j=(i+1)%base.length
      const apex=faces[i+1][2], length=segmentLengths[i], [x,y]=layout[i]
      const rx=layout[j][0]-x, ry=layout[j][1]-y
      const first=distanceBetween(p,apex), last=distanceBetween(base[j],apex)
      const projection=(first*first-last*last+length*length)/(2*length)
      const altitude=Math.sqrt(Math.max(0,first*first-projection*projection))
      return close([layout[i],layout[j],[x+(rx*projection+ry*altitude)/length,y+(ry*projection-rx*altitude)/length]])
    })]
  } else if(mode==='dCylinder'||mode==='dCone'){
    const half=base.length/2, radius=distanceBetween(base[0],base[half])/2
    const circle=(x:number,y:number)=>Array.from({length:97},(_,i):Coordinates=>{
      const a=i/96*2*Math.PI
      return [x+radius*Math.cos(a),y+radius*Math.sin(a)]
    })
    if(mode==='dCylinder'){
      const width=2*Math.PI*radius, height=distanceBetween(base[0],faces[1][0])
      paths=[close([[0,0],[width,0],[width,height],[0,height]]),circle(radius,-radius),circle(radius,height+radius)]
    }else{
      const slant=distanceBetween(base[0],faces[1][2]), angle=2*Math.PI*radius/slant
      const sector=Array.from({length:97},(_,i):Coordinates=>{
        const a=i/96*angle-angle/2
        return [slant*Math.cos(a),slant*Math.sin(a)]
      })
      paths=[close([[0,0],...sector]),circle(slant+radius,0)]
    }
  } else return null
  return {paths:paths.map(path=>path.map(([x,y])=>[origin[0]+x,origin[1]+y])),
    labels:[{at:origin,text:'Desarrollo'}]}
}
