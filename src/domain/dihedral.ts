import type { Coordinates, SpatialCoordinates } from './project'

export const profileOrigin = 112
export type Projection = 'elevation' | 'plan' | 'profile'

export function projectDihedralPoint([x, distance, elevation]: SpatialCoordinates) {
  return {
    elevation: [x, elevation] as Coordinates,
    plan: [x, -distance] as Coordinates,
    profile: [distance, elevation] as Coordinates,
  }
}

export function dihedralQuadrant([, distance, elevation]: SpatialCoordinates) {
  if (distance === 0 || elevation === 0) return null
  if (elevation > 0) return distance > 0 ? 'I' : 'II'
  return distance > 0 ? 'IV' : 'III'
}

export function moveProjection(
  [x, distance, elevation]: SpatialCoordinates,
  projection: Projection,
  [u, v]: Coordinates,
): SpatialCoordinates {
  if (projection === 'profile') return [x, u - profileOrigin, v]
  return projection === 'elevation' ? [u, distance, v] : [u, -v, elevation]
}
