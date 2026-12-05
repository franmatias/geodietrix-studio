import { describe, expect, it } from 'vitest'
import { solidExercises } from '../content/solid-exercises'
import { block, initialSolidOrbit, isoPoint, isometricDrawing, orthoCell, orthographicDrawing, orthoPoint, sameSolid, solidSurface, validCell } from './solid'

describe('proyecciones y cortes de piezas', () => {
  it('cambia las caras visibles al girar y conserva las soluciones guiadas completas', () => {
    const surface = solidSurface([[0, 0, 0]], null)
    const initial = isometricDrawing(surface)
    const rotated = isometricDrawing(surface, undefined, { ...initialSolidOrbit, azimuth: initialSolidOrbit.azimuth + Math.PI })
    expect(initial.filter(face => face.axis !== 2).every(face => face.dir === 1)).toBe(true)
    expect(rotated.filter(face => face.axis !== 2).every(face => face.dir === -1)).toBe(true)
    const guided = solidExercises.filter(task => task.guide)
    expect(guided.filter(task => task.section)).toHaveLength(5)
    expect(guided.filter(task => !task.section)).toHaveLength(5)
    for (const task of guided) {
      expect(task.guide!.length).toBeGreaterThanOrEqual(11)
      const last = task.guide!.at(-1)!
      expect(sameSolid(last.cells, task.model)).toBe(true)
      expect(last.section).toEqual(task.section)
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
