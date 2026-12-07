import { axisIndices, isoPoint, ortho, orthographicDrawing, size, solidSurface, type Axis, type Cell, type Point2 } from '../domain/solid'
import { advancedIsometricModels } from './advanced-isometric-models'

const moduleMm = 10
const text = (es: string) => ({ es })
const axes = ['X', 'Y', 'Z'] as const
const views = ['front', 'top', 'left'] as const
const xyKey = ([x, y, z]: Cell) => `${x - y}:${2 * z - x - y}`

function isObscured(midpoint: Cell, model: Cell[]): boolean {
  // The drawing looks along (1, 1, 1). A positive interval means the ray enters a voxel ahead of the edge.
  return model.some(([x, y, z]) => {
    const shifts = [x - midpoint[0], y - midpoint[1], z - midpoint[2]]
    return Math.max(0, ...shifts) + 1e-8 < 1 + Math.min(...shifts)
  })
}

function drawingEdges(surface: ReturnType<typeof solidSurface>, model: Cell[]) {
  const edges = new Map<string, { from: Cell; to: Cell; axis: Axis }>()
  for (const [a, b] of surface.edges.values()) {
    const axis = axisIndices.find(index => a[index] !== b[index])!
    const [from, to] = a[axis] < b[axis] ? [a, b] : [b, a]
    const midpoint: Cell = [...from]
    midpoint[axis] += .5
    if (!isObscured(midpoint, model)) {
      edges.set([xyKey(from), xyKey(to)].sort().join('|'), { from, to, axis })
    }
  }
  return [...edges.values()]
}

function toExercise({ id, title, task, model, scale }: typeof advancedIsometricModels[number]) {
  const [numerator, denominator] = scale
  const step = moduleMm * numerator / denominator
  const surface = solidSurface(model, null)
  const extent = axisIndices.map(axis => 1 + Math.max(...model.map(cell => cell[axis])))
  const toDrawing = (cell: Cell): Point2 => {
    const [x, y] = isoPoint(cell)
    return [step * x, -step * y]
  }
  const toMm = ([x, y]: Point2): Point2 => [x * moduleMm, y * moduleMm]
  const statements = views.map(kind => {
    const { u, v } = ortho[kind]
    const width = extent[u] * moduleMm
    const height = extent[v] * moduleMm
    const bottom = kind === 'top' ? height : size * moduleMm
    return {
      kind,
      edges: orthographicDrawing(surface, kind).lines.map(({ a, b, hidden }) => ({ from: toMm(a), to: toMm(b), hidden })),
      dimensions: [
        { from: [0, bottom], to: [width, bottom], offset: 8 },
        { from: [0, bottom], to: [0, bottom - height], offset: -8 },
      ],
    }
  })
  const guideAxes = axisIndices.map(axis => {
    const end: Cell = [0, 0, 0]
    end[axis] = extent[axis] + .5
    return [`eje-${axes[axis]}`, { type: 'point', role: 'data', label: axes[axis], at: toDrawing(end) }] as const
  })
  const entities = Object.fromEntries([
    ['origen', { type: 'point', role: 'data', label: 'O', at: [0, 0] }],
    ...guideAxes,
    ...guideAxes.map(([end]) => [`guia-${end}`, {
      type: 'segment', role: 'data', from: 'origen', to: end, style: { tone: 'aux', dash: 'dash-dot' },
    }]),
  ])
  const edges = drawingEdges(surface, model)
  const vertices = new Map([['0:0', 'origen']])
  const operationsFor = (batch: typeof edges, batchId: string) => batch.flatMap(({ from, to }, index) => {
    const points = [from, to].flatMap(cell => {
      const key = xyKey(cell)
      if (vertices.has(key)) return []
      const pointId = `p-${vertices.size}`
      vertices.set(key, pointId)
      return [{ id: `marca-${pointId}`, type: 'create-point', inputs: [], params: { at: toDrawing(cell) },
        outputs: [{ id: pointId, type: 'point', role: 'aux' }] }]
    })
    const segmentId = `arista-${batchId}-${index + 1}`
    return [...points, { id: `traza-${segmentId}`, type: 'segment', inputs: [vertices.get(xyKey(from))!, vertices.get(xyKey(to))!],
      outputs: [{ id: segmentId, type: 'segment', role: 'result' }] }]
  })
  const steps = []
  for (let z = 0; z <= extent[2]; z++) for (const axis of axisIndices) {
    const group = edges.filter(edge => edge.from[2] === z && edge.axis === axis)
    for (let start = 0; start < group.length; start += 6) {
      const label = axis === 2 ? `Verticales entre ${z * moduleMm} y ${(z + 1) * moduleMm} mm` :
        `Aristas en ${axes[axis]} a ${z * moduleMm} mm de altura`
      const order: number = steps.length + 1
      const operations = operationsFor(group.slice(start, start + 6), String(order))
      steps.push({
        id: `paso-${order}`, order,
        title: text(group.length > 6 ? `${label} · tramo ${1 + start / 6}` : label),
        instruction: text(axis === 2
          ? 'Cruza alzado y perfil para localizar estos arranques verticales. Comprueba en planta a qué cara pertenecen.'
          : `Traslada desde ${axis === 0 ? 'el alzado' : 'el perfil'} los extremos de los tramos visibles paralelos a ${axes[axis]}. Comprueba en planta si pertenecen al exterior o a un rebaje.`),
        operations, highlight: operations.filter(op => op.type === 'segment').map(op => op.outputs[0].id),
        hints: order === 1 ? [text(`Cada módulo de 10 mm en las vistas mide ${new Intl.NumberFormat('es', { maximumFractionDigits: 2 }).format(step)} mm en el dibujo a escala.`)] : [],
      })
    }
  }
  const points = edges.flatMap(({ from, to }) => [toDrawing(from), toDrawing(to)])
  const spreads = ([0, 1] as const).map(index => {
    const values = points.map(point => point[index]).concat(0, ...guideAxes.map(([, item]) => item.at[index]))
    return [Math.min(...values), Math.max(...values)]
  })
  const center = spreads.map(([min, max]) => (min + max) / 2)
  const zoom = Math.min(1.4, 140 / Math.max(...spreads.map(([min, max]) => max - min)))
  return {
    schemaVersion: 1, id, kind: 'problem',
    meta: {
      title: text(title), category: 'axonometria', difficulty: 'avanzado', levels: ['bachillerato', 'ciclos'],
      tags: ['isométrica', 'tres vistas', 'aristas ocultas', `escala ${numerator}:${denominator}`],
      authors: ['GeoDietrix Studio'], license: 'CC-BY-SA-4.0', createdAt: '2026-12-06', updatedAt: '2026-12-06',
    },
    statement: {
      text: text(`Construye la perspectiva isométrica a escala ${numerator}:${denominator} a partir de las tres vistas. Cada módulo representa 10 mm en la pieza. Usa los trazos discontinuos para interpretar el interior y dibuja en isométrica las aristas visibles. ${task}`),
      views: statements,
    },
    canvas: { base: 'blank', grid: { style: 'isometric', orientation: 'vertical', step, snap: true }, view: { center, zoom } },
    scene: { entities },
    solutions: [{ id: 'oficial', kind: 'correct', name: text('Construcción guiada'), steps }],
  }
}

export const advancedIsometricExercises = advancedIsometricModels.map(toExercise)
