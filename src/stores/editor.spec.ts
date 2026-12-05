import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useEditorStore } from './editor'
import { ExerciseSchema, getExerciseSolutionState } from '../domain/exercise'
import { linePresets } from '../domain/line-style'
import { recordExercise } from '../domain/recording'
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

  it('recalcula segmentos paralelos y perpendiculares y conserva sus acotaciones al reproducir', () => {
    const editor = useEditorStore()
    const a = editor.addPoint([0, 0])
    const b = editor.addPoint([20, 0])
    const anchor = editor.addPoint([10, 10])
    const parallel = editor.addDirectedSegment('parallel-segment', a, b, anchor, -12)!
    const perpendicular = editor.addDirectedSegment('perpendicular-segment', a, b, anchor, 18)!
    const endpoint = (id: string) => {
      const segment = editor.project.scene.entities[id]
      if (segment.type !== 'segment') throw new Error('Falta el segmento')
      return editor.project.scene.entities[segment.to]
    }
    expect(endpoint(parallel)).toMatchObject({ at: [-2, 10], visible: false })
    expect(endpoint(perpendicular)).toMatchObject({ at: [10, 28] })
    editor.setSegmentMarks(parallel, 'to', 'dimension')
    editor.setSegmentMarks(parallel, 'from', 'arrow')
    expect(editor.project.scene.entities[parallel].marks).toEqual({ to: 'dimension', from: 'arrow' })
    editor.movePoint(b, [0, 20])
    expect(endpoint(parallel)).toMatchObject({ at: [10, -2] })
    expect(endpoint(perpendicular)).toMatchObject({ at: [-8, 10] })
    const exercise = recordExercise(editor.project, {}, 'Direcciones', 'Dibuja los dos segmentos.', {})
    const solved = getExerciseSolutionState(exercise, exercise.solutions[0].steps.length)
    expect(solved.scene.entities).toEqual(editor.project.scene.entities)
    editor.deleteEntity(a)
    expect(editor.project.scene.entities[parallel]).toBeUndefined()
    expect(editor.project.scene.entities[perpendicular]).toBeUndefined()
    editor.undo()
    expect(editor.project.scene.entities[parallel].marks?.to).toBe('dimension')
  })

  it('conserva la recta paralela dependiente al grabar, mover y reproducir', () => {
    const editor = useEditorStore()
    const a = editor.addPoint([0, 0]), b = editor.addPoint([20, 0])
    const anchor = editor.addPoint([10, 10])
    const id = editor.addDirectedStroke('parallel-line', a, b, anchor, 1)!
    editor.movePoint(b, [0, 20])
    editor.translateEntity(id, [2, 3])
    const line = editor.project.scene.entities[id]
    if (line.type !== 'line') throw new Error('Falta la recta paralela')
    expect(editor.project.scene.entities[anchor]).toMatchObject({ at: [12, 13] })
    expect(editor.project.scene.entities[line.to]).toMatchObject({ at: [12, 14], visible: false })
    const exercise = recordExercise(editor.project, {}, 'Paralela', 'Dibuja la recta por el punto indicado.', {})
    expect(getExerciseSolutionState(exercise, exercise.solutions[0].steps.length).scene.entities).toEqual(editor.project.scene.entities)
  })

  it('mueve curvas, etiquetas y segmentos en una operación sin perder el estilo', () => {
    const editor = useEditorStore()
    const a = editor.addPoint([0, 0])
    const b = editor.addPoint([15, 0])
    const line = editor.addSegment(a, b)
    const label = editor.addLabel('Detalle A', [0, 10])!
    const curve = editor.addClosedCurve([[0, 0], [20, 0], [10, 20]])!
    editor.updatePresentation(curve, { style: { color: '#0369a1', widthMm: .8, fill: true, fillColor: '#dc2626' } })
    editor.translateEntity(curve, [2, 3])
    editor.translateEntity(label, [2, 3])
    editor.translateEntity(line, [2, 3])
    expect(editor.project.scene.entities[a]).toMatchObject({ at: [2, 3] })
    expect(editor.project.scene.entities[b]).toMatchObject({ at: [17, 3] })
    expect(editor.project.scene.entities[curve]).toMatchObject({ vertices: [[2, 3], [22, 3], [12, 23]], style: { fillColor: '#dc2626', widthMm: .8 } })
    const saved = recordExercise(editor.project, {}, 'Detalle', 'Completa el detalle A.', {})
    const scene = getExerciseSolutionState(saved, saved.solutions[0].steps.length).scene.entities
    expect(scene[label]).toMatchObject({ text: 'Detalle A', at: [2, 13] })
    expect(scene[curve]).toMatchObject({ vertices: [[2, 3], [22, 3], [12, 23]], style: { fillColor: '#dc2626', widthMm: .8 } })
  })

  it('aplica al trazo seleccionado, conserva su apariencia al reproducirlo y permite deshacer', () => {
    const editor = useEditorStore()
    const a = editor.addPoint([-12, 0])
    const b = editor.addPoint([12, 0])
    const auxiliary = linePresets[1]
    editor.setStrokePaint(auxiliary.style, auxiliary.role)
    const first = editor.addSegment(a, b)
    const custom = { ...auxiliary.style, color: '#2355d2', widthMm: .65 } as const
    editor.setStrokePaint(custom, 'aux', first)
    editor.updatePresentation(first, { layer: 'Construcción' })
    editor.movePoint(b, [20, 0])
    expect(editor.project.scene.entities[first]).toMatchObject({ style: custom, role: 'aux', layer: 'Construcción' })
    const second = editor.addSegment(b, a)
    expect(editor.project.scene.entities[second]).toMatchObject({ style: auxiliary.style })
    expect(editor.project.scene.entities[second].style?.color).toBeUndefined()
    const item = recordExercise(editor.project, {}, 'Trazo', 'Construye el trazo auxiliar.', {})
    expect(getExerciseSolutionState(item, item.solutions[0].steps.length).scene.entities[first])
      .toMatchObject({ style: custom, role: 'aux', layer: 'Construcción' })
    editor.updatePresentation(first, { visible: false, locked: true })
    expect(editor.canDeleteEntity(first)).toBe(false)
    editor.undo()
    expect(editor.project.scene.entities[first].visible).toBeUndefined()
    expect(editor.canDeleteEntity(first)).toBe(true)
  })

  it('restores a dependent intersection after its circles stop meeting', () => {
    const editor = useEditorStore()
    const left = editor.addPoint([0, 0])
    const leftRadius = editor.addPoint([5, 0])
    const right = editor.addPoint([6, 0])
    const rightRadius = editor.addPoint([6, 5])
    editor.addCircle(left, leftRadius)
    editor.addCircle(right, rightRadius)
    const id = editor.addCircleIntersection(editor.circles[0][0], editor.circles[1][0], 1)
    if (!id) throw new Error('Falta la intersección inicial')
    expect(editor.project.scene.entities[id]).toMatchObject({ at: [3, -4] })
    editor.movePoint(leftRadius, [0.5, 0])
    expect(editor.project.scene.entities[id]).toHaveProperty('available', false)
    expect(editor.points.some(([pointId]) => pointId === id)).toBe(false)
    editor.undo()
    expect(editor.project.scene.entities[id]).toMatchObject({ at: [3, -4] })
  })

  it('restores an exported project as one undoable edit and rejects broken references', () => {
    const editor = useEditorStore()
    const start = editor.addPoint([0, 0])
    const end = editor.addPoint([20, 0])
    editor.addSegment(start, end)
    const exported: unknown = JSON.parse(JSON.stringify(editor.project))
    editor.clearProject()
    expect(editor.segments).toHaveLength(0)
    editor.importProject(exported)
    expect(editor.segments).toHaveLength(1)
    editor.undo()
    expect(editor.segments).toHaveLength(0)
    const invalid = JSON.parse(JSON.stringify(exported))
    delete invalid.scene.entities[start]
    expect(() => editor.importProject(invalid)).toThrow('proyecto válido')
    expect(editor.segments).toHaveLength(0)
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
