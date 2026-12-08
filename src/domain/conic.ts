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

export const isoPlanes = { xy: 0, xz: Math.PI/3, yz: -Math.PI/3 } as const
export type IsoPlane = keyof typeof isoPlanes

export function isocircle(origin:Coordinates,radius:number,plane:IsoPlane,reduced=false):Extract<Conic,{kind:'ellipse'}> {
  // At unit axonometric axis scale the principal stretch factors are √(3/2) and √(1/2).
  // Applying the orthogonal projection factor √(2/3) gives 1 and 1/√3.
  const a=radius*(reduced ? 1 : Math.sqrt(3/2))
  return {kind:'ellipse',origin:[...origin],a,b:a/Math.sqrt(3),angle:isoPlanes[plane]}
}

export function ellipsePath(curve:Extract<Conic,{kind:'ellipse'}>,map:(point:Coordinates)=>Coordinates=point=>point,flip=false) {
  const {origin,a,b}=curve, angle=curve.angle??0
  const delta=[a*Math.cos(angle),a*Math.sin(angle)]
  const center=map(origin)
  const start=map([origin[0]+delta[0],origin[1]+delta[1]])
  const end=map([origin[0]-delta[0],origin[1]-delta[1]])
  const radius=Math.hypot(start[0]-center[0],start[1]-center[1])
  const rotation=Math.atan2(start[1]-center[1],start[0]-center[0])*180/Math.PI
  const params=[radius,b*radius/a,rotation,0,Number(!flip)].join(' ')
  return 'M'+start.join(' ')+'A'+params+' '+end.join(' ')+'A'+params+' '+start.join(' ')+'Z'
}
