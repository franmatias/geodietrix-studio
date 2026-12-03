import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { ExerciseSchema, getExerciseSolutionState, localizeText } from './exercise'
import triangleExercise from '../content/exercises/construcciones-triangulo-01.json'

describe('exercise bank format', () => {
  it('validates the bundled triangle exercise and its sequential construction', () => {
    const exercise = ExerciseSchema.parse(triangleExercise)
    const afterTwoSteps = getExerciseSolutionState(exercise, 2)

    expect(Object.values(afterTwoSteps.scene.entities).filter((entity) => entity.type === 'segment')).toHaveLength(2)
    expect(Object.keys(getExerciseSolutionState(exercise, 0).scene.entities)).toHaveLength(3)
    expect(Object.keys(getExerciseSolutionState(exercise, 3).scene.entities)).toHaveLength(6)
  })

  it('recalculates solution scenes from reactive exercise data', () => {
    const exercise = reactive(ExerciseSchema.parse(triangleExercise))

    expect(() => getExerciseSolutionState(exercise, 1)).not.toThrow()
    expect(
      Object.values(getExerciseSolutionState(exercise, 1).scene.entities).filter(
        (entity) => entity.type === 'segment',
      ),
    ).toHaveLength(1)
  })

  it('reconstructs circles from solution operations', () => {
    const exercise = ExerciseSchema.parse(triangleExercise)
    exercise.solutions[0]!.steps.push({
      id: 'step-circumference',
      order: 4,
      title: { es: 'Circunferencia', en: 'Circle' },
      instruction: { es: 'Traza la circunferencia.', en: 'Draw the circle.' },
      hints: [],
      operations: [{
        id: 'op-circumference',
        type: 'circle',
        inputs: ['a', 'b'],
        outputs: [{ id: 'circle-ab', type: 'circle', role: 'solution' }],
      }],
      highlight: ['circle-ab'],
    })

    const result = ExerciseSchema.parse(exercise)
    expect(getExerciseSolutionState(result, 4).scene.entities['circle-ab']).toMatchObject({
      type: 'circle',
      center: 'a',
      radius: { through: 'b' },
    })
  })

  it('rejects solution operations that refer to missing geometry', () => {
    const invalid = structuredClone(triangleExercise)
    invalid.solutions[0].steps[0].operations[0].inputs[0] = 'missing-point'

    expect(ExerciseSchema.safeParse(invalid).success).toBe(false)
  })

  it('uses the requested language and falls back to Spanish', () => {
    expect(localizeText({ es: 'Triángulo', en: 'Triangle' }, 'en')).toBe('Triangle')
    expect(localizeText({ es: 'Triángulo' }, 'ca')).toBe('Triángulo')
  })
})
