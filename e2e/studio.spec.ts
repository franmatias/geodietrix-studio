import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'

function screenPoint(node: SVGCircleElement) {
  const center = new DOMPoint(node.cx.baseVal.value, node.cy.baseVal.value).matrixTransform(node.getScreenCTM()!)
  return { x: center.x, y: center.y }
}

test('explora una sección del glosario con el deslizador y la animación', async ({page}) => {
  await page.emulateMedia({ reducedMotion:'no-preference' })
  await page.goto('./#/glosario/seccion')
  await expect(page.getByRole('heading',{name:'Sección',exact:true})).toBeVisible()
  const slider=page.getByRole('slider',{name:'Distancia del plano al centro (mm)'})
  const result=page.locator('.glossary-example output')
  await expect(result).toContainText('= 20 mm')
  await slider.press('End')
  await expect(result).toContainText('= 0 mm')
  await page.getByRole('button',{name:'Reiniciar',exact:true}).click()
  await page.getByRole('button',{name:'Animar ejemplo'}).click()
  await expect(page.getByRole('button',{name:'Pausar'})).toBeVisible()
  await expect(slider).toHaveValue('20')
  await expect(result).toContainText('= 0 mm')
})

test('construye la mediatriz, busca términos y enlaza el glosario con el banco', async ({page}) => {
  await page.goto('./#/glosario')
  await expect(page.getByRole('navigation',{name:'Términos del glosario'}).getByRole('link')).toHaveCount(100)
  const compass=page.getByRole('slider',{name:/Abertura del compás/})
  await compass.press('Home')
  for(let step=0;step<3;step++) await page.getByRole('button',{name:'Paso siguiente',exact:true}).click()
  await expect(page.locator('.mediatriz-construction')).toContainText('Los arcos no se cruzan')
  await compass.press('End')
  await expect(page.locator('.mediatriz-construction')).toContainText('AM = MB = 20 mm')
  await expect(page.locator('.mediatriz-construction path.result')).toBeVisible()
  await page.getByRole('searchbox',{name:'Buscar término'}).fill('homotecia')
  await page.getByRole('link',{name:'Homotecia',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Homotecia',exact:true})).toBeVisible()
  const guided=page.getByRole('region',{name:'Construcción guiada'})
  await guided.getByRole('button',{name:'Paso siguiente',exact:true}).click()
  await expect(guided).toContainText('Paso 1 de')
  await page.getByRole('link',{name:/Practicar.*homotecia/i}).click()
  await expect(page).toHaveURL(/ejercicio\/homotecia-negativa-triangulo/)
  await page.getByText('Conceptos de este ejercicio',{exact:true}).click()
  await expect(page.getByRole('navigation',{name:'Conceptos del ejercicio'}).getByRole('link',{name:'Homotecia'})).toBeVisible()
})

test('reproduce el trazado del glosario con regla y compás', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('./#/glosario/mediatriz')
  const construction=page.locator('.mediatriz-construction')
  await construction.getByRole('button',{name:'Paso siguiente',exact:true}).click()
  await expect(construction.locator('[data-instrument="compass"]')).toBeVisible()
  await construction.getByRole('slider',{name:'Progreso del trazado'}).evaluate((input:HTMLInputElement)=>{
    input.value='2.5'
    input.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await expect(construction.locator('[data-instrument="ruler"]')).toBeVisible()
  await construction.getByRole('button',{name:'Ir al final',exact:true}).click()
  await expect(construction.locator('path.result')).toBeVisible()
  await page.getByRole('link',{name:'Arco',exact:true}).click()
  const guided=page.getByRole('region',{name:'Construcción guiada'})
  const progress=guided.getByRole('slider',{name:'Progreso de la construcción'})
  await progress.evaluate((input:HTMLInputElement)=>{
    input.value='5.5'
    input.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await expect(guided.locator('[data-instrument="compass"]')).toBeVisible()
  await guided.getByRole('button',{name:'Ir al final',exact:true}).click()
  await expect(guided.locator('.drafting-instrument')).toHaveCount(0)
})

test('ajusta los dibujos y los controles del glosario al ancho de su columna', async ({page}) => {
  for(const width of [320,768,1440]){
    await page.setViewportSize({width,height:800})
    for(const term of ['abatimiento','homotecia','caballera']){
      await page.goto(`./#/glosario/${term}`)
      const article=page.locator('.glossary-page article')
      await expect(article.getByRole('img')).toBeVisible()
      await expect.poll(()=>article.evaluate(el=>{
        const diagram=el.querySelector('svg')!.getBoundingClientRect()
        const frame=el.getBoundingClientRect()
        const controls=el.querySelector('input[type=range]')!.getBoundingClientRect()
        const viewport=document.documentElement
        return viewport.scrollWidth<=viewport.clientWidth
          &&diagram.left>=frame.left-1&&diagram.right<=frame.right+1
          &&diagram.top>=frame.top&&diagram.bottom<=controls.top
          &&controls.width>=frame.width*.9&&controls.right<=frame.right+1
      })).toBe(true)
    }
  }
})

test('mantiene el orden de propiedades y distingue los instrumentos de medida', async ({page}) => {
  await page.goto('./#/editor')
  const panel=page.getByRole('region',{name:'Modificadores del dibujo'})
  const readOrder=()=>panel.locator('[aria-label="Color de línea"],[aria-label="Tipo de etiquetado"],[aria-label="Punta inicial"],[aria-label="Punta final"]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')))
  const order=['Color de línea','Tipo de etiquetado','Punta inicial','Punta final']
  for(const name of ['Segmento','Segmento paralelo','Segmento perpendicular','Segmento de ángulo']){
    await page.getByRole('button',{name,exact:true}).click()
    expect(await readOrder()).toEqual(order)
  }
  await page.getByRole('button',{name:'Transportador',exact:true}).click()
  await expect(page.getByRole('button',{name:'Regla para medir'})).toHaveAttribute('aria-pressed','false')
  await expect(panel.getByLabel('Radio del transportador (mm)')).toBeVisible()
  await page.getByRole('button',{name:'Regla para medir'}).click()
  await expect(panel.getByLabel('Longitud de la regla (mm)')).toBeVisible()
  await expect(page.getByRole('button',{name:'Transportador',exact:true})).toHaveAttribute('aria-pressed','false')
})

test('reutiliza una abertura bloqueada al cambiar entre compás y circunferencia', async ({page}) => {
  await page.goto('./#/editor')
  await page.getByRole('button',{name:'Arco de compás'}).click()
  await page.getByLabel('Radio (mm)',{exact:true}).fill('18')
  await page.getByRole('button',{name:'Fijar abertura del compás'}).click()
  await page.getByRole('button',{name:'Circunferencia',exact:true}).click()
  await expect(page.getByRole('button',{name:'Liberar abertura de 18 mm'})).toBeVisible()
  const drawing=page.locator('.drawing-canvas')
  await drawing.scrollIntoViewIfNeeded()
  const bounds=(await drawing.boundingBox())!
  const x=bounds.x+bounds.width*.6, y=bounds.y+bounds.height*.55
  await page.mouse.click(x,y)
  await expect(drawing.locator('.entity-circle')).toHaveAttribute('r','18')
  await page.getByRole('button',{name:'Arco de compás'}).click()
  await drawing.scrollIntoViewIfNeeded()
  const current=(await drawing.boundingBox())!
  await page.mouse.click(current.x+current.width*.5,current.y+current.height*.35)
  await expect(drawing.locator('.arc-radius-guide')).toHaveAttribute('r','18')
})

test('mide el segmento de ángulo desde una referencia oblicua', async ({ page }) => {
  await page.goto('./#/editor')
  const drawing = page.locator('.drawing-canvas')
  await page.getByLabel('Guías inteligentes').uncheck()
  await page.getByRole('button', { name: 'Segmento', exact: true }).click()
  await page.getByRole('combobox', { name: 'Tipo de etiquetado', exact: true }).selectOption('none')
  await drawing.scrollIntoViewIfNeeded()
  const bounds = (await drawing.boundingBox())!
  const x = Math.round(bounds.x + bounds.width * .42)
  const y = Math.round(bounds.y + bounds.height * .55)
  await page.mouse.click(x - 70,y + 70)
  await page.mouse.click(x + 70,y - 70)
  const segments = drawing.locator('.entity-segment')
  await expect(segments).toHaveCount(1)
  await expect(drawing.locator('.segment-end-label,.point-label')).toHaveCount(0)
  await page.getByRole('button', { name: 'Segmento de ángulo' }).click()
  await drawing.scrollIntoViewIfNeeded()
  const [a,b] = await drawing.locator('.point-hit-area').evaluateAll(nodes => nodes.map(node => {
    const circle = node as SVGCircleElement
    const point = new DOMPoint(circle.cx.baseVal.value,circle.cy.baseVal.value).matrixTransform(circle.getScreenCTM()!)
    return { x: point.x, y: point.y, worldX: circle.cx.baseVal.value, worldY: circle.cy.baseVal.value }
  }))
  const referenceX = (a.x+b.x)/2, referenceY = (a.y+b.y)/2
  const bearing = Math.atan2(b.worldY-a.worldY,b.worldX-a.worldX)
  const length = page.getByRole('spinbutton', { name: 'Longitud del segmento en milímetros' })
  const angle = page.getByRole('spinbutton', { name: 'Ángulo del segmento en grados' })
  const segment = segments.nth(1)

  await page.mouse.click(referenceX + 70, referenceY + 50)
  await expect(length).toHaveCount(0)
  await page.mouse.move(referenceX, referenceY + 2)
  await expect(drawing.locator('.angle-carrier')).toHaveCount(1)
  await page.mouse.click(referenceX, referenceY + 2)
  await expect(drawing.locator('.angle-carrier-fixed')).toHaveCount(1)
  await expect(drawing.locator('.polar-preview')).toHaveCount(0)
  const originX = referenceX + 35, originY = referenceY + 65
  await page.mouse.click(originX, originY)
  await expect(drawing.locator('.polar-zero-label')).toHaveText('0°')
  await page.mouse.move(originX, originY - 45)
  await page.keyboard.down('Shift')
  await expect(angle).toHaveValue('45')
  await expect(drawing.locator('.polar-baseline')).toHaveCount(1)
  await expect(drawing.locator('.polar-zero-label')).toHaveText('0°')
  await expect(drawing.locator('.polar-angle-arc')).toBeVisible()
  await expect(drawing.locator('.polar-angle-label')).toHaveText('45°')
  await expect(segments).toHaveCount(1)
  await page.keyboard.up('Shift')
  await page.keyboard.press('2')
  await page.keyboard.press('5')
  await expect(length).toHaveValue('25')
  await page.keyboard.press('Tab')
  await expect(angle).toBeFocused()
  await page.keyboard.press('1')
  await page.keyboard.press('5')
  await page.keyboard.press('Enter')
  await expect(segments).toHaveCount(2)
  const referenceStyle = await segments.first().evaluate(line => getComputedStyle(line).stroke)
  await expect(segment).toHaveCSS('stroke', referenceStyle)
  const [dx,dy] = await segment.evaluate((line: SVGLineElement) =>
    [line.x2.baseVal.value-line.x1.baseVal.value, line.y2.baseVal.value-line.y1.baseVal.value])
  expect(dx).toBeCloseTo(25*Math.cos(bearing+Math.PI/12))
  expect(dy).toBeCloseTo(25*Math.sin(bearing+Math.PI/12))
  await expect(drawing.locator('.polar-preview')).toHaveCount(0)

  const initialPoint = await segment.evaluate((line: SVGLineElement) => {
    const matrix = line.getScreenCTM()!
    const from = new DOMPoint(line.x1.baseVal.value, line.y1.baseVal.value).matrixTransform(matrix)
    return { x: from.x, y: from.y }
  })
  expect(Math.abs(initialPoint.x-originX)).toBeLessThan(1.5)
  expect(Math.abs(initialPoint.y-originY)).toBeLessThan(1.5)
  await page.mouse.move(initialPoint.x, initialPoint.y + 8)
  await expect(drawing.locator('[data-snap-kind="endpoint"]')).toBeVisible()
  await page.mouse.click(initialPoint.x, initialPoint.y + 8)
  await page.keyboard.press('Escape')
  await expect(length).toHaveCount(0)
  await expect(drawing.locator('.angle-carrier-fixed')).toHaveCount(0)
  await expect(segments).toHaveCount(2)

  await page.mouse.click(initialPoint.x, initialPoint.y + 8)
  await page.mouse.click(initialPoint.x, initialPoint.y + 45)
  await page.mouse.move(initialPoint.x + 45, initialPoint.y + 45)
  await expect(drawing.locator('.polar-angle-label')).toBeVisible()
  await expect(segments).toHaveCount(2)
  await page.mouse.click(initialPoint.x + 45, initialPoint.y + 45)
  await expect(segments).toHaveCount(3)
})

test('captura dos referencias sin clic y alinea puntos al dibujar', async ({ page }) => {
  await page.goto('./#/editor')
  const canvas = page.locator('.drawing-canvas')
  await page.getByLabel('Guías inteligentes').uncheck()
  await page.getByRole('button', { name: 'Punto', exact: true }).click()
  await canvas.scrollIntoViewIfNeeded()
  const box = (await canvas.boundingBox())!
  const x = Math.round(box.x + box.width * .45), y = Math.round(box.y + box.height * .55)
  await page.mouse.click(x-55,y)
  await page.mouse.click(x+35,y-55)
  const points = canvas.locator('.point-hit-area')
  await expect(points).toHaveCount(2)
  const a = await points.first().evaluate(screenPoint)
  const b = await points.last().evaluate(screenPoint)
  await page.mouse.move(a.x,a.y)
  await expect(canvas.locator('.tracking-anchor')).toHaveCount(1)
  await page.mouse.move(b.x,b.y)
  await expect(canvas.locator('.tracking-anchor')).toHaveCount(2)
  await page.mouse.move(b.x+3,a.y+3)
  await expect(canvas.locator('[data-guide-kind="tracking"]')).toHaveCount(2)
  await page.mouse.click(b.x+3,a.y+3)
  await expect(points).toHaveCount(3)
  const drawn = await points.last().evaluate(screenPoint)
  const horizontal = await points.first().evaluate(screenPoint)
  const vertical = await points.nth(1).evaluate(screenPoint)
  expect(drawn.x).toBeCloseTo(vertical.x,0)
  expect(drawn.y).toBeCloseTo(horizontal.y,0)
  await page.getByLabel('Rastreo de objetos').selectOption('off')
  await page.getByLabel('Guías inteligentes').check()
  await canvas.scrollIntoViewIfNeeded()
  const first = await points.first().evaluate(screenPoint)
  await page.mouse.move(first.x+4,first.y+36)
  await expect(canvas.locator('[data-guide-kind="alignment"]')).toHaveCount(1)
})

test('traza un arco de compás y lee el radio en el HUD', async ({ page }) => {
  await page.goto('./#/editor')
  const drawing=page.locator('.drawing-canvas')
  await page.getByRole('button',{name:'Arco de compás'}).click()
  await drawing.scrollIntoViewIfNeeded()
  const bounds=(await drawing.boundingBox())!
  const x=bounds.x+bounds.width*.55, y=bounds.y+bounds.height*.5
  await page.mouse.click(x,y)
  await page.mouse.move(x+55,y)
  await expect(drawing.locator('.arc-radius-guide')).toBeVisible()
  await page.mouse.click(x+55,y)
  await page.mouse.move(x,y-55)
  await expect(drawing.locator('[data-arc-draft]')).toBeVisible()
  await page.mouse.click(x,y-55)
  await expect(drawing.locator('.entity-arc')).toHaveCount(1)
  await page.getByRole('button',{name:'Cotas dinámicas'}).click()
  await drawing.scrollIntoViewIfNeeded()
  const arc=await drawing.locator('.entity-arc').evaluate((node:SVGPathElement)=>{
    const point=node.getPointAtLength(node.getTotalLength()/2).matrixTransform(node.getScreenCTM()!)
    return {x:point.x,y:point.y}
  })
  await page.mouse.move(arc.x+2,arc.y)
  await expect(page.locator('.measurement-hud')).toContainText('Radio')
})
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

test('crea y edita una polilínea mixta mediante los controles del lienzo', async ({page})=>{
  await page.goto('./#/editor')
  await page.getByRole('button',{name:'Polilínea',exact:true}).click()
  const canvas=page.locator('.drawing-canvas')
  const modifiers=page.getByRole('region',{name:'Modificadores del dibujo'})
  await canvas.scrollIntoViewIfNeeded()
  const box=(await canvas.boundingBox())!
  const x=box.x+box.width*.42,y=box.y+box.height*.52
  await page.mouse.click(x,y)
  await page.mouse.click(x+90,y)
  await modifiers.getByRole('combobox',{name:'Tramo',exact:true}).selectOption('three-point')
  await canvas.scrollIntoViewIfNeeded()
  const box2=(await canvas.boundingBox())!,dy=box2.y-box.y
  await page.mouse.click(x+125,y-25+dy)
  await page.mouse.click(x+160,y-70+dy)
  await modifiers.getByRole('button',{name:'Cerrar polilínea'}).click()
  const path=canvas.locator('[data-path-id^="polyline-"]')
  await expect(path).toHaveAttribute('d',/^M.*L.*A.*L.*Z$/)
  await expect(canvas.locator('[data-curve-grip^="vertex-"]')).toHaveCount(3)
  await modifiers.getByRole('combobox',{name:'Tramo',exact:true}).selectOption('0')
  await modifiers.getByRole('button',{name:'Añadir vértice',exact:true}).click()
  await expect(canvas.locator('[data-curve-grip^="vertex-"]')).toHaveCount(4)
  await modifiers.getByRole('button',{name:'Explotar',exact:true}).click()
  await expect(path).toHaveCount(0)
  await expect(canvas.locator('.entity-segment')).toHaveCount(3)
  await expect(canvas.locator('.entity-arc')).toHaveCount(1)
  await modifiers.getByRole('button',{name:'Unir como polilínea'}).click()
  await expect(path).toHaveCount(1)
})

test('proyecta una circunferencia existente en el plano elegido del isocírculo', async ({page})=>{
  await page.goto('./#/editor')
  await page.getByRole('button',{name:'Circunferencia',exact:true}).click()
  const modifiers=page.getByRole('region',{name:'Modificadores del dibujo'})
  await modifiers.getByLabel('Radio (mm)',{exact:true}).fill('18')
  const canvas=page.locator('.drawing-canvas')
  await canvas.scrollIntoViewIfNeeded()
  const bounds=(await canvas.boundingBox())!
  await page.mouse.click(bounds.x+bounds.width*.55,bounds.y+bounds.height*.5)
  await page.getByRole('button',{name:'Isocírculo',exact:true}).click()
  await modifiers.getByLabel('Plano isométrico').selectOption('xz')
  await canvas.scrollIntoViewIfNeeded()
  const circle=canvas.locator('.entity-circle')
  const edge=await circle.evaluate((node:SVGCircleElement)=>{
    const point=new DOMPoint(node.cx.baseVal.value+node.r.baseVal.value,node.cy.baseVal.value).matrixTransform(node.getScreenCTM()!)
    return {x:point.x,y:point.y}
  })
  await page.mouse.move(edge.x,edge.y)
  await page.mouse.click(edge.x,edge.y)
  await expect(canvas.locator('[data-path-id^="conic-"]')).toHaveCount(1)
  await expect(circle).toHaveCount(1)
  expect(Number(await modifiers.getByLabel('Giro (°)',{exact:true}).inputValue())).toBeCloseTo(60)
})

test('edita el peso de una NURBS y conserva sus tiradores de vértice y tangente', async ({page})=>{
  await page.goto('./#/editor')
  await page.getByRole('button',{name:'Curva cerrada',exact:true}).click()
  const canvas=page.locator('.drawing-canvas')
  await canvas.scrollIntoViewIfNeeded()
  const bounds=(await canvas.boundingBox())!
  const x=bounds.x+bounds.width*.46,y=bounds.y+bounds.height*.55
  await page.mouse.click(x,y)
  await page.mouse.click(x+90,y+25)
  await page.mouse.click(x+35,y-65)
  await page.getByRole('button',{name:'Cerrar curva',exact:true}).click()
  const path=canvas.locator('[data-path-id^="curve-"]')
  await expect(path).toHaveAttribute('d',/^M.*C.*Z$/)
  const weight=page.getByRole('spinbutton',{name:'Peso',exact:true})
  await weight.fill('4')
  await weight.press('Tab')
  await expect(path).toHaveAttribute('d',/^M.*L.*Z$/)
  await expect(canvas.locator('[data-curve-grip^="vertex-"]')).toHaveCount(3)
  await expect(canvas.locator('[data-curve-grip^="tangent-"]')).toHaveCount(3)
})
