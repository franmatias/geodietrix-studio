import { clipStraightEntity, type GeometryBounds } from './geometry'
import { profileOrigin, type Projection } from './dihedral'
import type { Coordinates, DihedralPlane, Entity, SpatialCoordinates } from './project'

export function spatialPlane(points: [SpatialCoordinates, SpatialCoordinates, SpatialCoordinates]) {
  const [a, b, c] = points
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const cross = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
  const length = Math.hypot(...cross)
  if (length <= 1e-10 * Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz)) return null
  const normal: SpatialCoordinates = [cross[0] / length, cross[1] / length, cross[2] / length]
  const offset = normal[0] * a[0] + normal[1] * a[1] + normal[2] * a[2]
  return { points, normal, offset }
}

export function resolvePlane(entity: DihedralPlane, entities: Record<string, Entity>) {
  const [a, b, c] = entity.by.points.map((id) => entities[id])
  if (a?.type !== 'd-point' || b?.type !== 'd-point' || c?.type !== 'd-point') return null
  return spatialPlane([a.coords, b.coords, c.coords])
}

type Plane = NonNullable<ReturnType<typeof spatialPlane>>
export function planeTrace(plane: Plane, view: Projection, bounds: GeometryBounds, profileX = profileOrigin) {
  const [nx, ny, nz] = plane.normal
  const [a, b, d] = view === 'elevation' ? [nx, nz, plane.offset] :
    view === 'plan' ? [nx, -ny, plane.offset] : [ny, nz, plane.offset + ny * profileX]
  const length = Math.hypot(a, b)
  // Parallel and coincident projection planes have no unique trace line.
  if (length <= 1e-10) return null
  const offset = d / length
  const origin: Coordinates = [a / length * offset, b / length * offset]
  return clipStraightEntity(origin, [origin[0] - b / length, origin[1] + a / length], bounds, 'line')
}

export function traceToSpace([x,y]: Coordinates, view: Projection, profileX = profileOrigin): SpatialCoordinates {
  if (view === 'elevation') return [x,0,y]
  if (view === 'plan') return [x,-y,0]
  return [0,x-profileX,y]
}
