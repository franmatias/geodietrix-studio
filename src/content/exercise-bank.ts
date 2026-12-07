import { ExerciseSchema, localizeText, type Exercise } from '../domain/exercise'
import { advancedIsometricExercises } from './advanced-isometric-exercises'
import { planeExercises } from './plane-exercises'
import { polygonExercises } from './polygon-exercises'
import { chessTechnicalExercises } from './chess-technical-exercises'
import { symbolExercises } from './symbol-exercises'
import { appliedExercises } from './applied-sheets'
import { technicalExercises } from './technical-exercises'

const exerciseFiles = import.meta.glob('./exercises/*.json', { eager: true, import: 'default' }) as Record<string, unknown>

export function builtInBank() {
  const exercises: Exercise[] = []
  const errors: string[] = []
  const builtIn = [
    ...Object.entries(exerciseFiles),
    ...[...advancedIsometricExercises, ...planeExercises, ...polygonExercises, ...chessTechnicalExercises,
      ...symbolExercises, ...technicalExercises, ...appliedExercises].map(item => [item.id, item] as const),
  ]
  for (const [file, contents] of builtIn) {
    const result = ExerciseSchema.safeParse(contents)
    if (result.success) exercises.push(result.data)
    else errors.push(`${file}: ${result.error.issues.map(issue => issue.message).join('; ')}`)
  }
  exercises.sort((left, right) => localizeText(left.meta.title, 'es').localeCompare(localizeText(right.meta.title, 'es'), 'es'))
  return { exercises, errors }
}
