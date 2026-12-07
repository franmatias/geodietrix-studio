import { ExerciseSchema, type Exercise } from './exercise'
import { drawingStorage } from './technical-storage'

const key = (id: string) => `geodietrix-studio:exercise-snapshots:v1:${id}`
type Snapshot = { savedAt: string; exercise: Exercise }

export function readSnapshots(id: string): Snapshot[] {
  const contents: unknown = JSON.parse(drawingStorage.getItem(key(id)) ?? '[]')
  if (!Array.isArray(contents)) return []
  return contents.flatMap(value => {
    const exercise = ExerciseSchema.safeParse(value?.exercise)
    return exercise.success && exercise.data.id === id && typeof value.savedAt === 'string'
      ? [{ savedAt: value.savedAt, exercise: exercise.data }] : []
  })
}

export function addSnapshot(exercise: Exercise) {
  const previous = readSnapshots(exercise.id)
  drawingStorage.setItem(key(exercise.id), JSON.stringify([
    { savedAt: new Date().toISOString(), exercise }, ...previous.slice(0, 9),
  ]))
}
