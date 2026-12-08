import type { GeometryBounds } from './geometry'
import type { Coordinates, Project } from './project'
import { drawingBounds } from './viewport'

export type TrackingMode = 'off' | 'orthogonal' | 'polar'
export type SmartGuide = { from: Coordinates; to: Coordinates; kind: 'alignment' | 'spacing' | 'tracking'; mm?: number; angle?: number }
export type GuideResult = { at: Coordinates; guides: SmartGuide[] }
type GuideShape = { id: string; bounds: GeometryBounds }
type Axis = 0 | 1
type Interval = [number, number]

const axes: Axis[] = [0, 1]
const distance = (a: Coordinates, b: Coordinates) => Math.hypot(a[0] - b[0], a[1] - b[1])
const interval = (b: GeometryBounds, axis: Axis): Interval => axis === 0 ? [b.minX, b.maxX] : [b.minY, b.maxY]
const center = ([min, max]: number[]) => (min + max) / 2
const onAxes = (axis: Axis, along: number, across: number): Coordinates => axis === 0 ? [along, across] : [across, along]

export function guideShapes(project: Project): GuideShape[] {
  const shapes: GuideShape[] = []
  for (const [id, entity] of Object.entries(project.scene.entities)) {
    if (entity.visible === false || !['point', 'segment', 'polyline', 'polygon', 'circle', 'arc', 'closed-curve', 'conic', 'spiral'].includes(entity.type)) continue
    // Implicit construction anchors already belong to the geometry that uses them.
    if (entity.type === 'point' && entity.showPoint === false && !entity.label) continue
    const bounds = drawingBounds(project, false, [id])
    if (bounds) shapes.push({ id, bounds })
  }
  return shapes
}

function equalSpacing([min, max]: Interval, neighbors: Interval[], tolerance: number) {
  const left = neighbors.filter(item => item[1] <= min).sort((a,b) => b[1] - a[1])
  const right = neighbors.filter(item => item[0] >= max).sort((a,b) => a[0] - b[0])
  const [before] = left, [after] = right
  const options: { adjustment: number; intervals: [Interval, Interval] }[] = []
  if (before && after) {
    const adjustment = ((after[0] - max) - (min - before[1])) / 2
    options.push({ adjustment, intervals: [[before[1], min + adjustment], [max + adjustment, after[0]]] })
  }
  if (before) {
    const previous = left.find(item => item[1] <= before[0])
    if (previous) {
      const gap = before[0] - previous[1], adjustment = before[1] + gap - min
      if (!after || max + adjustment <= after[0]) {
        options.push({ adjustment, intervals: [[previous[1], before[0]], [before[1], min + adjustment]] })
      }
    }
  }
  if (after) {
    const next = right.find(item => item[0] >= after[1])
    if (next) {
      const gap = next[0] - after[1], adjustment = after[0] - gap - max
      if (!before || min + adjustment >= before[1]) {
        options.push({ adjustment, intervals: [[max + adjustment, after[0]], [after[1], next[0]]] })
      }
    }
  }
  return options.filter(({ adjustment, intervals }) => Math.abs(adjustment) <= tolerance &&
    intervals[0][1] > intervals[0][0] &&
    !neighbors.some(([start,end]) => start < max + adjustment && end > min + adjustment))
    .sort((a,b) => Math.abs(a.adjustment) - Math.abs(b.adjustment))[0]
}

export function smartAlignment(shapes: GuideShape[], cursor: Coordinates, tolerance: number, moving?: { id: string; start: Coordinates }, excluded: readonly string[] = []): GuideResult {
  const source = moving && shapes.find(shape => shape.id === moving.id)
  const shift = moving ? [cursor[0] - moving.start[0], cursor[1] - moving.start[1]] : [0, 0]
  const neighbors = shapes.filter(shape => shape.id !== moving?.id && !excluded.includes(shape.id))
  const at: [number, number] = [...cursor]
  const guides: SmartGuide[] = []
  for (const axis of axes) {
    const other = axis === 0 ? 1 : 0
    const across = source ? center(interval(source.bounds, other)) + shift[other] : cursor[other]
    const [min, max] = source ? interval(source.bounds, axis).map(value => value + shift[axis]) : [cursor[axis], cursor[axis]]
    const middle = (min + max) / 2
    const candidates = neighbors.map(({ bounds }) => ({ along: interval(bounds, axis), across: interval(bounds, other) }))
    let best: { adjustment: number; guide: SmartGuide; locality: number } | null = null
    for (const item of candidates) {
      const [edgeA, edgeB] = item.along
      const crossCenter = center(item.across)
      const matches = [[middle, center(item.along)], [min, edgeA], [min, edgeB], [max, edgeA], [max, edgeB]]
      for (const [feature, target] of matches) {
        const adjustment = target - feature
        const locality = Math.abs(across - crossCenter)
        if (Math.abs(adjustment) > tolerance || locality < tolerance) continue
        if (best && (Math.abs(best.adjustment) < Math.abs(adjustment) ||
          (best.adjustment === adjustment && best.locality <= locality))) continue
        best = { adjustment, locality, guide: {
          from: onAxes(axis, target, crossCenter), to: onAxes(axis, target, across), kind: 'alignment', mm: locality,
        } }
      }
    }
    if (source && max > min) {
      const aligned = candidates.filter(item => item.along[1] > item.along[0] && Math.abs(center(item.across) - across) <= 2 * tolerance)
      const spacing = equalSpacing([min,max], aligned.map(item => item.along), tolerance)
      if (spacing) {
        const line = across + 2 * tolerance
        at[axis] += spacing.adjustment
        for (const [from,to] of spacing.intervals) {
          guides.push({ from: onAxes(axis,from,line), to: onAxes(axis,to,line), kind: 'spacing', mm: to-from })
        }
        continue
      }
    }
    if (best) {
      at[axis] += best.adjustment
      guides.push(best.guide)
    }
  }
  return { at, guides }
}

export function trackObjectSnaps(anchors: Coordinates[], cursor: Coordinates, tolerance: number, mode: TrackingMode): GuideResult {
  if (mode === 'off') return { at: cursor, guides: [] }
  const step = mode === 'polar' ? Math.PI / 12 : Math.PI / 2
  const paths = anchors.flatMap(from => {
    if (distance(from, cursor) <= tolerance) return []
    const dx = cursor[0] - from[0], dy = cursor[1] - from[1]
    const radians = Math.round(Math.atan2(dy, dx) / step) * step
    const direction: Coordinates = [Math.cos(radians), Math.sin(radians)]
    const length = dx * direction[0] + dy * direction[1]
    const to: Coordinates = [from[0] + length * direction[0], from[1] + length * direction[1]]
    if (distance(to, cursor) > tolerance) return []
    return [{ from, to, direction, angle: (Math.round(radians * 180 / Math.PI) + 360) % 360 }]
  }).sort((a,b) => distance(a.to,cursor) - distance(b.to,cursor))
  const [first, second] = paths
  if (!first) return { at: cursor, guides: [] }
  const guide = (path: typeof first, to: Coordinates): SmartGuide => ({
    from: path.from, to, kind: 'tracking', mm: distance(path.from, to), angle: path.angle,
  })
  if (second) {
    const [ax, ay] = first.direction, [bx, by] = second.direction
    const divisor = ax * by - ay * bx
    if (Math.abs(divisor) > 1e-8) {
      const dx = second.from[0] - first.from[0], dy = second.from[1] - first.from[1]
      const t = (dx * by - dy * bx) / divisor
      const at: Coordinates = [first.from[0] + t * ax, first.from[1] + t * ay]
      if (distance(at,cursor) <= tolerance) return { at, guides: [guide(first,at),guide(second,at)] }
    }
  }
  return { at: first.to, guides: [guide(first, first.to)] }
}
