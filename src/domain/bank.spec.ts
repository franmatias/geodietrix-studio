import { describe, expect, it } from 'vitest'
import { ExerciseSchema, getExerciseSolutionState } from './exercise'
import { evaluateGeometryCheck } from './geometry-checks'
import { builtInBank } from '../content/exercise-bank'
import { dihedralQuadrant, projectDihedralPoint } from './dihedral'
import { resolvePlane } from './dihedral-plane'
import { circularArc } from './geometry'
import { sampleSpiral } from './spiral'
import { planeExercises } from '../content/plane-exercises'
import { polygonExercises, polygonSyllabus } from '../content/polygon-exercises'
import { symbolExercises, symbolDrawings, artworkPath, yantraCoordinates } from '../content/symbol-exercises'
import { technicalExercises } from '../content/technical-exercises'
import { exerciseTerms, glossary, stepTerms } from '../content/glossary'
import { solidExercises } from '../content/solid-exercises'
import { helpGroups } from '../content/help-lessons'
import type { Coordinates, Entity, SpatialCoordinates } from './project'

const addedIds = [
  'segmento-cuatro-partes', 'triangulo-medianas', 'equilatero-compas', 'rombo-diagonal',
  'hexagono-inscrito', 'simetria-axial-compas', 'tangencia-exterior',
  'arco-mayor-cuerda', 'diedrico-puntos-en-planos', 'diedrico-bisectores',
]
const nextIds = [
  'isosceles-base-iguales', 'escaleno-tres-lados', 'circunferencia-triangulo-rectangulo',
  'circunferencia-inscrita-cuadrado', 'eje-radical-secantes', 'corona-concentrica',
  'angulo-sesenta', 'angulo-ciento-veinte', 'tangencia-interior', 'semicircunferencias-diametro',
  'simetria-segmento-eje-oblicuo', 'octavos-segmento', 'diedrico-misma-cota',
  'diedrico-mismo-alejamiento', 'diedrico-simetria-horizontal',
]
const viewerIds = [
  'diedrico-leer-coordenadas', 'diedrico-paso-plano-vertical', 'diedrico-perfil-desde-dos-vistas',
  'diedrico-simetria-vertical', 'diedrico-giro-media-vuelta-lt', 'diedrico-mismo-perfil-distinta-abscisa',
  'diedrico-proyectante-vertical-tres-alturas', 'diedrico-emparejar-proyecciones-ambiguas',
  'diedrico-rectangulo-paralelo-horizontal', 'diedrico-verdadera-magnitud-entre-puntos',
]
const expansionIds = [
  'division-tercios-tales',
  'bisectriz-angulo-oblicuo',
  'paralela-por-punto-exterior',
  'pie-perpendicular-oblicua',
  'cuarta-proporcional-cuatro-longitudes',
  'circuncentro-triangulo-acutangulo',
  'cuadrado-desde-diagonal',
  'trapecio-isosceles-bases-altura',
  'octogono-regular-recortado',
  'giro-triangulo-noventa',
  'homotecia-negativa-triangulo',
  'enlace-arco-angulo-recto',
  'circunferencia-entre-paralelas',
  'tangente-exterior-radios-distintos',
  'arco-por-tres-puntos',
  'elipse-circunferencias-concentricas',
  'elipse-desde-excentricidad',
  'parabola-por-vertice-y-punto',
  'hiperbola-equilatera-asintotas-perpendiculares',
  'diedrico-planta-desde-alzado-perfil',
  'diedrico-punto-medio-en-lt',
  'diedrico-verdadera-magnitud-segmento-horizontal',
  'diedrico-dos-trazas-recta-oblicua',
  'diedrico-plano-paralelo-linea-tierra',
  'diedrico-recta-interseccion-planos-oblicuos',
]
const exerciseFiles = import.meta.glob('../content/exercises/*.json', { eager: true, import: 'default' })
function exercise(id: string) { return ExerciseSchema.parse(exerciseFiles[`../content/exercises/${id}.json`]) }
function solution(id: string) {
  const item = exercise(id)
  return getExerciseSolutionState(item, item.solutions[0].steps.length).scene.entities
}
function point(entities: Record<string, Entity>, id: string): Coordinates {
  const entity = entities[id]
  if (entity?.type !== 'point' || entity.available === false) throw new Error(`Punto inválido: ${id}`)
  return entity.at
}
function spatialPoint(entities: Record<string, Entity>, id: string): SpatialCoordinates {
  const entity = entities[id]
  if (entity?.type !== 'd-point') throw new Error(`Punto diédrico inválido: ${id}`)
  return entity.coords
}
const distance = (a: Coordinates, b: Coordinates) => Math.hypot(a[0] - b[0], a[1] - b[1])

describe('construcciones del banco', () => {
  it('mantiene ejemplos guiados y enlaces de ida y vuelta para cada término del glosario', () => {
    const {exercises}=builtInBank()
    const bank=new Map(exercises.map(item=>[item.id,item]))
    expect(glossary).toHaveLength(100)
    expect(new Set(glossary.map(item=>item.id)).size).toBe(glossary.length)
    for(const term of glossary){
      const exercise=bank.get(term.exercise)
      expect(exercise?.solutions.some(solution=>solution.kind==='correct'&&solution.steps.length>0),term.id).toBe(true)
      expect(exerciseTerms(term.exercise)).toContain(term)
      if(term.practiceRoute)expect(solidExercises.some(item=>term.practiceRoute===`/piezas/${item.id}`)).toBe(true)
    }
    expect(stepTerms('Traza las mediatrices y marca los puntos medios.').map(item=>item.id)).toEqual(['mediatriz','punto-medio'])
  })

  it('ejecuta las comprobaciones geométricas declaradas para cada solución del banco', () => {
    const bank = builtInBank()
    expect(bank.errors).toEqual([])
    let checked = 0
    for (const exercise of bank.exercises) for (const check of exercise.checks ?? []) {
      const solutions = exercise.solutions.filter(solution => check.solution ? solution.id === check.solution : solution.kind === 'correct')
      for (const solution of solutions) {
        const project = getExerciseSolutionState(exercise, solution.steps.length, solution.id)
        expect(evaluateGeometryCheck(project, check.geometry), `${exercise.id} · ${solution.id}`).toBeNull()
        checked++
      }
    }
    expect(checked).toBeGreaterThan(0)
  })
  it('cubre los 70 objetivos de Polígonos y conserva 100 construcciones planas distintas con cinco pasos o más', () => {
    const bank = new Map([...Object.values(exerciseFiles), ...planeExercises, ...polygonExercises].map(raw => {
      const item = ExerciseSchema.parse(raw)
      return [item.id, item]
    }))
    const plane = [...bank.values()].filter(item => item.meta.category === 'geometria-plana')
    expect(plane).toHaveLength(100)
    expect(new Set(plane.map(item => item.meta.title.es)).size).toBe(100)
    expect(new Set(plane.map(item => item.meta.difficulty))).toEqual(new Set(['basico', 'intermedio', 'avanzado']))
    expect(plane.filter(item => item.meta.title.es.startsWith('Circuncentro de un triángulo de base')).map(item => item.id))
      .toEqual(['circuncentro-guiado-3'])
    expect(Object.values(polygonSyllabus).map(block => block.length)).toEqual([20, 15, 12, 11, 12])
    for (const id of Object.values(polygonSyllabus).flat(2)) expect(bank.has(id), id).toBe(true)
    for (const id of [...plane, ...polygonExercises].map(item => item.id)) {
      const item = bank.get(id)!
      const { steps } = item.solutions[0]
      expect(steps.length, id).toBeGreaterThanOrEqual(5)
      const { scene } = getExerciseSolutionState(item, steps.length)
      for (const entity of Object.values(scene.entities)) {
        if (entity.type === 'point') expect(entity.at.every(Number.isFinite), id).toBe(true)
        if (entity.type === 'arc') {
          const center = point(scene.entities, entity.center)
          const start = point(scene.entities, entity.from)
          const end = point(scene.entities, entity.to)
          expect(distance(center, start), id).toBeCloseTo(distance(center, end), 6)
          expect(circularArc(center, start, end, entity.ccw), id).not.toBeNull()
        }
      }
    }
  })

  it('cierra la botella y la cuchara con arcos de los radios pedidos y transiciones tangentes', () => {
    const fixtures = [
      ['011', [2.5, 2.5, 10, 10, 12, 12, 30, 30]],
      ['013', [10, 10, 12, 45 - 22.5 * Math.SQRT2, 22.5, 22.5, 45, 45]],
    ] as const
    type Edge = Extract<Entity, { type: 'arc' | 'segment' }>
    for (const [number, expectedRadii] of fixtures) {
      const id = `selectividad-tomo-1-${number}`
      const item = exercise(id)
      expect(item.meta.category).toBe('tangencias')
      expect(item.solutions[0].steps.length).toBeGreaterThan(10)
      const entities = solution(id)
      const edges = Object.entries(entities).flatMap(([key, entity]) =>
        entity.role === 'result' && !key.startsWith('junta-') && (entity.type === 'arc' || entity.type === 'segment') ? [entity] : [])
      const outgoing = new Map(edges.map(edge => [edge.from, edge]))
      const radii: number[] = []
      const tangent = (edge: Edge, at: string): Coordinates => {
        if (edge.type === 'segment') {
          const [sx, sy] = point(entities, edge.from)
          const [ex, ey] = point(entities, edge.to)
          return [ex - sx, ey - sy]
        }
        const [cx, cy] = point(entities, edge.center)
        const [px, py] = point(entities, at)
        const sign = edge.ccw ? 1 : -1
        return [-sign * (py - cy), sign * (px - cx)]
      }
      const first = edges[0].from
      let end = first
      for (let i = 0; i < edges.length; i++) {
        const edge = outgoing.get(end)
        if (!edge) throw new Error(`El perfil de la lámina ${number} no es continuo`)
        const start = point(entities, edge.from)
        const target = point(entities, edge.to)
        if (edge.type === 'arc') {
          const center = point(entities, edge.center)
          const radius = distance(center, start)
          expect(distance(center, target)).toBeCloseTo(radius, 8)
          expect(circularArc(center, start, target, edge.ccw)).not.toBeNull()
          radii.push(radius)
        }
        // The bottle's projecting rim meets the neck at two intentional corners.
        if (number !== '011' || !edge.to.startsWith('Boca')) {
          const next = edge.to === first ? edges[0] : outgoing.get(edge.to)
          if (!next) throw new Error(`La lámina ${number} tiene un enlace abierto`)
          const [ax, ay] = tangent(edge, edge.to)
          const [bx, by] = tangent(next, edge.to)
          expect(ax * by - ay * bx).toBeCloseTo(0, 7)
          expect(ax * bx + ay * by).toBeGreaterThan(0)
        }
        outgoing.delete(end)
        end = edge.to
      }
      expect(end).toBe(first)
      expect(radii.sort((a, b) => a - b)).toHaveLength(expectedRadii.length)
      radii.forEach((radius, index) => expect(radius).toBeCloseTo(expectedRadii[index], 8))
    }
  })

  it('resuelve las tangentes de Selectividad en puntos pertenecientes a sus cónicas', () => {
    for (const number of ['035', '037', '043', '045']) {
      const entities = solution(`selectividad-tomo-1-${number}`)
      const curve = entities.curva
      const tangent = entities.tangente
      const normal = entities.normal
      if (curve?.type !== 'conic' || tangent?.type !== 'line' || normal?.type !== 'line') {
        throw new Error(`La lámina ${number} no contiene la curva y sus rectas`)
      }
      const [x, y] = point(entities, 'P')
      const [tx, ty] = point(entities, tangent.to)
      const [nx, ny] = point(entities, normal.to)
      const params = curve.curve
      const factor = params.kind === 'hyperbola' ? -1 : 1
      const [level, gx, gy] = params.kind === 'parabola'
        ? [y ** 2 / (4 * params.p * x), -2 * params.p, y]
        : [x ** 2 / params.a ** 2 + factor * y ** 2 / params.b ** 2, x / params.a ** 2, factor * y / params.b ** 2]
      expect(level).toBeCloseTo(1, 8)
      expect(gx * (tx - x) + gy * (ty - y)).toBeCloseTo(0, 8)
      expect((nx - x) * (ty - y) - (ny - y) * (tx - x)).not.toBeCloseTo(0)
      expect((nx - x) * (tx - x) + (ny - y) * (ty - y)).toBeCloseTo(0, 8)
    }
  })

  it('cierra un contorno continuo para cada una de las seis piezas de ajedrez', () => {
    const pieces = ['peon', 'torre', 'alfil', 'dama', 'rey', 'caballo']
    const details = new Set(['junta-cornisa', 'corte-mitra'])
    for (const piece of pieces) {
      const id = `ajedrez-${piece}`
      const item = exercise(id)
      expect(item.meta.category).toBe('ajedrez')
      expect(item.solutions[0].steps.length).toBeGreaterThan(10)
      const entities = solution(id)
      const edges = Object.entries(entities).flatMap(([key, entity]) =>
        entity.role === 'result' && !details.has(key) && (entity.type === 'arc' || entity.type === 'segment') ? [entity] : [])
      const next = new Map(edges.map(({ from, to }) => [from, to]))
      expect(next.size).toBe(edges.length)
      const first = edges[0].from
      let end = first
      for (let i = 0; i < edges.length; i++) {
        expect(next.has(end)).toBe(true)
        const from = end
        end = next.get(from)!
        next.delete(from)
      }
      expect(end).toBe(first)
      for (const edge of edges) {
        const start = point(entities, edge.from)
        const end = point(entities, edge.to)
        expect(distance(start, end)).toBeGreaterThan(0)
        if (edge.type === 'arc') {
          const center = point(entities, edge.center)
          expect(distance(center, start)).toBeCloseTo(distance(center, end), 8)
          expect(circularArc(center, start, end, edge.ccw)).not.toBeNull()
        }
      }
    }
  })

  it('construye las láminas de símbolos con contornos válidos y datos reproducibles', () => {
    expect(symbolExercises).toHaveLength(11)
    for (const item of symbolExercises) {
      const { steps } = item.solutions[0]
      expect(steps.length).toBeGreaterThanOrEqual(5)
      const entities = getExerciseSolutionState(item, steps.length).scene.entities
      for (const edge of Object.values(entities)) {
        if (edge.type === 'segment') expect(distance(point(entities, edge.from), point(entities, edge.to))).toBeGreaterThan(0)
        if (edge.type === 'arc') {
          const center = point(entities, edge.center), a = point(entities, edge.from), b = point(entities, edge.to)
          expect(distance(center, a)).toBeCloseTo(distance(center, b), 7)
          expect(circularArc(center, a, b, edge.ccw)).not.toBeNull()
        }
      }
    }
    for (const drawing of symbolDrawings) {
      for (const fill of drawing.fills ?? []) expect(artworkPath(fill.strokes, true)).toMatch(/^M (?!.* M ).+Z$/)
    }
    const [euro, dollar] = symbolDrawings
    expect(euro.stages[3].strokes.filter(stroke => stroke.type === 'arc').map(stroke => stroke.radius)).toEqual([31, 25])
    expect(dollar.stages[4].strokes.filter(stroke => stroke.type === 'arc').map(stroke => stroke.radius)).toEqual([3, 3])
    expect(yantraCoordinates[3][0]).toBe(yantraCoordinates[4][1])
    const flower = symbolDrawings.find(drawing => drawing.id === 'simbolo-flor-de-la-vida')!
    expect(flower.stages.filter(stage => !stage.guide).flatMap(stage => stage.strokes)).toHaveLength(19)
  })

  it('valida los ejercicios de los temas nuevos y los enlaces de las lecciones', () => {
    const ids = new Set(technicalExercises.map(item => item.id))
    expect(ids.size).toBe(10)
    for (const data of technicalExercises) {
      const item = ExerciseSchema.parse(data)
      expect(item.meta.category).toMatch(/^(caballera|normalizacion)$/)
      expect(item.solutions[0].steps).toHaveLength(5)
    }
    const lessons = helpGroups.flatMap(group => group.lessons)
    expect(new Set(lessons.map(lesson => lesson.id)).size).toBe(lessons.length)
    for (const lesson of lessons) {
      if ('exercise' in lesson) expect(ids.has(lesson.exercise) || exercise(lesson.exercise).solutions.length > 0).toBe(true)
      else expect(lesson.demo.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('construye la voluta, el óvalo y el ovoide con arcos tangentes', () => {
    const profiles = [
      ['curvas-voluta-dos-centros', false, [10, 20, 30, 40, 50]],
      ['curvas-ovalo-cuatro-centros', true, [40, 10, 40, 10]],
      ['curvas-ovoide-desde-eje-menor', true, [18, 36, 36 - 18 * Math.SQRT2, 36]],
    ] as const
    for (const [id, closed, radii] of profiles) {
      const item = exercise(id)
      expect(item.meta.category).toBe('curvas')
      expect(item.solutions[0].steps.length).toBeGreaterThan(10)
      const entities = solution(id)
      const arcs = Object.values(entities).filter((entity): entity is Extract<Entity, { type: 'arc' }> =>
        entity.type === 'arc' && entity.role === 'result')
      expect(arcs).toHaveLength(radii.length)
      for (const [index, arc] of arcs.entries()) {
        const [center, start, end] = [arc.center, arc.from, arc.to].map(key => point(entities, key))
        expect(circularArc(center, start, end, arc.ccw)).not.toBeNull()
        expect(distance(center, start)).toBeCloseTo(radii[index], 8)
        expect(distance(center, end)).toBeCloseTo(radii[index], 8)
        const next = arcs[index + 1] ?? (closed ? arcs[0] : undefined)
        if (!next) continue
        expect(arc.to).toBe(next.from)
        const nextCenter = point(entities, next.center)
        const nextRadius = radii[(index + 1) % arcs.length]
        const currentDirection = arc.ccw ? 1 : -1
        const nextDirection = next.ccw ? 1 : -1
        expect(currentDirection * (end[0] - center[0]) / radii[index])
          .toBeCloseTo(nextDirection * (end[0] - nextCenter[0]) / nextRadius, 8)
        expect(currentDirection * (end[1] - center[1]) / radii[index])
          .toBeCloseTo(nextDirection * (end[1] - nextCenter[1]) / nextRadius, 8)
      }
      if (!closed) expect(arcs.at(-1)?.to).not.toBe(arcs[0].from)
    }
  })

  it('reproduce ambas espirales pasando por sus referencias cada 90 grados', () => {
    const phi = (1 + Math.sqrt(5)) / 2
    const spirals = [
      ['curvas-espiral-arquimedes-dos-vueltas', 'archimedean', 8, (quarter: number) => 7 * quarter],
      ['curvas-espiral-aurea-seis-cuadrantes', 'golden', 6, (quarter: number) => 4 * phi ** quarter],
    ] as const
    for (const [id, kind, quarters, radius] of spirals) {
      const item = exercise(id)
      const steps = item.solutions[0].steps.length
      expect(item.meta.category).toBe('curvas')
      expect(steps).toBeGreaterThan(10)
      expect(getExerciseSolutionState(item, steps - 1).scene.entities.espiral).toBeUndefined()
      const entities = getExerciseSolutionState(item, steps - 1, undefined, 1).scene.entities
      const spiral = entities.espiral
      if (spiral?.type !== 'spiral') throw new Error('Falta el trazado de la espiral')
      expect(spiral.curve.kind).toBe(kind)
      const samples = sampleSpiral(spiral.curve)
      for (let quarter = 0; quarter <= quarters; quarter++) {
        const sample = samples[quarter * (samples.length - 1) / quarters]
        const target = point(entities, quarter === 0 && kind === 'archimedean' ? 'O' : `P${quarter}`)
        expect(distance(sample, target)).toBeCloseTo(0, 8)
        expect(distance(sample, spiral.curve.origin)).toBeCloseTo(radius(quarter), 8)
      }
    }
  })

  it('cierra los perfiles de las cinco piezas y enlaza cada arco con sus rectas tangentes', () => {
    const pieces = [
      ['tangencias-pieza-placa-cuatro-radios', 1, [6, 8, 12, 14]],
      ['tangencias-pieza-corredera-ranura', 2, [10, 10]],
      ['tangencias-pieza-escuadra-radio-interior', 1, [5, 5, 12]],
      ['tangencias-pieza-biela-cabezas-desiguales', 1, [12, 20]],
      ['tangencias-pieza-mordaza-trapezoidal', 1, [7, 7, 12, 12]],
    ] as const
    for (const [id, loopCount, expectedRadii] of pieces) {
      const item = exercise(id)
      expect(item.meta.category).toBe('tangencias')
      expect(item.solutions[0].steps.length).toBeGreaterThan(10)
      const entities = solution(id)
      const edges = Object.values(entities).filter((entity): entity is Extract<Entity, { type: 'arc' | 'segment' }> =>
        entity.role === 'result' && (entity.type === 'arc' || entity.type === 'segment'))
      const outgoing = new Map(edges.map(edge => [edge.from, edge]))
      const incoming = new Map(edges.map(edge => [edge.to, edge]))
      expect(outgoing.size).toBe(edges.length)
      expect(incoming.size).toBe(edges.length)
      expect(new Set(outgoing.keys())).toEqual(new Set(incoming.keys()))
      let loops = 0
      const remaining = new Set(outgoing.keys())
      while (remaining.size) {
        let next = remaining.values().next().value!
        while (remaining.delete(next)) next = outgoing.get(next)!.to
        loops++
      }
      expect(loops).toBe(loopCount)

      const radii: number[] = []
      for (const edge of edges) {
        if (edge.type !== 'arc') continue
        const [center, start, end] = [edge.center, edge.from, edge.to].map(key => point(entities, key))
        const arc = circularArc(center, start, end, edge.ccw)
        expect(arc).not.toBeNull()
        expect(distance(center, start)).toBeCloseTo(distance(center, end), 6)
        radii.push(Math.round(arc!.radius))
        for (const [neighbor, endpoint] of [[incoming.get(edge.from), start], [outgoing.get(edge.to), end]] as const) {
          expect(neighbor?.type).toBe('segment')
          const [a, b] = [neighbor!.from, neighbor!.to].map(key => point(entities, key))
          expect((endpoint[0] - center[0]) * (b[0] - a[0]) + (endpoint[1] - center[1]) * (b[1] - a[1])).toBeCloseTo(0, 5)
        }
      }
      expect(radii.sort((a, b) => a - b)).toEqual([...expectedRadii])
    }
    const biela = solution('tangencias-pieza-biela-cabezas-desiguales')
    expect(distance(point(biela, 'O'), point(biela, 'G'))).toBe(6)
    expect(distance(point(biela, 'C'), point(biela, 'H'))).toBe(4)
  })

  it('conserva los ejercicios largos del banco con una construcción reproducible en cada paso', () => {
    const counts = new Map<string, number>()
    for (const file of Object.values(exerciseFiles)) {
      const item = ExerciseSchema.parse(file)
      if (item.meta.createdAt !== '2026-12-05' || !item.meta.tags.includes('construcción guiada')) continue
      counts.set(item.meta.category, (counts.get(item.meta.category) ?? 0) + 1)
      const steps = item.solutions[0].steps
      expect(steps.length, item.id).toBeGreaterThanOrEqual(11)
      for (const step of steps) {
        expect(step.hints.length).toBeGreaterThan(0)
        const entities = getExerciseSolutionState(item, step.order).scene.entities
        for (const operation of step.operations) for (const { id } of operation.outputs) {
          expect(entities[id]).toBeDefined()
          expect(entities[id]).not.toMatchObject({ available: false })
        }
      }
    }
    expect(counts.size).toBe(9)
    expect(counts.get('geometria-plana')).toBe(1)
    expect([...counts.entries()].filter(([category]) => category !== 'geometria-plana').map(([, count]) => count)).toEqual(Array(8).fill(5))
  })
  it('traslada las cotas de los tres ejes según la escala indicada en cada ejercicio de isométrica', () => {
    const cases = [
      ['isometrica-bancada-escalonada', 4 / 3, 45, 27, 27],
      ['isometrica-apoyo-en-ele', 3 / 2, 32, 32, 24],
      ['isometrica-soporte-con-paso', 4 / 3, 50, 30, 40],
    ] as const
    for (const [id, scale, width, depth, height] of cases) {
      const item = exercise(id)
      expect(item.statement.views?.map(({ kind }) => kind)).toEqual(['front', 'top', 'left'])
      expect(item.canvas.grid).toMatchObject({ style: 'isometric', snap: true, orientation: 'vertical' })
      const project = getExerciseSolutionState(item, 1)
      const entities = project.scene.entities
      const axes = project.operations.slice(0, 6).filter(({ type }) => type === 'segment')
      expect(axes).toHaveLength(3)
      axes.forEach(({ inputs }, index) => {
        expect(distance(point(entities, inputs[0]), point(entities, inputs[1]))).toBeCloseTo(scale * [width, depth, height][index])
      })
      const result = Object.values(solution(id)).filter(entity => entity.role === 'result')
      expect(result.length).toBeGreaterThan(10)
      expect(result.every(entity => entity.type === 'segment')).toBe(true)
    }
    expect(exercise('isometrica-soporte-con-paso').statement.views?.some(view => view.edges.some(edge => edge.hidden))).toBe(true)
  })

  it('cubre los tres niveles de dificultad y reproduce cada paso sin perder intersecciones', () => {
    const difficulties = new Set()
    expect(nextIds).toHaveLength(15)
    expect(new Set(expansionIds).size).toBe(25)
    expect(new Set(expansionIds.map(id => exercise(id).meta.category)).size).toBe(8)
    expect(new Set(expansionIds.map(id => exercise(id).meta.difficulty)).size).toBe(3)
    for (const id of [...addedIds, ...nextIds, ...viewerIds, ...expansionIds]) {
      const item = exercise(id)
      expect(item.id).toBe(id)
      difficulties.add(item.meta.difficulty)
      const steps = item.solutions[0].steps
      expect(steps.length).toBeGreaterThanOrEqual(2)
      for (let index = 1; index <= steps.length; index++) {
        const entities = getExerciseSolutionState(item, index).scene.entities
        const outputIds = steps[index - 1].operations.flatMap(({ outputs }) => outputs.map(({ id }) => id))
        for (const id of outputIds) {
          const entity = entities[id]
          expect(entity).toBeDefined()
          expect(entity).not.toMatchObject({ available: false })
          if (entity.type === 'arc') {
            expect(circularArc(point(entities, entity.center), point(entities, entity.from), point(entities, entity.to), entity.ccw)).toBeTruthy()
          }
          if (entity.type === 'd-plane') expect(resolvePlane(entity, entities)).toBeTruthy()
        }
      }
    }
    expect(difficulties).toEqual(new Set(['basico', 'intermedio', 'avanzado']))
  })

  it('conserva la regularidad del octógono y sitúa los radios de la tangente sobre la normal', () => {
    const trimmed = solution('octogono-regular-recortado')
    const vertices = Array.from({ length: 8 }, (_, index) => point(trimmed, `p${index + 1}`))
    for (const [index, corner] of vertices.entries()) {
      expect(distance(corner, vertices[(index + 1) % 8])).toBeCloseTo(72 * (Math.SQRT2 - 1))
    }

    const tangent = solution('tangente-exterior-radios-distintos')
    const [o1, o2, t1, t2] = ['o1', 'o2', 't1', 't2'].map(id => point(tangent, id))
    expect(distance(o1, t1)).toBeCloseTo(24)
    expect(distance(o2, t2)).toBeCloseTo(12)
    const [dx, dy] = [t2[0] - t1[0], t2[1] - t1[1]]
    for (const [center, contact] of [[o1, t1], [o2, t2]]) {
      expect(dx * (contact[0] - center[0]) + dy * (contact[1] - center[1])).toBeCloseTo(0)
    }
  })

  it('encuentra dos puntos comunes en la intersección de los planos oblicuos', () => {
    const entities = solution('diedrico-recta-interseccion-planos-oblicuos')
    for (const id of ['alfa', 'beta']) {
      const entity = entities[id]
      if (entity.type !== 'd-plane') throw new Error('Falta el plano')
      const plane = resolvePlane(entity, entities)!
      const horizontal = spatialPoint(entities, 'h')
      const vertical = spatialPoint(entities, 'v')
      expect(horizontal[2]).toBe(0)
      expect(vertical[1]).toBe(0)
      for (const coords of [horizontal, vertical]) {
        expect(plane.normal.reduce((sum, component, index) => sum + component * coords[index], 0)).toBeCloseTo(plane.offset)
      }
    }
  })

  it('mantiene las longitudes del triángulo escaleno y del segmento reflejado', () => {
    const triangle = solution('escaleno-tres-lados')
    expect(distance(point(triangle, 'a'), point(triangle, 'c'))).toBeCloseTo(51)
    expect(distance(point(triangle, 'b'), point(triangle, 'c'))).toBeCloseTo(40)
    const mirror = solution('simetria-segmento-eje-oblicuo')
    expect(distance(point(mirror, 'p'), point(mirror, 'q'))).toBeCloseTo(distance(point(mirror, 'pr'), point(mirror, 'qr')))
    expect(point(solution('tangencia-interior'), 't')).toEqual([29, 0])
  })

  it('divide AB en cuatro, inscribe un hexágono regular y refleja P', () => {
    const quarters = solution('segmento-cuatro-partes')
    const along = ['a', 'p', 'm', 'q', 'b'].map((id) => point(quarters, id))
    for (let index = 1; index < along.length; index++) expect(distance(along[index - 1], along[index])).toBe(24)
    const hex = solution('hexagono-inscrito')
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) {
      expect(distance(point(hex, id), point(hex, 'o'))).toBeCloseTo(42)
    }
    for (const id of ['ab', 'bc', 'cd', 'de', 'ef', 'fa']) {
      const edge = hex[id]
      if (edge?.type !== 'segment') throw new Error(`Lado inválido: ${id}`)
      expect(distance(point(hex, edge.from), point(hex, edge.to))).toBeCloseTo(42)
    }
    const reflection = solution('simetria-axial-compas')
    expect(point(reflection, 'sim')[0]).toBeCloseTo(30)
    expect(point(reflection, 'sim')[1]).toBeCloseTo(8)
  })

  it('reconstruye el contacto exterior, el arco de 270° y las proyecciones de los bisectores', () => {
    expect(point(solution('tangencia-exterior'), 't')).toEqual([-2, 0])
    const arcScene = solution('arco-mayor-cuerda')
    const arc = arcScene.arco
    if (arc?.type !== 'arc') throw new Error('Falta el arco')
    expect(circularArc(point(arcScene, arc.center), point(arcScene, arc.from), point(arcScene, arc.to), arc.ccw)?.sweep)
      .toBeCloseTo(-3 * Math.PI / 2)
    const points = solution('diedrico-bisectores')
    for (const [id, quadrant] of [['a', 'II'], ['b', 'IV'], ['c', 'I']]) {
      const entity = points[id]
      if (entity?.type !== 'd-point') throw new Error('Falta el punto diédrico')
      const projection = projectDihedralPoint(entity.coords)
      expect(dihedralQuadrant(entity.coords)).toBe(quadrant)
      expect(projection.elevation[1]).toBe(id === 'c' ? -projection.plan[1] : projection.plan[1])
    }
  })
})

describe('ejercicios del visor diédrico', () => {
  it('ofrece diez ejercicios con visor y perfil abiertos y dificultad gradual', () => {
    const levels = viewerIds.map((id) => {
      const item = exercise(id)
      expect(item.meta.category).toBe('diedrico')
      expect(item.canvas.base).toBe('ground-line')
      expect(item.canvas.dihedral).toMatchObject({ show3d: true, profile: true })
      expect(Object.values(solution(id)).every(({ type }) => type === 'd-point')).toBe(true)
      return item.meta.difficulty
    })
    expect(levels.filter((level) => level === 'basico')).toHaveLength(3)
    expect(levels.filter((level) => level === 'intermedio')).toHaveLength(4)
    expect(levels.filter((level) => level === 'avanzado')).toHaveLength(3)
  })

  it('conserva el radio en el giro y distingue las proyecciones ambiguas solo en el perfil', () => {
    const turn = solution('diedrico-giro-media-vuelta-lt')
    const [a, b, c] = ['a', 'b', 'c'].map((id) => spatialPoint(turn, id))
    expect(b).toEqual([a[0], -a[2], a[1]])
    expect(c).toEqual([a[0], -a[1], -a[2]])
    expect(Math.hypot(...b.slice(1))).toBeCloseTo(Math.hypot(...a.slice(1)))
    const ambiguous = solution('diedrico-emparejar-proyecciones-ambiguas')
    const [p, q, r, s] = ['p', 'q', 'r', 's'].map((id) => projectDihedralPoint(spatialPoint(ambiguous, id)))
    expect([p.elevation, q.elevation]).toEqual([r.elevation, s.elevation])
    expect([p.plan, q.plan]).toEqual([s.plan, r.plan])
    expect([p.profile, q.profile]).not.toEqual([r.profile, s.profile])
  })

  it('reconstruye el rectángulo en planta y la verdadera distancia de 68 mm', () => {
    const rectangle = solution('diedrico-rectangulo-paralelo-horizontal')
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => spatialPoint(rectangle, id))
    expect([a[2], b[2], c[2], d[2]]).toEqual([26, 26, 26, 26])
    const [ap, bp, cp, dp] = [a, b, c, d].map((point) => projectDihedralPoint(point).plan)
    expect([distance(ap, bp), distance(bp, cp), distance(cp, dp), distance(dp, ap)]).toEqual([50, 25, 50, 25])
    expect((bp[0] - ap[0]) * (cp[0] - bp[0]) + (bp[1] - ap[1]) * (cp[1] - bp[1])).toBe(0)
    const measurement = solution('diedrico-verdadera-magnitud-entre-puntos')
    const [start, end, foot] = ['a', 'b', 'h'].map((id) => spatialPoint(measurement, id))
    expect(projectDihedralPoint(foot).plan).toEqual(projectDihedralPoint(end).plan)
    expect(foot[2]).toBe(start[2])
    expect(Math.hypot(...end.map((value, index) => value - start[index]))).toBe(68)
  })
})
