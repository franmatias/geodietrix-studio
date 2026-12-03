import { expect, it } from 'vitest'
import { spatialProjector, spatialViews } from './dihedral-camera'
import { moveProjection, profileOrigin, projectDihedralPoint } from './dihedral'

it('proyecta el mismo punto espacial en alzado, planta y perfil', () => {
  const coordinates = [12, -18, 30] as const
  const projections = projectDihedralPoint(coordinates)
  for (const key of ['elevation', 'plan', 'profile'] as const) {
    const projected = spatialProjector(spatialViews[key])(coordinates)
    expect(projected.x).toBeCloseTo(projections[key][0])
    expect(projected.y).toBeCloseTo(projections[key][1])
  }
})

it('al mover la proyección de perfil conserva la abscisa del punto espacial', () => {
  expect(moveProjection([12, -18, 30], 'profile', [profileOrigin + 24, 15])).toEqual([12, 24, 15])
})
