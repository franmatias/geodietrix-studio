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

  it('abre el buscador global con el botón y Ctrl+K y navega al ejercicio filtrado', async () => {
    running = await mountApp('/')
    const { host, router } = running
    const trigger = host.querySelector<HTMLButtonElement>('.exercise-search-trigger')!
    const dialog = host.querySelector<HTMLDialogElement>('.exercise-search-dialog')!
    const input = dialog.querySelector('input')!
    dialog.showModal = () => { dialog.open = true }
    dialog.close = () => { dialog.open = false }
    trigger.click()
    expect(dialog.open).toBe(true)
    dialog.querySelector('button')!.click()
    expect(dialog.open).toBe(false)
    const shortcut = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, cancelable: true })
    window.dispatchEvent(shortcut)
    expect(shortcut.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(input)
    input.value = 'corte transversal rebaje'
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(dialog.querySelectorAll('li')).toHaveLength(1)
    expect(dialog.querySelector('[role="status"]')?.textContent).toBe('1 ejercicio encontrado')
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/piezas/corte-perfil'))
    expect(dialog.open).toBe(false)
  }, 10000)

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

  it('abre Ayuda desde el menú y recorre lecciones con dibujos y ejercicios reproducibles', async () => {
    running = await mountApp('/')
    const { host, router } = running
    const help = [...host.querySelectorAll<HTMLAnchorElement>('.site-header nav a')].find(link => link.textContent === 'Ayuda')!
    help.click()
    await vi.waitFor(() => expect(host.querySelector('.help-lesson h2')?.textContent).toBe('Regla y escalímetro'))
    const next = [...host.querySelectorAll<HTMLButtonElement>('.help-controls button')].find(button => button.textContent === 'Siguiente')!
    next.click()
    await nextTick()
    expect(host.querySelectorAll('.help-drawing path').length).toBeGreaterThan(30)
    expect(host.querySelector('[aria-current="step"]')?.textContent).toContain('Alinea el cero')
    await router.push('/ayuda/normalizacion-placa-taladros')
    await nextTick()
    expect(host.querySelector('.help-stage .solution-canvas')).toBeTruthy()
    expect(host.querySelectorAll('.help-steps li')).toHaveLength(5)
    expect(host.querySelector('.help-lesson footer a')?.getAttribute('href')).toBe('/ejercicio/normalizacion-placa-taladros')
    await router.push('/ejercicio/simbolo-euro-compas')
    await nextTick()
    const sheet = host.querySelector('.symbol-technical-sheet svg')!
    expect(sheet.getAttribute('width')).toBe('210mm')
    expect(host.querySelector('.symbol-technical-sheet')?.textContent).toContain('Descargar lámina A4')
    const exported = new DOMParser().parseFromString(new XMLSerializer().serializeToString(sheet), 'image/svg+xml')
    expect(exported.documentElement.namespaceURI).toBe('http://www.w3.org/2000/svg')
    expect(exported.querySelector('parsererror')).toBeNull()
  })

  it('filtra el banco y conserva el patrón al ocultar auxiliares en la solución', async () => {
    running = await mountApp('/ejercicios')
    const { host, router } = running
    expect(host.querySelectorAll('.exercise-card')).toHaveLength(378)
    const [theme, difficulty] = host.querySelectorAll<HTMLSelectElement>('.gallery-filters select')
    theme.value = 'geometria-plana'
    theme.dispatchEvent(new Event('change'))
    await nextTick()
    expect(host.querySelectorAll('.exercise-card')).toHaveLength(100)
    expect(host.querySelector('.gallery-result-count')?.textContent).toBe('100 ejercicios encontrados')
    const query = host.querySelector<HTMLInputElement>('.gallery-search input')!
    query.value = 'sin coincidencia xe918'
    query.dispatchEvent(new Event('input'))
    await nextTick()
    expect(host.querySelector('.gallery-result-count')?.textContent).toBe('0 ejercicios encontrados')
    query.value = ''
    query.dispatchEvent(new Event('input'))
    theme.value = 'poligonos'
    theme.dispatchEvent(new Event('change'))
    await nextTick()
    expect(host.textContent).toContain('Triángulo rectángulo a partir de una altura y su proyección')
    expect(host.textContent).toContain('Pentadecágono inscrito como diferencia de dos giros')
    theme.value = 'ajedrez'
    theme.dispatchEvent(new Event('change'))
    await nextTick()
    expect(host.querySelectorAll('.exercise-card')).toHaveLength(12)
    theme.value = 'simbolos'
    theme.dispatchEvent(new Event('change'))
    await nextTick()
    expect([...host.querySelectorAll('.exercise-card h3')].map((card) => card.textContent)).toEqual(expect.arrayContaining([
      'Símbolo del euro (€) · lámina técnica PRO', 'Símbolo del dólar ($) · lámina técnica PRO',
    ]))
    for (const [category, count] of [['caballera', 5], ['normalizacion', 5], ['geometria-aplicada', 25]] as const) {
      theme.value = category
      theme.dispatchEvent(new Event('change'))
      await nextTick()
      expect(host.querySelectorAll('.exercise-card')).toHaveLength(count)
      expect(host.querySelector('.gallery-result-count')?.textContent).toBe(`${count} ejercicios encontrados`)
    }
    theme.value = 'diedrico'
    theme.dispatchEvent(new Event('change'))
    difficulty.value = 'avanzado'
    difficulty.dispatchEvent(new Event('change'))
    await nextTick()
    const cards = [...host.querySelectorAll('.exercise-card h3')].map((card) => card.textContent)
    expect(cards).toHaveLength(15)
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

  it('muestra la espiral áurea abierta en el último paso de la solución', async () => {
    running = await mountApp('/ejercicio/curvas-espiral-aurea-seis-cuadrantes/paso/11')
    const { host, router } = running
    const path = () => host.querySelector('.solution-canvas .role-result path')?.getAttribute('d')
    expect(path()).toBeUndefined()
    await router.push('/ejercicio/curvas-espiral-aurea-seis-cuadrantes/paso/12')
    await nextTick()
    expect(path()).toMatch(/^M4\.00000 0\.00000L/)
    expect(path()).not.toContain('Z')
  })

  it('incluye el enunciado y los datos de Selectividad dentro del ejercicio', async () => {
    running = await mountApp('/ejercicio/selectividad-tomo-1-001/paso/8')
    const statement = running.host.querySelector('.shared-statement')
    expect(statement?.textContent).toContain('razón 2')
    expect(statement?.querySelector('a')).toBeNull()
    expect(running.player.activeExercise?.scene.entities.c).toMatchObject({ type: 'circle', radius: 14 })
    expect(running.host.querySelector('.solution-canvas .role-result circle')).toBeTruthy()
  })

  it('abre desde la isométrica avanzada el estudio 3D de la misma pieza', async () => {
    const id = 'isometrica-cruce-conductos'
    running = await mountApp(`/ejercicio/${id}`)
    const { host, router } = running
    const views = host.querySelectorAll('.orthographic-statement svg')
    expect(views).toHaveLength(3)
    expect(host.querySelector('.ortho-hidden-edge')).toBeTruthy()
    const link = host.querySelector<HTMLAnchorElement>(`a[href="/piezas/${id}"]`)
    expect(link?.textContent).toContain('estudio 3D')
    link?.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/piezas/${id}`))
    expect(host.textContent).toContain('Bloque con conductos que se cruzan')
  })

  it('abre el visor inferior de una isométrica original y permite girar, desplazar y acercar', async () => {
    running = await mountApp('/ejercicio/isometrica-bancada-escalonada')
    const { host, router } = running
    const panel = host.querySelector<HTMLDetailsElement>('.isometric-exercise-preview')!
    expect(panel.open).toBe(false)
    expect(panel.querySelector('svg')).toBeNull()
    panel.open = true
    panel.dispatchEvent(new Event('toggle'))
    await nextTick()
    const svg = panel.querySelector<SVGSVGElement>('svg.iso-drawing')!
    const before = svg.querySelector('polygon.iso-axis-2')?.getAttribute('points')
    svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await nextTick()
    expect(svg.querySelector('polygon.iso-axis-2')?.getAttribute('points')).not.toBe(before)
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 500, 300))
    const frame = () => svg.getAttribute('viewBox')
    const zoomBefore = frame()
    panel.querySelector<HTMLButtonElement>('[aria-label="Acercar isométrica"]')!.click()
    await nextTick()
    expect(frame()).not.toBe(zoomBefore)
    const panBefore = frame()
    const hand = [...panel.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Mano')!
    hand.click()
    svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    await nextTick()
    expect(frame()).not.toBe(panBefore)
    await router.push('/ejercicio/isometrica-cruce-conductos')
    await nextTick()
    expect(host.querySelector<HTMLDetailsElement>('.isometric-exercise-preview')?.open).toBe(false)
  })

  it('muestra la lámina A3 del alfil con las vistas y la sección oblicua', async () => {
    running = await mountApp('/ejercicio/ajedrez-tecnico-alfil')
    const { host } = running
    const [data, answer] = host.querySelectorAll<HTMLDetailsElement>('.chess-technical-sheet details')
    expect(data.textContent).toContain('Centros y puntos de contacto calculados')
    expect(answer.open).toBe(false)
    answer.open = true
    answer.dispatchEvent(new Event('toggle'))
    await nextTick()
    const sheet = answer.querySelector<SVGSVGElement>('svg')!
    expect(sheet.getAttribute('width')).toBe('297mm')
    expect(sheet.getAttribute('height')).toBe('420mm')
    expect(sheet.textContent).toContain('PERFIL IZQUIERDO')
    expect(sheet.textContent).toContain('SECCIÓN B–B · VERDADERA MAGNITUD')
    expect(sheet.textContent).toContain('CORTE PARCIAL · ALOJAMIENTO INFERIOR')
    expect(sheet.textContent).toContain('Escala 2:1')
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
      expect(player.exercises).toHaveLength(378)
    } finally { confirm.mockRestore() }
  })

  it('muestra el favorito y el ejercicio reciente y abre una copia editable con sus vistas acotadas', async () => {
    const id = 'isometrica-bancada-escalonada'
    running = await mountApp(`/ejercicio/${id}`)
    const { host, router, player } = running
    const button = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('button')]
      .find(control => control.textContent?.trim() === label)!
    button('Añadir a favoritos').click()
    expect(player.favorites).toContain(id)
    await router.push('/ejercicios')
    await nextTick()
    for (const scope of ['Favoritos', 'Recientes']) {
      button(scope).click()
      await nextTick()
      const links = [...host.querySelectorAll('.exercise-card')].map(link => link.getAttribute('href'))
      expect(links).toEqual([expect.stringContaining(`/ejercicio/${id}`)])
    }

    await router.push(`/ejercicio/${id}`)
    await nextTick()
    button('Duplicar ejercicio').click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toMatch(/^\/editor\/local-/))
    expect(host.querySelectorAll('.orthographic-statement svg')).toHaveLength(3)
    expect(host.querySelector<HTMLInputElement>('.record-exercise input[required]')?.value).toContain('(copia)')
    expect(host.querySelector<HTMLFormElement>('.record-exercise form')?.checkValidity()).toBe(true)

    const source = player.exercises.find(exercise => exercise.id === id)!
    const copyId = router.currentRoute.value.params.id
    button('Guardar').click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/ejercicio/${copyId}`))
    const saved = player.exercises.find(exercise => exercise.id === copyId)!
    expect(saved.statement.views).toEqual(source.statement.views)
    expect(saved.solutions[0].steps.map(step => step.hints)).toEqual(source.solutions[0].steps.map(step => step.hints))
  })

  it('avanza por operaciones sin dar por completado un paso intermedio', async () => {
    running = await mountApp('/ejercicio/construcciones-mediatriz-01/paso/2')
    const { host, player } = running
    const progress = host.querySelector<HTMLInputElement>('.player-progress')!
    expect(progress.value).toBe('2')
    host.querySelector<HTMLButtonElement>('[aria-label="Operación siguiente"]')!.click()
    await nextTick()
    expect(progress.value).toBe('3')
    expect(player.completedSteps).toBe(2)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true }))
    await nextTick()
    expect(progress.value).toBe('2')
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

  it('representa un plano de ejercicio y sincroniza su selección con las trazas', async () => {
    running = await mountApp('/ejercicio/plano-oblicuo-trazas-lt/paso/2')
    const { host } = running
    await vi.waitFor(() => expect(host.querySelectorAll('.spatial-study-plane')).toHaveLength(1))
    const alpha = [...host.querySelectorAll<HTMLButtonElement>('.spatial-points button')].find((button) => button.textContent === 'α')
    alpha?.click()
    await nextTick()
    expect(host.querySelector('.spatial-study-plane.is-selected')).toBeTruthy()
    expect(host.querySelector('.solution-canvas [data-projection-id="alpha"]')?.classList.contains('projection-active')).toBe(true)
    expect(host.querySelectorAll('.dihedral-orbit .spatial-guides line')).toHaveLength(3)
  })

  it('representa una cónica en el ejercicio y permite dibujarla desde el editor', async () => {
    running = await mountApp('/ejercicio/hiperbola-focos-asintotas/paso/2')
    const { host, router, editor } = running
    const curve = host.querySelector('.solution-canvas .role-result path')?.getAttribute('d') ?? ''
    expect(curve.match(/M/g)).toHaveLength(2)
    await router.push('/editor')
    await nextTick()
    host.querySelector<HTMLButtonElement>('[aria-label="Cónica"]')?.click()
    await nextTick()
    const form = host.querySelector<HTMLFormElement>('[aria-label="Parámetros de la cónica"]')
    form?.requestSubmit()
    await nextTick()
    expect(editor.project.operations.at(-1)?.type).toBe('conic')
    expect(host.querySelector('.drawing-canvas .entity-conic')?.getAttribute('d')).toMatch(/Z$/)
  })

  it('permite manipular curvas y acotar los extremos desde las propiedades', async () => {
    running = await mountApp('/editor')
    const { host, editor } = running
    const tool = (label: string) => host.querySelector<HTMLButtonElement>(`.tool-rail [aria-label="${label}"]`)?.click()
    const canvas = host.querySelector<SVGSVGElement>('.drawing-canvas')!
    Object.defineProperty(canvas, 'setPointerCapture', { value: vi.fn() })
    const pointer = (kind: string, x: number, y: number, target: Element = canvas) => {
      const [left, top, width] = canvas.getAttribute('viewBox')!.split(' ').map(Number)
      const scale = width / 900
      target.dispatchEvent(new MouseEvent(kind, { bubbles: true, button: 0, clientX: (x - left) / scale, clientY: (-y - top) / scale }))
    }
    tool('Curva cerrada')
    pointer('pointerdown', -20, -10)
    pointer('pointerdown', 20, -10)
    pointer('pointerdown', 0, 25)
    await nextTick()
    const close = [...host.querySelectorAll<HTMLButtonElement>('button')].find((item) => item.textContent === 'Cerrar curva')
    close?.click()
    await nextTick()
    const path = canvas.querySelector<SVGPathElement>('.fillable-shape')!
    const curveId = path.getAttribute('data-path-id')!
    expect(path.getAttribute('d')).toMatch(/C.*Z$/)
    tool('Relleno')
    pointer('pointerdown', 0, 0)
    await nextTick()
    expect(editor.project.scene.entities[curveId].style?.fill).toBe(true)
    tool('Mover')
    pointer('pointerdown', 0, 0, path)
    pointer('pointermove', 8, 9)
    pointer('pointerup', 8, 9)
    expect(editor.project.scene.entities[curveId]).toMatchObject({ vertices: [[-12, -1], [28, -1], [8, 34]] })
    tool('Borrar')
    pointer('pointerdown', 8, 9, path)
    await nextTick()
    expect(editor.project.scene.entities[curveId]).toBeUndefined()
    const id = editor.addSegment(editor.addPoint([-12, 0]), editor.addPoint([12, 0]))
    await nextTick()
    tool('Seleccionar')
    pointer('pointerdown', 0, 0)
    await nextTick()
    const [initial, final, both] = host.querySelectorAll<HTMLSelectElement>('.segment-properties select')
    function choose(field: HTMLSelectElement, value: string) {
      field.value = value
      field.dispatchEvent(new Event('change'))
    }
    choose(initial, 'dimension')
    choose(final, 'open-arrow')
    await nextTick()
    expect(editor.project.scene.entities[id].marks).toEqual({ from: 'dimension', to: 'open-arrow' })
    expect(canvas.querySelector('.segment-dimensions text')?.textContent).toBe('24 mm')
    expect(canvas.querySelectorAll('[data-dimension-end]')).toHaveLength(2)
    choose(both, 'diamond')
    await nextTick()
    expect(editor.project.scene.entities[id].marks).toEqual({ from: 'diamond', to: 'diamond' })
    expect(canvas.querySelectorAll('[data-dimension-end] polygon')).toHaveLength(2)
  })

  it('termina segmentos relativos y confirma una cónica con clics en el lienzo', async () => {
    running = await mountApp('/editor')
    const { host, editor } = running
    const canvas = host.querySelector<SVGSVGElement>('.drawing-canvas')!
    const [left, top, width] = canvas.getAttribute('viewBox')!.split(' ').map(Number)
    const scale = width / 900
    const clickAt = (x: number, y: number) => canvas.dispatchEvent(new MouseEvent('pointerdown', {
      bubbles: true, button: 0, clientX: (x - left) / scale, clientY: (-y - top) / scale,
    }))
    const choose = (label: string) => host.querySelector<HTMLButtonElement>(`.tool-rail [aria-label="${label}"]`)?.click()
    editor.addSegment(editor.addPoint([-30, 0]), editor.addPoint([30, 0]))
    await nextTick()
    for (const [label, mode, start, end] of [
      ['Segmento paralelo', 'parallel-segment', [-20, 20], [20, 25]],
      ['Segmento perpendicular', 'perpendicular-segment', [40, 10], [50, 50]],
    ] as const) {
      choose(label)
      clickAt(0, 0)
      clickAt(start[0], start[1])
      clickAt(end[0], end[1])
      await nextTick()
      const operation = editor.project.operations.at(-1)!
      expect(operation.type).toBe(mode)
      expect(operation.params?.length).toBeCloseTo(40)
      expect(editor.tool).toBe('select')
    }
    choose('Cónica')
    clickAt(3, 10)
    await nextTick()
    expect(canvas.querySelector('.draft-vertex')).toBeTruthy()
    canvas.dispatchEvent(new MouseEvent('pointermove', {
      bubbles: true, clientX: (20 - left) / scale, clientY: (-20 - top) / scale,
    }))
    await nextTick()
    expect(canvas.querySelector('.arc-preview')).toBeTruthy()
    clickAt(20, 20)
    await nextTick()
    expect(editor.project.operations.at(-1)).toMatchObject({
      type: 'conic', params: { origin: [expect.closeTo(3), expect.closeTo(10)], a: expect.closeTo(Math.hypot(17, 10)) },
    })
    expect(canvas.querySelector('.entity-conic')?.getAttribute('d')).toMatch(/Z$/)
  })

  it('mide sin añadir operaciones, pliega el panel derecho y abre el lienzo en pantalla completa', async () => {
    running = await mountApp('/editor')
    const { host, editor } = running
    const canvas = host.querySelector<SVGSVGElement>('.drawing-canvas')!
    const [left, top, width] = canvas.getAttribute('viewBox')!.split(' ').map(Number)
    const scale = width / 900
    host.querySelector<HTMLButtonElement>('[aria-label="Regla para medir"]')?.click()
    for (const [x, y] of [[0, 0], [30, 40]]) {
      canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: (x - left) / scale, clientY: (-y - top) / scale }))
    }
    await nextTick()
    expect(host.querySelector('.measurement-info')?.textContent).toContain('50 mm')
    expect(editor.project.operations).toHaveLength(0)
    expect(canvas.querySelector('.measurement-ruler')).toBeTruthy()
    const toggle = host.querySelector<HTMLButtonElement>('.inspector-toggle')!
    expect(host.querySelector('#panel-inspector .layer-panel')).toBeTruthy()
    expect(host.querySelector('#panel-inspector .construction-log')).toBeTruthy()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    toggle.click()
    await nextTick()
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    toggle.click()
    await nextTick()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    host.querySelector<HTMLButtonElement>('[aria-label="Pantalla completa del dibujo"]')?.click()
    await nextTick()
    expect(host.querySelector('.canvas-fullscreen-fallback .floating-tools')).toBeTruthy()
    host.querySelector<HTMLButtonElement>('[aria-label="Salir de pantalla completa"]')?.click()
    await nextTick()
    expect(host.querySelector('.canvas-fullscreen-fallback')).toBeNull()
  })

  it('activa herramientas por tecla, mantiene los extremos limpios y redimensiona el panel', async () => {
    running = await mountApp('/editor')
    const { host, editor } = running
    const canvas = host.querySelector<SVGSVGElement>('.drawing-canvas')!
    canvas.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 's' }))
    await nextTick()
    expect(editor.tool).toBe('segment')
    expect(host.querySelector('.floating-tools [aria-keyshortcuts="S"]')?.getAttribute('aria-pressed')).toBe('true')
    const [left, top, width] = canvas.getAttribute('viewBox')!.split(' ').map(Number)
    for (const [x, y] of [[0, 0], [30, 40]]) {
      canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: (x - left) * 900 / width, clientY: (-y - top) * 900 / width }))
    }
    await nextTick()
    expect(editor.segments).toHaveLength(1)
    expect(canvas.querySelector('.point-dot-shape')).toBeNull()
    editor.setSegmentMarks(editor.segments[0][0], 'both', 'open-arrow')
    await nextTick()
    expect(canvas.querySelectorAll('.segment-dimensions polyline')).toHaveLength(2)
    expect(canvas.querySelector('.point-dot-shape')).toBeNull()
    host.querySelector<HTMLButtonElement>('.inspector-toggle')?.click()
    await nextTick()
    const separator = host.querySelector('[aria-label="Anchura del panel derecho"]')!
    const widthBefore = Number(separator.getAttribute('aria-valuenow'))
    separator.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowLeft' }))
    await nextTick()
    expect(Number(separator.getAttribute('aria-valuenow'))).toBe(widthBefore + 2)
  })

  it('permite elegir el estado inicial del panel de capas y lo guarda', async () => {
    running = await mountApp('/editor')
    const { host } = running
    const setting = [...host.querySelectorAll<HTMLLabelElement>('.studio-settings label')]
      .find(label => label.textContent?.includes('Panel de capas y elementos'))!.querySelector('select')!
    const pane = host.querySelector('.inspector-toggle')!
    const details = host.querySelector<HTMLDetailsElement>('.layer-panel')!
    expect(setting.value).toBe('collapsed')
    expect(details.open).toBe(false)
    try {
      setting.value = 'expanded'
      setting.dispatchEvent(new Event('change'))
      await nextTick()
      expect(details.open).toBe(true)
      expect(pane.getAttribute('aria-expanded')).toBe('true')
      expect(stored.get('geodietrix-studio:preference:default-layers')).toBe('"expanded"')
    } finally {
      setting.value = 'collapsed'
      setting.dispatchEvent(new Event('change'))
      await nextTick()
    }
    expect(pane.getAttribute('aria-expanded')).toBe('false')
  })

  it('proyecta la misma celda y su plano en las cuatro vistas y permite girar con R', async () => {
    running = await mountApp('/piezas')
    const {host}=running
    const front=host.querySelector('.solid-front [data-hover-cell="1,0,1"]')!
    front.dispatchEvent(new MouseEvent('pointermove',{bubbles:true}))
    await nextTick()
    expect(host.querySelectorAll('.solid-views .piece-target')).toHaveLength(4)
    expect(host.querySelectorAll('.solid-views .piece-plane')).toHaveLength(4)
    const plane=host.querySelector('.solid-iso .piece-plane')!.getAttribute('d')
    const top=host.querySelector('.solid-top [data-hover-cell="1,1,0"]')!
    top.dispatchEvent(new MouseEvent('pointermove',{bubbles:true}))
    await nextTick()
    expect(host.querySelector('.solid-iso .piece-plane')!.getAttribute('d')).not.toBe(plane)
    const wedge=[...host.querySelectorAll<HTMLButtonElement>('.piece-floating button')].find(button=>button.title==='Cuña')!
    wedge.click()
    await nextTick()
    top.dispatchEvent(new MouseEvent('pointermove',{bubbles:true}))
    await nextTick()
    const before=host.querySelector('.solid-iso .piece-shape-preview')!.getAttribute('d')
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'r'}))
    await nextTick()
    expect(host.querySelector('.solid-iso .piece-shape-preview')!.getAttribute('d')).not.toBe(before)
    host.querySelector('.solid-top svg')!.dispatchEvent(new MouseEvent('pointerleave'))
    await nextTick()
    expect(host.querySelectorAll('.solid-views .piece-target')).toHaveLength(0)
  })

  it('guarda sólidos y trazos del dibujo libre y los proyecta desde el mismo modelo', async () => {
    running = await mountApp('/piezas')
    const {host}=running
    const button=(label:string)=>[...host.querySelectorAll<HTMLButtonElement>('button')].find(item=>item.textContent?.trim()===label)!
    button('Cilindro').click()
    await nextTick()
    host.querySelector<SVGElement>('.solid-top [data-cell-index="7"]')!.dispatchEvent(new MouseEvent('click',{bubbles:true}))
    await nextTick()
    for(const view of ['front','left','top'])expect(host.querySelector('.solid-'+view+' .piece-geometry polygon')).toBeTruthy()
    expect(host.querySelector('.solid-iso .piece-face')).toBeTruthy()
    button('Trazado 2D').click()
    await nextTick()
    const form=host.querySelector<HTMLFormElement>('form.solid-coordinates:has(input[max="6"])')!
    const submit=()=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))
    submit()
    const fields=form.querySelectorAll<HTMLInputElement>('input')
    fields[0].value='4'
    fields[0].dispatchEvent(new Event('input',{bubbles:true}))
    fields[1].value='3'
    fields[1].dispatchEvent(new Event('input',{bubbles:true}))
    submit()
    await nextTick()
    expect(host.querySelector('.solid-top path.piece-geometry')).toBeTruthy()
    const piece=()=>JSON.parse(stored.get('geodietrix-studio:solid:draft')!)
    expect(piece().traces).toHaveLength(1)
    button('Deshacer').click()
    expect(piece().traces).toHaveLength(0)
    await nextTick()
    button('Rehacer').click()
    expect(piece().traces).toHaveLength(1)
  })

  it('modela una cara, barre un recorrido y mueve un sólido con el eje bloqueado en disposición IsoSync', async () => {
    running = await mountApp('/piezas')
    const {host}=running
    const click=(selector:string)=>host.querySelector(selector)!.dispatchEvent(new MouseEvent('click',{bubbles:true}))
    const action=(name:string)=>[...host.querySelectorAll<HTMLButtonElement>('button')].find(button=>button.textContent?.trim()===name)!.click()
    const saved=()=>JSON.parse(stored.get('geodietrix-studio:solid:draft')!)
    const select=host.querySelector<HTMLSelectElement>('.piece-layout-option select')!
    select.value='isosync'
    select.dispatchEvent(new Event('change'))
    await nextTick()
    expect(host.querySelector('.piece-isosync .piece-docked')).toBeTruthy()
    click('.solid-top [data-hover-cell="0,0,0"]')
    await nextTick()
    const face=(cell:string,axis:number)=>click(`.solid-iso [data-hover-cell="${cell}"][data-hover-axis="${axis}"]`)
    const setNumber=(field:HTMLInputElement,value:number)=>{
      field.value=String(value)
      field.dispatchEvent(new Event('input',{bubbles:true}))
    }
    const distance=(value:number)=>setNumber(host.querySelector<HTMLInputElement>('.piece-modeling input[type=number]')!,value)
    const coordinates=(...values:number[])=>{
      const form=host.querySelector<HTMLFormElement>('form.solid-coordinates:has(input[max="5"])')!
      values.forEach((value,i)=>setNumber(form.querySelectorAll('input')[i],value))
      form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))
    }
    action('Empujar/Tirar')
    await nextTick()
    face('0,0,0',2)
    await nextTick()
    distance(2)
    await nextTick()
    expect(host.querySelectorAll('.piece-operation-preview')).toHaveLength(4)
    action('Aplicar extrusión')
    await nextTick()
    expect(saved()).toEqual([[0,0,0],[0,0,1],[0,0,2]])
    face('0,0,2',2)
    await nextTick()
    distance(-1)
    await nextTick()
    action('Aplicar extrusión')
    await nextTick()
    expect(saved()).toEqual([[0,0,0],[0,0,1]])
    action('Sígueme')
    await nextTick()
    face('0,0,1',0)
    await nextTick()
    coordinates(2,0,1)
    coordinates(2,2,1)
    await nextTick()
    action('Completar recorrido')
    await nextTick()
    expect(saved()).toContainEqual([2,2,1])
    expect(saved()).toContainEqual([2,1,1])
    action('Mover')
    await nextTick()
    face('2,2,1',2)
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'x'}))
    await nextTick()
    coordinates(4,4,0)
    await nextTick()
    expect(saved()).toContainEqual([4,2,1])
    expect(saved()).not.toContainEqual([2,2,1])
    action('Deshacer')
    expect(saved()).toContainEqual([2,2,1])
  })

  it('elige la cara visible fuera de la capa activa y transforma un sólido y un trazo', async () => {
    running = await mountApp('/piezas')
    const {host}=running
    const action=(name:string)=>[...host.querySelectorAll<HTMLButtonElement>('button')].find(button=>button.textContent?.trim()===name)!.click()
    const click=(selector:string)=>host.querySelector(selector)!.dispatchEvent(new MouseEvent('click',{bubbles:true}))
    const field=(control:HTMLInputElement,value:string)=>{
      control.value=value
      control.dispatchEvent(new Event('input',{bubbles:true}))
    }
    const saved=()=>JSON.parse(stored.get('geodietrix-studio:solid:draft')!)
    click('.solid-top [data-hover-cell="2,2,0"]')
    await nextTick()
    action('Empujar/Tirar')
    await nextTick()
    click('.solid-top [data-hover-cell="2,2,0"]')
    await nextTick()
    action('Aplicar extrusión')
    await nextTick()
    click('.solid-top [data-hover-cell="2,2,0"]')
    await nextTick()
    action('Aplicar extrusión')
    await nextTick()
    expect(saved()).toEqual([[2,2,0],[2,2,1],[2,2,2]])
    action('Selector')
    await nextTick()
    click('.solid-top [data-hover-cell="2,2,0"]')
    await nextTick()
    const properties=()=>host.querySelector<HTMLFormElement>('.piece-transform')!
    field(properties().querySelectorAll('input')[0],'1.25')
    field(properties().querySelectorAll('input')[1],'30')
    properties().dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))
    await nextTick()
    expect(saved().shapes).toMatchObject([{cell:[2,2,2],scale:1.25,rotation:[30,0,0]}])
    expect(host.querySelectorAll('.piece-geometry-selection')).toHaveLength(4)
    action('Trazado 2D')
    await nextTick()
    action('Triángulo')
    await nextTick()
    click('.solid-top [data-hover-cell="4,4,0"]')
    await nextTick()
    action('Selector')
    await nextTick()
    click('.solid-top .piece-trace-hit')
    await nextTick()
    field(properties().querySelectorAll('input')[0],'1.5')
    field(properties().querySelectorAll('input')[1],'45')
    properties().dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))
    await nextTick()
    expect(saved().traces).toMatchObject([{kind:'triangle',scale:1.5,angle:45}])
  })

  it('extruye perfiles cerrados 2D por su normal y transforma el sólido desde el lienzo', async () => {
    running = await mountApp('/piezas')
    const {host}=running
    const action=(name:string)=>[...host.querySelectorAll<HTMLButtonElement>('button')].find(button=>button.textContent?.trim()===name)!.click()
    const saved=()=>JSON.parse(stored.get('geodietrix-studio:solid:draft')!)
    function click(selector:string){
      host.querySelector(selector)!.dispatchEvent(new MouseEvent('click',{bubbles:true}))
    }
    function field(input:HTMLInputElement,value:string){
      input.value=value
      input.dispatchEvent(new Event('input',{bubbles:true}))
    }
    action('Trazado 2D')
    await nextTick()
    action('Circunferencia')
    await nextTick()
    click('.solid-top [data-hover-cell="1,1,0"]')
    await nextTick()
    action('Triángulo')
    await nextTick()
    click('.solid-front [data-hover-cell="4,0,2"]')
    await nextTick()
    action('Segmento')
    await nextTick()
    for(const point of [[2,2,0],[4,2,0],[4,2,0],[4,4,0],[4,4,0],[2,4,0],[2,4,0],[2,2,0],[0,0,0],[0,1,0]]){
      const form=host.querySelector<HTMLFormElement>('form.solid-coordinates:has(input[max="6"])')!
      point.forEach((value,i)=>field(form.querySelectorAll('input')[i],String(value)))
      form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))
      await nextTick()
    }
    action('Empujar/Tirar')
    await nextTick()
    expect(host.querySelectorAll('.solid-top .piece-profile-hit')).toHaveLength(3)
    for(const [view,axis,vertices,depth] of [['top',2,32,1.5],['front',1,3,2],['top',2,4,1]] as const){
      click(`.solid-${view} .piece-profile-hit`)
      await nextTick()
      field(host.querySelector<HTMLInputElement>('.piece-modeling input[type=number]')!,String(depth))
      await nextTick()
      expect(host.querySelectorAll('.piece-extrusion-preview')).toHaveLength(4)
      action('Aplicar extrusión')
      await nextTick()
      const shape=saved().shapes.at(-1)
      expect(shape).toMatchObject({axis,extrusion:{depth}})
      expect(shape.extrusion.outline).toHaveLength(vertices)
    }
    expect(saved().traces).toHaveLength(1)
    action('Deshacer')
    await nextTick()
    expect(saved().traces).toHaveLength(5)
    action('Rehacer')
    await nextTick()
    action('Selector')
    await nextTick()
    click('.solid-top .piece-select-hit')
    await nextTick()
    expect(host.querySelector('.solid-top .piece-transform')).toBeTruthy()
  })

  it('sincroniza las cuatro vistas y permite verificar un corte', async () => {
    running = await mountApp('/piezas')
    const { host, router } = running
    expect(host.querySelectorAll('.solid-projection')).toHaveLength(4)
    const front = host.querySelector('.solid-front [aria-label="Añadir bloque 1, 0, 0"]')!
    front.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    for (const view of ['front', 'left', 'top', 'iso']) expect(host.querySelector(`.solid-${view} .solid-edge`)).toBeTruthy()
    expect(stored.get('geodietrix-studio:solid:draft')).toBe('[[1,0,0]]')
    await router.push('/piezas/corte-horizontal')
    await nextTick()
    const button = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('.solid-actions button')]
      .find(control => control.textContent === label)!
    button('Comprobar').click()
    await nextTick()
    expect(host.querySelector('.solid-status')?.textContent).toContain('Revisa el eje')
    button('Corte').click()
    await nextTick()
    expect(host.querySelector('.solid-iso .iso-cap')).toBeTruthy()
    button('Comprobar').click()
    await nextTick()
    expect(host.querySelector('.solid-status')?.textContent).toBe('Ejercicio resuelto.')
  })

  it('limita el segmento a un eje isométrico desde un borrador vacío', async () => {
    running = await mountApp('/editor')
    const { host, editor } = running
    editor.gridVisible = false
    const select = [...host.querySelectorAll<HTMLSelectElement>('.paper-options select')]
      .find(control => control.querySelector('option[value="isometric"]'))!
    select.value = 'isometric'
    select.dispatchEvent(new Event('change'))
    await nextTick()
    expect(editor.project.canvas.grid).toMatchObject({ snap: true, style: 'isometric', orientation: 'vertical' })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's' }))
    const canvas = host.querySelector<SVGSVGElement>('.drawing-canvas')!
    expect(canvas.querySelector('.paper-grid-isometric')?.getAttribute('d')).toMatch(/^M/)
    const [left, top, width] = canvas.getAttribute('viewBox')!.split(' ').map(Number)
    const scale = width / 900
    for (const [x, y] of [[0, 0], [1, 21]]) {
      canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: (x - left) / scale, clientY: (-y - top) / scale }))
    }
    expect(editor.project.operations.at(-1)?.type).toBe('segment')
    expect(editor.points.at(-1)?.[1].at[0]).toBeCloseTo(0)
    expect(editor.points.at(-1)?.[1].at[1]).toBeCloseTo(20)
  })

  it('previsualiza y construye una recta paralela en dos clics y ajusta una circunferencia con Ctrl y Mayús', async () => {
    running = await mountApp('/editor')
    const { host, editor } = running
    const canvas = host.querySelector<SVGSVGElement>('.drawing-canvas')!
    const [left, top, width] = canvas.getAttribute('viewBox')!.split(' ').map(Number)
    const scale = width / 900
    const act = (type: string, x: number, y: number, modifiers: MouseEventInit = {}) =>
      canvas.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0,
        clientX: (x - left) / scale, clientY: (-y - top) / scale, ...modifiers }))
    const start = editor.addPoint([-30, 0]), end = editor.addPoint([30, 0])
    editor.addSegment(start, end)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }))
    expect(editor.tool).toBe('parallel-line')
    act('pointerdown', 0, 0)
    act('pointermove', 10, 25)
    await nextTick()
    const preview = canvas.querySelector('.line-preview')!
    expect(Number(preview.getAttribute('y1'))).toBeCloseTo(25)
    act('pointerdown', 10, 25)
    await nextTick()
    expect(canvas.querySelectorAll('line.entity-line')).toHaveLength(1)
    expect(editor.project.operations.at(-1)?.type).toBe('parallel-line')

    editor.snapToGrid = true
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c' }))
    act('pointerdown', 2.34, -22.64, { ctrlKey: true })
    const angle = 27.4 * Math.PI / 180
    const pointCount = editor.points.length
    act('pointermove', 2.3 + 23.45 * Math.cos(angle), -22.6 + 23.45 * Math.sin(angle), { ctrlKey: true, shiftKey: true })
    await nextTick()
    const coordinates = host.querySelectorAll('.canvas-coordinate span')
    const x = Number(coordinates[0].textContent), y = Number(coordinates[2].textContent)
    expect(Math.atan2(y + 22.6, x - 2.3) * 180 / Math.PI).toBeCloseTo(27,0)
    const radius = Number(canvas.querySelector('.circle-preview')?.getAttribute('r'))
    act('pointerdown', 2.3 + 23.45 * Math.cos(angle), -22.6 + 23.45 * Math.sin(angle), { ctrlKey: true, shiftKey: true })
    expect(editor.points).toHaveLength(pointCount+1)
    expect(editor.points.at(-1)?.[1].at).toEqual([2.3, -22.6])
    expect(editor.circles.at(-1)?.[1].radius).toBeCloseTo(radius)
  })

  it('separa el arrastre de cámara del clic y añade bloques sin dibujar un círculo', async () => {
    running = await mountApp('/piezas')
    const { host } = running
    const svg = host.querySelector<SVGSVGElement>('.iso-drawing')!
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, width: 300, height: 300,
      top: 0, left: 0, right: 300, bottom: 300, toJSON: () => ({}) })
    const floor = svg.querySelector('polygon.iso-floor')!
    const points = floor.getAttribute('points')
    floor.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 100, buttons: 1 }))
    svg.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 140, buttons: 1 }))
    svg.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 140 }))
    floor.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 140 }))
    await nextTick()
    expect(floor.getAttribute('points')).not.toBe(points)
    expect(stored.has('geodietrix-studio:solid:draft')).toBe(false)
    const box = svg.getAttribute('viewBox')
    host.querySelector<HTMLButtonElement>('[aria-label="Acercar isométrica"]')!.click()
    await nextTick()
    expect(svg.getAttribute('viewBox')).not.toBe(box)
    floor.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 140, clientY: 140 }))
    floor.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 140, clientY: 140 }))
    floor.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 140, clientY: 140 }))
    await nextTick()
    expect(stored.has('geodietrix-studio:solid:draft')).toBe(true)
    expect(host.querySelector('.solid-views circle')).toBeNull()
  })

  it('cambia la capa de alzado, perfil y planta mediante deslizadores independientes', async () => {
    running = await mountApp('/piezas')
    const { host } = running
    const views = ['front', 'left', 'top'] as const
    const layers = ['Y', 'X', 'Z']
    for (const [index, view] of views.entries()) {
      const projection = host.querySelector(`.solid-${view}`)!
      const slider = projection.querySelector<HTMLInputElement>('input[type="range"]')!
      expect(projection.querySelector('select')).toBeNull()
      expect(slider.closest('label')?.textContent).toContain(`Capa ${layers[index]}`)
      expect([slider.min, slider.max, slider.step, slider.value]).toEqual(['0', '5', '1', '0'])
      slider.value = String(index + 2)
      slider.dispatchEvent(new Event('input'))
    }
    await nextTick()
    for (const [index, view] of views.entries()) {
      expect(host.querySelector(`.solid-${view} .solid-layer-value`)?.textContent).toBe(String(index + 2))
    }
    for (const [view, cell] of [['front', '0, 2, 0'], ['left', '3, 0, 0'], ['top', '0, 0, 4']]) {
      const target = host.querySelector(`.solid-${view} [aria-label="Añadir bloque ${cell}"]`)!
      target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    }
    await nextTick()
    expect(stored.get('geodietrix-studio:solid:draft')).toBe('[[0,2,0],[3,0,0],[0,0,4]]')
    expect(host.querySelector('.solid-views circle')).toBeNull()
  })

  it('evita que el navegador inicie un arrastre sobre una celda de Piezas', async () => {
    running = await mountApp('/piezas')
    const { host } = running
    const cell = host.querySelector('.solid-front [aria-label="Añadir bloque 0, 0, 1"]')!
    for (const type of ['pointerdown', 'dragstart']) {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })
      cell.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    }
    cell.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(stored.get('geodietrix-studio:solid:draft')).toBe('[[0,0,1]]')
    expect(host.querySelector('.solid-views circle')).toBeNull()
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
