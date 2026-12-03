import { defineStore } from 'pinia'
import { ExerciseSchema, localizeText, type Exercise } from '../domain/exercise'

const LAST_EXERCISE_KEY = 'geodietrix-studio:player:exercise:v1'
const STEP_PREFIX = 'geodietrix-studio:player:step:v1:'

const exerciseFiles = import.meta.glob('../content/exercises/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>

function loadExerciseBank(): { exercises: Exercise[]; errors: string[] } {
  const exercises: Exercise[] = []
  const errors: string[] = []

  for (const [file, contents] of Object.entries(exerciseFiles)) {
    const result = ExerciseSchema.safeParse(contents)
    if (result.success) {
      exercises.push(result.data)
    } else {
      errors.push(`${file}: ${result.error.issues.map((issue) => issue.message).join('; ')}`)
    }
  }

  exercises.sort((left, right) =>
    localizeText(left.meta.title, 'es').localeCompare(localizeText(right.meta.title, 'es'), 'es'),
  )

  return { exercises, errors }
}

function readLastExercise(exercises: Exercise[]): { id: string | null; error: string | null } {
  try {
    const storedId = localStorage.getItem(LAST_EXERCISE_KEY)
    return {
      id: exercises.some((exercise) => exercise.id === storedId)
        ? storedId
        : (exercises[0]?.id ?? null),
      error: null,
    }
  } catch (error) {
    return {
      id: exercises[0]?.id ?? null,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export const usePlayerStore = defineStore('player', {
  state: () => {
    const bank = loadExerciseBank()
    const lastExercise = readLastExercise(bank.exercises)
    let restoredStep = 0

    if (lastExercise.id) {
      try {
        const storedStep = Number(localStorage.getItem(`${STEP_PREFIX}${lastExercise.id}`))
        const exercise = bank.exercises.find((candidate) => candidate.id === lastExercise.id)
        const stepCount = exercise?.solutions.find((solution) => solution.kind === 'correct')?.steps.length ?? 0
        restoredStep =
          Number.isSafeInteger(storedStep) && storedStep >= 0
            ? Math.min(storedStep, stepCount)
            : 0
      } catch (error) {
        lastExercise.error = error instanceof Error ? error.message : String(error)
      }
    }

    return {
      exercises: bank.exercises,
      bankErrors: bank.errors,
      exerciseId: lastExercise.id,
      completedSteps: restoredStep,
      storageError: lastExercise.error,
    }
  },
  getters: {
    activeExercise: (state): Exercise | null =>
      state.exercises.find((exercise) => exercise.id === state.exerciseId) ?? null,
    activeSolution: (state) =>
      state.exercises
        .find((exercise) => exercise.id === state.exerciseId)
        ?.solutions.find((solution) => solution.kind === 'correct') ?? null,
  },
  actions: {
    selectExercise(id: string) {
      if (!this.exercises.some((exercise) => exercise.id === id)) {
        throw new Error(`Unknown exercise "${id}"`)
      }
      this.exerciseId = id
      this.completedSteps = 0
      this.persist()
    },
    setCompletedSteps(step: number) {
      const stepCount = this.activeSolution?.steps.length ?? 0
      if (!Number.isSafeInteger(step) || step < 0 || step > stepCount) {
        throw new RangeError(`Completed steps must be between 0 and ${stepCount}`)
      }
      this.completedSteps = step
      this.persist()
    },
    persist() {
      try {
        if (this.exerciseId) {
          localStorage.setItem(LAST_EXERCISE_KEY, this.exerciseId)
          localStorage.setItem(`${STEP_PREFIX}${this.exerciseId}`, String(this.completedSteps))
        }
        this.storageError = null
      } catch (error) {
        this.storageError = error instanceof Error ? error.message : String(error)
      }
    },
  },
})
