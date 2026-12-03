import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { usePlayerStore } from './player'

describe('solution player store', () => {
  const stored = new Map<string, string>()

  beforeEach(() => {
    stored.clear()
    vi.stubGlobal('localStorage', {
      getItem: vi.fn((key: string) => stored.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => stored.set(key, value)),
    })
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the static exercise bank and advances without changing user work', () => {
    const player = usePlayerStore()
    expect(player.exercises.length).toBeGreaterThanOrEqual(2)
    expect(player.bankErrors).toEqual([])

    player.setCompletedSteps(1)

    expect(player.completedSteps).toBe(1)
    expect(stored.get('geodietrix-studio:player:step:v1:construcciones-triangulo-01')).toBe('1')
  })

  it('rejects step positions outside the selected solution', () => {
    const player = usePlayerStore()
    expect(() => player.setCompletedSteps(99)).toThrow(RangeError)
  })

  it('restores the selected exercise and its last completed step', () => {
    const player = usePlayerStore()
    player.setCompletedSteps(2)

    setActivePinia(createPinia())
    const restored = usePlayerStore()

    expect(restored.exerciseId).toBe('construcciones-triangulo-01')
    expect(restored.completedSteps).toBe(2)
  })
})
