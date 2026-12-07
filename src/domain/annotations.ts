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
export function closedCurvePath(vertices: Coordinates[]) {
  const n = vertices.length
  if (n < 3) return ''
  const at = (index: number) => vertices[(index + n) % n]
  const path = vertices.map((current, i) => {
    const previous = at(i - 1)
    const next = at(i + 1)
    const after = at(i + 2)
    return `C${current[0] + (next[0] - previous[0]) / 6} ${current[1] + (next[1] - previous[1]) / 6} ${next[0] - (after[0] - current[0]) / 6} ${next[1] - (after[1] - current[1]) / 6} ${next[0]} ${next[1]}`
  })
  return `M${vertices[0][0]} ${vertices[0][1]}${path.join('')}Z`
}

export function sampleClosedCurve(vertices: Coordinates[]) {
  const n = vertices.length
  const at = (index: number) => vertices[(index + n) % n]
  return vertices.flatMap((p, i) => {
    const previous = at(i - 1), next = at(i + 1), after = at(i + 2)
    return Array.from({ length: 16 }, (_, j): Coordinates => {
      const t = j / 16, s = 1 - t
      const axis = (k: 0 | 1) => s ** 3 * p[k] + 3 * s ** 2 * t * (p[k] + (next[k] - previous[k]) / 6) +
        3 * s * t ** 2 * (next[k] - (after[k] - p[k]) / 6) + t ** 3 * next[k]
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
