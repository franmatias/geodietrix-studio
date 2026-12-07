import { projectDihedralPoint, profileOrigin } from './dihedral'
import type { Coordinates, Entity, SpatialCoordinates } from './project'
import { constructTechnical, toolSpec, type TechnicalDrawing } from './technical-tools'
import { projectSolid, sectionSolid, unfoldSolid } from './technical-solid'

export function resolveTechnical(entity: Extract<Entity,{type:'technical'}>, entities:Record<string,Entity>):TechnicalDrawing|null {
  if (toolSpec(entity.recipe.mode).solid) {
    const [source,...refs]=entity.refs
    const base=entities[source]
    if(base?.type!=='technical'||toolSpec(base.recipe.mode).solid) return null
    const shape=resolveTechnical(base,entities)
    if(!shape?.faces?.length||!shape.spatial) return null
    if(entity.recipe.mode==='solidPerspective') return projectSolid(shape,entity.recipe.values)
    if(entity.recipe.mode==='solidUnfold') return unfoldSolid(shape,base.recipe.mode)
    const points=refs.flatMap(id=>entities[id]?.type==='d-point'?[entities[id].coords]:[])
    return sectionSolid(shape,points)
  }
  const points=entity.refs.map(id=>entities[id]).flatMap(point=>{
    if(point?.type==='point'&&point.available!==false) return [point.at] as (Coordinates|SpatialCoordinates)[]
    return point?.type==='d-point'?[point.coords]:[]
  })
  return constructTechnical(entity.recipe,points)
}

export const linePath=(line:readonly Coordinates[])=>line.length?`M${line.map(point=>point.join(' ')).join('L')}`:''
export const projectViews=(profile:boolean)=>profile?['elevation','plan','profile'] as const:['elevation','plan'] as const
export function projectTechnical(point:SpatialCoordinates,view:ReturnType<typeof projectViews>[number]):Coordinates {
  const p=projectDihedralPoint(point)[view]
  return view==='profile'?[p[0]+profileOrigin,p[1]]:p
}
export function projectTechnicalDepth(point: SpatialCoordinates, view: ReturnType<typeof projectViews>[number]) {
  const [x,y] = projectTechnical(point, view)
  return [x, y, point[view === 'elevation' ? 1 : view === 'plan' ? 2 : 0]] as const
}

type DepthPoint = readonly [number,number,number]
export type DepthTransform = readonly [DepthPoint, DepthPoint, DepthPoint, DepthPoint]
export type TechnicalPart = { id:string; kind:'face'|'edge'; key:string }
export type VisibilitySpan = { points:[Coordinates,Coordinates]; hidden:boolean; edge:string }
const depthInterpolate=(p:DepthPoint,q:DepthPoint,t:number):DepthPoint=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t]

// Clip against the projected triangle boundaries and split again when depth changes.
export function spatialVisibility(paths:SpatialCoordinates[][], faces:SpatialCoordinates[][],
  project:(point:SpatialCoordinates)=>DepthPoint):VisibilitySpan[] {
  return prepareVisibility(faces, project)(paths)
}

export function prepareVisibility(faces:SpatialCoordinates[][], project:(point:SpatialCoordinates)=>DepthPoint) {
  const triangles=faces.flatMap(face=>{
    const points=face.map(project)
    return points.slice(1,-1).flatMap((b,i)=>{
      const a=points[0],c=points[i+2], ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1]
      const det=ux*vy-uy*vx
      if(Math.abs(det)<1e-8)return []
      const bounds=[Math.min(a[0],b[0],c[0]),Math.max(a[0],b[0],c[0]),Math.min(a[1],b[1],c[1]),Math.max(a[1],b[1],c[1])]
      const weights=(p:DepthPoint)=>{
        const x=p[0]-a[0],y=p[1]-a[1],u=(x*vy-y*vx)/det,v=(ux*y-uy*x)/det
        return [u,v,1-u-v,a[2]+u*(b[2]-a[2])+v*(c[2]-a[2])-p[2]-1e-5]
      }
      return [{ bounds, weights }]
    })
  })
  return (paths:SpatialCoordinates[][]):VisibilitySpan[] => paths.flatMap((path,index)=>path.slice(1).flatMap((end,i)=>{
    const a=project(path[i]),b=project(end), cuts=[0,1]
    const minX=Math.min(a[0],b[0]),maxX=Math.max(a[0],b[0]),minY=Math.min(a[1],b[1]),maxY=Math.max(a[1],b[1])
    const intervals=triangles.flatMap(({bounds:[left,right,bottom,top],weights})=>{
      if(maxX<left||minX>right||maxY<bottom||minY>top) return []
      const first=weights(a),last=weights(b)
      let lo=0,hi=1
      for(let j=0;j<4;j++){
        const u=first[j], v=last[j]
        if(u<0&&v<0) return []
        if(u<0) lo=Math.max(lo,u/(u-v))
        if(v<0) hi=Math.min(hi,u/(u-v))
      }
      if(hi-lo<1e-7) return []
      cuts.push(lo,hi)
      return [[lo,hi]]
    })
    cuts.sort((a,b)=>a-b)
    return cuts.slice(1).flatMap((t,j)=>{
      const start=cuts[j]
      if(t-start<1e-7) return []
      const mid=(t+start)/2
      const p=depthInterpolate(a,b,start),q=depthInterpolate(a,b,t)
      return [{points:[[p[0],p[1]],[q[0],q[1]]] as [Coordinates,Coordinates],edge:`${index+1}.${i+1}`,
        hidden:intervals.some(([lo,hi])=>lo<=mid&&mid<=hi)}]
    })
  }))
}

export function technicalProjectionBatch(drawings: TechnicalDrawing[], profile: boolean) {
  const faces = drawings.flatMap(drawing => drawing.faces ?? [])
  const views = projectViews(profile).map(view => prepareVisibility(faces, point => projectTechnicalDepth(point, view)))
  return drawings.map(drawing => ({
    spatial: views.flatMap(clip => clip(drawing.spatial ?? [])),
    labels: projectionLabels(drawing, profile),
  }))
}
export function spatialProjectionBatch(drawings: TechnicalDrawing[], [origin, bx, by, bz]: DepthTransform) {
  const faces = drawings.flatMap(drawing => drawing.faces ?? [])
  const clip = prepareVisibility(faces, ([x,y,z]) => [
    origin[0]+x*bx[0]+y*by[0]+z*bz[0],
    origin[1]+x*bx[1]+y*by[1]+z*bz[1],
    origin[2]+x*bx[2]+y*by[2]+z*bz[2],
  ])
  return drawings.map(drawing => ({ spatial: clip(drawing.spatial ?? []), labels: [] }))
}

function projectionLabels(drawing: TechnicalDrawing, profile: boolean) {
  return projectViews(profile).flatMap(view=>drawing.markers?.map(marker=>({
    at:projectTechnical(marker.at,view),text:marker.text+(view==='elevation'?'′':view==='profile'?'″':''),
  }))??[])
}

export function technicalProjections(drawing:TechnicalDrawing,profile:boolean,occluders:SpatialCoordinates[][]=[]) {
  const paths=drawing.spatial??[], faces=[...(drawing.faces??[]),...occluders]
  const spatial=projectViews(profile).flatMap(view=>spatialVisibility(paths,faces,point=>projectTechnicalDepth(point,view)))
  return {spatial,labels:projectionLabels(drawing,profile)}
}
