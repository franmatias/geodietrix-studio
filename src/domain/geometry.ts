import type { Coordinates } from './project'

export type GeometryBounds = {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export function midpoint(first: Coordinates, second: Coordinates): Coordinates {
  return [(first[0] + second[0]) / 2, (first[1] + second[1]) / 2]
}

export function clipStraightEntity(
  start: Coordinates,
  through: Coordinates,
  bounds: GeometryBounds,
  type: 'line' | 'ray',
): [Coordinates, Coordinates] | null {
  const dx = through[0] - start[0]
  const dy = through[1] - start[1]
  if (dx === 0 && dy === 0) return null

  let minimum = type === 'ray' ? 0 : Number.NEGATIVE_INFINITY
  let maximum = Number.POSITIVE_INFINITY
  const axes: [number, number, number, number][] = [
    [start[0], dx, bounds.minX, bounds.maxX],
    [start[1], dy, bounds.minY, bounds.maxY],
  ]

  for (const [origin, direction, lower, upper] of axes) {
    if (direction === 0) {
      if (origin < lower || origin > upper) return null
      continue
    }

    const first = (lower - origin) / direction
    const second = (upper - origin) / direction
    minimum = Math.max(minimum, Math.min(first, second))
    maximum = Math.min(maximum, Math.max(first, second))
    if (minimum > maximum) return null
  }

  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) return null
  return [
    [start[0] + dx * minimum, start[1] + dy * minimum],
    [start[0] + dx * maximum, start[1] + dy * maximum],
  ]
}
