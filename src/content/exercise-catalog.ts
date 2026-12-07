import type { Exercise } from '../domain/exercise'

export type CatalogEntry = Pick<Exercise, 'id' | 'kind' | 'meta'> & {
  languages: string[]
  syllabusPolygon?: boolean
  preview?: { viewBox: string; path: string }
}

export function catalogEntry(exercise: Exercise): CatalogEntry {
  return { id: exercise.id, kind: exercise.kind, meta: exercise.meta, languages: Object.keys(exercise.statement.text) }
}

export function exerciseShard(id: string) {
  let hash = 0
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return hash % 32
}
