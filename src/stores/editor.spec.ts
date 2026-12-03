import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useEditorStore } from './editor'
import { ExerciseSchema } from '../domain/exercise'
import triangleExercise from '../content/exercises/construcciones-triangulo-01.json'

describe('editor store', () => {
  const values = new Map<string, string>()
  const storage = {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => values.set(key, value)),
  }

  beforeEach(() => {
    let id = 0
    values.clear()
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('crypto', { randomUUID: () => `uuid-${++id}` })
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.clearAllMocks()
    vi.unstubAllGlobals()
  })

  it('records point and segment operations and supports undo and redo', () => {
    const editor = useEditorStore()
    const start = editor.addPoint([0, 0])
    const end = editor.addPoint([40, 0])
    editor.addSegment(start, end)

    expect(editor.points).toHaveLength(2)
    expect(editor.segments).toHaveLength(1)
    expect(editor.project.operations.map((operation) => operation.type)).toEqual([
      'create-point',
      'create-point',
      'segment',
    ])
    expect(storage.setItem).toHaveBeenCalled()

    editor.undo()
    expect(editor.segments).toHaveLength(0)
    editor.redo()
    expect(editor.segments).toHaveLength(1)
  })

  it('starts each exercise with its data and keeps the learner project separate from solutions', () => {
    const editor = useEditorStore()
    const exercise = ExerciseSchema.parse(triangleExercise)
    editor.loadExercise(exercise.id, exercise.meta.title.es, exercise.scene.entities)

    expect(editor.project.exerciseId).toBe(exercise.id)
    expect(editor.points).toHaveLength(3)

    editor.addSegment('a', 'b')
    expect(editor.segments).toHaveLength(1)
    expect(editor.project.operations).toHaveLength(1)

    editor.clearProject()
    expect(editor.points).toHaveLength(3)
    expect(editor.segments).toHaveLength(0)
  })

  it('restores a separate saved construction after changing exercises', () => {
    const editor = useEditorStore()
    const triangle = ExerciseSchema.parse(triangleExercise)
    editor.loadExercise(triangle.id, triangle.meta.title.es, triangle.scene.entities)
    editor.addSegment('a', 'b')

    const secondExercise = {
      id: 'construcciones-segmento-01',
      title: 'Trazar un segmento',
      entities: {
        a: { type: 'point' as const, label: 'A', role: 'data' as const, at: [-35, 0] as [number, number] },
        b: { type: 'point' as const, label: 'B', role: 'data' as const, at: [35, 0] as [number, number] },
      },
    }
    editor.loadExercise(secondExercise.id, secondExercise.title, secondExercise.entities)
    expect(editor.points).toHaveLength(2)
    expect(editor.segments).toHaveLength(0)

    editor.loadExercise(triangle.id, triangle.meta.title.es, triangle.scene.entities)
    expect(editor.segments).toHaveLength(1)
  })
})
