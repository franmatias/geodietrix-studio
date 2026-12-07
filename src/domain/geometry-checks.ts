import { z } from 'zod'
import { getCircleRadius, type Project } from './project'

const ref = z.string().min(1)
const tolerance = z.number().positive().optional()
export const GeometryCheckSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('distance'), points: z.tuple([ref, ref]), value: z.number().nonnegative(), tolerance }),
  z.object({ type: z.literal('parallel'), points: z.tuple([ref, ref, ref, ref]), tolerance }),
  z.object({ type: z.literal('perpendicular'), points: z.tuple([ref, ref, ref, ref]), tolerance }),
  z.object({ type: z.literal('on-circle'), point: ref, circle: ref, tolerance }),
])

export function evaluateGeometryCheck(project: Project, check: z.infer<typeof GeometryCheckSchema>): string | null {
  const { entities } = project.scene
  const point = (id: string) => {
    const entity = entities[id]
    return entity?.type === 'point' && entity.available !== false ? entity.at : entity?.type === 'd-point' ? entity.coords : null
  }
  const vector = (start: string, end: string) => {
    const a = point(start), b = point(end)
    return a && b && a.length === b.length ? a.map((value, i) => b[i] - value) : null
  }
  const matches = (measured: number, expected: number, fallback: number) => Math.abs(measured - expected) <= (check.tolerance ?? fallback)
    ? null : `${check.type}: esperado ${expected}, obtenido ${measured}`
  if (check.type === 'on-circle') {
    const circle = entities[check.circle]
    const radius = circle?.type === 'circle' ? getCircleRadius(project, circle) : null
    const delta = circle?.type === 'circle' ? vector(circle.center, check.point) : null
    return radius !== null && delta ? matches(Math.hypot(...delta), radius, .01) : 'on-circle: faltan el punto o la circunferencia'
  }
  const u = vector(check.points[0], check.points[1])
  if (!u) return `${check.type}: referencias de punto inválidas`
  if (check.type === 'distance') return matches(Math.hypot(...u), check.value, .01)
  const v = vector(check.points[2], check.points[3])
  const norm = v && Math.hypot(...u) * Math.hypot(...v)
  if (!v || !norm || u.length !== v.length) return `${check.type}: direcciones degeneradas o incompatibles`
  const cosine = Math.abs(u.reduce((sum, value, i) => sum + value * v[i], 0) / norm)
  return matches(cosine, check.type === 'parallel' ? 1 : 0, .0001)
}
