import { normalizeExerciseSearch, type Exercise } from './exercise'

export function exerciseSearchText(exercise: Exercise): string {
  const { id, meta, statement, solutions } = exercise
  const solutionText = solutions.flatMap(({ name, summary, steps }) => [
    name, summary, ...steps.flatMap(({ title, instruction, explanation, hints }) => [title, instruction, explanation, ...hints]),
  ])
  return normalizeExerciseSearch([
    id, meta.category, meta.subtopic, ...meta.tags, ...Object.values(meta.title), ...Object.values(statement.text),
    ...solutionText.flatMap(text => text ? Object.values(text) : []),
  ].join(' '))
}

export function exerciseSubtopic(exercise: Pick<Exercise, 'meta'>) {
  return exercise.meta.subtopic ?? exercise.meta.tags[0] ?? ''
}

export function searchTerms(query: string): string[] {
  return normalizeExerciseSearch(query.trim()).split(/\s+/).filter(Boolean)
}

export function exerciseResultCount(count: number): string {
  return count === 1 ? '1 ejercicio encontrado' : `${count} ejercicios encontrados`
}
