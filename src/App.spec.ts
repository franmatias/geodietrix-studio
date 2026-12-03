// @vitest-environment jsdom
import { createPinia } from 'pinia'
import { createApp, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.vue'
import { routes } from './router'
import { i18n } from './i18n'
import { useEditorStore } from './stores/editor'
import { usePlayerStore } from './stores/player'
import { playbackDelta } from './domain/timeline'
import { circularArc } from './domain/geometry'

async function mountApp(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  const pinia = createPinia()
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp(App).use(router).use(pinia).use(i18n)
  app.mount(host)
  await nextTick()
  return { app, host, router, editor: useEditorStore(pinia), player: usePlayerStore(pinia) }
}

describe('portada, lienzo y autoría', () => {
  let running: Awaited<ReturnType<typeof mountApp>> | undefined
  const stored = new Map<string, string>()
  beforeEach(() => {
    stored.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    })
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: /reduced-motion|color-scheme/.test(query) }))
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  })
  afterEach(() => {
    running?.app.unmount()
    running?.host.remove()
    document.documentElement.removeAttribute('data-theme')
    vi.unstubAllGlobals()
  })

  it('muestra la demostración y el catálogo, y guarda el tema elegido', async () => {
    running = await mountApp('/')
    const { host, router } = running
    expect(host.querySelector('.hero-demo svg')).toBeTruthy()
    expect(host.querySelectorAll('.exercise-card').length).toBeGreaterThanOrEqual(5)
    expect(document.documentElement.dataset.theme).toBe('dark')
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.theme-options button')]
    buttons.find((button) => button.textContent?.includes('Claro'))?.click()
    await nextTick()
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(stored.get('geodietrix-studio:preference:theme')).toBe('"light"')
    await router.push('/ejercicios')
    await nextTick()
    expect(host.querySelector('.home-hero')).toBeNull()
    expect(host.querySelectorAll('.exercise-card').length).toBeGreaterThanOrEqual(5)
  })

  it('filtra el banco y conserva el patrón al ocultar auxiliares en la solución', async () => {
    running = await mountApp('/ejercicios')
    const { host, router } = running
    expect(host.querySelectorAll('.exercise-card')).toHaveLength(40)
    const [theme, difficulty] = host.querySelectorAll<HTMLSelectElement>('.gallery-filters select')
    theme.value = 'diedrico'
    theme.dispatchEvent(new Event('change'))
    difficulty.value = 'avanzado'
    difficulty.dispatchEvent(new Event('change'))
    await nextTick()
    const cards = [...host.querySelectorAll('.exercise-card h3')].map((card) => card.textContent)
    expect(cards).toHaveLength(5)
    expect(cards).toContain('Resolver la ambigüedad de dos pares de proyecciones')
    await router.push('/ejercicio/rombo-diagonal/paso/3')
    await nextTick()
    const auxiliaryLine = host.querySelector<SVGLineElement>('.solution-canvas .role-aux line')
    expect(auxiliaryLine?.style.strokeDasharray).not.toBe('')
    const result = [...host.querySelectorAll<HTMLButtonElement>('.solution-tools button')].find((button) => button.textContent === 'Resultado')
    result?.click()
    await nextTick()
    expect(host.querySelector('.solution-canvas .role-aux')).toBeNull()
    expect(host.querySelectorAll('.solution-canvas .role-result line')).toHaveLength(4)
  })

  it('edita un ejercicio local con Guardar y lo elimina solo tras confirmar', async () => {
    running = await mountApp('/editor')
    const { editor, host, router, player } = running
    const id = editor.addPoint([-12, 0])
    await nextTick()
    const manage = () => [...host.querySelectorAll<HTMLButtonElement>('.exercise-management button')]
    manage().find(({ textContent }) => textContent === 'Guardar')?.click()
    await nextTick()
    const form = host.querySelector<HTMLFormElement>('.record-exercise form')
    if (!form) throw new Error('Falta el formulario')
    const input = form.querySelector('input')!
    const statement = form.querySelector('textarea')!
    expect(host.querySelector<HTMLDetailsElement>('.record-exercise')?.open).toBe(true)
    input.value = 'Punto inicial'
    input.dispatchEvent(new Event('input'))
    statement.value = 'Dibuja el punto de partida.'
    statement.dispatchEvent(new Event('input'))
    form.requestSubmit()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toMatch(/^\/ejercicio\/local-/))
    const savedId = player.activeExercise!.id
    await router.push({ name: 'editor', params: { id: savedId } })
    await nextTick()
    expect(editor.project.scene.entities[id]).toMatchObject({ at: [-12, 0] })
    const title = host.querySelector<HTMLInputElement>('.record-exercise form input')!
    expect(title.value).toBe('Punto inicial')
    title.value = 'Punto revisado'
    title.dispatchEvent(new Event('input'))
    manage().find(({ textContent }) => textContent === 'Guardar')?.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/ejercicio/${savedId}`))
    expect(player.activeExercise?.meta.title.es).toBe('Punto revisado')
    expect(player.exercises.filter(({ id }) => id.startsWith('local-'))).toHaveLength(1)
    await router.push({ name: 'editor', params: { id: savedId } })
    await nextTick()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(true).mockReturnValueOnce(false).mockReturnValueOnce(true)
    try {
      manage().find(({ textContent }) => textContent === 'Nuevo')?.click()
      await vi.waitFor(() => expect(editor.project.operations).toEqual([]))
      expect(router.currentRoute.value.path).toBe('/editor')
      expect(player.exercises.some(({ id }) => id === savedId)).toBe(true)
      await router.push({ name: 'editor', params: { id: savedId } })
      await nextTick()
      manage().find(({ textContent }) => textContent === 'Eliminar')?.click()
      expect(player.exercises.some(({ id }) => id === savedId)).toBe(true)
      manage().find(({ textContent }) => textContent === 'Eliminar')?.click()
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/editor'))
      expect(player.exercises.some(({ id }) => id === savedId)).toBe(false)
      expect(player.exercises).toHaveLength(40)
    } finally { confirm.mockRestore() }
  })

  it('sincroniza la selección del visor con las proyecciones y cambia de modelo al crear un punto', async () => {
    running = await mountApp('/ejercicio/diedrico-cuadrantes-01/paso/4')
    const { host, editor } = running
    const showViewer = [...host.querySelectorAll<HTMLButtonElement>('button')].find(({ textContent }) => textContent === 'Visor 3D')
    showViewer?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.spatial-point')).toHaveLength(4))
    host.querySelector<HTMLButtonElement>('.spatial-points button')?.click()
    await nextTick()
    expect(host.querySelector('.solution-canvas .projection-active')?.getAttribute('data-projection-id')).toBe('a')
    const projection = host.querySelector('.solution-canvas [data-projection-id="b"] .projection-plan')
    projection?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
    await nextTick()
    expect(host.querySelector('.spatial-point.is-selected text')?.textContent).toBe('B')
    const id = editor.addDihedralPoint([18, -24, 35])
    editor.setSelection(id)
    await nextTick()
    expect(host.querySelectorAll('.spatial-point')).toHaveLength(1)
    expect(host.querySelector('.spatial-coords')?.textContent).toContain('(18, -24, 35)')
    expect(host.querySelector('.drawing-canvas .projection-active')?.getAttribute('data-projection-id')).toBe(id)
  })

  it('abre el ejercicio de verdadera distancia con el visor activo y oculta H en Resultado', async () => {
    running = await mountApp('/ejercicio/diedrico-verdadera-magnitud-entre-puntos/paso/2')
    const { host } = running
    await vi.waitFor(() => expect(host.querySelectorAll('.spatial-point')).toHaveLength(3))
    const cameras = [...host.querySelectorAll<HTMLButtonElement>('.dihedral-viewer-controls button')]
    cameras.find(({ textContent }) => textContent === 'Planta')?.click()
    await nextTick()
    const positions = new Map([...host.querySelectorAll('.spatial-point')].map((marker) => {
      const circle = marker.querySelector('circle')
      return [marker.querySelector('text')?.textContent, [Number(circle?.getAttribute('cx')), Number(circle?.getAttribute('cy'))]]
    }))
    const b = positions.get('B')!
    const h = positions.get('H')!
    expect(b[0]).toBeCloseTo(h[0])
    expect(b[1]).toBeCloseTo(h[1])
    const result = [...host.querySelectorAll<HTMLButtonElement>('.solution-tools button')].find(({ textContent }) => textContent === 'Resultado')
    result?.click()
    await nextTick()
    expect(host.querySelectorAll('.spatial-point')).toHaveLength(2)
    expect(host.querySelector('.solution-canvas [data-projection-id="h"]')).toBeNull()
  })

  it('centra los trazos fuera de vista y conserva el zoom tanto al dibujar como al reproducir', async () => {
    running = await mountApp('/editor')
    const { host, editor, router } = running
    editor.addPoint([300, -70])
    await nextTick()
    const worldBox = (selector: string) => host.querySelector(selector)?.getAttribute('viewBox')?.split(' ').map(Number) ?? []
    const before = worldBox('.drawing-canvas')
    host.querySelector<HTMLButtonElement>('[aria-label="Centrar vista del dibujo"]')?.click()
    await nextTick()
    const [x, y, width, height] = worldBox('.drawing-canvas')
    expect(x + width / 2).toBeCloseTo(300)
    expect(y + height / 2).toBeCloseTo(70)
    expect(width).toBeCloseTo(before[2])
    await router.push('/ejercicio/diedrico-cuadrantes-01/paso/4')
    await nextTick()
    host.querySelector<HTMLButtonElement>('[aria-label="Solo solución"]')?.click()
    host.querySelector<HTMLButtonElement>('[aria-label="Aumentar zoom de la solución"]')?.click()
    await nextTick()
    const beforeSolution = worldBox('.solution-canvas')
    host.querySelector<HTMLButtonElement>('[aria-label="Centrar vista de la solución"]')?.click()
    await nextTick()
    const centered = worldBox('.solution-canvas')
    expect(centered[0] + centered[2] / 2).toBeCloseTo(0)
    expect(centered[2]).toBeCloseTo(beforeSolution[2])
  })

  it('graba varias operaciones en un paso, abre el resultado y permite controlar cada lienzo', async () => {
    running = await mountApp('/editor')
    const { editor, player, host, router } = running
    const center = editor.addPoint([0, 0])
    const start = editor.addPoint([25, 0])
    const end = editor.addPoint([0, 25])
    const arc = editor.addArc(center, start, end, true)
    expect(arc).toBeTruthy()
    await nextTick()
    const form = host.querySelector<HTMLFormElement>('.record-exercise form')
    if (!form) throw new Error('Falta el formulario de grabación')
    function enter(target: HTMLInputElement | HTMLTextAreaElement | null, value: string) {
      if (!target) throw new Error('Falta el campo')
      target.value = value
      target.dispatchEvent(new Event('input', { bubbles: true }))
    }
    enter(form.querySelector('input'), 'Un arco de prueba')
    enter(form.querySelector('textarea'), 'Dibuja un cuarto de circunferencia.')
    form.querySelector<HTMLLIElement>('.record-steps li:last-child')?.querySelector<HTMLInputElement>('input[type=checkbox]')?.click()
    enter(form.querySelector('.record-steps li:last-child input[type=number]'), '2400')
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(router.currentRoute.value.path).toMatch(/^\/ejercicio\/local-/))
    const saved = player.activeSolution
    expect(saved?.steps).toHaveLength(3)
    expect(saved?.steps[2].operations[1]).toMatchObject({ type: 'arc', animation: { durationMs: 2400 } })
    expect(editor.project.operations).toEqual([])
    expect(stored.get('geodietrix-studio:exercises:local:v1')).toContain('Un arco de prueba')
    host.querySelector<HTMLButtonElement>('[aria-label="Ir al final"]')?.click()
    await nextTick()
    expect(host.querySelector('.solution-geometry .role-result path')).toBeTruthy()
    const drawing = host.querySelector('.drawing-panel .paper-options')
    const solution = host.querySelector('.solution-panel .paper-options')
    const fullAxes = [...(solution?.querySelectorAll('button') ?? [])].find((button) => button.textContent === 'X e Y')
    fullAxes?.click()
    drawing?.querySelector<HTMLButtonElement>('.studio-button')?.click()
    await nextTick()
    expect(host.querySelectorAll('.solution-canvas .paper-axes line')).toHaveLength(2)
    expect(host.querySelectorAll('.drawing-canvas .paper-axes line')).toHaveLength(0)
    expect(host.querySelector('.drawing-canvas rect[fill^="url"]')).toBeTruthy()
    expect(host.querySelector('.solution-canvas rect[fill^="url"]')).toBeNull()
  })

  it('encadena lápiz y escuadra en un paso, y usa el compás para el arco siguiente', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    let callback: FrameRequestCallback | undefined
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    vi.stubGlobal('requestAnimationFrame', (tick: FrameRequestCallback) => { callback = tick; return 1 })
    vi.stubGlobal('cancelAnimationFrame', () => { callback = undefined })
    try {
      running = await mountApp('/ejercicio/construcciones-arco-01')
      const { host } = running
      async function frames(count: number) {
        for (let frame = 0; frame < count; frame++) {
          now += 80
          callback?.(now)
          await nextTick()
        }
      }
      host.querySelector<HTMLButtonElement>('.step-navigation li:nth-child(2) button')?.click()
      await frames(4)
      expect(host.querySelector('.drafting-instrument')).toBeTruthy()
      expect(host.querySelector('.solution-node text')?.textContent).toBe('O')
      await frames(15)
      expect(host.querySelector('.drafting-instrument [fill-rule=evenodd]')).toBeTruthy()
      await frames(13)
      expect(host.querySelector('.drafting-instrument')).toBeNull()
      host.querySelector<HTMLButtonElement>('.step-navigation li:nth-child(3) button')?.click()
      await frames(6)
      const activeArc = host.querySelector('path[pathLength="100"][stroke-dashoffset]')
      expect(Number(activeArc?.getAttribute('stroke-dashoffset'))).toBeGreaterThan(0)
      expect(host.querySelector('.drafting-instrument circle[r="5"]')).toBeTruthy()
      await frames(10)
      expect(host.querySelector('.drafting-instrument')).toBeNull()
      expect(host.querySelector('.solution-geometry .role-result path')?.hasAttribute('stroke-dashoffset')).toBe(false)
    } finally {
      vi.restoreAllMocks()
    }
  })
})

it('reparte el tiempo entre operaciones con distintas duraciones', () => {
  expect(playbackDelta(.9, 400, 3, [1000, 600, 2000])).toBeCloseTo(1.5)
  expect(playbackDelta(0, 3000, 2, [1000, 600, 2000])).toBe(2)
})

it('calcula el giro y conserva el radio hasta la dirección elegida', () => {
  const ccw = circularArc([0, 0], [20, 0], [0, 5], true)
  const cw = circularArc([0, 0], [20, 0], [0, 5], false)
  expect(ccw?.sweep).toBeCloseTo(Math.PI / 2)
  expect(cw?.sweep).toBeCloseTo(-3 * Math.PI / 2)
  expect(ccw?.radius).toBe(20)
})
