import { add, cross, dot, mul, norm, polar, sub, unit, type Point } from './plane-construction'

export type ChessStroke =
  | { type: 'line'; from: Point; to: Point }
  | { type: 'arc'; from: Point; to: Point; center: Point; ccw: boolean }
  | { type: 'ellipse'; center: Point; a: number; b: number }

type Corner = [x: number, height: number, radius?: number]
export type ChessPiece = {
  id: string
  name: string
  order: number
  height: number
  diameter: number
  level: 'basico' | 'intermedio' | 'avanzado'
  task: string
  stations: Corner[]
  profile: ChessStroke[]
  features: ChessStroke[]
  recess: { radius: number; depth: number }
  crown?: { teeth: number; outer: number; inner: number; floor: number; tip: number; sphere?: number }
  mitre?: { center: number; a: number; b: number; angle: number; slot: number }
  cross?: { outline: Point[]; thickness: number }
  head?: { outline: ChessStroke[]; stations: Corner[]; thickness: number }
}

const line = (from: Point, to: Point): ChessStroke => ({ type: 'line', from, to })
const arc = (from: Point, to: Point, center: Point, ccw = true): ChessStroke => ({ type: 'arc', from, to, center, ccw })
const sphere = (height: number, radius: number): ChessStroke => ({ type: 'ellipse', center: [0, height - radius], a: radius, b: radius })
const flip = ([x, y]: Point): Point => [-x, y]
export function mirrored(stroke: ChessStroke): ChessStroke {
  if (stroke.type === 'ellipse') return { ...stroke, center: flip(stroke.center) }
  const ends = { from: flip(stroke.to), to: flip(stroke.from) }
  return stroke.type === 'arc' ? { ...stroke, ...ends, center: flip(stroke.center) } : { ...stroke, ...ends }
}

export function rounded(stations: Corner[]): ChessStroke[] {
  const points = stations.map(([x, y]): Point => [x, y])
  const result: ChessStroke[] = []
  let start = points[0]
  for (let i = 1; i < stations.length - 1; i++) {
    const vertex = points[i]
    const radius = stations[i][2]
    if (!radius) {
      result.push(line(start, vertex))
      start = vertex
      continue
    }
    const prev = sub(points[i - 1], vertex)
    const next = sub(points[i + 1], vertex)
    const u = unit(prev), v = unit(next)
    const half = Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) / 2
    const setback = Math.min(radius / Math.tan(half), .46 * Math.min(norm(prev), norm(next)))
    const from = add(vertex, mul(u, setback)), to = add(vertex, mul(v, setback))
    const center = add(vertex, mul(unit(add(u, v)), setback / Math.cos(half)))
    result.push(line(start, from), arc(from, to, center, cross(prev, next) < 0))
    start = to
  }
  result.push(line(start, points.at(-1)!))
  return result
}

function pedestal(r: number, height: number): Corner[] {
  return [
    [0, 0], [r - .9, 0, .35], [r, .62, .5], [r, height * .062, .75],
    [r - .8, height * .082, .8], [r - 2.4, height * .095, .85],
    [r - 2.6, height * .125, 1.15], [r - 1.7, height * .14, .9],
    [r - 3.2, height * .174, .85], [r - 4.5, height * .21, 1.1],
  ]
}

function drawPiece(data: Omit<ChessPiece, 'stations' | 'profile' | 'features' | 'recess'>, stations: Corner[], features: ChessStroke[] = []): ChessPiece {
  const definition = [...pedestal(data.diameter / 2, data.height), ...stations]
  return { ...data, stations: definition, profile: rounded(definition), features,
    recess: { radius: Math.round(data.diameter * .275 * 2) / 2, depth: data.height < 65 ? 4 : 6 } }
}

const pawnStart: Point = [7.15, 13]
const pawnCenter = add(pawnStart, polar(23, 30))
const pawnEnd = add(pawnCenter, polar(23, 168))
const pawnContact: Point = [3.9, 38.3]
const pawnBall: Point = [0, 43.5]
const pawnApproach = sub(pawnStart, polar(2, 120))
const pawnExit = add(pawnEnd, polar(2.2, 78))
const pawnEntry = sub(pawnContact, polar(2, 36.86989764584402))
const pawnLower = drawPiece({
  id: 'ajedrez-tecnico-peon', name: 'Peón', order: 1, height: 50, diameter: 23, level: 'basico',
  task: 'Enlaza el toro y la escocia del pie. Construye el fuste cóncavo R23, el collar y la cabeza esférica R6,5. Comprueba el radio perpendicular en el acuerdo del cuello con la esfera.',
}, [[...pawnApproach], [...pawnStart]])
const pawnUpper: Corner[] = [[...pawnEnd], [...pawnExit, .45], [5.8, 32, .75], [6.9, 33.3, .7], [6, 34.4, .55],
  [3.3, 35, .55], [...pawnEntry], [...pawnContact]]
const pawn: ChessPiece = { ...pawnLower, stations: [...pawnLower.stations, ...pawnUpper, [0, 50]],
  profile: [...pawnLower.profile, arc(pawnStart, pawnEnd, pawnCenter, false), ...rounded(pawnUpper), arc(pawnContact, [0, 50], pawnBall)] }

const rook = drawPiece({
  id: 'ajedrez-tecnico-torre', name: 'Torre', order: 2, height: 55, diameter: 26, level: 'intermedio',
  task: 'Divide la corona en seis sectores y abre seis huecos alternos. Representa el semicorte A–A, dejando a la derecha el material rayado, el vaciado de la corona y el alojamiento inferior del contrapeso.',
  crown: { teeth: 6, outer: 10, inner: 7, floor: 47, tip: 55 },
}, [[7, 18, 1.2], [6.2, 35, 1.1], [6.9, 39, .9], [9.5, 40, .9], [9.5, 42, .65], [8, 43.5, .65], [10, 47, .7], [10, 55], [0, 55]])

const bishop = drawPiece({
  id: 'ajedrez-tecnico-alfil', name: 'Alfil', order: 3, height: 70, diameter: 31, level: 'intermedio',
  task: 'Construye la mitra ovoide de sección meridiana elíptica y el botón. Interseca la mitra con un plano central de 45° y dirección en planta de 45°. Dibuja la hendidura de 1,2 mm, abierta por la derecha y limitada por el fondo X = 4 mm. Traza las proyecciones elípticas y su verdadera magnitud.',
  mitre: { center: 54, a: 9, b: 12, angle: 45, slot: 1.2 },
}, [[7, 25, 1.1], [5.2, 37, 1.5], [8.6, 40, 1], [8.6, 42, .6], [5.3, 44, .6], [0, 44]],
  [{ type: 'ellipse', center: [0, 54], a: 9, b: 12 }, sphere(70, 2.6)])

const queen = drawPiece({
  id: 'ajedrez-tecnico-dama', name: 'Dama', order: 4, height: 85, diameter: 38, level: 'avanzado',
  task: 'Construye el fuste con tres anillos de enlaces convexos y cóncavos. Divide la planta de la corona en diez sectores y proyecta las puntas simétricamente al alzado. Sitúa una esfera central R3,5.',
  crown: { teeth: 10, outer: 12, inner: 7, floor: 69, tip: 78, sphere: 3.5 },
}, [[9, 24, 1.5], [6.6, 45, 1.7], [8.5, 49, 1.1], [10.5, 51, 1], [10.5, 53, .9], [7, 55, 1.1],
  [10, 57, .95], [10, 59, .8], [7.5, 61, 1], [11, 64, .9], [10, 66, .7], [12, 69], [0, 69]],
  [sphere(85, 3.5), line([-2.8, 69], [-2.8, 79]), line([2.8, 69], [2.8, 79])])

const crossOutline: Point[] = [
  [-3, 79], [3, 79], [2.3, 85], [7.5, 83.7], [7.5, 91.2], [2.3, 89.5], [3.6, 95], [-3.6, 95],
  [-2.3, 89.5], [-7.5, 91.2], [-7.5, 83.7], [-2.3, 85],
]
const king = drawPiece({
  id: 'ajedrez-tecnico-rey', name: 'Rey', order: 5, height: 95, diameter: 43, level: 'avanzado',
  task: 'Construye el fuste torneado y el triple collarín. Usa potencia de un punto para comprobar un par de tangentes a un enlace. Dibuja la cruz patada prismática, de 5 mm de espesor, y su perfil.',
  cross: { outline: crossOutline, thickness: 5 },
}, [[10.5, 26, 1.5], [6.9, 54, 2], [10.4, 57, 1.3], [11.4, 59, 1], [9.7, 61.2, 1.3], [7.8, 62.5, 1.4],
  [11.2, 65, 1.25], [11.2, 67, 1], [7.9, 69, 1.3], [10.8, 71.2, 1], [10, 73.5, 1], [5.7, 75.5, 1.15], [3.2, 79], [0, 79]],
  crossOutline.map((point, i) => line(point, crossOutline[(i + 1) % crossOutline.length])))

const headStations: Corner[] = [
  [-6, 18], [6, 18], [8.5, 24, 1.7], [10.8, 36, 2.2], [10, 47, 2.2], [6.1, 53, 1.4],
  [2.8, 60], [0, 55.8, .45], [-4.7, 57.8, .55], [-4.1, 52.3, .75], [-10.2, 46, 1.7], [-15.5, 43.4, 1.1],
  [-14, 37.7, 1.45], [-10.3, 36, 1.2], [-4.7, 42, 1.1], [-3.5, 35, 2.2], [-5.7, 27, 1.6], [-6, 18],
]
const knight = drawPiece({
  id: 'ajedrez-tecnico-caballo', name: 'Caballo', order: 6, height: 60, diameter: 28, level: 'avanzado',
  task: 'Conserva el pedestal de revolución y construye la envolvente de cabeza, orejas, hocico y crin con acuerdos tangentes. Define el volumen con un espesor simétrico de 10 mm en el plano longitudinal. Entrega alzado, planta y perfil.',
  head: { outline: rounded(headStations), stations: headStations, thickness: 10 },
}, [[6.5, 15, 1], [6.1, 18], [0, 18]], [{ type: 'ellipse', center: [-5.5, 47.4], a: 1, b: 1 }])

export const chessTechnicalModels = [pawn, rook, bishop, queen, king, knight]

export function sectionOfMitre(piece: NonNullable<ChessPiece['mitre']>, offset = 0) {
  const radians = piece.angle * Math.PI / 180
  const horizontal = Math.cos(radians)
  const vertical = Math.sin(radians)
  const dir = (horizontal / piece.a) ** 2 + (vertical / piece.b) ** 2
  const normal = (vertical / piece.a) ** 2 + (horizontal / piece.b) ** 2
  const mixed = horizontal * vertical * (1 / piece.b ** 2 - 1 / piece.a ** 2)
  const displacement = -offset * mixed / dir
  const factor = Math.sqrt(1 - offset ** 2 * (normal - mixed ** 2 / dir))
  const u = factor / Math.sqrt(dir), v = piece.a * factor
  const project = (angle: number): [number, number, number] => {
    const [along, across] = polar(1, angle)
    const axis = u * along + displacement
    const xy = axis * horizontal - offset * vertical
    return [(xy - v * across) / Math.SQRT2, (xy + v * across) / Math.SQRT2,
      piece.center + axis * vertical + offset * horizontal]
  }
  return { u, v, project }
}

export function mitreSlot(piece: NonNullable<ChessPiece['mitre']>) {
  return [-piece.slot / 2, piece.slot / 2].map(offset => {
    const { project } = sectionOfMitre(piece, offset)
    const x0 = (project(0)[0] + project(180)[0]) / 2
    const a = project(0)[0] - x0, b = project(90)[0] - x0
    const middle = Math.atan2(b, a) * 180 / Math.PI
    const span = Math.acos((4 - x0) / Math.hypot(a, b)) * 180 / Math.PI
    return Array.from({ length: 25 }, (_, i) => project(middle - span + span * i / 12))
  })
}

export function mitreProjection(piece: NonNullable<ChessPiece['mitre']>, view: 'front' | 'left' | 'top' | 'true') {
  const section = sectionOfMitre(piece)
  if (view === 'true') return { center: [0, 0] as Point, a: section.u, b: section.v, angle: 0 }
  const center: Point = view === 'top' ? [0, 0] : [0, piece.center]
  const basis = (theta: number): Point => {
    const [x, y, z] = section.project(theta)
    if (view === 'top') return [x, y]
    return [view === 'front' ? x : y, z - piece.center]
  }
  const [ux, uy] = basis(0)
  const [vx, vy] = basis(90)
  const xx = ux ** 2 + vx ** 2, yy = uy ** 2 + vy ** 2, xy = ux * uy + vx * vy
  const separation = Math.hypot(xx - yy, 2 * xy)
  return { center, a: Math.sqrt((xx + yy + separation) / 2), b: Math.sqrt((xx + yy - separation) / 2),
    angle: Math.atan2(2 * xy, xx - yy) / 2 }
}
