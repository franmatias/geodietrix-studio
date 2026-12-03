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

  it('reconstructs midpoints from solution operations', () => {
    const exercise = ExerciseSchema.parse(triangleExercise)
    exercise.solutions[0]!.steps.push({
      id: 'step-midpoint',
      order: 4,
      instruction: { es: 'Construye el punto medio.', en: 'Construct the midpoint.' },
      hints: [],
      operations: [{
        id: 'op-midpoint',
        type: 'midpoint',
        inputs: ['a', 'b'],
        outputs: [{ id: 'midpoint-ab', type: 'point', role: 'solution' }],
      }],
      highlight: ['midpoint-ab'],
    })

    const result = ExerciseSchema.parse(exercise)
    expect(getExerciseSolutionState(result, 3).scene.entities['midpoint-ab']).toBeUndefined()
    expect(getExerciseSolutionState(result, 4).scene.entities['midpoint-ab']).toMatchObject({
      type: 'point',
      role: 'solution',
      at: [0, -25],
    })
  })

  it('reconstructs lines and rays from solution operations', () => {
    const exercise = ExerciseSchema.parse(triangleExercise)
    const solution = exercise.solutions[0]!
    solution.steps.push(
      {
        id: 'step-line',
        order: 4,
        instruction: { es: 'Traza la recta.', en: 'Draw the line.' },
        hints: [],
        operations: [{
          id: 'op-line',
          type: 'line',
          inputs: ['a', 'b'],
          outputs: [{ id: 'line-ab', type: 'line', role: 'solution' }],
        }],
        highlight: ['line-ab'],
      },
      {
        id: 'step-ray',
        order: 5,
        instruction: { es: 'Traza la semirrecta.', en: 'Draw the ray.' },
        hints: [],
        operations: [{
          id: 'op-ray',
          type: 'ray',
          inputs: ['a', 'c'],
          outputs: [{ id: 'ray-ac', type: 'ray', role: 'solution' }],
        }],
        highlight: ['ray-ac'],
      },
    )

    const result = ExerciseSchema.parse(exercise)
    const finalScene = getExerciseSolutionState(result, 5).scene.entities
    expect(finalScene['line-ab']).toMatchObject({ type: 'line', from: 'a', to: 'b' })
    expect(finalScene['ray-ac']).toMatchObject({ type: 'ray', from: 'a', to: 'c' })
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
