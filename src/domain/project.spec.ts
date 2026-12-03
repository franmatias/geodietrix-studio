import { describe, expect, it } from 'vitest'
import {
  createLineEntity,
  createPointEntity,
  createRayEntity,
  createSegmentEntity,
  ProjectSchema,
} from './project'

describe('drawing project domain', () => {
  it('creates point entities in millimetre coordinates', () => {
    expect(createPointEntity('point-a', 'A', [-25, 10])).toEqual({
      type: 'point',
      role: 'data',
      label: 'A',
      at: [-25, 10],
    })
  })

  it('creates a segment that references its endpoint entities', () => {
    expect(createSegmentEntity('point-a', 'point-b')).toEqual({
      type: 'segment',
      role: 'data',
      from: 'point-a',
      to: 'point-b',
    })
  })

  it('creates lines and rays with ordered defining points', () => {
    expect(createLineEntity('point-a', 'point-b', 'result')).toEqual({
      type: 'line',
      role: 'result',
      from: 'point-a',
      to: 'point-b',
    })
    expect(createRayEntity('point-a', 'point-b', 'result')).toEqual({
      type: 'ray',
      role: 'result',
      from: 'point-a',
      to: 'point-b',
    })
  })

  it('distinguishes learner results from exercise data', () => {
    expect(createPointEntity('point-c', 'C', [0, 20], 'result').role).toBe('result')
    expect(createSegmentEntity('point-a', 'point-b', 'result').role).toBe('result')
  })

  it('rejects project files with an unsupported schema version', () => {
    const result = ProjectSchema.safeParse({
      schemaVersion: 2,
      id: 'practice',
      title: 'Practice',
      canvas: { base: 'cartesian' },
      scene: { entities: {} },
      operations: [],
      updatedAt: new Date().toISOString(),
    })

    expect(result.success).toBe(false)
  })

  it('preserves unknown fields for forward-compatible project data', () => {
    const result = ProjectSchema.safeParse({
      schemaVersion: 1,
      id: 'practice',
      title: 'Practice',
      canvas: { base: 'cartesian', grid: { step: 10 } },
      scene: { entities: {}, extensions: { custom: true } },
      operations: [],
      updatedAt: new Date().toISOString(),
      futureField: 'kept',
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.canvas).toHaveProperty('grid')
      expect(result.data.scene).toHaveProperty('extensions')
      expect(result.data).toHaveProperty('futureField', 'kept')
    }
  })
})
