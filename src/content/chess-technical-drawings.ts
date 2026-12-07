import { circularArc } from '../domain/geometry'
import { add, mul, norm, polar, sub, type Point } from './plane-construction'
import { mirrored, mitreProjection, mitreSlot, type ChessPiece, type ChessStroke } from './chess-technical-models'

export type ChessView = {
  label: string
  paths: string[]
  hidden: string[]
  axes: string[]
  hatch: string[]
  marks: { x: number; y: number; label: string }[]
}

export function vector(from: Point, to: Point): ChessStroke { return { type: 'line', from, to } }
export function polygonPath(points: Point[], close = true): string {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${-y}`).join('') + (close ? 'Z' : '')
}
export function ringPath(radius: number): string {
  return `M${radius},0A${radius},${radius} 0 1 1 ${-radius},0A${radius},${radius} 0 1 1 ${radius},0Z`
}
function arcTail(stroke: Extract<ChessStroke, { type: 'arc' }>): string {
  const { center, from, to, ccw } = stroke
  const geometry = circularArc(center, from, to, ccw)
  if (!geometry) return ''
  return `A${geometry.radius},${geometry.radius} 0 ${Number(Math.abs(geometry.sweep) > Math.PI)} ${Number(!ccw)} ${to[0]},${-to[1]}`
}
function trail(strokes: ChessStroke[]): string {
  const first = strokes[0]
  if (!first || first.type === 'ellipse') return ''
  return `M${first.from[0]},${-first.from[1]}` + strokes.map(stroke =>
    stroke.type === 'arc' ? arcTail(stroke) : stroke.type === 'line' ? `L${stroke.to[0]},${-stroke.to[1]}` : '').join('')
}
function path(stroke: ChessStroke): string {
  if (stroke.type !== 'ellipse') return trail([stroke])
  const { center: [x, y], a, b } = stroke
  return `M${x + a},${-y}A${a},${b} 0 1 1 ${x - a},${-y}A${a},${b} 0 1 1 ${x + a},${-y}Z`
}
const rectangle = (x1: number, x2: number, y1: number, y2: number) => polygonPath([[x1, y1], [x2, y1], [x2, y2], [x1, y2]])
const toStroke = (a: Point, b: Point): ChessStroke => ({ type: 'arc', center: [0, 0],
  from: a, to: b, ccw: true })

export function crownPlan(crown: NonNullable<ChessPiece['crown']>): ChessStroke[] {
  const delta = 360 / crown.teeth
  const half = delta * .27
  return Array.from({ length: crown.teeth }, (_, i) => {
    const angle = i * delta
    const a = polar(crown.outer, angle - half), b = polar(crown.outer, angle + half)
    const c = polar(crown.inner, angle + half), d = polar(crown.inner, angle + delta - half)
    return [toStroke(a, b), vector(b, c), toStroke(c, d),
      vector(d, polar(crown.outer, angle + delta - half))]
  }).flat()
}

export function crownElevation(piece: ChessPiece): ChessStroke[] {
  const crown = piece.crown
  if (!crown) return []
  const depthAngle = piece.order === 2 ? 0 : 18
  const delta = 360 / crown.teeth
  const rays = Array.from({ length: crown.teeth / 2 + 1 }, (_, i) => (i * delta + depthAngle))
  const height = crown.tip - crown.floor
  if (piece.order === 2) {
    return rays.flatMap((angle, i) => {
      const gap = delta * .27
      const max = crown.outer * Math.cos(Math.max(0, angle - gap) * Math.PI / 180)
      const min = crown.outer * Math.cos(Math.min(180, angle + gap) * Math.PI / 180)
      const crownFloor = crown.tip - 4.5
      const strokes = [vector([min, crown.tip], [max, crown.tip])]
      if (i !== 0) strokes.push(vector([max, crownFloor], [max, crown.tip]))
      if (i !== rays.length - 1) strokes.push(vector([min, crownFloor], [min, crown.tip]))
      return strokes
    })
  }
  const points = rays.flatMap(angle => {
    const x = crown.outer * Math.cos(angle * Math.PI / 180)
    return [[Math.min(crown.outer, x + 1.2), crown.floor], [x, crown.floor + height],
      [Math.max(-crown.outer, x - 1.2), crown.floor]] as Point[]
  })
  return points.slice(1).map((point, i) => vector(points[i], point))
}

export function basicElevation(piece: ChessPiece): ChessStroke[] {
  const outside = piece.crown && piece.order === 2 ? piece.profile.slice(0, -1) : piece.profile
  return [...outside, ...outside.slice().reverse().map(mirrored), ...piece.features, ...crownElevation(piece), ...(piece.head?.outline ?? [])]
}

export function headPlan(head: NonNullable<ChessPiece['head']>): Point[] {
  const half = head.thickness / 2
  const x = head.outline.flatMap(stroke => {
    if (stroke.type === 'ellipse') return [stroke.center[0] - stroke.a, stroke.center[0] + stroke.a]
    const values = [stroke.from[0], stroke.to[0]]
    if (stroke.type === 'arc') {
      const geometry = circularArc(stroke.center, stroke.from, stroke.to, stroke.ccw)
      if (geometry) for (const angle of [0, Math.PI]) {
        const turn = 2 * Math.PI
        const distance = ((Math.sign(geometry.sweep) * (angle - geometry.angle) % turn) + turn) % turn
        if (distance <= Math.abs(geometry.sweep)) values.push(stroke.center[0] + geometry.radius * Math.cos(angle))
      }
    }
    return values
  })
  return [[Math.min(...x), -half], [Math.max(...x), -half], [Math.max(...x), half], [Math.min(...x), half]]
}

function projectionPath({ center, a, b, angle }: ReturnType<typeof mitreProjection>): string {
  const axis = polar(a, angle * 180 / Math.PI)
  const [x1, y1] = add(center, axis), [x2, y2] = add(center, mul(axis, -1))
  const rotation = -angle * 180 / Math.PI
  return `M${x1},${-y1}A${a},${b} ${rotation} 1 1 ${x2},${-y2}A${a},${b} ${rotation} 1 1 ${x1},${-y1}Z`
}

export function mitreCurves(piece: ChessPiece) {
  if (!piece.mitre) return undefined
  return {
    front: projectionPath(mitreProjection(piece.mitre, 'front')),
    left: projectionPath(mitreProjection(piece.mitre, 'left')),
    top: projectionPath(mitreProjection(piece.mitre, 'top')),
    real: projectionPath(mitreProjection(piece.mitre, 'true')),
  }
}

function view(label: string): ChessView { return { label, paths: [], hidden: [], axes: [], hatch: [], marks: [] } }

export function technicalViews(piece: ChessPiece) {
  const front = view(piece.order === 2 ? 'ALZADO · SEMICORTE A–A' : 'ALZADO')
  const side = view('PERFIL IZQUIERDO')
  const top = view('PLANTA')
  const section = view('CORTE PARCIAL · ALOJAMIENTO INFERIOR')
  front.axes.push(polygonPath([[0, -3], [0, piece.height + 4]], false))
  side.axes.push(...front.axes)
  const fullPaths = basicElevation(piece).map(path)
  front.paths.push(...fullPaths)
  side.paths.push(...piece.profile.map(path), ...piece.profile.map(mirrored).map(path))
  const radius = piece.diameter / 2
  top.paths.push(ringPath(radius))
  top.axes.push(polygonPath([[-radius - 2, 0], [radius + 2, 0]], false), polygonPath([[0, -radius - 2], [0, radius + 2]], false))
  if (piece.crown) {
    top.paths.push(...crownPlan(piece.crown).map(path), ringPath(piece.crown.inner))
    if (piece.crown.sphere) top.paths.push(ringPath(piece.crown.sphere))
    side.paths.push(...crownElevation(piece).map(path), ...piece.features.map(path))
  } else if (piece.head) {
    const half = piece.head.thickness / 2
    top.paths.push(polygonPath(headPlan(piece.head)))
    side.paths.push(rectangle(-half, half, 18, piece.height))
    for (const height of [36, 43.4, 53, 55.8, 57.8]) side.hidden.push(polygonPath([[-half, height], [half, height]], false))
  } else if (piece.cross) {
    const half = piece.cross.thickness / 2
    top.paths.push(rectangle(-7.5, 7.5, -half, half))
    side.paths.push(rectangle(-half, half, 79, piece.height))
    for (const height of [83.7, 85, 89.5, 91.2]) side.hidden.push(polygonPath([[-half, height], [half, height]], false))
  } else {
    side.paths.push(...piece.features.map(path))
    top.paths.push(ringPath(piece.mitre?.a ?? 6.5))
  }
  const { radius: hole, depth } = piece.recess
  const pocket = polygonPath([[-hole, 0], [-hole, depth], [hole, depth], [hole, 0]], false)
  front.hidden.push(pocket)
  side.hidden.push(pocket)
  top.hidden.push(ringPath(hole))
  const hatchWidth = radius - 1
  const baseCut: Point[] = [[-hatchWidth, 0], [-hatchWidth, depth + 3], [hatchWidth, depth + 3], [hatchWidth, 0],
    [hole, 0], [hole, depth], [-hole, depth], [-hole, 0]]
  section.hatch.push(polygonPath(baseCut))
  section.paths.push(polygonPath(baseCut))
  section.axes.push(polygonPath([[0, -3], [0, depth + 6]], false))
  if (piece.order === 2 && piece.crown) {
    const { inner, floor, tip } = piece.crown
    const profile = piece.profile
    const exterior = profile.slice(1, -1)
    const start = exterior[0]
    if (start.type !== 'ellipse') {
      const cutPath = trail(exterior) + `L${inner},${-tip}L${inner},${-floor}L0,${-floor}L0,${-depth}L${hole},${-depth}L${hole},0Z`
      front.hatch.push(cutPath)
      front.paths = [...profile.slice(0, -1).reverse().map(mirrored).map(path),
        ...crownElevation(piece).filter(stroke => stroke.type !== 'ellipse' && stroke.from[0] <= 0 && stroke.to[0] <= 0).map(path),
        polygonPath([[-piece.crown.outer, tip - 4.5], [0, tip - 4.5]], false), cutPath]
      front.hidden = []
    }
    top.axes.push(polygonPath([[-radius - 4, 0], [radius + 4, 0], [radius + 4, radius + 4]], false))
    top.marks.push({ x: -radius - 4, y: 0, label: 'A' }, { x: radius + 4, y: radius + 4, label: 'A' })
    side.hidden.push(polygonPath([[-inner, tip], [-inner, floor], [inner, floor], [inner, tip]], false))
  }
  const mitre = mitreCurves(piece)
  if (mitre && piece.mitre) {
    front.hidden.push(mitre.front); side.hidden.push(mitre.left); top.hidden.push(mitre.top)
    for (const boundary of mitreSlot(piece.mitre)) {
      front.paths.push(polygonPath(boundary.map(([x, , z]) => [x, z]), false))
      side.paths.push(polygonPath(boundary.map(([, y, z]) => [y, z]), false))
      top.paths.push(polygonPath(boundary.map(([x, y]) => [x, y]), false))
    }
    const oblique = view('SECCIÓN B–B · VERDADERA MAGNITUD')
    oblique.paths = [mitre.real]
    oblique.hatch = [mitre.real]
    oblique.axes = [polygonPath([[-16, 0], [16, 0]], false), polygonPath([[0, -16], [0, 16]], false)]
    return { front, side, top, section, oblique }
  }
  return { front, side, top, section, oblique: undefined }
}

export function principalRadii(piece: ChessPiece): number[] {
  return [...new Set([...piece.profile, ...(piece.head?.outline ?? [])].flatMap(stroke =>
    stroke.type === 'arc' ? [Math.round(norm(sub(stroke.from, stroke.center)) * 100) / 100] : []))].sort((a, b) => a - b)
}
