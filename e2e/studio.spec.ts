import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'

function visualDifference(before: Buffer, after: Buffer) {
  const first = PNG.sync.read(before), second = PNG.sync.read(after)
  expect(Math.abs(first.width - second.width)).toBeLessThanOrEqual(1)
  expect(Math.abs(first.height - second.height)).toBeLessThanOrEqual(1)
  const width = Math.min(first.width, second.width) - 2
  const height = Math.min(first.height, second.height) - 2
  const crop = (source: PNG, x: number, y: number) => {
    const cropped = new PNG({ width, height })
    PNG.bitblt(source, cropped, x, y, width, height, 0, 0)
    return cropped.data
  }
  const reference = crop(first, 1, 1)
  // SVG bounding-box clipping can round differently after a reload.
  const offsets = [0,1,2]
  return Math.min(...offsets.flatMap(x => offsets.map(y =>
    pixelmatch(reference, crop(second, x, y), undefined, width, height, { threshold: .12 }) / (width * height),
  )))
}

test('navega por teclado y carga un ejercicio del banco con la aplicación sin conexión', async ({ page, context }) => {
  await page.goto('./', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: /Aprende a construir/ })).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) await new Promise<void>(resolve =>
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }),
    )
  })
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: 'Buscar ejercicio' })
  await expect(search).toBeVisible()
  await search.getByRole('searchbox').fill('hipérbola focos')
  await expect(search.getByRole('status')).toContainText('encontrado')
  await page.keyboard.press('Escape')
  await expect(search).toBeHidden()

  await context.setOffline(true)
  await page.goto('./#/ejercicio/hiperbola-focos-asintotas/paso/2')
  await expect(page.getByRole('heading', { name: 'Solución guiada' })).toBeVisible()
  await expect(page.getByText('Paso 2 de', { exact: false }).first()).toBeVisible()
  await expect(page.locator('.solution-canvas')).toBeVisible()
})

test('migra un dibujo a IndexedDB y conserva su aspecto tras recargar', async ({ page }, testInfo) => {
  await page.goto('./#/editor')
  const drawing = page.locator('.drawing-canvas')
  await expect(drawing).toBeVisible()
  await page.getByRole('button', { name: 'Polígono plano', exact: true }).click()
  await drawing.scrollIntoViewIfNeeded()
  const bounds = (await drawing.boundingBox())!
  const first = { x: bounds.x + bounds.width * .42, y: bounds.y + bounds.height * .45 }
  const last = { x: first.x + 46, y: first.y + 24 }
  await page.mouse.click(first.x, first.y)
  await page.mouse.move(last.x, last.y)
  await expect(drawing.locator('.arc-preview')).toBeVisible()
  await page.mouse.click(last.x, last.y)
  await expect(drawing.locator('[data-path-id]')).toHaveCount(1)
  const saved = await page.evaluate(() => new Promise<boolean>((resolve, reject) => {
    const request = indexedDB.open('geodietrix-studio', 1)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const values = db.transaction('drawing-data').objectStore('drawing-data').getAll()
      values.onsuccess = () => { resolve(values.result.some(value => String(value).includes('"polygon"'))); db.close() }
      values.onerror = () => { reject(values.error); db.close() }
    }
  }))
  expect(saved).toBeTruthy()
  await drawing.click({ position: { x: bounds.width * .8, y: bounds.height * .6 } })
  await expect(drawing.locator('[data-curve-grip]')).toHaveCount(0)
  await drawing.evaluate(svg => (svg as SVGSVGElement).blur())
  const polygon = drawing.locator('[data-path-id]')
  const shape = await polygon.getAttribute('d')
  const before = await polygon.screenshot({ animations: 'disabled', scale: 'css' })
  await page.reload()
  await expect(polygon).toHaveAttribute('d', shape!)
  const after = await polygon.screenshot({ animations: 'disabled', scale: 'css' })
  await testInfo.attach('Lienzo antes de recargar', { body: before, contentType: 'image/png' })
  await testInfo.attach('Lienzo restaurado', { body: after, contentType: 'image/png' })
  expect(visualDifference(before, after)).toBeLessThan(.02)
})

test('descarga un PDF vectorial desde el editor y un cuaderno PDF desde el banco', async ({ page }) => {
  await page.goto('./#/editor')
  const drawing = page.locator('.drawing-canvas')
  await expect(drawing).toBeVisible()
  await page.getByRole('button', { name: 'Segmento', exact: true }).focus()
  await page.keyboard.press('Enter')
  await drawing.scrollIntoViewIfNeeded()
  await drawing.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowUp')
  await expect(drawing.locator('.canvas-keyboard-cursor')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(drawing.locator('.entity-segment')).toHaveCount(1)
  await page.getByText('Exportar dibujo', { exact: true }).click()
  const png = page.waitForEvent('download')
  await page.getByRole('button', { name: 'PNG', exact: true }).click()
  const bitmap = await readFile(await (await png).path())
  expect([...bitmap.subarray(0, 8)]).toEqual([137,80,78,71,13,10,26,10])
  const svg = page.waitForEvent('download')
  await page.getByRole('button', { name: 'SVG', exact: true }).click()
  const vector = await readFile(await (await svg).path(), 'utf8')
  expect(vector).toMatch(/<svg[^>]*width="[\d.]+mm"/)
  const one = page.waitForEvent('download')
  await page.getByRole('button', { name: 'PDF vectorial' }).click()
  const drawingPdf = await one
  const drawingContents = await readFile(await drawingPdf.path())
  expect(drawingContents.subarray(0, 5).toString()).toBe('%PDF-')
  expect(drawingContents.toString('latin1')).not.toContain('/Subtype /Image')
  await page.goto('./#/ejercicios')
  await page.getByLabel('Colección o itinerario').selectOption('primer-diedrico')
  const batch = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar colección en PDF' }).click()
  const collection = await batch
  const collectionContents = await readFile(await collection.path())
  expect(collectionContents.subarray(0, 5).toString()).toBe('%PDF-')
  expect(collectionContents.toString('latin1').match(/\/Type \/Page\b/g)?.length).toBeGreaterThanOrEqual(4)
})

test('comparte una variante local mediante enlace y código QR', async ({ page }) => {
  await page.goto('./#/ejercicios')
  await page.getByText('Plantillas de ejercicios', { exact: true }).click()
  await page.getByLabel('Longitud AB (mm)').fill('78')
  await page.getByRole('button', { name: 'Generar variante' }).click()
  await expect(page).toHaveURL(/#\/ejercicio\/local-/)
  await page.getByText('Compartir', { exact: true }).click()
  await page.getByRole('button', { name: 'Preparar enlace del paso actual' }).click()
  const linkField = page.getByRole('textbox', { name: 'Enlace al ejercicio', exact: true })
  await expect(linkField).toBeVisible()
  const link = await linkField.inputValue()
  expect(link).toContain('#/compartido?d=')
  await expect(page.getByRole('img', { name: 'Código QR del enlace al ejercicio' })).toBeVisible()
  await page.goto(link, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Mediatriz de un segmento de 78 mm' })).toBeVisible()
  await page.getByRole('button', { name: 'Guardar una copia para practicar' }).click()
  await expect(page).toHaveURL(/#\/ejercicio\/local-/)
})

test('analiza privacidad y el editor con axe', async ({ page }) => {
  for (const [route, heading] of [['privacidad', 'Privacidad y datos locales'], ['editor', 'Tu construcción']]) {
    await page.goto(`./#/${route}`)
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), route).toEqual([])
  }
})

test('mide el trabajador de visibilidad con escenas de 500 y 2.000 piezas', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium', 'Comparación de rendimiento en Chromium.')
  await page.goto('./')
  const report = await page.evaluate(async () => {
    const script = await fetch('service-worker.js').then(response => response.text())
    const filename = script.match(/assets\/technical\.worker-[\w-]+\.js/)?.[0]
    if (!filename) throw new Error('No se encontró el trabajador empaquetado')
    const worker = new Worker(new URL(filename, document.baseURI), { type: 'module' })
    const samples = []
    try {
      for (const count of [500, 2000]) {
        const drawings = Array.from({ length: count }, (_, i) => {
          const x = (i % 50) * 15, y = Math.floor(i / 50) * 15
          const face = [[x,y,4],[x+10,y,4],[x+10,y+10,4],[x,y+10,4]]
          return { faces: [face], spatial: [[...face, face[0]], [[x,y,0], [x+10,y+10,0]]] }
        })
        let frames = 0, gap = 0, last = performance.now()
        let handle = requestAnimationFrame(function tick(now) {
          gap = Math.max(gap, now - last)
          last = now
          frames++
          handle = requestAnimationFrame(tick)
        })
        const start = performance.now()
        const reply = await new Promise<{ computeMs: number; result: unknown[] }>((resolve, reject) => {
          worker.onmessage = event => resolve(event.data)
          worker.onerror = event => reject(new Error(event.message))
          worker.postMessage({ drawings, profile: true })
        })
        cancelAnimationFrame(handle)
        samples.push({ count, results: reply.result.length, workerMs: reply.computeMs,
          roundTripMs: performance.now() - start, animationFrames: frames, maxFrameGapMs: gap })
      }
    } finally { worker.terminate() }
    return samples
  })
  console.log(JSON.stringify(report))
  await info.attach('Rendimiento de visibilidad', { body: JSON.stringify(report, null, 2), contentType: 'application/json' })
  expect(report.map(sample => sample.results)).toEqual([500, 2000])
})
