import { describe, expect, it } from 'vitest'
import { ExerciseSchema, getExerciseSolutionState } from './exercise'
import { planeTrace, resolvePlane, spatialPlane } from './dihedral-plane'
import { sampleConic } from './conic'
import { getCircleRadius, type Coordinates, type Project } from './project'

const files = import.meta.glob('../content/exercises/*.json', { eager: true, import: 'default' })
function solve(id: string) {
  const exercise = ExerciseSchema.parse(files[`../content/exercises/${id}.json`])
  return getExerciseSolutionState(exercise, exercise.solutions[0].steps.length)
}
function point(project: Project, id: string) {
  const entity = project.scene.entities[id]
  if (entity?.type !== 'point' || entity.available === false) throw new Error(`Punto inválido: ${id}`)
  return entity.at
}
function circle(project: Project, id: string) {
  const entity = project.scene.entities[id]
  if (entity?.type !== 'circle') throw new Error(`Circunferencia inválida: ${id}`)
  return { center: point(project, entity.center), radius: getCircleRadius(project, entity)! }
}
function plane(project: Project, id: string) {
  const entity = project.scene.entities[id]
  if (entity?.type !== 'd-plane') throw new Error(`Plano inválido: ${id}`)
  const resolved = resolvePlane(entity, project.scene.entities)
  if (!resolved) throw new Error(`Plano degenerado: ${id}`)
  return resolved
}
const distance = (a: Coordinates, b: Coordinates) => Math.hypot(a[0] - b[0], a[1] - b[1])
const box = { minX: -100, maxX: 100, minY: -100, maxY: 100 }

describe('trazas del plano', () => {
  it('distingue un plano horizontal de uno proyectante vertical', () => {
    const horizontal = plane(solve('plano-horizontal-traza'), 'alpha')
    const verticalProjecting = plane(solve('plano-proyectante-vertical'), 'beta')
    expect(planeTrace(horizontal, 'plan', box)).toBeNull()
    expect(planeTrace(horizontal, 'elevation', box)?.every(([, y]) => Math.abs(y - 24) < 1e-8)).toBe(true)
    expect(verticalProjecting.normal[1]).toBeCloseTo(0)
    expect(spatialPlane([[0, 0, 0], [1, 1, 1], [4, 4, 4]])).toBeNull()
  })

  it('sitúa las trazas oblicuas en la misma abscisa de LT y conserva la recta común de dos planos', () => {
    const oblique = plane(solve('plano-oblicuo-trazas-lt'), 'alpha')
    for (const [view, sign] of [['plan', 1], ['elevation', -1]] as const) {
      for (const [x, y] of planeTrace(oblique, view, box)!) expect(x - sign * y).toBeCloseTo(12)
    }
    const overlap = solve('planos-interseccion-horizontal-frontal')
    for (const id of ['alpha', 'beta']) {
      const { normal, offset } = plane(overlap, id)
      expect(normal[0]).toBeCloseTo(0)
      expect(normal[1] * 10 + normal[2] * 20).toBeCloseTo(offset)
    }
  })
})

describe('tangencias del banco', () => {
  it('mantiene la distancia perpendicular del centro a cada tangente igual al radio', () => {
    const cases = [
      ['tangente-radio-en-punto', ['tangente'], ['c']],
      ['dos-tangentes-desde-exterior', ['s1', 's2'], ['c']],
      ['tangentes-comunes-exteriores-iguales', ['s1', 's2'], ['c1', 'c2']],
      ['tangentes-comunes-interiores-iguales', ['s1', 's2'], ['c1', 'c2']],
    ] as const
    for (const [id, lines, circles] of cases) {
      const project = solve(id)
      for (const lineId of lines) {
        const entity = project.scene.entities[lineId]
        if (entity?.type !== 'line') throw new Error('Falta una tangente')
        const [x, y] = point(project, entity.from)
        const [u, v] = point(project, entity.to)
        for (const circleId of circles) {
          const { center: [a, b], radius } = circle(project, circleId)
          expect(Math.abs((u - x) * (b - y) - (v - y) * (a - x)) / Math.hypot(u - x, v - y)).toBeCloseTo(radius)
        }
      }
    }
    const project = solve('circunferencia-tangente-a-dos-radio')
    const result = circle(project, 'resultado')
    expect(result.radius).toBeCloseTo(20)
    for (const id of ['c1', 'c2']) {
      const other = circle(project, id)
      expect(distance(other.center, result.center)).toBeCloseTo(other.radius + result.radius)
    }
  })
})

describe('cónicas del banco', () => {
  it('respeta las propiedades en los puntos muestreados, también después de girar la curva', () => {
    for (const id of ['elipse-suma-focal', 'elipse-ejes-girados', 'parabola-foco-directriz',
      'parabola-vertical-desplazada', 'hiperbola-focos-asintotas']) {
      const entity = solve(id).scene.entities.curva
      if (entity?.type !== 'conic') throw new Error(`Falta la cónica de ${id}`)
      const { curve } = entity
      const branches = sampleConic(curve)
      const cos = Math.cos(curve.angle ?? 0)
      const sin = Math.sin(curve.angle ?? 0)
      expect(branches).toHaveLength(curve.kind === 'hyperbola' ? 2 : 1)
      for (const [x, y] of branches.flat()) {
        const dx = x - curve.origin[0]
        const dy = y - curve.origin[1]
        const u = dx * cos + dy * sin
        const v = -dx * sin + dy * cos
        if (curve.kind === 'parabola') {
          expect(Math.hypot(u - curve.p, v)).toBeCloseTo(u + curve.p)
          continue
        }
        const c = Math.sqrt(curve.a ** 2 + (curve.kind === 'ellipse' ? -1 : 1) * curve.b ** 2)
        const first = Math.hypot(u - c, v)
        const second = Math.hypot(u + c, v)
        expect(curve.kind === 'ellipse' ? first + second : Math.abs(first - second)).toBeCloseTo(2 * curve.a)
      }
    }
  })
})
