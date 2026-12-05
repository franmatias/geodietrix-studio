import type { Coordinates } from './project'
import type { GeometryBounds } from './geometry'

export function visibleGridStep(base: number, worldPerPixel: number): number {
  const ratio = 8 * worldPerPixel / base
  const step = base * 2 ** Math.max(0, Math.ceil(Math.log2(ratio)))
  return Number.isFinite(step) ? step : Math.max(base, 8 * worldPerPixel)
}

export function isometricGridPath(bounds: GeometryBounds, step: number, vertical: boolean): string {
  const corners: Coordinates[] = [[bounds.minX, bounds.minY], [bounds.minX, bounds.maxY],
    [bounds.maxX, bounds.minY], [bounds.maxX, bounds.maxY]]
  const spacing = step * Math.sqrt(3) / 2
  const span = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY)
  let path = ''
  for (const index of [0, 1, 2]) {
    const angle = index * Math.PI / 3 + (vertical ? Math.PI / 6 : 0)
    const dx = Math.cos(angle), dy = Math.sin(angle)
    const normals = corners.map(([x, y]) => -dy * x + dx * y)
    const first = Math.ceil(Math.min(...normals) / spacing)
    const last = Math.floor(Math.max(...normals) / spacing)
    const middle = corners.reduce((sum, [x, y]) => sum + (dx * x + dy * y) / 4, 0)
    const count = last - first + 1
    for (let i = 0; i < count; i++) {
      const offset = (first + i) * spacing
      path += `M${dx * (middle - span) - dy * offset} ${dy * (middle - span) + dx * offset}l${2 * span * dx} ${2 * span * dy}`
    }
  }
  return path
}

export function snapIsometric([x, y]: Coordinates, step: number, vertical: boolean): Coordinates {
  const [u, v] = vertical ? [y, -x] : [x, y]
  const height = step * Math.sqrt(3) / 2
  const lower = Math.floor(v / height)
  const candidates = [lower, lower + 1].map(row => {
    const offset = (row % 2) * step / 2
    const column = Math.round((u - offset) / step) * step + offset
    return [column, row * height] as const
  })
  const [a, b] = candidates.reduce((best, candidate) =>
    Math.hypot(candidate[0] - u, candidate[1] - v) < Math.hypot(best[0] - u, best[1] - v) ? candidate : best)
  return vertical ? [-b, a] : [a, b]
}

export function constrainIsometric(origin: Coordinates, target: Coordinates, vertical: boolean, step?: number): Coordinates {
  const dx = target[0] - origin[0]
  const dy = target[1] - origin[1]
  const offset = vertical ? Math.PI / 6 : 0
  const turn = Math.PI / 3
  const angle = offset + Math.round((Math.atan2(dy, dx) - offset) / turn) * turn
  const x = Math.cos(angle)
  const y = Math.sin(angle)
  const length = dx * x + dy * y
  const distance = step ? Math.round(length / step) * step : length
  return [origin[0] + distance * x, origin[1] + distance * y]
}
