import { add, norm, polar, sub, plane, type Construction, type Point } from './plane-construction'
import { chessTechnicalModels, mirrored, mitreProjection, mitreSlot, type ChessPiece, type ChessStroke } from './chess-technical-models'
import { crownElevation, crownPlan, headPlan, vector } from './chess-technical-drawings'

function drawTechnical(piece: ChessPiece, d: Construction) {
  const points = new Map([['0,0', 'O'], [`0,${Math.round(piece.height * 1e8)}`, 'H']])
  let count = 0, contact = 0, centerCount = 0
  const at = (point: Point, label = '') => {
    const key = point.map(value => Math.round(value * 1e8)).join(',')
    const existing = points.get(key)
    if (existing) return existing
    const id = `p${++count}`
    d.mark(id, point, 'aux', label)
    points.set(key, id)
    return id
  }
  const draw = (stroke: ChessStroke, offset: Point = [0, 0], role: 'aux' | 'result' = 'result', detail = false) => {
    if (stroke.type === 'ellipse') {
      const origin = add(stroke.center, offset)
      if (stroke.a === stroke.b) d.circle(at(origin), at(add(origin, [stroke.a, 0])), role)
      else d.conic({ kind: 'ellipse', origin, a: stroke.b, b: stroke.a, angle: Math.PI / 2 })
      return
    }
    const start = add(stroke.from, offset), end = add(stroke.to, offset)
    if (stroke.type === 'line') {
      d.segment(at(start), at(end), role)
      return
    }
    const from = at(start, detail ? `T${++contact}` : '')
    const to = at(end, detail ? `T${++contact}` : '')
    const center = at(add(stroke.center, offset), detail ? `O${++centerCount}` : '')
    if (detail) { d.segment(center, from); d.segment(center, to) }
    d.arc(center, from, to, stroke.ccw, role)
  }
  const planOrigin: Point = [0, -piece.diameter / 2 - 12]
  const auxiliaryOrigin: Point = [piece.diameter + 24, 0]
  const drawRange = (strokes: ChessStroke[], text: string, detail = false) =>
    d.step(text, () => strokes.forEach(stroke => draw(stroke, [0, 0], 'result', detail)))

  d.step('Fija el plano de apoyo, el eje de revolución y la altura total. En el editor mide en milímetros reales; la lámina aplica la ampliación E 2:1.', () => {
    d.line('O', 'H')
    d.segment(at([-piece.diameter / 2, 0]), at([piece.diameter / 2, 0]))
  })
  const profile = piece.order === 2 ? piece.profile.slice(0, -1) : piece.profile
  const bottomEnd = Math.min(7, profile.length - 2)
  const mouldingEnd = Math.min(17, profile.length - 1)
  drawRange(profile.slice(0, bottomEnd), 'Construye el pie derecho siguiendo los cruces teóricos del perfil. Dibuja la primera moldura con las perpendiculares de enlace.', true)
  drawRange(profile.slice(bottomEnd, mouldingEnd), 'Traza la escocia y enlaza las pendientes del pedestal. Marca los centros y puntos de contacto del lado derecho.', true)
  drawRange(profile.slice(mouldingEnd), 'Completa el fuste y sus collarines desde el pedestal hasta el arranque del remate.', true)
  drawRange(profile.slice().reverse().map(mirrored), 'Refleja el perfil por el eje. Los puntos de contacto del lado izquierdo están a la misma altura.')

  if (piece.crown) {
    const crown = piece.crown
    d.step(`En planta divide la circunferencia de la corona en ${crown.teeth} sectores regulares y marca los límites radiales de cada diente.`, () => {
      const o = at(planOrigin)
      for (let i = 0; i < crown.teeth; i++) d.segment(o, at(add(planOrigin, polar(crown.outer, 360 * i / crown.teeth))))
    })
    d.step('Construye el contorno dentado de la corona en planta.', () => crownPlan(crown).forEach(stroke => draw(stroke, planOrigin)))
    drawRange(crownElevation(piece), 'Proyecta los límites de los sectores en alzado y representa las alturas de la corona.')
  }
  if (piece.features.length) {
    drawRange(piece.features, piece.mitre ? 'Traza la meridiana elíptica de la mitra y remátala con el botón circular de la esfera.' :
      piece.cross ? 'Completa el contorno de la cruz patada. La planta define su espesor prismático.' :
        piece.head ? 'Marca el ojo del caballo antes de cerrar su envolvente.' : 'Sitúa el remate esférico en el eje.')
  }
  if (piece.head) {
    const middle = Math.floor(piece.head.outline.length / 2)
    drawRange(piece.head.outline.slice(0, middle), 'Construye la crin y el contorno superior, conservando las tangencias hasta las orejas.', true)
    drawRange(piece.head.outline.slice(middle), 'Resuelve el hocico y la garganta y cierra el perfil de la cabeza.', true)
    d.step('Proyecta el perfil izquierdo de la cabeza con el espesor de 10 mm, centrado sobre el plano de simetría longitudinal.', () => {
      const half = piece.head!.thickness / 2
      d.outline([[-half, 18], [half, 18], [half, 60], [-half, 60]].map(([x, y]) => at(add(auxiliaryOrigin, [x, y]))))
    })
  }
  d.step('Dibuja en planta el diámetro exterior de la base y el centro común. El espacio auxiliar se dibuja separado del alzado.', () => {
    d.circle(at(planOrigin), at(add(planOrigin, [piece.diameter / 2, 0])), 'result')
    if (piece.head) {
      d.outline(headPlan(piece.head).map(point => at(add(planOrigin, point))))
    }
    if (piece.cross) {
      const half = piece.cross.thickness / 2
      d.outline([[-7.5, -half], [7.5, -half], [7.5, half], [-7.5, half]].map(([x, y]) => at(add(planOrigin, [x, y]))))
    }
  })
  if (piece.mitre) {
    const mitre = piece.mitre
    for (const [view, name, offset] of [['front', 'alzado', [0, 0]], ['top', 'planta', planOrigin],
      ['true', 'verdadera magnitud', add(auxiliaryOrigin, [0, 30])]] as const) {
      d.step(`Proyecta el corte oblicuo B–B en ${name}. Traslada las direcciones principales de la elipse desde el centro de la mitra.`, () => {
        const { center, a, b, angle } = mitreProjection(mitre, view)
        d.conic({ kind: 'ellipse', origin: add(center, [offset[0], offset[1]]), a, b, angle })
      })
    }
    d.step('Representa los dos bordes de la hendidura de la mitra. Terminan donde los planos de corte alcanzan el fondo X = 4 mm.', () => {
      for (const boundary of mitreSlot(mitre)) {
        d.chain(boundary.map(([x, , z]) => at([x, z])), 'result')
        d.chain(boundary.map(([x, y]) => at(add(planOrigin, [x, y]))), 'result')
      }
    })
  }
  if (piece.cross) {
    d.step('Comprueba por potencia un enlace del collarín. Las distancias desde P a los dos puntos de tangencia de su circunferencia portadora tienen el mismo cuadrado.', () => {
      const reference = piece.profile.find(stroke => stroke.type === 'arc' && stroke.center[1] > 64)!
      if (reference.type !== 'arc') return
      const center = add(reference.center, auxiliaryOrigin)
      const radius = norm(sub(reference.from, reference.center))
      const p = add(center, [radius + 8, 0])
      const theta = Math.acos(radius / (radius + 8)) * 180 / Math.PI
      const c = at(center, 'K'), t = at(add(center, polar(radius, theta)), 'U'), v = at(add(center, polar(radius, -theta)), 'V')
      d.circle(c, t)
      const id = at(p, 'P')
      d.segment(id, t, 'result'); d.segment(id, v, 'result')
    })
  }
  d.step(piece.order === 2 ? 'Dibuja los límites interiores del semicorte. La cámara superior termina en el fondo de la corona y el alojamiento inferior queda abierto hacia la base.' :
    'Traza el alojamiento inferior para el lastre. El hueco queda abierto hacia la cara de apoyo.', () => {
    const { radius, depth } = piece.recess
    const contour = [[-radius, 0], [-radius, depth], [radius, depth], [radius, 0]] as Point[]
    d.chain(contour.map(point => at(point)), 'aux')
    if (piece.crown && piece.order === 2) {
      const { inner, floor, tip } = piece.crown
      d.chain(([[inner, tip], [inner, floor], [0, floor]] as Point[]).map(point => at(point)), 'result')
    }
  })
  d.step('Acota altura total y diámetro real de la base. Comprueba en la lámina la posición de las vistas, las cotas parciales, los radios y el rayado a 45°.', () => {
    const r = piece.diameter / 2
    for (const stroke of [vector([-r - 6, 0], [-r - 6, piece.height]), vector([-r, -5], [r, -5]),
      vector([-r - 8, 0], [-r - 4, 0]), vector([-r - 8, piece.height], [-r - 4, piece.height])]) draw(stroke, [0, 0], 'aux')
  })
}

export const chessTechnicalExercises = chessTechnicalModels.map(piece => {
  const input = {
    O: [0, 0] as Point,
    H: [0, piece.height] as Point,
  }
  const title = `${piece.name} Staunton · lámina técnica`
  const task = `Define la pieza de ${piece.height} mm de altura y Ø${piece.diameter} mm de base. Presenta el dibujo en A3 a escala E 2:1 con cotas reales en milímetros. ${piece.task} El alojamiento inferior tiene Ø${piece.recess.radius * 2} mm y ${piece.recess.depth} mm de profundidad. Conserva las construcciones auxiliares a 0,2 mm y los contornos a 0,5 mm. Usa línea de trazo y punto para los ejes y rayado a 45° en el material seccionado. Los datos del perfil se indican debajo del enunciado.`
  const exercise = plane(piece.id, title, 'ajedrez Staunton', piece.level, task, input, d => drawTechnical(piece, d))
  const [solution] = exercise.solutions
  for (const step of solution.steps) for (const op of step.operations) {
    const first = op.outputs[0]
    if (first.type === 'point') continue
    const isAxis = op.type === 'line' && op.inputs[0] === 'O' && op.inputs[1] === 'H'
    op.style = { widthMm: first.role === 'aux' ? .2 : .5, dash: isAxis ? 'dash-dot' : 'solid' }
  }
  return { ...exercise, id: piece.id, meta: { ...exercise.meta, category: 'ajedrez',
    tags: ['ajedrez', 'Staunton', 'lámina técnica', 'escala 2:1', 'cortes', 'acotación', ...(piece.head ? ['experto'] : [])] } }
})
