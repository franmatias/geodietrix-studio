import type { SpatialCoordinates } from './project'

export type CurvedSurface =
  | { kind: 'sphere'; center: SpatialCoordinates; radius: number }
  | { kind: 'cone' | 'cylinder'; base: SpatialCoordinates; top: SpatialCoordinates; radius: number }

const subtract = (a: SpatialCoordinates,b: SpatialCoordinates): SpatialCoordinates => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const add = (a: SpatialCoordinates,b: SpatialCoordinates,k: number): SpatialCoordinates => [a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]]
const dot = (a: SpatialCoordinates,b: SpatialCoordinates) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross = ([x,y,z]: SpatialCoordinates,[a,b,c]: SpatialCoordinates): SpatialCoordinates=>[y*c-z*b,z*a-x*c,x*b-y*a]
const directions = (u: SpatialCoordinates,v: SpatialCoordinates) => Array.from({length:192},(_,i): SpatialCoordinates => {
  const angle = 2*Math.PI*i/192
  const x = Math.cos(angle), y = Math.sin(angle)
  return [u[0]*x+v[0]*y,u[1]*x+v[1]*y,u[2]*x+v[2]*y]
})

export function curvedSection(surface: CurvedSurface, origin: SpatialCoordinates,
  normal: SpatialCoordinates, u: SpatialCoordinates, v: SpatialCoordinates): SpatialCoordinates[] {
  const {radius} = surface
  const rays = directions(u,v)
  if(surface.kind==='sphere'){
    const gap = dot(normal,subtract(surface.center,origin))
    if(Math.abs(gap)>=radius) return []
    const center = add(surface.center,normal,-gap)
    const sectionRadius = Math.sqrt((radius-gap)*(radius+gap))
    return rays.map(ray=>add(center,ray,sectionRadius))
  }
  const vector = subtract(surface.top,surface.base)
  const height = Math.hypot(...vector)
  const axis: SpatialCoordinates = [vector[0]/height,vector[1]/height,vector[2]/height]
  const slope = surface.kind==='cone' ? -radius/height : 0
  const planeAxis = dot(normal,axis)
  const radialNormal = add(normal,axis,-planeAxis)
  const perpendicular = Math.hypot(...radialNormal)
  const baseDistance = dot(normal,subtract(surface.base,origin))
  if(perpendicular<1e-10){
    const z = -baseDistance/planeAxis
    if(z< -1e-8||z>height+1e-8||radius+slope*z<1e-8) return []
    const center = add(surface.base,axis,z)
    return rays.map(ray=>add(center,ray,radius+slope*z))
  }

  // An axial slice of radius r intersects the cutting plane iff |distance| <= r times the radial normal.
  let low = 0, high = height
  for(const sign of [-1,1]){
    const intercept = sign*baseDistance-perpendicular*radius
    const gradient = sign*planeAxis-perpendicular*slope
    if(Math.abs(gradient)<1e-12){
      if(intercept>=0) return []
    }else if(gradient>0) high=Math.min(high,-intercept/gradient)
    else low=Math.max(low,-intercept/gradient)
  }
  if(high<=low) return []
  const z = (low+high)/2
  const onAxis = add(surface.base,axis,z)
  const center = add(onAxis,radialNormal,-(baseDistance+planeAxis*z)/perpendicular**2)
  const inside = (point: SpatialCoordinates) => {
    const relative = subtract(point,surface.base)
    const z = dot(relative,axis)
    return z>=0 && z<=height && Math.hypot(...add(relative,axis,-z)) <= radius+slope*z
  }
  const bound = height+2*radius
  const rim = cross(axis,radialNormal)
  const corners = [0,height].flatMap(level=>{
    const r = radius+slope*level
    const distance = (baseDistance+planeAxis*level)/perpendicular
    if (r <= 0 || Math.abs(distance)>=r) return []
    const middle = add(add(surface.base,axis,level),radialNormal,-distance/perpendicular)
    const reach = Math.sqrt((r-distance)*(r+distance))/perpendicular
    return [add(middle,rim,reach),add(middle,rim,-reach)]
  })
  const outline = rays.map(ray=>{
    let lower=0, upper=bound
    for(let i=0;i<46;i++){
      const t=(lower+upper)/2
      if(inside(add(center,ray,t))) lower=t
      else upper=t
    }
    return add(center,ray,lower)
  })
  return [...outline,...corners]
}
