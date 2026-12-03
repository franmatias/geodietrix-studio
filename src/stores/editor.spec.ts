import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useEditorStore } from './editor'

describe('editor store', () => {
  const storage = {
    getItem: vi.fn(() => null),
    setItem: vi.fn(),
  }

  beforeEach(() => {
    let id = 0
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
})
