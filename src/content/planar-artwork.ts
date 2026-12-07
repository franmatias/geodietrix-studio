import { ExerciseSchema } from '../domain/exercise'
import { add, norm, plane, polar, sub, type Point } from './plane-construction'

type Line = { type: 'line'; a: Point; b: Point }
type Arc = { type: 'arc'; center: Point; radius: number; start: number; end: number }
type Circle = { type: 'circle'; center: Point; radius: number }
export type ArtworkStroke = Line | Arc | Circle
export type ArtworkStage = { text: string; strokes: ArtworkStroke[]; guide?: boolean; ink?: 'axis' | 'fine' }
export type PlanarArtwork = {
  id: string; title: string; difficulty: Parameters<typeof plane>[3]; tags: string[]; brief: string
  stages: ArtworkStage[]
  given?: Record<string, Point>
  landmarks?: Record<string, Point>
}

export const line = (a: Point, b: Point): Line => ({ type: 'line', a, b })
export const arc = (center: Point, radius: number, start: number, end: number): Arc => ({ type: 'arc', center, radius, start, end })
export const circle = (center: Point, radius: number): Circle => ({ type: 'circle', center, radius })
export const chain = (points: Point[]) => points.slice(1).map((b, i) => line(points[i], b))
export const polygon = (points: Point[]) => chain([...points, points[0]])
export const stage = (text: string, strokes: ArtworkStroke[], guide = false, ink?: ArtworkStage['ink']): ArtworkStage =>
  ({ text, strokes, guide, ink })
export const at = (c: Point, r: number, degrees: number) => add(c, polar(r, degrees))
export const ends = (s: Arc): [Point, Point] => [at(s.center, s.radius, s.start), at(s.center, s.radius, s.end)]
export const angleOf = (p: Point) => Math.atan2(p[1], p[0]) * 180 / Math.PI

export function artworkPath(strokes: ArtworkStroke[], close = false) {
  let end: Point | undefined
  const path: string[] = []
  for (const stroke of strokes) {
    if (stroke.type === 'circle') {
      const [x, y] = stroke.center, r = stroke.radius
      path.push(`M ${x + r} ${-y} a ${r} ${r} 0 1 1 ${-2 * r} 0 a ${r} ${r} 0 1 1 ${2 * r} 0 Z`)
      end = undefined
      continue
    }
    const [a, b] = stroke.type === 'arc' ? ends(stroke) : [stroke.a, stroke.b]
    if (!end || norm(sub(a, end)) > 1e-7) path.push(`M ${a[0]} ${-a[1]}`)
    if (stroke.type === 'arc') {
      const { radius, start, end: angle } = stroke
      path.push(`A ${radius} ${radius} 0 ${Number(Math.abs(angle - start) > 180)} ${Number(angle < start)} ${b[0]} ${-b[1]}`)
    } else path.push(`L ${b[0]} ${-b[1]}`)
    end = b
  }
  return path.join(' ') + (close && end ? ' Z' : '')
}

export function artworkExercise(drawing: PlanarArtwork, category: string) {
  const given = drawing.given ?? {}
  const raw = plane(drawing.id, drawing.title, category, drawing.difficulty, drawing.brief, given, d => {
    const key = (point: Point) => point.map(value => Math.round(value * 1e7)).join(':')
    const points = new Map(Object.entries(given).map(([id, point]) => [key(point), id]))
    const labels = new Map(Object.entries(drawing.landmarks ?? {}).map(([label, point]) => [key(point), label]))
    function point(at: Point) {
      const value = key(at)
      const found = points.get(value)
      if (found) return found
      const id = `p-${points.size + 1}`
      points.set(value, id)
      d.mark(id, at, 'aux', labels.get(value) ?? '')
      return id
    }
    for (const { text, strokes, guide, ink } of drawing.stages) d.step(text, () => {
      const role = guide ? 'aux' : 'result'
      const style = ink ? { widthMm: .25, dash: ink === 'axis' ? 'dash-dot' as const : 'solid' as const } : undefined
      for (const stroke of strokes) {
        if (stroke.type === 'line') d.stroke('segment', point(stroke.a), point(stroke.b), role, style ? { style } : undefined)
        else if (stroke.type === 'circle') d.circle(point(stroke.center), point(at(stroke.center, stroke.radius, 0)), role, style)
        else {
          const [a, b] = ends(stroke)
          d.extents.push(...[0, 90, 180, 270].map(deg => at(stroke.center, stroke.radius, deg)))
          d.arc(point(stroke.center), point(a), point(b), stroke.end > stroke.start, role, style)
        }
      }
    })
  })
  return ExerciseSchema.parse({
    ...raw, id: drawing.id, meta: { ...raw.meta, category, tags: drawing.tags,
      createdAt: '2026-12-07', updatedAt: '2026-12-07' },
  })
}
