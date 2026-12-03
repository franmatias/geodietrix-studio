import { z } from 'zod'
import type { Coordinates } from './project'

const frame = { origin: z.tuple([z.number(), z.number()]), angle: z.number().optional() }
export const ConicSchema = z.discriminatedUnion('kind', [
  z.object({ ...frame, kind: z.literal('ellipse'), a: z.number().positive(), b: z.number().positive() }),
  z.object({ ...frame, kind: z.literal('parabola'), p: z.number().positive(), extent: z.number().positive() }),
  z.object({ ...frame, kind: z.literal('hyperbola'), a: z.number().positive(), b: z.number().positive(), extent: z.number().positive().max(4) }),
])
export type Conic = z.infer<typeof ConicSchema>

export function sampleConic(curve: Conic): Coordinates[][] {
  const [x, y] = curve.origin
  const cos = Math.cos(curve.angle ?? 0)
  const sin = Math.sin(curve.angle ?? 0)
  function transform(u: number, v: number): Coordinates {
    return [x + u * cos - v * sin, y + u * sin + v * cos]
  }
  const sample = (from: number, to: number, fn: (t: number) => Coordinates) =>
    Array.from({ length: 121 }, (_, i) => fn(from + (to - from) * i / 120))
  if (curve.kind === 'ellipse') {
    return [sample(0, 2 * Math.PI, (t) => transform(curve.a * Math.cos(t), curve.b * Math.sin(t)))]
  }
  if (curve.kind === 'parabola') {
    return [sample(-curve.extent, curve.extent, (v) => transform(v * v / (4 * curve.p), v))]
  }
  return [-1, 1].map((sign) => sample(-curve.extent, curve.extent, (t) =>
    transform(sign * curve.a * Math.cosh(t), curve.b * Math.sinh(t)),
  ))
}

export function conicPath(branches: Coordinates[][], close: boolean) {
  return branches.map((branch) => branch.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(5)} ${y.toFixed(5)}`).join('') + (close ? 'Z' : '')).join('')
}
