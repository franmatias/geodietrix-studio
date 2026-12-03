import type { SpatialCoordinates } from './project'

export type Orbit = { azimuth: number; elevation: number }
export const spatialViews = {
  orbit: { azimuth: Math.PI / 4, elevation: Math.atan(1 / Math.sqrt(2)) },
  elevation: { azimuth: 0, elevation: 0 },
  plan: { azimuth: 0, elevation: Math.PI / 2 },
  profile: { azimuth: Math.PI / 2, elevation: 0 },
} satisfies Record<string, Orbit>

export function spatialProjector({ azimuth, elevation }: Orbit) {
  const c = Math.cos(azimuth)
  const s = Math.sin(azimuth)
  const pitchCos = Math.cos(elevation)
  const pitchSin = Math.sin(elevation)
  return ([x, distance, height]: SpatialCoordinates) => {
    const side = -x * s + distance * c
    return {
      x: x * c + distance * s,
      y: height * pitchCos - side * pitchSin,
      depth: side * pitchCos + height * pitchSin,
    }
  }
}
