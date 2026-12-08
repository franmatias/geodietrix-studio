import { spatialProjector, type Orbit } from './dihedral-camera'

export type Cell = [number, number, number]
export type Axis = 0 | 1 | 2
export type Point2 = [number, number]
export type OrthoView = 'front' | 'top' | 'left'
export type Section = { axis: Axis; at: number; keep: 'low' | 'high' }
export const size = 6
export const axes = ['X', 'Y', 'Z'] as const
export const axisIndices = [0, 1, 2] as const
export const ortho = {
  front: { u: 0, v: 2, depth: 1, sign: 1, name: 'Alzado' },
  top: { u: 0, v: 1, depth: 2, sign: 1, name: 'Planta' },
  left: { u: 1, v: 2, depth: 0, sign: -1, name: 'Perfil izquierdo' },
} as const

export const cellKey = (cell: Cell) => cell.join(',')
export function validCell(value: unknown): value is Cell {
  return Array.isArray(value) && value.length === 3 && value.every(n => Number.isInteger(n) && n >= 0 && n < size)
}
export function displaced(cell: Cell, axis: Axis, step: number): Cell {
  const result: Cell = [...cell]
  result[axis] += step
  return result
}
export function orthoCell(view: OrthoView, u: number, v: number, layer: number): Cell {
  const spec = ortho[view]
  const cell: Cell = [0, 0, 0]
  cell[spec.u] = u
  cell[spec.v] = v
  cell[spec.depth] = layer
  return cell
}
export function orthoPoint(view: OrthoView, point: Cell, dimensions:Cell=[size,size,size]): Point2 {
  const { u, v } = ortho[view]
  return [point[u], view === 'top' ? point[v] : dimensions[v] - point[v]]
}
export function isoPoint(point: Cell, flip?: Axis): Point2 {
  const [x, y, z] = flip === undefined ? point : displaced(point, flip, size - 2 * point[flip])
  return [(x - y) * Math.sqrt(3) / 2, (x + y) / 2 - z]
}
export function kept(cell: Cell, section: Section | null) {
  return !section || (section.keep === 'low' ? cell[section.axis] < section.at : cell[section.axis] >= section.at)
}
export function block(x: number, y: number, z: number, origin: Cell = [0, 0, 0]): Cell[] {
  return Array.from({ length: x * y * z }, (_, i) =>
    [origin[0] + i % x, origin[1] + Math.floor(i / x) % y, origin[2] + Math.floor(i / (x * y))])
}
export function unique(cells: Cell[]) {
  return [...new Map(cells.map(cell => [cellKey(cell), cell])).values()]
}
export function sameSolid(a: Cell[], b: Cell[]) {
  const keys = new Set(a.map(cellKey))
  const other = new Set(b.map(cellKey))
  return keys.size === other.size && [...other].every(key => keys.has(key))
}
type Edge = [Cell, Cell]
type Face = { cell: Cell; axis: Axis; dir: 1 | -1; cap: boolean; corners: Cell[]; edges: Edge[] }
const keyOfEdge = ([start, end]: Edge) => [cellKey(start), cellKey(end)].sort().join('|')
export function solidSurface(cells: Cell[], section: Section | null) {
  const full = new Set(cells.map(cellKey))
  const retained = cells.filter(cell => kept(cell, section))
  const occupied = new Set(retained.map(cellKey))
  const adjacentFaces = new Map<string, { edge: Edge; planes: Set<string> }>()
  const faces: Face[] = []
  for (const cell of retained) for (const axis of axisIndices) for (const dir of [-1, 1] as const) {
    const neighbor = cellKey(displaced(cell, axis, dir))
    if (occupied.has(neighbor)) continue
    const [u, v] = axisIndices.filter(i => i !== axis)
    const a = displaced(cell, axis, dir === 1 ? 1 : 0)
    const b = displaced(a, u, 1)
    const c = displaced(b, v, 1)
    const d = displaced(a, v, 1)
    const edges: Edge[] = [[a, b], [b, c], [c, d], [d, a]]
    for (const edge of edges) {
      const key = keyOfEdge(edge)
      const shared = adjacentFaces.get(key) ?? { edge, planes: new Set<string>() }
      shared.planes.add(`${axis}:${dir}`)
      adjacentFaces.set(key, shared)
    }
    faces.push({ cell, axis, dir, cap: full.has(neighbor), corners: [a, b, c, d], edges })
  }
  const edges = new Map([...adjacentFaces].filter(([, shared]) => shared.planes.size > 1)
    .map(([key, { edge }]) => [key, edge]))
  return { faces, edges }
}
type Surface = ReturnType<typeof solidSurface>
const polygon = (points: Point2[]) => points.map(point => point.join(',')).join(' ')
export function orthographicDrawing(surface: Surface, view: OrthoView, dimensions?:Cell) {
  const { u, v, depth, sign } = ortho[view]
  const visibleFaces = new Map<string, Face>()
  for (const face of surface.faces) {
    if (face.axis !== depth || face.dir !== sign) continue
    const key = [face.cell[u], face.cell[v]].join(',')
    const last = visibleFaces.get(key)
    if (!last || face.cell[depth] * sign > last.cell[depth] * sign) visibleFaces.set(key, face)
  }
  const lines = new Map<string, { a: Point2; b: Point2; hidden: boolean }>()
  for (const [a, b] of surface.edges.values()) {
    const projectedA = orthoPoint(view, a, dimensions)
    const projectedB = orthoPoint(view, b, dimensions)
    if (projectedA.join() === projectedB.join()) continue
    const centerU = (a[u] + b[u]) / 2
    const centerV = (a[v] + b[v]) / 2
    const edgeDepth = (a[depth] + b[depth]) / 2 * sign
    const us = Number.isInteger(centerU) ? [centerU - 1, centerU] : [Math.floor(centerU)]
    const vs = Number.isInteger(centerV) ? [centerV - 1, centerV] : [Math.floor(centerV)]
    const hidden = us.every(col => vs.every(row => {
      const face = visibleFaces.get([col, row].join(','))
      return face && (face.cell[depth] + (sign === 1 ? 1 : 0)) * sign > edgeDepth
    }))
    const key = [projectedA.join(), projectedB.join()].sort().join('|')
    if (!lines.has(key) || !hidden) lines.set(key, { a: projectedA, b: projectedB, hidden })
  }
  return {
    faces: [...visibleFaces.values()].map(face => ({
      cell: face.cell, cap: face.cap, polygon: polygon(face.corners.map(point => orthoPoint(view, point, dimensions))),
    })),
    lines: [...lines.values()],
  }
}
export const initialSolidOrbit: Orbit = { azimuth: -Math.PI / 4, elevation: Math.atan(1 / Math.sqrt(2)) }

export function solidCamera(orbit: Orbit, flip?: Axis, dimensions:Cell=[size,size,size]) {
  const project = spatialProjector(orbit)
  const scale = Math.sqrt(3 / 2)
  const transform = (point: Cell): Cell => flip === undefined ? point : displaced(point, flip, dimensions[flip] - 2 * point[flip])
  const depth = (point: Cell) => project(transform(point)).depth
  const forward = axisIndices.map(axis => depth(displaced([0, 0, 0], axis, 1)) - depth([0, 0, 0]))
  const pivot = project([dimensions[0]/2,dimensions[1]/2,dimensions[2]/2])
  const point = (location: Cell): Point2 => {
    const { x, y } = project(transform(location))
    return [(x - pivot.x) * scale, (pivot.y - y) * scale]
  }
  return { point, depth, forward }
}

export function isometricDrawing(surface: Surface, flip?: Axis, orbit = initialSolidOrbit, dimensions?:Cell) {
  const camera = solidCamera(orbit, flip, dimensions)
  const project = camera.point
  const depth = (face: Face) => face.corners.reduce((sum, point) => sum + camera.depth(point) / 4, 0)
  return surface.faces.filter(({ dir, axis }) => dir * camera.forward[axis] > 1e-8)
    .sort((a, b) => depth(a) - depth(b)).map(face => ({
    key: `${cellKey(face.cell)}:${face.axis}`,
    ...face,
    polygon: polygon(face.corners.map(project)),
    outline: face.edges.filter(edge => surface.edges.has(keyOfEdge(edge))).map(([a, b]) =>
      `M${project(a).join(' ')}L${project(b).join(' ')}`).join(''),
  }))
}
