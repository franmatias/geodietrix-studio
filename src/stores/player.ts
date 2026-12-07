import { defineStore } from 'pinia'
import { ExerciseSchema, localizeText, type Exercise } from '../domain/exercise'
import { exerciseSearchText } from '../domain/exercise-search'
import { advancedIsometricExercises } from '../content/advanced-isometric-exercises'
import { planeExercises } from '../content/plane-exercises'
import { polygonExercises } from '../content/polygon-exercises'
import { chessTechnicalExercises } from '../content/chess-technical-exercises'
import { symbolExercises } from '../content/symbol-exercises'
import { appliedExercises } from '../content/applied-sheets'
import { technicalExercises } from '../content/technical-exercises'

const LAST_EXERCISE_KEY = 'geodietrix-studio:player:exercise:v1'
const STEP_PREFIX = 'geodietrix-studio:player:step:v1:'
const LOCAL_EXERCISES_KEY = 'geodietrix-studio:exercises:local:v1'
const ACTIVITY_KEY = 'geodietrix-studio:player:activity:v1'
const INTRO_EXERCISE_ID = 'construcciones-triangulo-01'
const localRecordId = (value: unknown) =>
  value && typeof value === 'object' && 'id' in value ? value.id : undefined

const exerciseFiles = import.meta.glob('../content/exercises/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>

function loadExerciseBank(): { exercises: Exercise[]; errors: string[] } {
  const exercises: Exercise[] = []
  const errors: string[] = []

  const builtIn = [
    ...Object.entries(exerciseFiles),
    ...[...advancedIsometricExercises, ...planeExercises, ...polygonExercises, ...chessTechnicalExercises,
      ...symbolExercises, ...technicalExercises, ...appliedExercises].map(item => [item.id, item] as const),
  ]
  for (const [file, contents] of builtIn) {
    const result = ExerciseSchema.safeParse(contents)
    if (result.success) {
      exercises.push(result.data)
    } else {
      errors.push(`${file}: ${result.error.issues.map((issue) => issue.message).join('; ')}`)
    }
  }

  try {
    const local: unknown = JSON.parse(localStorage.getItem(LOCAL_EXERCISES_KEY) ?? '[]')
    if (!Array.isArray(local)) throw new Error('El banco local no contiene una lista de ejercicios.')
    for (const data of local) {
      const parsed = ExerciseSchema.safeParse(data)
      if (parsed.success && parsed.data.id.startsWith('local-') && !exercises.some(({ id }) => id === parsed.data.id)) {
        exercises.push(parsed.data)
      } else {
        errors.push('Hay un ejercicio local dañado o duplicado.')
      }
    }
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error))
  }

  exercises.sort((left, right) =>
    localizeText(left.meta.title, 'es').localeCompare(localizeText(right.meta.title, 'es'), 'es'),
  )

  return { exercises, errors }
}

function readLastExercise(exercises: Exercise[]): { id: string | null; error: string | null } {
  const defaultId = exercises.find(({ id }) => id === INTRO_EXERCISE_ID)?.id ?? exercises[0]?.id ?? null
  try {
    const storedId = localStorage.getItem(LAST_EXERCISE_KEY)
    return {
      id: exercises.some((exercise) => exercise.id === storedId)
        ? storedId
        : defaultId,
      error: null,
    }
  } catch (error) {
    return {
      id: defaultId,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

function readActivity(exercises: Exercise[]) {
  try {
    const stored = JSON.parse(localStorage.getItem(ACTIVITY_KEY) ?? '{}')
    const ids = new Set(exercises.map(({ id }) => id))
    const known = (value: unknown) => Array.isArray(value)
      ? [...new Set(value.filter((id): id is string => typeof id === 'string' && ids.has(id)))]
      : []
    return { favorites: known(stored?.favorites), recent: known(stored?.recent).slice(0, 16) }
  } catch {
    return { favorites: [], recent: [] }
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
      ...readActivity(bank.exercises),
      activityError: null as string | null,
    }
  },
  getters: {
    searchIndex: (state) => new Map(state.exercises.map(exercise => [exercise.id, exerciseSearchText(exercise)])),
    activeExercise: (state): Exercise | null =>
      state.exercises.find((exercise) => exercise.id === state.exerciseId) ?? null,
    activeSolution: (state) =>
      state.exercises
        .find((exercise) => exercise.id === state.exerciseId)
        ?.solutions.find((solution) => solution.kind === 'correct') ?? null,
  },
  actions: {
    saveActivity(favorites: string[], recent: string[]) {
      try {
        localStorage.setItem(ACTIVITY_KEY, JSON.stringify({ favorites, recent }))
        this.favorites = favorites
        this.recent = recent
        this.activityError = null
      } catch {
        this.activityError = 'No se pudieron guardar los favoritos o los ejercicios recientes en este navegador.'
      }
    },
    toggleFavorite(id: string) {
      if (!this.exercises.some(exercise => exercise.id === id)) return
      const favorites = this.favorites.includes(id) ? this.favorites.filter(item => item !== id) : [...this.favorites, id]
      this.saveActivity(favorites, this.recent)
    },
    markOpened(id: string) {
      if (this.recent[0] === id || !this.exercises.some(exercise => exercise.id === id)) return
      this.saveActivity(this.favorites, [id, ...this.recent.filter(item => item !== id)].slice(0, 16))
    },
    importExercise(data: unknown, duplicate = false) {
      const source = ExerciseSchema.parse(data)
      const date = new Date().toISOString().slice(0, 10)
      const title = duplicate
        ? { ...source.meta.title, es: `${localizeText(source.meta.title, 'es')} (copia)` }
        : source.meta.title
      const exercise = {
        ...source,
        id: `local-${crypto.randomUUID()}`,
        meta: { ...source.meta, title, ...(duplicate ? { createdAt: date, updatedAt: date } : {}) },
      }
      this.saveLocalExercise(exercise)
      return exercise.id
    },
    saveLocalExercise(exercise: Exercise, replace = false) {
      const item = ExerciseSchema.parse(exercise)
      if (!item.id.startsWith('local-')) throw new Error('Solo se pueden guardar ejercicios locales.')
      const saved: unknown = JSON.parse(localStorage.getItem(LOCAL_EXERCISES_KEY) ?? '[]')
      if (!Array.isArray(saved)) throw new Error('No se pudo leer el banco local.')
      const index = saved.findIndex((value: unknown) => localRecordId(value) === item.id)
      if (replace !== (index >= 0)) {
        throw new Error(replace ? 'El ejercicio local ya no está guardado.' : 'Ya existe un ejercicio con ese identificador.')
      }
      if (replace) saved[index] = item
      else saved.push(item)
      localStorage.setItem(LOCAL_EXERCISES_KEY, JSON.stringify(saved))
      const inMemory = this.exercises.findIndex(({ id }) => id === item.id)
      if (inMemory >= 0) this.exercises.splice(inMemory, 1, item)
      else this.exercises.push(item)
      if (this.exerciseId === item.id) {
        this.completedSteps = Math.min(this.completedSteps, this.activeSolution?.steps.length ?? 0)
        this.persist()
      }
    },
    deleteLocalExercise(id: string) {
      if (!id.startsWith('local-')) throw new Error('Solo se pueden eliminar ejercicios locales.')
      const saved: unknown = JSON.parse(localStorage.getItem(LOCAL_EXERCISES_KEY) ?? '[]')
      if (!Array.isArray(saved)) throw new Error('No se pudo leer el banco local.')
      localStorage.setItem(LOCAL_EXERCISES_KEY, JSON.stringify(saved.filter((item: unknown) => localRecordId(item) !== id)))
      this.exercises = this.exercises.filter((exercise) => exercise.id !== id)
      if (this.favorites.includes(id) || this.recent.includes(id)) {
        this.saveActivity(this.favorites.filter(item => item !== id), this.recent.filter(item => item !== id))
      }
      if (this.exerciseId === id) {
        const fallback = this.exercises.find(({ id }) => id === INTRO_EXERCISE_ID) ?? this.exercises[0]
        if (fallback) this.selectExercise(fallback.id)
      }
    },
    selectExercise(id: string) {
      if (!this.exercises.some((exercise) => exercise.id === id)) {
        throw new Error(`Unknown exercise "${id}"`)
      }
      this.exerciseId = id
      this.completedSteps = 0
      try {
        const step = Number(localStorage.getItem(`${STEP_PREFIX}${id}`))
        if (Number.isSafeInteger(step) && step >= 0) {
          this.completedSteps = Math.min(step, this.activeSolution?.steps.length ?? 0)
        }
      } catch (error) {
        this.storageError = error instanceof Error ? error.message : String(error)
        return
      }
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
