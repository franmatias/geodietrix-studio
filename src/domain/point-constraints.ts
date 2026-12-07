import { z } from 'zod'
import { intersectCircles } from './geometry'
import type { Coordinates } from './project'
import { TechnicalRecipeSchema, matchesTechnicalRefs, toolSpec } from './technical-tools'

export const locusOptions = {
  line: { label: 'Sobre una recta', refs: ['Inicio', 'Dirección'] },
  circle: { label: 'Sobre una circunferencia', refs: ['Centro', 'Punto de la circunferencia'] },
  parallel: { label: 'Sobre una paralela', refs: ['Inicio de referencia', 'Fin de referencia', 'Punto de paso'] },
  perpendicular: { label: 'Sobre una perpendicular', refs: ['Inicio de referencia', 'Fin de referencia', 'Punto de paso'] },
  distance: { label: 'A igual distancia que un segmento', refs: ['Inicio del segmento', 'Fin del segmento', 'Centro'] },
} as const
const locusKinds = ['line', 'circle', 'parallel', 'perpendicular', 'distance'] as const
export type LocusKind = keyof typeof locusOptions

const combinedSchema = z.object({
  mode: z.literal('combined'),
  conditions: z.array(z.enum(locusKinds)).min(2).max(4),
  branch: z.union([z.literal(0), z.literal(1)]),
})
export const PointRecipeSchema = z.union([
  combinedSchema,
  TechnicalRecipeSchema.refine(recipe => toolSpec(recipe.mode).point === true),
])
export type CombinedConstraints = z.infer<typeof combinedSchema>

export function matchesPointRecipe(recipe: z.infer<typeof PointRecipeSchema>, count: number) {
  return recipe.mode === 'combined'
    ? recipe.conditions.reduce((total, kind) => total + locusOptions[kind].refs.length, 0) === count
    : matchesTechnicalRefs(recipe.mode, count)
}

type Line = { kind: 'line'; origin: Coordinates; direction: Coordinates }
type Circle = { kind: 'circle'; origin: Coordinates; radius: number }
type Locus = Line | Circle
const difference = (a: Coordinates, b: Coordinates): Coordinates => [a[0] - b[0], a[1] - b[1]]
const dot = (a: Coordinates, b: Coordinates) => a[0]*b[0] + a[1]*b[1]
const cross = (a: Coordinates, b: Coordinates) => a[0]*b[1] - a[1]*b[0]
const along = (line: Line, t: number): Coordinates => [
  line.origin[0] + t*line.direction[0], line.origin[1] + t*line.direction[1],
]

function toLocus(kind: LocusKind, [a,b,c]: Coordinates[]): Locus | null {
  const [dx,dy] = difference(b,a)
  const length = Math.hypot(dx,dy)
  if (length < 1e-8) return null
  if (kind === 'circle' || kind === 'distance') return { kind:'circle', origin:kind === 'circle' ? a : c, radius:length }
  const direction: Coordinates = kind === 'perpendicular' ? [-dy/length,dx/length] : [dx/length,dy/length]
  return { kind:'line', origin:kind === 'line' ? a : c, direction }
}

function intersect(first: Locus, second: Locus): Coordinates[] {
  if (first.kind === 'circle' && second.kind === 'circle') {
    return intersectCircles(first.origin,first.radius,second.origin,second.radius) ?? []
  }
  if (first.kind === 'line' && second.kind === 'line') {
    const denominator = cross(first.direction,second.direction)
    if (Math.abs(denominator) < 1e-10) return []
    return [along(first,cross(difference(second.origin,first.origin),second.direction)/denominator)]
  }
  const line = (first.kind === 'line' ? first : second) as Line
  const circle = (first.kind === 'circle' ? first : second) as Circle
  const displacement = difference(circle.origin,line.origin)
  const t = dot(displacement,line.direction)
  const gap = Math.abs(cross(displacement,line.direction))
  if (gap > circle.radius+1e-8) return []
  const span = Math.sqrt(Math.max(0,(circle.radius-gap)*(circle.radius+gap)))
  return [along(line,t-span),along(line,t+span)]
}

function contains(locus: Locus, point: Coordinates) {
  const delta = difference(point,locus.origin)
  return locus.kind === 'line'
    ? Math.abs(cross(delta,locus.direction)) <= 1e-7
    : Math.abs(Math.hypot(...delta)-locus.radius) <= 1e-7*Math.max(1,locus.radius)
}

export function solveCombinedConstraints(recipe: CombinedConstraints, points: Coordinates[]): Coordinates | null {
  if (!matchesPointRecipe(recipe,points.length)) return null
  const loci: Locus[] = []
  let start = 0
  for (const condition of recipe.conditions) {
    const end = start+locusOptions[condition].refs.length
    const locus = toLocus(condition,points.slice(start,end))
    if (!locus) return null
    loci.push(locus)
    start = end
  }
  for (const [index,locus] of loci.entries()) {
    for (const other of loci.slice(index+1)) {
      const candidates = intersect(locus,other)
      if (!candidates.length) continue
      const valid = candidates.filter(point => loci.every(condition => contains(condition,point)))
      return valid[recipe.branch] ?? valid[0] ?? null
    }
  }
  return null
}
