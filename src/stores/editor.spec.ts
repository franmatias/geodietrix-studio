import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useEditorStore } from './editor'
import { ExerciseSchema } from '../domain/exercise'
import { getCircleRadius } from '../domain/project'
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

  it('records lines and rays as different dependent operations', () => {
    const editor = useEditorStore()
    const start = editor.addPoint([-20, 0])
    const through = editor.addPoint([20, 0])

    editor.addLine(start, through)
    editor.addRay(start, through)

    expect(editor.lines[0]?.[1]).toMatchObject({ type: 'line', from: start, to: through })
    expect(editor.rays[0]?.[1]).toMatchObject({ type: 'ray', from: start, to: through })
    expect(editor.project.operations.slice(-2).map((operation) => operation.type)).toEqual([
      'line',
      'ray',
    ])

    editor.movePoint(through, [0, 30])
    expect(editor.project.scene.entities[through]).toMatchObject({ at: [0, 30] })
    expect(editor.lines).toHaveLength(1)
    expect(editor.rays).toHaveLength(1)

    editor.deleteEntity(editor.lines[0]![0])
    expect(editor.lines).toHaveLength(0)
    expect(editor.rays).toHaveLength(1)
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
    expect(() => editor.movePoint('a', [0, 0])).toThrow('cannot be moved')
    expect(() => editor.deleteEntity('a')).toThrow('fixed exercise data')
  })

  it('moves a free point and records its final position for reproducible constructions', () => {
    const editor = useEditorStore()
    const pointA = editor.addPoint([0, 0])
    const pointB = editor.addPoint([40, 0])
    editor.addSegment(pointA, pointB)

    editor.movePoint(pointA, [10, 20])
    const movedPoint = editor.project.scene.entities[pointA]

    expect(movedPoint).toMatchObject({ type: 'point', at: [10, 20] })
    expect(editor.project.operations[0]?.params).toMatchObject({ at: [10, 20] })
    expect(editor.segments).toHaveLength(1)

    editor.undo()
    expect(editor.project.scene.entities[pointA]).toMatchObject({ at: [0, 0] })
    editor.redo()
    expect(editor.project.scene.entities[pointA]).toMatchObject({ at: [10, 20] })
  })

  it('creates a midpoint that recalculates and deletes with its dependencies', () => {
    const editor = useEditorStore()
    const first = editor.addPoint([0, 0])
    const second = editor.addPoint([40, 0])
    const middle = editor.addMidpoint(first, second)
    editor.addSegment(middle, second)

    expect(editor.project.scene.entities[middle]).toMatchObject({
      type: 'point',
      role: 'result',
      at: [20, 0],
    })
    expect(editor.project.operations[2]).toMatchObject({
      type: 'midpoint',
      inputs: [first, second],
      outputs: [{ id: middle, type: 'point' }],
    })
    expect(editor.canMoveFreePoint(middle)).toBe(false)

    editor.movePoint(first, [0, 20])
    expect(editor.project.scene.entities[middle]).toMatchObject({ at: [20, 10] })
    expect(editor.segments).toHaveLength(1)

    editor.deleteEntity(first)
    expect(editor.project.scene.entities[middle]).toBeUndefined()
    expect(editor.segments).toHaveLength(0)
    editor.undo()
    expect(editor.project.scene.entities[middle]).toMatchObject({ at: [20, 10] })
  })

  it('deletes dependent results with a free point and restores them on undo', () => {
    const editor = useEditorStore()
    const pointA = editor.addPoint([0, 0])
    const pointB = editor.addPoint([40, 0])
    editor.addSegment(pointA, pointB)

    editor.deleteEntity(pointA)

    expect(editor.project.scene.entities[pointA]).toBeUndefined()
    expect(editor.project.scene.entities[pointB]).toBeDefined()
    expect(editor.segments).toHaveLength(0)
    expect(editor.project.operations).toHaveLength(1)

    editor.undo()
    expect(editor.project.scene.entities[pointA]).toBeDefined()
    expect(editor.segments).toHaveLength(1)
  })

  it('creates a dependent circle and recalculates its radius when a point moves', () => {
    const editor = useEditorStore()
    const center = editor.addPoint([0, 0])
    const through = editor.addPoint([20, 0])

    editor.addCircle(center, through)

    const [circleId, circle] = editor.circles[0]!
    expect(circle).toMatchObject({
      type: 'circle',
      role: 'result',
      center,
      radius: { through },
    })
    expect(editor.project.operations.at(-1)).toMatchObject({
      type: 'circle',
      inputs: [center, through],
      outputs: [{ id: circleId, type: 'circle' }],
    })
    expect(getCircleRadius(editor.project, circle)).toBe(20)

    editor.movePoint(through, [30, 0])
    expect(getCircleRadius(editor.project, editor.circles[0]![1])).toBe(30)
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
