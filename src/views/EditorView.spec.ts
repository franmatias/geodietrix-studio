// @vitest-environment jsdom
import { createPinia } from 'pinia'
import { createApp, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '../i18n'
import { useEditorStore } from '../stores/editor'
import EditorView from './EditorView.vue'

async function openExercise(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/ejercicio/:id/paso/:step', component: EditorView }],
  })
  await router.push(path)
  await router.isReady()
  const pinia = createPinia()
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp(EditorView).use(pinia).use(router).use(i18n)
  app.mount(host)
  await nextTick()
  return { host, app, editor: useEditorStore(pinia) }
}

describe('flujo del estudio', () => {
  let running: Awaited<ReturnType<typeof openExercise>> | undefined

  beforeEach(() => {
    const stored = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    })
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    })
  })
  afterEach(() => {
    running?.app.unmount()
    running?.host.remove()
    running = undefined
    vi.unstubAllGlobals()
  })

  it('abre un paso enlazado, sincroniza el zoom y oculta la solución al practicar', async () => {
    running = await openExercise('/ejercicio/construcciones-mediatriz-01/paso/2')
    const { host, editor } = running
    expect(editor.project.exerciseId).toBe('construcciones-mediatriz-01')
    expect(host.querySelectorAll('.solution-geometry .role-aux')).toHaveLength(2)
    const drawing = host.querySelector('.drawing-canvas')
    const initial = drawing?.getAttribute('viewBox')
    host.querySelector<HTMLButtonElement>('[aria-label="Aumentar zoom de la solución"]')?.click()
    await nextTick()
    expect(drawing?.getAttribute('viewBox')).not.toBe(initial)
    const practice = [...host.querySelectorAll('label')].find((label) => label.textContent?.includes('Inténtalo tú'))
    practice?.querySelector('input')?.click()
    await nextTick()
    expect(host.querySelector('.solution-canvas')).toBeNull()
    expect(host.querySelector('.practice-panel')?.textContent).toContain('Revelar primer paso')
    expect(editor.project.operations).toEqual([])
  })

  it('crea y modifica un punto diédrico con entrada exacta sin alterar la lección', async () => {
    running = await openExercise('/ejercicio/diedrico-cuadrantes-01/paso/4')
    const { host, editor } = running
    expect(host.querySelectorAll('.solution-canvas .projection-elevation')).toHaveLength(4)
    host.querySelector<HTMLButtonElement>('[aria-label="Punto diédrico"]')?.click()
    await nextTick()
    const form = host.querySelector('form.coordinate-form')
    if (!form) throw new Error('Falta el formulario de coordenadas')
    form.querySelectorAll('input').forEach((input, index) => {
      input.value = String([12, -18, 30][index])
      input.dispatchEvent(new Event('input'))
    })
    form.dispatchEvent(new Event('submit', { cancelable: true }))
    await nextTick()
    expect(host.querySelectorAll('.drawing-canvas .projection-elevation')).toHaveLength(1)
    expect(Object.values(editor.project.scene.entities)[0]).toMatchObject({ coords: [12, -18, 30] })
    const elevation = form.querySelectorAll('input')[2]
    elevation.value = '51'
    elevation.dispatchEvent(new Event('input'))
    form.dispatchEvent(new Event('submit', { cancelable: true }))
    await nextTick()
    expect(Object.values(editor.project.scene.entities)[0]).toMatchObject({ coords: [12, -18, 51] })
    expect(host.querySelectorAll('.solution-canvas .projection-elevation')).toHaveLength(4)
  })
})
