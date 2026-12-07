import { describe, expect, it } from 'vitest'
import { chessTechnicalModels, mitreProjection, mitreSlot, sectionOfMitre } from '../content/chess-technical-models'
import { chessTechnicalExercises } from '../content/chess-technical-exercises'
import { crownPlan, technicalViews } from '../content/chess-technical-drawings'
import { norm, sub } from '../content/plane-construction'
import { ExerciseSchema, getExerciseSolutionState } from './exercise'

describe('láminas técnicas de ajedrez', () => {
  it('conserva las alturas nominales, las proporciones, las tangencias y las soluciones reproducibles', () => {
    expect(chessTechnicalModels.map(piece => piece.height)).toEqual([50, 55, 70, 85, 95, 60])
    for (const [index, piece] of chessTechnicalModels.entries()) {
      expect(piece.diameter / piece.height).toBeGreaterThanOrEqual(.4)
      expect(piece.diameter / piece.height).toBeLessThanOrEqual(.5)
      const exercise = ExerciseSchema.parse(chessTechnicalExercises[index])
      const count = exercise.solutions[0].steps.length
      expect(count).toBeGreaterThanOrEqual(8)
      const solution = getExerciseSolutionState(exercise, count)
      const extents = Object.values(solution.scene.entities).flatMap(entity => entity.type === 'point' ? [entity.at[1]] : [])
      expect(extents.every(Number.isFinite)).toBe(true)
      for (const stroke of [...piece.profile, ...(piece.head?.outline ?? [])]) {
        if (stroke.type !== 'arc') continue
        expect(norm(sub(stroke.from, stroke.center))).toBeCloseTo(norm(sub(stroke.to, stroke.center)), 8)
      }
      const { front, side, top, section } = technicalViews(piece)
      expect([front, side, top, section].every(view => view.paths.length > 0)).toBe(true)
      expect(section.hatch).not.toHaveLength(0)
    }
  })

  it('mantiene la sección del alfil en el elipsoide y los sectores de las coronas', () => {
    const mitre = chessTechnicalModels[2].mitre!
    const { project } = sectionOfMitre(mitre)
    const projected = mitreProjection(mitre, 'front')
    for (let angle = 0; angle < 360; angle += 5) {
      const [x, y, z] = project(angle)
      expect((x ** 2 + y ** 2) / mitre.a ** 2 + (z - mitre.center) ** 2 / mitre.b ** 2).toBeCloseTo(1, 8)
      const dx = x - projected.center[0], dy = z - projected.center[1]
      const u = dx * Math.cos(projected.angle) + dy * Math.sin(projected.angle)
      const v = -dx * Math.sin(projected.angle) + dy * Math.cos(projected.angle)
      expect(u ** 2 / projected.a ** 2 + v ** 2 / projected.b ** 2).toBeCloseTo(1, 8)
    }
    for (const [index, boundary] of mitreSlot(mitre).entries()) {
      expect(boundary[0][0]).toBeCloseTo(4, 8)
      expect(boundary.at(-1)?.[0]).toBeCloseTo(4, 8)
      for (const [x, y, z] of boundary) {
        expect((x ** 2 + y ** 2) / mitre.a ** 2 + (z - mitre.center) ** 2 / mitre.b ** 2).toBeCloseTo(1, 8)
        const signedOffset = -(x + y) / 2 + (z - mitre.center) / Math.SQRT2
        expect(signedOffset).toBeCloseTo((index ? 1 : -1) * mitre.slot / 2, 8)
      }
    }
    const rook = chessTechnicalModels[1]
    expect(technicalViews(rook).front.hatch).toHaveLength(1)
    expect(crownPlan(rook.crown!)).toHaveLength(24)
    expect(crownPlan(chessTechnicalModels[3].crown!)).toHaveLength(40)
  })
})
