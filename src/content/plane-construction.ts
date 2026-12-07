import type { ExerciseOperation, ExerciseStep } from '../domain/exercise'
import type { Entity } from '../domain/project'
import type { LineStyle } from '../domain/line-style'
import type { SegmentMarks } from '../domain/annotations'
import { sampleConic } from '../domain/conic'

export type Point = [number, number]
type Role = 'aux' | 'result'
type NamedPoint = [id: string, point: Point]
type Difficulty = 'basico' | 'intermedio' | 'avanzado'
export const add = ([x, y]: Point, [u, v]: Point): Point => [x + u, y + v]
export const sub = ([x, y]: Point, [u, v]: Point): Point => [x - u, y - v]
export const mul = ([x, y]: Point, k: number): Point => [x * k, y * k]
export const dot = ([x, y]: Point, [u, v]: Point) => x * u + y * v
export const cross = ([x, y]: Point, [u, v]: Point) => x * v - y * u
export const norm = ([x, y]: Point) => Math.hypot(x, y)
export const perpendicular = ([x, y]: Point): Point => [-y, x]
export const unit = (p: Point) => mul(p, 1 / norm(p))
export const lerp = (a: Point, b: Point, t: number) => add(a, mul(sub(b, a), t))
export const foot = (p: Point, a: Point, b: Point) => {
  const d = sub(b, a)
  return lerp(a, b, dot(sub(p, a), d) / dot(d, d))
}
export const polar = (radius: number, degrees: number): Point =>
  mul([Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)], radius)
export const meet = (a: Point, b: Point, c: Point, d: Point) =>
  lerp(a, b, cross(sub(c, a), sub(d, c)) / cross(sub(b, a), sub(d, c)))
export function circleCross(a: Point, r: number, b: Point, s: number): [Point, Point] {
  const d = norm(sub(b, a))
  const direction = unit(sub(b, a))
  const chord = (r * r - s * s + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, r * r - chord * chord))
  const m = add(a, mul(direction, chord))
  return [add(m, mul(perpendicular(direction), h)), add(m, mul(perpendicular(direction), -h))]
}
const es = (value: string) => ({ es: value })

export function plane(id: string, title: string, topic: string, difficulty: Difficulty, statement: string,
  given: Record<string, Point>, construct: (drawing: Construction) => void) {
  const drawing = new Construction(given)
  construct(drawing)
  const { points, items, steps, extents } = drawing
  const landmarks = [...points.values(), ...extents]
  const bounds = [0, 1].map(axis => {
    const values = landmarks.map(point => point[axis])
    return [Math.min(...values), Math.max(...values)]
  })
  return {
    schemaVersion: 1, id: `plana-${id}`, kind: 'problem',
    meta: {
      title: es(title), category: 'geometria-plana', difficulty, tags: [topic, 'geometría plana'],
      levels: difficulty === 'basico' ? ['eso', 'bachillerato'] : ['bachillerato'],
      authors: ['GeoDietrix Studio'], license: 'CC-BY-SA-4.0', createdAt: '2026-12-06', updatedAt: '2026-12-06',
    },
    statement: { text: es(statement) },
    canvas: { base: 'blank', view: {
      center: bounds.map(([min, max]) => (min + max) / 2),
      zoom: Math.min(1.35, 112 / Math.max(...bounds.map(([min, max]) => max - min))),
    } },
    scene: { entities: items }, solutions: [{ id: 'oficial', kind: 'correct', name: es('Construcción guiada'), steps }],
  }
}

export class Construction {
  points: Map<string, Point>
  items: Record<string, Entity>
  steps: ExerciseStep[] = []
  extents: Point[] = []
  private operations: ExerciseOperation[] = []
  private count = 0

  constructor(given: Record<string, Point>) {
    this.points = new Map(Object.entries(given))
    this.items = Object.fromEntries([...this.points].map(([label, [x, y]]) => [label, { type: 'point', role: 'data', label, at: [x, y] }]))
  }

  step(instruction: string, draw: () => void) {
    draw()
    const order = this.steps.length + 1
    this.steps.push({ id: `paso-${order}`, order, instruction: es(instruction), hints: [], operations: this.operations,
      highlight: this.operations.flatMap(op => op.outputs.map(({ id }) => id)) })
    this.operations = []
  }

  mark(id: string, at: Point, role: Role = 'aux', label = id) {
    if (this.points.has(id)) throw new Error(`Punto repetido: ${id}`)
    this.points.set(id, at)
    this.operations.push({ id: `marca-${++this.count}`, type: 'create-point', inputs: [], params: { at: [...at] },
      outputs: [{ id, type: 'point', role, label }] })
  }

  marks(points: NamedPoint[], role: Role = 'aux') { points.forEach(([id, at]) => this.mark(id, at, role)) }
  at(id: string): Point {
    const point = this.points.get(id)
    if (!point) throw new Error(`Punto desconocido: ${id}`)
    return point
  }

  stroke(type: 'segment' | 'line' | 'ray' | 'circle', a: string, b: string, role: Role = 'aux',
    presentation?: { style?: LineStyle; marks?: SegmentMarks }) {
    const id = `trazo-${++this.count}`
    this.operations.push({ id: `op-${id}`, type, inputs: [a, b], outputs: [{ id, type, role, ...presentation }] } as ExerciseOperation)
  }

  segment(a: string, b: string, role: Role = 'aux') { this.stroke('segment', a, b, role) }
  label(text: string, at: Point) {
    const id = `texto-${++this.count}`
    this.extents.push(at)
    this.operations.push({ id: `op-${id}`, type: 'label', inputs: [], params: { at, text },
      outputs: [{ id, type: 'label', role: 'result' }] })
  }
  line(a: string, b: string, role: Role = 'aux') { this.stroke('line', a, b, role) }
  circle(a: string, b: string, role: Role = 'aux', style?: LineStyle) {
    const center = this.at(a)
    const radius = norm(sub(this.at(b), center))
    this.extents.push(add(center, [-radius, -radius]), add(center, [radius, radius]))
    this.stroke('circle', a, b, role, style ? { style } : undefined)
  }
  chain(ids: string[], role: Role = 'aux') { ids.slice(1).forEach((id, i) => this.segment(ids[i], id, role)) }
  outline(ids: string[], role: Role = 'result') { this.chain([...ids, ids[0]], role) }
  arc(center: string, from: string, to: string, ccw = true, role: Role = 'result', style?: LineStyle) {
    const id = `arco-${++this.count}`
    this.operations.push({ id: `op-${id}`, type: 'arc', inputs: [center, from, to], params: { ccw }, outputs: [{ id, type: 'arc', role, ...(style ? { style } : {}) }] })
  }

  conic(params: Extract<ExerciseOperation, { type: 'conic' }>['params']) {
    const id = `conica-${++this.count}`
    for (const branch of sampleConic(params)) branch.forEach(([x, y]) => this.extents.push([x, y]))
    this.operations.push({ id: `op-${id}`, type: 'conic', inputs: [], params, outputs: [{ id, type: 'conic', role: 'result' }] })
  }
}
