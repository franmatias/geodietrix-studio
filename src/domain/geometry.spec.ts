import { describe, expect, it } from 'vitest'
import { clipStraightEntity, midpoint } from './geometry'

const bounds = { minX: -10, maxX: 10, minY: -10, maxY: 10 }

describe('straight construction clipping', () => {
  it('clips an infinite line to the visible bounds', () => {
    expect(clipStraightEntity([0, 0], [1, 1], bounds, 'line')).toEqual([
      [-10, -10],
      [10, 10],
    ])
  })

  describe('midpoint construction', () => {
    it('returns the coordinate halfway between two points', () => {
      expect(midpoint([-20, 10], [40, 30])).toEqual([10, 20])
    })
  })

  it('clips a ray from its origin in the direction of its second point', () => {
    expect(clipStraightEntity([0, 0], [1, 1], bounds, 'ray')).toEqual([
      [0, 0],
      [10, 10],
    ])
  })

  it('keeps only the visible portion when a ray starts outside the bounds', () => {
    expect(clipStraightEntity([-20, 0], [-10, 0], bounds, 'ray')).toEqual([
      [-10, 0],
      [10, 0],
    ])
  })

  it('returns no visible line when a parallel line lies outside the bounds', () => {
    expect(clipStraightEntity([0, 11], [1, 11], bounds, 'line')).toBeNull()
  })

  it('rejects a zero-length direction', () => {
    expect(clipStraightEntity([2, 2], [2, 2], bounds, 'ray')).toBeNull()
  })
})
