import { describe, expect, it } from 'vitest'
import { smartAlignment, trackObjectSnaps } from './smart-guides'

describe('guías inteligentes', () => {
  const shape = (id: string, minX: number, maxX: number, minY = -5, maxY = 5) =>
    ({ id, bounds: { minX, maxX, minY, maxY } })

  it('imanta centros y bordes por separado', () => {
    const neighbor = shape('a', 20, 40)
    expect(smartAlignment([neighbor], [29, 20], 2)).toMatchObject({
      at: [30,20], guides: [{ kind: 'alignment', mm: 20 }],
    })
    expect(smartAlignment([neighbor], [41, 20], 2)).toMatchObject({
      at: [40,20], guides: [{ kind: 'alignment' }],
    })
  })

  it('iguala los huecos entre los bordes de tres figuras de distinto ancho', () => {
    const result = smartAlignment([shape('a',0,10), shape('b',18,24), shape('c',34,48)],
      [21,0], 2, { id: 'b', start: [21,0] })
    expect(result.at).toEqual([22,0])
    expect(result.guides.filter(guide => guide.kind === 'spacing')).toMatchObject([
      { kind: 'spacing', mm: 9 }, { kind: 'spacing', mm: 9 },
    ])
  })

  it('repite una separación a ambos extremos de una fila e ignora puntos sueltos', () => {
    const shapes = [shape('a',0,10), shape('b',18,24), shape('point',30,30), shape('móvil',100,110)]
    const moving = { id: 'móvil', start: [105,0] as const }
    const extendRight = smartAlignment(shapes,[36,0],2,moving)
    const extendLeft = smartAlignment(shapes,[-12,0],2,moving)
    expect(extendRight.at).toEqual([37,0])
    expect(extendLeft.at).toEqual([-13,0])
    for (const result of [extendRight,extendLeft]) {
      expect(result.guides.filter(guide => guide.kind === 'spacing').map(guide => guide.mm)).toEqual([8,8])
    }
    const blocked = smartAlignment([...shapes, shape('obstáculo',39,48)],[36,0],2,moving)
    expect(blocked.guides.some(guide => guide.kind === 'spacing')).toBe(false)
  })

  it('proyecta guías polares y combina dos referencias ortogonales', () => {
    const orthogonal = trackObjectSnaps([[0,0],[20,20]], [21,1], 2, 'orthogonal')
    expect(orthogonal.at).toEqual([20,0])
    expect(orthogonal.guides).toHaveLength(2)
    const polar = trackObjectSnaps([[0,0]], [10,5.5], 1, 'polar')
    expect(polar.guides).toMatchObject([{ kind: 'tracking', angle: 30 }])
    expect(polar.at[1]/polar.at[0]).toBeCloseTo(Math.tan(Math.PI/6))
  })
})
