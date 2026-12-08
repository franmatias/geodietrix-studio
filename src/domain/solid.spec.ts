import { samePlacements, type Placement } from './piece-workbench'
import { describe, expect, it } from 'vitest'
import { solidExercises } from '../content/solid-exercises'
import { advancedIsometricExercises } from '../content/advanced-isometric-exercises'
import { advancedIsometricModels } from '../content/advanced-isometric-models'
import { isometricPreviewModels } from '../content/isometric-preview-models'
import { ExerciseSchema, getExerciseSolutionState } from './exercise'
import { axisIndices, block, cellKey, displaced, initialSolidOrbit, isoPoint, isometricDrawing, orthoCell, orthographicDrawing, orthoPoint, sameSolid, solidSurface, validCell } from './solid'

describe('proyecciones y cortes de piezas', () => {
  it('comprueba la forma y la orientación sin penalizar el color ni los giros equivalentes',()=>{
    const post:Placement={kind:'cylinder',axis:2,turn:0,cell:[1,1,1],color:'#223344'}
    expect(samePlacements([post],[{...post,color:'#ffffff',turn:1}])).toBe(true)
    expect(samePlacements([post],[{...post,axis:1}])).toBe(false)
    const wedge:Placement={...post,kind:'wedge'}
    expect(samePlacements([wedge],[{...wedge,turn:2}])).toBe(false)
    const cone:Placement={...post,kind:'cone'}
    expect(samePlacements([cone],[{...cone,inverted:true}])).toBe(false)
  })
  it('ofrece una vista 3D para todos los ejercicios isométricos del banco', () => {
    const original = import.meta.glob('../content/exercises/isometrica-*.json', { eager: true, import: 'default' })
    const exercises = [...Object.values(original), ...advancedIsometricExercises].map(raw => ExerciseSchema.parse(raw))
    expect(exercises).toHaveLength(28)
    for (const { id } of exercises) {
      const model = isometricPreviewModels.get(id)
      expect(model?.length, id).toBeGreaterThan(0)
      expect(model?.every(validCell), id).toBe(true)
    }
  })
  it('cambia las caras visibles al girar y conserva las soluciones guiadas completas', () => {
    const surface = solidSurface([[0, 0, 0]], null)
    const initial = isometricDrawing(surface)
    const rotated = isometricDrawing(surface, undefined, { ...initialSolidOrbit, azimuth: initialSolidOrbit.azimuth + Math.PI })
    expect(initial.filter(face => face.axis !== 2).every(face => face.dir === 1)).toBe(true)
    expect(rotated.filter(face => face.axis !== 2).every(face => face.dir === -1)).toBe(true)
    const guided = solidExercises.filter(task => task.guide)
    expect(guided).toHaveLength(solidExercises.length)
    for (const task of guided) {
      expect(task.guide!.length).toBeGreaterThan(1)
      if(task.level==='Avanzado' && !task.shapes)expect(task.guide!.length).toBeGreaterThanOrEqual(11)
      expect(task.guide!.at(-1)?.shapes??[]).toEqual(task.shapes??[])
      const last = task.guide!.at(-1)!
      expect(sameSolid(last.cells, task.model)).toBe(true)
      expect(last.section).toEqual(task.section)
    }
  })
  it('sincroniza 20 piezas avanzadas y distintas con sus vistas y construcciones a escala', () => {
    expect(advancedIsometricExercises).toHaveLength(20)
    const signatures = new Set(solidExercises.slice(0, -20).map(task => task.model.map(cellKey).sort().join('|')))
    for (const [index, raw] of advancedIsometricExercises.entries()) {
      const { id, model, scale } = advancedIsometricModels[index]
      const exercise = ExerciseSchema.parse(raw)
      const studio = solidExercises.find(task => task.id === id)!
      const signature = model.map(cellKey).sort().join('|')
      expect(signatures.has(signature), id).toBe(false)
      signatures.add(signature)
      const remaining = new Set(model.map(cellKey))
      const pending = [model[0]]
      while (pending.length) {
        const cell = pending.pop()!
        if (!remaining.delete(cellKey(cell))) continue
        for (const axis of axisIndices) for (const direction of [-1, 1]) pending.push(displaced(cell, axis, direction))
      }
      expect(remaining.size, id).toBe(0)
      expect(exercise.id).toBe(id)
      expect(exercise.meta.difficulty).toBe('avanzado')
      expect(studio.level).toBe('Avanzado')
      expect(sameSolid(studio.model, model)).toBe(true)
      expect(exercise.statement.views?.map(({ kind }) => kind)).toEqual(['front', 'top', 'left'])
      expect(exercise.statement.views?.some(view => view.edges.some(edge => edge.hidden)), id).toBe(true)
      const steps = exercise.solutions[0].steps
      expect(steps.length, id).toBeGreaterThan(10)
      const { scene } = getExerciseSolutionState(exercise, steps.length)
      const drawn = new Set<string>()
      for (const edge of Object.values(scene.entities)) {
        if (edge.type !== 'segment' || edge.role !== 'result') continue
        const from = scene.entities[edge.from]
        const to = scene.entities[edge.to]
        if (from.type !== 'point' || to.type !== 'point') throw new Error(`Arista inválida de ${id}`)
        const key = [from.at.join(), to.at.join()].sort().join('|')
        expect(drawn.has(key), id).toBe(false)
        drawn.add(key)
        expect(Math.hypot(to.at[0] - from.at[0], to.at[1] - from.at[1])).toBeCloseTo(10 * scale[0] / scale[1])
      }
      expect(drawn.size, id).toBeGreaterThan(20)
    }
  })
  it('proyecta los tres ejes con la misma escala y conserva el sistema europeo', () => {
    const [ox, oy] = isoPoint([0, 0, 0])
    for (const point of [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const) {
      const [x, y] = isoPoint([...point])
      expect(Math.hypot(x - ox, y - oy)).toBeCloseTo(1)
    }
    expect(orthoCell('front', 2, 4, 3)).toEqual([2, 3, 4])
    expect(orthoCell('top', 2, 3, 4)).toEqual([2, 3, 4])
    expect(orthoCell('left', 3, 4, 2)).toEqual([2, 3, 4])
    expect(orthoPoint('top', [2, 3, 4])).toEqual([2, 3])
  })

  it('omite las juntas interiores y distingue una arista tapada', () => {
    const surface = solidSurface(block(2, 1, 1), null)
    expect(surface.faces).toHaveLength(10)
    expect(surface.edges.size).toBe(16)
    const tunnel = solidExercises.find(({ id }) => id === 'corte-vertical')!
    const view = orthographicDrawing(solidSurface(tunnel.model, null), 'front')
    expect(view.lines.some(({ hidden }) => hidden)).toBe(true)
    expect(view.lines.some(({ hidden }) => !hidden)).toBe(true)
  })

  it('raya material seccionado, conserva huecos y presenta todos los cortes en isométrica', () => {
    for (const task of solidExercises) {
      expect(task.model.every(validCell)).toBe(true)
      expect(sameSolid(task.model, task.model.slice().reverse())).toBe(true)
      if (!task.section) continue
      const surface = solidSurface(task.model, task.section)
      const flip = task.section.keep === 'high' ? task.section.axis : undefined
      expect(isometricDrawing(surface, flip).some(({ cap }) => cap)).toBe(true)
      const orthogonalView = (['left', 'front', 'top'] as const)[task.section.axis]
      expect(orthographicDrawing(surface, orthogonalView).faces.some(({ cap }) => cap)).toBe(true)
      expect(surface.faces.filter(({ cap }) => cap).length).toBeLessThan(36)
    }
  })
})
