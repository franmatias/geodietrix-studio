import { describe, expect, it } from 'vitest'
import { ExerciseSchema, getExerciseSolutionState } from './exercise'
import { dihedralQuadrant, projectDihedralPoint } from './dihedral'
import { resolvePlane } from './dihedral-plane'
import { circularArc } from './geometry'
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
  it('contiene cinco ejercicios largos por categoría con una construcción reproducible en cada paso', () => {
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
    expect([...counts.values()]).toEqual(Array(9).fill(5))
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
