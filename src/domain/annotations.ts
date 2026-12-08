import { z } from 'zod'
import type { Coordinates } from './project'

export const CoordinateSchema = z.tuple([z.number(), z.number()])
export const ClosedCurveSchema = z.array(CoordinateSchema).min(3).max(500)
export const ArcSettingsSchema = z.object({
  radius: z.number().positive().optional(),
  degrees: z.number().positive().lt(360).optional(),
  direction: z.enum(['after', 'before', 'both']).optional(),
})
export type ArcSettings = z.infer<typeof ArcSettingsSchema>
export const DimensionMarkSchema = z.enum(['arrow', 'open-arrow', 'diamond', 'dot', 'ring', 'letter', 'tick', 'dimension'])
export type DimensionMark = z.infer<typeof DimensionMarkSchema>
export const markStyles = [
  { value: 'arrow', label: 'Flecha cerrada' },
  { value: 'open-arrow', label: 'Flecha abierta' },
  { value: 'diamond', label: 'Rombo' },
  { value: 'dot', label: 'Punto' },
  { value: 'ring', label: 'Círculo' },
  { value: 'tick', label: 'Trazo oblicuo' },
  { value: 'dimension', label: 'Flecha con cota' },
] as const satisfies readonly { value: DimensionMark; label: string }[]
export const LabelModeSchema = z.enum(['none', 'upper', 'lower', 'number'])
export type LabelMode = z.infer<typeof LabelModeSchema>
export function labelModeFor(label: string | undefined): LabelMode {
  if (!label) return 'none'
  return /^\d+$/.test(label) ? 'number' : /^[a-z]+$/.test(label) ? 'lower' : 'upper'
}
export const labelModes: Record<LabelMode, string> = {
  none: 'Ninguno', upper: 'Mayúsculas', lower: 'Minúsculas', number: 'Números',
}
export const SegmentMarksSchema = z.object({
  from: DimensionMarkSchema.optional(),
  to: DimensionMarkSchema.optional(),
  labelMode: LabelModeSchema.optional(),
})
export type SegmentMarks = z.infer<typeof SegmentMarksSchema>

export function drawingLetter(index:number):string {
  let value=index+1, label=''
  while(value>0){
    value--
    label=String.fromCharCode(65+value%26)+label
    value=Math.floor(value/26)
  }
  return label
}
export function sequenceLabel(index:number, mode:LabelMode) {
  if(mode==='none') return ''
  if(mode==='number') return String(index+1)
  const letter=drawingLetter(index)
  return mode==='lower'?letter.toLowerCase():letter
}

export function nextSequenceLabel(used:Iterable<string>, mode:LabelMode) {
  if(mode==='none') return ''
  const occupied=new Set(used)
  let index=0
  while(occupied.has(sequenceLabel(index,mode))) index++
  return sequenceLabel(index,mode)
}

export function endpointHasLabel(marks:SegmentMarks,side:'from'|'to') {
  return marks.labelMode ? marks.labelMode!=='none' : marks[side]==='letter'
}

export function segmentMetrics(from: Coordinates, to: Coordinates) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.hypot(dx, dy)
  return { length, angle: length ? (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360 : null }
}

export type DirectionMode = 'parallel-segment' | 'perpendicular-segment' | 'parallel-line' | 'perpendicular-line'
export const directionIsLine = (mode: DirectionMode) => mode === 'parallel-line' || mode === 'perpendicular-line'
export function isDirectionMode(type: string): type is DirectionMode {
  return type === 'parallel-segment' || type === 'perpendicular-segment' || type === 'parallel-line' || type === 'perpendicular-line'
}
export function directedUnit(a: Coordinates, b: Coordinates, mode: DirectionMode): Coordinates | null {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const length = Math.hypot(dx, dy)
  if (!Number.isFinite(length) || length < 1e-8) return null
  return mode === 'perpendicular-segment' || mode === 'perpendicular-line' ? [-dy / length, dx / length] : [dx / length, dy / length]
}

export function fineCoordinates([x, y]: Coordinates): Coordinates {
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10]
}

export function snappedCurveAngle(angle: number, fine: boolean, start = 0): number {
  const step = (fine ? 1 : 15) * Math.PI / 180
  return start + Math.round((angle - start) / step) * step
}

export function constrainCurvePoint(origin: Coordinates, target: Coordinates, fine: boolean, start = 0): Coordinates {
  const dx = target[0] - origin[0], dy = target[1] - origin[1]
  const distance = Math.hypot(dx, dy)
  const radius = fine ? Math.round(distance * 10) / 10 : distance
  const angle = snappedCurveAngle(Math.atan2(dy, dx), fine, start)
  return [origin[0] + radius * Math.cos(angle), origin[1] + radius * Math.sin(angle)]
}
export const SplineHandlesSchema = z.array(CoordinateSchema.nullable()).max(500)
export const NurbsWeightsSchema = z.array(z.number().min(.05).max(20)).min(3).max(500)
type SplineHandles = readonly (Coordinates | null)[]

export function splineHandle(vertices: Coordinates[], index: number, handles?: SplineHandles): Coordinates {
  const at = vertices[index]
  const before = vertices[(index + vertices.length - 1) % vertices.length]
  const after = vertices[(index + 1) % vertices.length]
  return handles?.[index] ?? [at[0]+(after[0]-before[0])/6, at[1]+(after[1]-before[1])/6]
}
function splineSegment(vertices: Coordinates[], index: number, handles?: SplineHandles) {
  const next = (index+1)%vertices.length
  const p = vertices[index], q = vertices[next]
  const outgoing = splineHandle(vertices,index,handles), opposite = splineHandle(vertices,next,handles)
  return [p,outgoing,[2*q[0]-opposite[0],2*q[1]-opposite[1]],q] as const
}

// Cubic rational B-spline in Bézier form. Each interior knot is repeated three
// times; adjoining spans share an endpoint and match first derivatives at the seam.
function nurbsSpan(vertices: Coordinates[], i:number, handles:SplineHandles|undefined, weights:readonly number[]) {
  const count=vertices.length, prev=(i+count-1)%count, next=(i+1)%count, after=(i+2)%count
  const p=vertices[i], q=vertices[next]
  const interval=(a:Coordinates,b:Coordinates)=>Math.max(1e-8,Math.hypot(b[0]-a[0],b[1]-a[1]))
  const step=interval(p,q)
  const handle=(a:Coordinates,index:number,factor:number):Coordinates=>{
    const tangent=splineHandle(vertices,index,handles)
    return [a[0]+factor*(tangent[0]-a[0]),a[1]+factor*(tangent[1]-a[1])]
  }
  const w=weights[i]??1, v=weights[next]??1
  const controls=[p,handle(p,i,2*step/(step+interval(vertices[prev],p))),handle(q,next,-2*step/(step+interval(q,vertices[after]))),q]
  return {controls,weights:[w,w,v,v]}
}

export function closedCurvePath(vertices: Coordinates[], handles?: SplineHandles, weights?: readonly number[]) {
  const n = vertices.length
  if (n < 3) return ''
  if(weights?.some(w=>w!==(weights[0]??1))) {
    return 'M'+sampleClosedCurve(vertices,handles,weights).map(p=>p.join(' ')).join('L')+'Z'
  }
  if(weights) {
    return 'M'+vertices[0].join(' ')+vertices.map((_,i)=>'C'+nurbsSpan(vertices,i,handles,weights).controls.slice(1).flat().join(' ')).join('')+'Z'
  }
  const path = vertices.map((_, i) => `C${splineSegment(vertices,i,handles).slice(1).flat().join(' ')}`)
  return `M${vertices[0][0]} ${vertices[0][1]}${path.join('')}Z`
}

export function sampleClosedCurve(vertices: Coordinates[], handles?: SplineHandles, weights?: readonly number[]) {
  return vertices.flatMap((_, i) => {
    if(weights){
      const span=nurbsSpan(vertices,i,handles,weights)
      return Array.from({length:32},(_,j):Coordinates=>{
        const t=j/32,s=1-t, basis=[s**3,3*s*s*t,3*s*t*t,t**3].map((b,k)=>b*span.weights[k])
        const denominator=basis.reduce((sum,b)=>sum+b,0)
        const axis=(i:0|1)=>span.controls.reduce((sum,p,k)=>sum+basis[k]*p[i],0)/denominator
        return [axis(0),axis(1)]
      })
    }
    const [p,c1,c2,q] = splineSegment(vertices,i,handles)
    return Array.from({ length: 16 }, (_, j): Coordinates => {
      const t = j / 16, s = 1 - t
      const axis = (k: 0 | 1) => s ** 3 * p[k] + 3 * s ** 2 * t * c1[k] + 3 * s * t ** 2 * c2[k] + t ** 3 * q[k]
      return [axis(0), axis(1)]
    })
  })
}

export function enclosesArea(vertices: Coordinates[]) {
  const [a, b] = vertices
  const direction = b && directedUnit(a, b, 'parallel-segment')
  return !!direction && vertices.slice(2).some(([x, y]) =>
    Math.abs(direction[0] * (y - a[1]) - direction[1] * (x - a[0])) > 1e-8,
  )
}

export function containsPoint(vertices: Coordinates[], [x, y]: Coordinates) {
  let inside = false
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const [a, b] = vertices[i]
    const [c, d] = vertices[j]
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) inside = !inside
  }
  return inside
}
