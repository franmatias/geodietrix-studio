import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useEditorStore } from './editor'
import { ExerciseSchema, getExerciseSolutionState } from '../domain/exercise'
import { linePresets } from '../domain/line-style'
import { recordExercise } from '../domain/recording'
import { getCircleRadius } from '../domain/project'
import { circularArc } from '../domain/geometry'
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

  it('copia las dos salidas de una paralela y mantiene su grafo independiente', () => {
    const editor=useEditorStore()
    const a=editor.addPoint([0,0]), b=editor.addPoint([20,0]), c=editor.addPoint([0,10])
    const original=editor.addDirectedStroke('parallel-line',a,b,c,10)!
    editor.setSelection(original)
    const duplicated=editor.duplicateSelected()!
    const copy=editor.project.operations.at(-1)!
    expect(copy.outputs).toHaveLength(2)
    expect(copy.inputs).not.toContain(c)
    expect(editor.project.scene.entities[duplicated]).toMatchObject({from:copy.inputs[2],to:copy.outputs[0].id})
    editor.movePoint(c,[0,30])
    expect(editor.project.scene.entities[copy.inputs[2]]).toMatchObject({at:[8,2]})
  })

  it('mueve, copia, ordena y bloquea un grupo sin desplazar dos veces sus puntos compartidos', () => {
    const editor=useEditorStore()
    const a=editor.addPoint([0,0]), b=editor.addPoint([20,0]), c=editor.addPoint([20,10])
    const first=editor.addSegment(a,b), second=editor.addSegment(b,c)
    editor.groupEntities([first,second],'Perfil')
    expect(editor.moveLayer('Perfil',[5,8,0])).toBe(true)
    expect(editor.project.scene.entities[b]).toMatchObject({at:[25,8]})
    editor.undo()
    expect(editor.project.scene.entities[b]).toMatchObject({at:[20,0]})
    expect(editor.duplicateLayer('Perfil')).toBe('Perfil · copia')
    expect(editor.updateLayer('Perfil','front')).toBe(true)
    expect(editor.project.scene.entities[second].order).toBeGreaterThan(editor.project.scene.entities[first].order!)
    editor.updateLayer('Perfil','lock')
    expect(editor.moveLayer('Perfil',[5,8,0])).toBe(false)
    expect(editor.deleteLayer('Perfil')).toBe(false)
    editor.updateLayer('Perfil','unlock')
    expect(editor.deleteLayer('Perfil')).toBe(true)
    expect(editor.segments).toHaveLength(2)
  })

  it('conserva los puntos compartidos y retira los auxiliares al borrar su última figura', () => {
    const editor = useEditorStore()
    const radiusPoint = editor.addPoint([20,0])
    const circle = editor.drawCircle({ at:[0,0] },20,'none',radiusPoint)!
    const center = editor.circles[0][1].center
    const segment = editor.drawBetween('segment',{ at:[0,0],id:center },{ at:[0,30] },'none',{labelMode:'none'})!
    const end = editor.segments[0][1].to
    editor.deleteEntity(circle)
    expect(editor.project.scene.entities[center]).toBeDefined()
    expect(editor.project.scene.entities[radiusPoint]).toBeDefined()
    editor.deleteEntity(segment)
    expect(Object.keys(editor.project.scene.entities)).toEqual([radiusPoint])
    editor.undo()
    expect(editor.project.scene.entities[end]?.constructionAnchor).toBe(true)
    expect(editor.segments).toHaveLength(1)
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

  it('graba una recta perpendicular con nuevas referencias y círculos y arcos editados', () => {
    const editor=useEditorStore()
    const a=editor.addPoint([0,0]), b=editor.addPoint([10,0])
    const line=editor.addDirectedStroke('perpendicular-line',a,b,a,1)!
    const after=editor.addPoint([12,4]), end=editor.addPoint([12,10])
    expect(editor.editGeometry(line,editor.project.scene.entities[line],{from:after,to:end,anchor:after,length:1})).toBe(true)
    const circle=editor.addCircleWithRadius(a,4)!
    expect(editor.editGeometry(circle,{type:'circle',role:'result',center:after,radius:8})).toBe(true)
    const arc=editor.addArc(a,b,b,true,{radius:6,degrees:90,direction:'both'})!
    const saved=recordExercise(editor.project,{},'Líneas y arcos','Dibuja los elementos.',{})
    const copy=getExerciseSolutionState(saved,100)
    expect(copy.scene.entities[line]).toMatchObject({type:'line',from:after})
    expect(copy.scene.entities[circle]).toMatchObject({center:after,radius:8})
    expect(copy.scene.entities[arc]).toMatchObject({arc:{degrees:90,direction:'both',radius:6}})
    const geometry=circularArc([0,0],[10,0],[10,0],true,{radius:6,degrees:90,direction:'both'})!
    expect(geometry.start[1]).toBeCloseTo(-Math.sqrt(18))
    expect(geometry.end[1]).toBeCloseTo(Math.sqrt(18))
  })

  it('graba pesos NURBS y conserva arcos y grosores al explotar y volver a unir',()=>{
    const editor=useEditorStore()
    const spline=editor.addClosedCurve([[0,0],[20,0],[10,12]])!
    const curve=editor.project.scene.entities[spline]
    if(curve.type!=='closed-curve')throw new Error('Falta la curva cerrada')
    expect(editor.editGeometry(spline,{...curve,weights:[1,3,1]})).toBe(true)
    const shape={vertices:[[0,0],[20,0],[10,12]],edges:[
      {bulge:0,startWidth:0,endWidth:3},{bulge:.4,startWidth:3,endWidth:2},{bulge:0,startWidth:2,endWidth:0},
    ],closed:true}
    const id=editor.addPolyline(shape)!
    const recorded=recordExercise(editor.project,{},'Curvas CAD','Traza el contorno.',{})
    const scene=getExerciseSolutionState(recorded,recorded.solutions[0].steps.length).scene.entities
    expect(scene[spline]).toMatchObject({weights:[1,3,1]})
    expect(scene[id]).toMatchObject({polyline:shape})
    expect(editor.explodePolyline(id)).toBe(true)
    const seed=editor.selectedId!
    expect(editor.project.scene.entities[seed]).toMatchObject({type:'segment',style:{widthProfile:{startWidth:0,endWidth:3}}})
    const joined=editor.joinPolyline(seed)!
    expect(joined).toBeTruthy()
    const item=editor.project.scene.entities[joined]
    if(item.type!=='polyline')throw new Error('Falta la polilínea unida')
    expect(item.polyline.closed).toBe(true)
    expect(item.polyline.edges[1].bulge).toBeCloseTo(.4)
    expect(item.polyline.edges.map(edge=>edge.endWidth)).toEqual([3,2,0])
    editor.undo()
    expect(editor.project.scene.entities[seed]).toBeDefined()
  })

  it('guarda y reproduce un polígono tras editar un vértice',()=>{
    const editor=useEditorStore()
    const id=editor.addPolygon({kind:'free',vertices:[[0,0],[10,0],[0,8]]})!
    const polygon={kind:'free' as const,vertices:[[0,0],[20,0],[0,8]] as [number,number][]}
    expect(editor.editGeometry(id,{type:'polygon',role:'result',polygon})).toBe(true)
    const exercise=recordExercise(editor.project,{},'Polígono','Traza el contorno.',{})
    expect(getExerciseSolutionState(exercise,1).scene.entities[id]).toMatchObject({polygon})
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
