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

  it('restores favorites and visit order without duplicating recent entries', () => {
    const player = usePlayerStore()
    const first = 'construcciones-mediatriz-01'
    const second = 'construcciones-triangulo-01'
    player.markOpened(first)
    player.markOpened(second)
    player.markOpened(first)
    player.toggleFavorite(second)

    setActivePinia(createPinia())
    const restored = usePlayerStore()
    expect(restored.recent).toEqual([first, second])
    expect(restored.favorites).toEqual([second])
    restored.toggleFavorite(second)
    expect(restored.favorites).toEqual([])
  })

  it('imports under a new ID and preserves authors, license and searchable solution text', () => {
    const player = usePlayerStore()
    const source = player.exercises.find(exercise => exercise.id === 'construcciones-mediatriz-01')!
    const count = player.exercises.length
    const imported = player.importExercise(source)
    const copy = player.importExercise(source, true)
    expect(new Set([source.id, imported, copy]).size).toBe(3)
    expect(player.exercises.find(exercise => exercise.id === imported)).toEqual({ ...source, id: imported })
    expect(player.exercises.find(exercise => exercise.id === copy)?.meta).toMatchObject({
      authors: source.meta.authors, license: source.meta.license, title: { es: expect.stringContaining('(copia)') },
    })
    expect(player.searchIndex.get(copy)).toContain('place the compass on a')
    expect(() => player.importExercise({ schemaVersion: 1 })).toThrow()
    expect(player.exercises).toHaveLength(count + 2)

    setActivePinia(createPinia())
    expect(usePlayerStore().exercises.find(exercise => exercise.id === imported)).toBeDefined()
  })
})
