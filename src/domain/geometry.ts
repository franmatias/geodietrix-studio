import type { Coordinates } from './project'
import type { ArcSettings } from './annotations'

export type GeometryBounds = {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export function midpoint(first: Coordinates, second: Coordinates): Coordinates {
  return [(first[0] + second[0]) / 2, (first[1] + second[1]) / 2]
}

export function circularArc(center: Coordinates, start: Coordinates, target: Coordinates, ccw: boolean, settings?: ArcSettings) {
  const referenceLength = Math.hypot(start[0] - center[0], start[1] - center[1])
  const radius = settings?.radius ?? referenceLength
  if (radius < 1e-9 || referenceLength < 1e-9 || (!settings?.degrees && Math.hypot(target[0] - center[0], target[1] - center[1]) < 1e-9)) return null
  const reference = Math.atan2(start[1] - center[1], start[0] - center[0])
  const endAngle = Math.atan2(target[1] - center[1], target[0] - center[0])
  const turn = 2 * Math.PI
  const direction = ccw ? 1 : -1
  const distance = settings?.degrees ? settings.degrees * Math.PI / 180 : ((direction * (endAngle - reference) % turn) + turn) % turn
  if (Math.min(distance, turn - distance) < 1e-9) return null
  const shift = settings?.degrees && settings.direction === 'before' ? distance : settings?.degrees && settings.direction === 'both' ? distance / 2 : 0
  const angle = reference - direction * shift
  const at = (bearing: number): Coordinates => [center[0] + radius * Math.cos(bearing), center[1] + radius * Math.sin(bearing)]
  const first = settings?.radius || shift ? at(angle) : start
  const end = at(angle + direction * distance)
  return {
    radius, angle, sweep: direction * distance, start: first, end,
    path: `M${first[0]} ${first[1]}A${radius} ${radius} 0 ${Number(distance > Math.PI)} ${Number(ccw)} ${end[0]} ${end[1]}`,
  }
}

export function intersectCircles(
  first: Coordinates,
  firstRadius: number,
  second: Coordinates,
  secondRadius: number,
): [Coordinates, Coordinates] | null {
  const dx = second[0] - first[0]
  const dy = second[1] - first[1]
  const distance = Math.hypot(dx, dy)
  const tolerance = 1e-9 * Math.max(1, distance, firstRadius, secondRadius)
  if (
    distance <= tolerance ||
    distance > firstRadius + secondRadius + tolerance ||
    distance < Math.abs(firstRadius - secondRadius) - tolerance
  ) return null

  const along = (distance ** 2 + firstRadius ** 2 - secondRadius ** 2) / (2 * distance)
  const height = Math.sqrt(Math.max(0, firstRadius ** 2 - along ** 2))
  const x = first[0] + along * dx / distance
  const y = first[1] + along * dy / distance
  const offsetX = -dy * height / distance
  const offsetY = dx * height / distance
  return [[x + offsetX, y + offsetY], [x - offsetX, y - offsetY]]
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
