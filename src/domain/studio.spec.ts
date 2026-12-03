import { describe, expect, it } from 'vitest'
import { dihedralQuadrant, moveProjection, projectDihedralPoint } from './dihedral'
import { intersectCircles } from './geometry'
import { ExerciseSchema, getExerciseSolutionState } from './exercise'
import { locateOperation, solutionTimeline } from './timeline'
import { viewport, zoomCamera } from './viewport'
import bisector from '../content/exercises/construcciones-mediatriz-01.json'
import quadrants from '../content/exercises/diedrico-cuadrantes-01.json'

describe('mediatriz con regla y compás', () => {
  const exercise = ExerciseSchema.parse(bisector)
  const marks = solutionTimeline(exercise.solutions[0].steps)

  it('reconstruye exactamente el estado intermedio dentro de un paso con dos operaciones', () => {
    expect(marks).toEqual([0, 1, 2, 4, 5])
    const position = locateOperation(marks, 2.5)
    expect(position).toEqual({ completedSteps: 2, operations: 1, progress: 0.5 })
    const project = getExerciseSolutionState(exercise, position.completedSteps, undefined, position.operations)
    expect(project.scene.entities.p).toMatchObject({ type: 'point', at: [0, Math.sqrt(1728)] })
    expect(project.scene.entities.q).toBeUndefined()
    expect(getExerciseSolutionState(exercise, 2).scene.entities.p).toBeUndefined()
  })

  it('genera cruces equidistantes y una recta perpendicular a AB por su punto medio', () => {
    const { entities } = getExerciseSolutionState(exercise, 4).scene
    const p = entities.p
    const q = entities.q
    if (p?.type !== 'point' || q?.type !== 'point') throw new Error('Faltan los cruces')
    for (const [x, y] of [p.at, q.at]) {
      expect(x).toBe(0)
      expect(Math.hypot(x + 24, y)).toBeCloseTo(48)
      expect(Math.hypot(x - 24, y)).toBeCloseTo(48)
    }
    expect(q.at[1]).toBe(-p.at[1])
    expect(entities.pq).toMatchObject({ type: 'line', from: 'p', to: 'q' })
  })

  it('distingue circunferencias tangentes, separadas y coincidentes', () => {
    expect(intersectCircles([0, 0], 1, [2, 0], 1)).toEqual([[1, 0], [1, 0]])
    expect(intersectCircles([0, 0], 1, [3, 0], 1)).toBeNull()
    expect(intersectCircles([0, 0], 1, [0, 0], 1)).toBeNull()
  })
})

describe('lienzo diédrico', () => {
  it('proyecta los cuatro cuadrantes con las convenciones del diédrico europeo', () => {
    const lesson = ExerciseSchema.parse(quadrants)
    const { canvas, scene } = getExerciseSolutionState(lesson, 4)
    expect(canvas.base).toBe('ground-line')
    const expected = [[45, -30, 'I'], [30, 25, 'II'], [-24, 38, 'III'], [-40, -20, 'IV']]
    expect(Object.values(scene.entities).map((entity) => {
      if (entity.type !== 'd-point') throw new Error('Se esperaba un punto diédrico')
      const { elevation, plan } = projectDihedralPoint(entity.coords)
      expect(elevation[0]).toBe(plan[0])
      return [elevation[1], plan[1], dihedralQuadrant(entity.coords)]
    })).toEqual(expected)
  })

  it('al mover la planta conserva la cota del punto 3D', () => {
    expect(moveProjection([0, 20, 45], 'plan', [12, 8])).toEqual([12, -8, 45])
    expect(moveProjection([0, 20, 45], 'elevation', [12, -8])).toEqual([12, 20, -8])
  })
})

it('conserva bajo el cursor el punto de anclaje al hacer zoom', () => {
  const size = { width: 800, height: 400 }
  const view = { center: [0, 0] as const, zoom: 1 }
  const anchor = [50, 20] as const
  const original = viewport(view, size)
  const next = viewport(zoomCamera(view, 2, anchor), size)
  expect((anchor[0] - original.bounds.minX) / original.scale).toBe((anchor[0] - next.bounds.minX) / next.scale)
  expect((original.bounds.maxY - anchor[1]) / original.scale).toBe((next.bounds.maxY - anchor[1]) / next.scale)
})
