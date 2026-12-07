import { builtInBank } from './exercise-bank'
import type { Exercise } from '../domain/exercise'
import { catalogEntry, type CatalogEntry } from './exercise-catalog'
import { polygonSyllabusIds } from './polygon-exercises'

export function initialBank(): { exercises: Exercise[]; errors: string[]; catalog: CatalogEntry[] } {
  const bank = builtInBank()
  return { ...bank, catalog: bank.exercises.map(exercise => ({ ...catalogEntry(exercise), syllabusPolygon: polygonSyllabusIds.has(exercise.id) })) }
}
