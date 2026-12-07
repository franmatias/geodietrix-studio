import type { ExerciseStep } from './exercise'
import { instrumentRenderer, type CustomInstrument } from './extensions'

export const instrumentOptions = [
  { id: 'ruler', label: 'Regla' },
  { id: 'set-square', label: 'Escuadra 45°' },
  { id: 'bevel-square', label: 'Cartabón 30°/60°' },
  { id: 'compass', label: 'Compás' },
  { id: 'protractor', label: 'Transportador' },
  { id: 'pencil', label: 'Lápiz' },
] as const

export type Instrument = (typeof instrumentOptions)[number]['id'] | CustomInstrument
export function isInstrument(value: unknown): value is Instrument {
  return typeof value === 'string' && (instrumentOptions.some(({ id }) => id === value) || !!instrumentRenderer(value))
}

export function playbackDelta(time: number, elapsedMs: number, end: number, durations: number[]) {
  let position = time
  let remaining = elapsedMs
  while (position < end && remaining > 0) {
    const index = Math.floor(position)
    const duration = durations[index] ?? 1000
    const boundary = Math.min(end, index + 1)
    const untilBoundary = (boundary - position) * duration
    if (remaining < untilBoundary) return position + remaining / duration
    remaining -= untilBoundary
    position = boundary
  }
  return position
}

export function solutionTimeline(steps: ExerciseStep[]) {
  const marks = [0]
  for (const step of steps) marks.push(marks[marks.length - 1] + step.operations.length)
  return marks
}

export function locateOperation(marks: number[], time: number) {
  const next = marks.findIndex((mark) => mark > time)
  if (next === -1) return { completedSteps: marks.length - 1, operations: 0, progress: 1 }
  const offset = time - marks[next - 1]
  return { completedSteps: next - 1, operations: Math.ceil(offset), progress: offset % 1 || 1 }
}
