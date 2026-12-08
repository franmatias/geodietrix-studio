// @vitest-environment jsdom
import { technicalTools, toolSpec, type TechnicalMode } from '../domain/technical-tools'
import { createPinia } from 'pinia'
import { createApp, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '../i18n'
import { useEditorStore } from '../stores/editor'
import EditorView from './EditorView.vue'
import { routes } from '../router'

async function openExercise(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes,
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

  it('construye una mediatriz en el editor libre y cambia a un espacio diédrico con sólido', async () => {
    running = await openExercise('/editor')
    const { host, editor } = running
    const space = [...host.querySelectorAll('select')].find(select => select.querySelector('option[value="ground-line"]'))!
    const formDetails = host.querySelector<HTMLDetailsElement>('.technical-tools')!
    formDetails.open = true
    formDetails.dispatchEvent(new Event('toggle'))
    const a=editor.addPoint([-12,0]), b=editor.addPoint([12,0])
    await nextTick()
    const operationKeys=() => [...formDetails.querySelectorAll('optgroup option')].map(option=>(option as HTMLOptionElement).value).sort()
    const expectedKeys=(spatial:boolean) => (Object.keys(technicalTools) as TechnicalMode[]).filter(key=>!!toolSpec(key).spatial===spatial).sort()
    expect(operationKeys()).toEqual(expectedKeys(false))
    const form = formDetails.querySelector('form')!
    function choose(select: HTMLSelectElement,value:string) {
      select.value=value
      select.dispatchEvent(new Event('change'))
    }
    choose(form.querySelectorAll('select')[1],a)
    choose(form.querySelectorAll('select')[2],b)
    form.dispatchEvent(new Event('submit',{cancelable:true}))
    await nextTick()
    expect(host.querySelector('.drawing-canvas .technical-geometry path')?.getAttribute('d')).toMatch(/^M0 /)

    editor.clearProject()
    await nextTick()
    const spaceAfterClear = [...host.querySelectorAll('select')].find(select => select.querySelector('option[value="ground-line"]'))!
    expect(spaceAfterClear.value).toBe(space.value)
    choose(spaceAfterClear,'ground-line')
    const start=editor.addDihedralPoint([0,0,0]), end=editor.addDihedralPoint([20,15,12])
    const id=editor.addTechnical({mode:'dBox',values:[]},[start,end])
    await nextTick()
    expect(operationKeys()).toEqual(expectedKeys(true))
    expect(editor.project.canvas.base).toBe('ground-line')
    expect(host.querySelectorAll(`.drawing-canvas [data-projection-id="${id}"] path`).length).toBeGreaterThan(0)
    expect(host.textContent).toContain('Abatir PH sobre PV')
    const face=host.querySelector(`.drawing-canvas [data-projection-id="${id}"] polygon[data-technical-face="1"]`)!
    face.dispatchEvent(new MouseEvent('pointerdown',{bubbles:true}))
    await nextTick()
    expect(face.classList.contains('part-selected')).toBe(true)
    await vi.waitFor(()=>expect(host.querySelector('.dihedral-orbit polygon.part-selected')).not.toBeNull())
    editor.moveDihedralPoint(end,[22,15,12])
    await nextTick()
    expect(host.querySelector(`.drawing-canvas [data-projection-id="${id}"] path[d*="22"]`)).not.toBeNull()
    choose(form.querySelector('select')!, 'dLine')
    await nextTick()
    const viewer = host.querySelector('#visor-diedrico')!
    const capture = [...viewer.querySelectorAll('button')].find(button => button.textContent?.includes('Tomar referencias del visor'))!
    capture.click()
    const refs = viewer.querySelectorAll<HTMLButtonElement>('.spatial-points button')
    refs[1].click()
    refs[0].click()
    await nextTick()
    expect(form.querySelectorAll('select')[1].value).toBe(end)
    expect(form.querySelectorAll('select')[2].value).toBe(start)
    form.dispatchEvent(new Event('submit',{cancelable:true}))
    const created = editor.project.scene.entities[editor.selectedId!]
    expect(created).toMatchObject({ type: 'technical', recipe: { mode: 'dLine' }, refs: [end,start] })
  })

  it('aplica las restricciones combinadas desde el formulario del editor', async () => {
    running = await openExercise('/editor')
    const {host,editor}=running
    const a=editor.addPoint([-12,0]), b=editor.addPoint([12,0])
    const c=editor.addPoint([0,0]), d=editor.addPoint([0,5])
    const target=editor.addPoint([1,1])
    editor.setSelection(target)
    const details=host.querySelector<HTMLDetailsElement>('.technical-tools')!
    details.open=true
    details.dispatchEvent(new Event('toggle'))
    await nextTick()
    const form=details.querySelector('.point-constraints form')!
    const selects=form.querySelectorAll<HTMLSelectElement>('fieldset label:not(:first-of-type) select')
    for (const [index,id] of [a,b,c,d].entries()) {
      selects[index].value=id
      selects[index].dispatchEvent(new Event('change'))
    }
    form.dispatchEvent(new Event('submit',{cancelable:true}))
    await nextTick()
    expect(editor.project.scene.entities[target]).toMatchObject({at:[-5,0]})
    expect(details.querySelector('.point-constraints [role="status"]')?.textContent).toContain('Condiciones aplicadas')
  })

  it('Editor y Estudio montan la misma barra de dibujo con las mismas herramientas y atajos', async () => {
    expect(routes.find(route=>route.name==='editor')?.component).toBe(routes.find(route=>route.path.startsWith('/ejercicio/:id/paso'))?.component)
    const toolbar = (host:HTMLElement) => [...host.querySelectorAll('[data-drawing-toolbox] [data-tool]')]
      .map(button=>[button.getAttribute('data-tool'),button.getAttribute('aria-keyshortcuts')])
    running=await openExercise('/editor')
    const authoring=toolbar(running.host)
    expect(authoring).toContainEqual(['perpendicular-line','Y'])
    expect(authoring.length).toBeGreaterThan(15)
    running.app.unmount()
    running.host.remove()
    running=await openExercise('/ejercicio/construcciones-mediatriz-01/paso/2')
    expect(toolbar(running.host)).toEqual(authoring)
    expect(running.host.querySelector('.canvas-wrap .canvas-zoom [aria-label="Ajustar dibujo"]')).not.toBeNull()
    expect(running.host.querySelectorAll('.canvas-wrap .canvas-zoom [aria-label^="Centrar vista"]').length).toBe(1)
  })

  it('ajusta la regla y guarda una marca en el dibujo', async () => {
    running=await openExercise('/editor')
    const {host,editor}=running
    host.querySelector<HTMLButtonElement>('[aria-label="Regla para medir"]')!.click()
    await nextTick()
    host.querySelector('.drawing-canvas')!.dispatchEvent(new MouseEvent('pointerdown',{clientX:40,clientY:40,bubbles:true}))
    const panel=host.querySelector('[aria-label="Ajustes de medición"]')!
    const input=panel.querySelector<HTMLInputElement>('input')!
    input.value='30'
    input.dispatchEvent(new Event('input',{bubbles:true}))
    input.dispatchEvent(new Event('change',{bubbles:true}))
    await nextTick()
    expect(Number(host.querySelector('.measurement-ruler rect')?.getAttribute('width'))).toBeCloseTo(30)
    panel.querySelector<HTMLButtonElement>('button')!.click()
    expect(editor.project.operations.at(-1)?.type).toBe('create-point')
  })

  it('muestra Aa una sola vez bajo el lienzo y separa el etiquetado de las puntas',async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    editor.setTool('segment')
    await nextTick()
    const canvas=host.querySelector('.drawing-canvas')!
    const toolbar=host.querySelector('.canvas-modifiers')!
    expect(canvas.compareDocumentPosition(toolbar)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const mode=toolbar.querySelector<HTMLSelectElement>('[aria-label="Tipo de etiquetado"]')!
    expect(host.querySelectorAll('.floating-tools .label-mode-control, .canvas-modifiers .label-mode-control')).toHaveLength(1)
    expect(toolbar.querySelector('.line-style-controls')!.compareDocumentPosition(mode)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(mode.value).toBe('upper')
    mode.value='number'
    mode.dispatchEvent(new Event('change'))
    const tip=toolbar.querySelector<HTMLSelectElement>('[aria-label="Punta inicial"]')!
    expect([...tip.options].some(option=>option.value==='letter')).toBe(false)
    tip.value='ring'
    tip.dispatchEvent(new Event('change'))
    for(const clientX of [30,110])canvas.dispatchEvent(new MouseEvent('pointerdown',{clientX,clientY:45,bubbles:true}))
    await nextTick()
    expect(editor.segments[0][1].marks).toMatchObject({from:'ring',labelMode:'number'})
    expect([...canvas.querySelectorAll('.segment-end-label')].map(node=>node.textContent)).toEqual(['1','2'])
    editor.setTool('point')
    await nextTick()
    mode.value='none'
    mode.dispatchEvent(new Event('change'))
    canvas.dispatchEvent(new MouseEvent('pointerdown',{clientX:240,clientY:100,bubbles:true}))
    const point=editor.points.at(-1)?.[1]
    expect(point).toMatchObject({label:'',showPoint:true})
    editor.setTool('select')
    editor.setSelection(null)
    await nextTick()
    expect(canvas.querySelectorAll('.point-dot-shape')).toHaveLength(1)
  })

  it('arrastra el tirador de un óvalo y deshace toda la edición de una vez',async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    const id=editor.addConic({kind:'ellipse',origin:[0,0],a:20,b:10})!
    editor.setSelection(id)
    await nextTick()
    const canvas=host.querySelector('.drawing-canvas')!
    const major=canvas.querySelector('[data-curve-grip="major"]')!
    const [left,top,width]=canvas.getAttribute('viewBox')!.split(' ').map(Number)
    const units=width/900
    function pointer(target:Element,type:string,x:number){
      const event=new MouseEvent(type,{bubbles:true,clientX:(x-left)/units,clientY:-top/units})
      Object.defineProperty(event,'pointerId',{value:1})
      target.dispatchEvent(event)
    }
    pointer(major,'pointerdown',20)
    pointer(canvas,'pointermove',25)
    pointer(canvas,'pointermove',28)
    await nextTick()
    expect(editor.project.scene.entities[id]).toMatchObject({curve:{a:20,b:10}})
    expect(major.getAttribute('transform')).not.toBe('translate(20 0)')
    pointer(canvas,'pointerup',28)
    const ellipse=editor.project.scene.entities[id]
    if(ellipse.type!=='conic'||ellipse.curve.kind!=='ellipse')throw new Error('Falta la elipse')
    expect(ellipse.curve.a).toBeCloseTo(28,0)
    expect(ellipse.curve.b).toBe(10)
    editor.undo()
    expect(editor.project.scene.entities[id]).toMatchObject({curve:{a:20,b:10}})
  })

  it('previsualiza y confirma un pentágono con el segundo clic y permite cambiar los lados', async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    host.querySelector<HTMLButtonElement>('[data-tool="polygon"]')!.click()
    await nextTick()
    const canvas=host.querySelector('.drawing-canvas')!
    canvas.dispatchEvent(new MouseEvent('pointerdown',{clientX:200,clientY:140,bubbles:true}))
    await nextTick()
    expect(editor.selectedId).toBeNull()
    expect(canvas.querySelector('.arc-preview')).toBeNull()
    const vertex = {clientX:300,clientY:140,bubbles:true}
    canvas.dispatchEvent(new MouseEvent('pointermove',vertex))
    await nextTick()
    expect(editor.selectedId).toBeNull()
    expect(canvas.querySelector('.arc-preview')?.getAttribute('d')).toMatch(/^M.*Z$/)
    canvas.dispatchEvent(new MouseEvent('pointerdown',vertex))
    await nextTick()
    const id=editor.selectedId!
    expect(editor.project.scene.entities[id]).toMatchObject({type:'polygon',polygon:{kind:'regular',sides:5}})
    const entity=editor.project.scene.entities[id]
    if(entity.type!=='polygon'||entity.polygon.kind!=='regular')throw new Error('Falta el pentágono')
    const width=Number(canvas.getAttribute('viewBox')!.split(' ')[2])
    expect(entity.polygon.vertex[0]-entity.polygon.center[0]).toBeCloseTo(100*width/900)
    expect(canvas.querySelectorAll('[data-curve-grip]')).toHaveLength(5)
    expect(canvas.querySelector(`[data-path-id="${id}"]`)?.getAttribute('d')).toMatch(/^M.*Z$/)
    const properties=host.querySelector('.object-modifiers form')!
    const field=properties.querySelector<HTMLInputElement>('input[type=number]')!
    field.value='7'
    field.dispatchEvent(new Event('input',{bubbles:true}))
    properties.dispatchEvent(new Event('submit',{cancelable:true}))
    await nextTick()
    expect(canvas.querySelectorAll('[data-curve-grip]')).toHaveLength(7)
    editor.undo()
    expect(editor.project.scene.entities[id]).toMatchObject({polygon:{sides:5}})
  })

  it('distingue dos clics cercanos al marcar el radio con ajuste a cuadrícula', async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    editor.setGrid({step:10,style:'lines',snap:true})
    editor.snapToGrid=true
    host.querySelector<HTMLButtonElement>('[data-tool="polygon"]')!.click()
    await nextTick()
    const canvas=host.querySelector('.drawing-canvas')!
    const [left,top,width]=canvas.getAttribute('viewBox')!.split(/\s+/).map(Number)
    const click=(x:number)=>canvas.dispatchEvent(new MouseEvent('pointerdown',{
      clientX:(x-left)*900/width,clientY:-top*900/width,bubbles:true,
    }))
    click(1.5)
    click(1.5)
    expect(editor.selectedId).toBeNull()
    click(4)
    expect(editor.project.scene.entities[editor.selectedId!]).toMatchObject({
      type:'polygon', polygon:{kind:'regular',center:[0,0]},
    })
  })

  it.each([
    ['conic','elipse'],
    ['polygon','rectángulo'],
  ])('mantiene la figura como borrador hasta confirmar el tamaño de %s (%s)', async (tool) => {
    running=await openExercise('/editor')
    const {host,editor}=running
    host.querySelector<HTMLButtonElement>(`[data-tool="${tool}"]`)!.click()
    await nextTick()
    if(tool==='polygon'){
      const mode=host.querySelector<HTMLSelectElement>('[aria-label="Modificadores del polígono"] select')!
      mode.value='rectangle'
      mode.dispatchEvent(new Event('change'))
      await nextTick()
    }
    const canvas=host.querySelector('.drawing-canvas')!
    const units=Number(canvas.getAttribute('viewBox')!.split(' ')[2])/900
    const pointer=(type:string,clientX:number,clientY:number)=>canvas.dispatchEvent(
      new MouseEvent(type,{clientX,clientY,bubbles:true}),
    )
    pointer('pointerdown',200,140)
    pointer('pointermove',240,120)
    await nextTick()
    const before=canvas.querySelector('.arc-preview')?.getAttribute('d')
    expect(before).toMatch(/^M.*Z$/)
    pointer('pointermove',280,100)
    await nextTick()
    const resized=canvas.querySelector('.arc-preview')?.getAttribute('d')
    expect(resized).toMatch(/^M.*Z$/)
    expect(resized).not.toBe(before)
    expect(editor.project.operations).toHaveLength(0)
    pointer('pointerdown',280,100)
    await nextTick()
    expect(canvas.querySelector(`[data-path-id="${editor.selectedId}"]`)?.getAttribute('d')).toBe(resized)
    const entity=editor.project.scene.entities[editor.selectedId!]
    if(tool==='conic'){
      if(entity?.type!=='conic'||entity.curve.kind!=='ellipse')throw new Error('Falta la elipse')
      expect(entity.curve.a).toBeCloseTo(Math.hypot(80,40)*units)
      expect(entity.curve.b/entity.curve.a).toBeCloseTo(28/42)
    }else expect(entity).toMatchObject({type:'polygon',polygon:{kind:'rectangle',angle:0}})
    expect(editor.project.operations).toHaveLength(1)
  })

  it('dimensiona cada circunferencia con el cursor aunque hubiera una abertura guardada', async()=>{
    localStorage.setItem('geodietrix-studio:preference:compass-opening', '80')
    running=await openExercise('/editor')
    const {host,editor}=running
    host.querySelector<HTMLButtonElement>('[data-tool="circle"]')!.click()
    await nextTick()
    const canvas=host.querySelector('.drawing-canvas')!
    const [left,top,width]=canvas.getAttribute('viewBox')!.split(/\s+/).map(Number)
    const at=(type:string,x:number,y:number)=>canvas.dispatchEvent(new MouseEvent(type,{
      clientX:(x-left)*900/width,clientY:(-y-top)*900/width,bubbles:true,altKey:true,
    }))
    const field=host.querySelector<HTMLInputElement>('input[placeholder="Con el cursor"]')!
    field.value='17'
    field.dispatchEvent(new Event('input',{bubbles:true}))
    const circles=()=>Object.values(editor.project.scene.entities).filter(item=>item.type==='circle')
    for(const [x,radius] of [[-60,17],[0,24],[80,40]]){
      const before=circles().length
      at('pointerdown',x,0)
      expect(circles()).toHaveLength(before)
      at('pointermove',x+radius+Number(before===0)*12,0)
      await nextTick()
      expect(Number(canvas.querySelector('.circle-preview')?.getAttribute('r'))).toBeCloseTo(radius)
      at('pointerdown',x+radius+Number(before===0)*12,0)
      await nextTick()
      expect(circles()).toHaveLength(before+1)
      expect(circles().at(-1)).toMatchObject({radius:expect.closeTo(radius)})
    }
    const openingButton=()=>[...host.querySelectorAll<HTMLButtonElement>('.coordinate-form button')]
      .find(button=>button.textContent?.includes('abertura'))!
    openingButton().click()
    await nextTick()
    at('pointerdown',-105,30)
    at('pointermove',-75,30)
    await nextTick()
    expect(Number(canvas.querySelector('.circle-preview')?.getAttribute('r'))).toBeCloseTo(40)
    openingButton().click()
    await nextTick()
    expect(Number(canvas.querySelector('.circle-preview')?.getAttribute('r'))).toBeCloseTo(30)
  })

  it('permite dimensionar entre pasos grandes de la cuadrícula sin aceptar dos clics idénticos', async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    editor.setGrid({step:100,style:'lines',snap:true})
    editor.snapToGrid=true
    host.querySelector<HTMLButtonElement>('[data-tool="circle"]')!.click()
    await nextTick()
    const canvas=host.querySelector('.drawing-canvas')!
    const [left,top,width]=canvas.getAttribute('viewBox')!.split(/\s+/).map(Number)
    const at=(type:string,x:number)=>canvas.dispatchEvent(new MouseEvent(type,{
      clientX:(x-left)*900/width,clientY:-top*900/width,bubbles:true,
    }))
    at('pointerdown',10)
    at('pointerdown',10)
    expect(editor.project.operations).toHaveLength(0)
    at('pointermove',23)
    await nextTick()
    expect(Number(canvas.querySelector('.circle-preview')?.getAttribute('r'))).toBeCloseTo(23)
    at('pointerdown',23)
    expect(Object.values(editor.project.scene.entities).find(item=>item.type==='circle')).toMatchObject({
      radius:expect.closeTo(23),
    })
  })

  it('abre el compás, previsualiza un arco mayor y guarda referencias exactas en un solo cambio', async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    host.querySelector<HTMLButtonElement>('[data-tool="arc"]')!.click()
    await nextTick()
    const canvas=host.querySelector('.drawing-canvas')!
    const [left,top,width]=canvas.getAttribute('viewBox')!.split(/\s+/).map(Number)
    const at=(type:string,x:number,y:number)=>canvas.dispatchEvent(new MouseEvent(type,{
      clientX:(x-left)*900/width,clientY:(-y-top)*900/width,bubbles:true,
    }))
    at('pointerdown',0,0)
    at('pointermove',20,0)
    await nextTick()
    expect(Number(canvas.querySelector('.arc-radius-guide')?.getAttribute('r'))).toBeCloseTo(20)
    at('pointerdown',20,0)
    at('pointermove',0,24)
    at('pointermove',-23,0)
    at('pointermove',0,-30)
    await nextTick()
    expect(canvas.querySelector('.arc-radius-guide')).toBeNull()
    expect(canvas.querySelector('[data-arc-draft]')?.getAttribute('d')).toMatch(/A20.* 0 1 1 /)
    expect(editor.project.operations).toHaveLength(0)
    at('pointerdown',0,-30)
    const result=editor.project.scene.entities[editor.selectedId!]
    expect(result).toMatchObject({type:'arc',ccw:true,arc:{degrees:expect.closeTo(270)}})
    if(result.type!=='arc')throw new Error('Falta el arco')
    expect(editor.project.scene.entities[result.to]).toMatchObject({at:[expect.closeTo(0),expect.closeTo(-20)]})
    at('pointerdown',70,0)
    at('pointermove',106,0)
    await nextTick()
    expect(Number(canvas.querySelector('.arc-radius-guide')?.getAttribute('r'))).toBeCloseTo(36)
    at('pointerdown',106,0)
    at('pointermove',70,50)
    at('pointerdown',70,50)
    const second=editor.project.scene.entities[editor.selectedId!]
    if(second.type!=='arc')throw new Error('Falta el segundo arco')
    expect(editor.project.scene.entities[second.to]).toMatchObject({at:[expect.closeTo(70),expect.closeTo(36)]})
    editor.undo()
    editor.undo()
    expect(editor.project.operations).toHaveLength(0)
  })

  it('permite elegir Aa antes de dibujar y actualizar el etiquetado de una recta', async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    const choose=(tool:string)=>host.querySelector<HTMLButtonElement>(`[data-tool="${tool}"]`)!.click()
    const setMode=(value:string)=>{
      const field=host.querySelector<HTMLSelectElement>('select[aria-label="Tipo de etiquetado"]')!
      field.value=value
      field.dispatchEvent(new Event('change',{bubbles:true}))
    }
    const canvas=host.querySelector('.drawing-canvas')!
    const at=(x:number,y:number)=>{
      const [left,top,width]=canvas.getAttribute('viewBox')!.split(/\s+/).map(Number)
      canvas.dispatchEvent(new MouseEvent('pointerdown',{
        clientX:(x-left)*900/width,clientY:(-y-top)*900/width,bubbles:true,altKey:true,
      }))
    }
    choose('segment')
    await nextTick()
    expect(host.querySelector('.canvas-modifiers .label-mode-control')?.textContent).toContain('Aa')
    setMode('none')
    at(-45,-15)
    at(-20,-15)
    await nextTick()
    expect(canvas.querySelectorAll('.segment-end-label,.point-label')).toHaveLength(0)

    choose('line')
    await nextTick()
    setMode('lower')
    at(0,20)
    at(30,40)
    await nextTick()
    expect(editor.lines[0][1].marks).toEqual({labelMode:'lower'})
    expect([...canvas.querySelectorAll('.segment-end-label')].map(node=>node.textContent)).toEqual([
      expect.stringMatching(/^[a-z]+$/), expect.stringMatching(/^[a-z]+$/),
    ])
    choose('select')
    editor.setSelection(editor.lines[0][0])
    await nextTick()
    setMode('none')
    await nextTick()
    expect(canvas.querySelectorAll('.segment-end-label,.point-label')).toHaveLength(0)
    setMode('number')
    await nextTick()
    expect(editor.lines[0][1].marks?.labelMode).toBe('number')
    expect([...canvas.querySelectorAll('.segment-end-label')].map(node=>node.textContent)).toEqual([
      expect.stringMatching(/^\d+$/), expect.stringMatching(/^\d+$/),
    ])
  })

  it('permite poner y quitar la etiqueta de referencia de una circunferencia', async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    const center=editor.addPoint([0,0],'none')
    const circle=editor.addCircleWithRadius(center,20)!
    editor.setSelection(circle)
    await nextTick()
    const mode=host.querySelector<HTMLSelectElement>('select[aria-label="Tipo de etiquetado · Centro"]')!
    expect(mode.value).toBe('none')
    mode.value='number'
    mode.dispatchEvent(new Event('change'))
    await nextTick()
    expect(host.querySelector('.point-label')?.textContent).toBe('1')
    mode.value='none'
    mode.dispatchEvent(new Event('change'))
    await nextTick()
    expect(host.querySelector('.point-label')).toBeNull()
    expect(host.querySelector('.point-dot-shape')).not.toBeNull()
    expect(editor.project.operations.find(op=>op.outputs[0].id===center)?.outputs[0].label).toBe('')
  })

  it('dibuja un círculo con un solo nombre y limpia su centro auxiliar al borrarlo', async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    const choose=(tool:string)=>host.querySelector<HTMLButtonElement>(`[data-tool="${tool}"]`)!.click()
    choose('circle')
    await nextTick()
    expect(host.querySelector('.canvas-modifiers [aria-label="Tipo de etiquetado"]')).not.toBeNull()
    const canvas=host.querySelector('.drawing-canvas')!
    const at=(x:number,y:number)=>{
      const [left,top,width]=canvas.getAttribute('viewBox')!.split(/\s+/).map(Number)
      canvas.dispatchEvent(new MouseEvent('pointerdown',{
        clientX:(x-left)*900/width,clientY:(-y-top)*900/width,bubbles:true,altKey:true,
      }))
    }
    at(0,0)
    expect(editor.project.operations).toHaveLength(0)
    at(24,0)
    await nextTick()
    expect([...canvas.querySelectorAll('.point-label')].map(node=>node.textContent)).toEqual(['A'])
    expect(editor.points).toHaveLength(1)
    choose('erase')
    at(24,0)
    expect(editor.project.operations).toHaveLength(0)
    expect(editor.points).toHaveLength(0)
    editor.undo()
    expect(editor.circles).toHaveLength(1)
    expect(editor.points).toHaveLength(1)
  })

  it('confirma un segmento de ángulo desde el HUD y muestra sus cotas dinámicas', async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    const choose=(tool:string)=>host.querySelector<HTMLButtonElement>(`[data-tool="${tool}"]`)!.click()
    const update=(field:HTMLInputElement|HTMLSelectElement,value:string)=>{
      field.value=value
      field.dispatchEvent(new Event(field instanceof HTMLSelectElement?'change':'input',{bubbles:true}))
    }
    editor.addLine(editor.addPoint([-60,0]),editor.addPoint([60,0]))
    const initialOperations=editor.project.operations.length
    const style={color:'#a4326c',dash:'dashed' as const,widthMm:.5}
    editor.setStrokePaint(style,'result')
    choose('angle-segment')
    await nextTick()
    const canvas=host.querySelector('.drawing-canvas')!
    const [left,top,width]=canvas.getAttribute('viewBox')!.split(/\s+/).map(Number)
    const at=(type:string,x:number,y:number)=>canvas.dispatchEvent(new MouseEvent(type,{
      clientX:(x-left)*900/width,clientY:(-y-top)*900/width,bubbles:true,
    }))
    at('pointerdown',0,0)
    await nextTick()
    expect(canvas.querySelector('.angle-carrier-fixed')).not.toBeNull()
    expect(canvas.querySelector('.polar-preview')).toBeNull()
    at('pointerdown',-25,15)
    at('pointermove',32,12)
    await nextTick()
    expect(editor.project.operations).toHaveLength(initialOperations)
    expect(canvas.querySelector('.polar-angle-arc')).not.toBeNull()
    const hud=host.querySelector<HTMLFormElement>('.polar-input')!
    const [length, angle]=hud.querySelectorAll('input')
    update(length,'40')
    update(angle,'90')
    hud.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))
    const segment=Object.values(editor.project.scene.entities).find(entity=>entity.type==='segment')!
    if(segment.type!=='segment')throw new Error('Falta el segmento')
    expect(editor.project.scene.entities[segment.from]).toMatchObject({at:[expect.closeTo(-25),expect.closeTo(15)]})
    expect(editor.project.scene.entities[segment.to]).toMatchObject({at:[expect.closeTo(-25),expect.closeTo(55)]})
    expect(segment.style).toMatchObject(style)
    await nextTick()
    expect(canvas.querySelector('.polar-preview')).toBeNull()
    choose('point')
    at('pointermove',-25,35)
    await nextTick()
    expect(canvas.querySelector('[data-snap-kind="midpoint"]')).not.toBeNull()
    choose('measurement-hud')
    at('pointermove',-25,39)
    await nextTick()
    expect(host.querySelector('.measurement-hud')?.textContent).toContain('Longitud 40 mm · Ángulo 90°')
    const polygon=editor.addPolygon({kind:'regular',center:[50,0],vertex:[65,0],sides:5})!
    choose('fill')
    await nextTick()
    update([...host.querySelectorAll('select')].find(select=>select.querySelector('option[value="hatch"]'))!,'hatch')
    await nextTick()
    at('pointerdown',50,0)
    expect(editor.project.scene.entities[polygon].style).toMatchObject({fill:true,hatch:{angle:45,spacing:3}})
    await nextTick()
    expect(canvas.querySelector('pattern[patternTransform="rotate(45)"]')).not.toBeNull()
    expect(canvas.querySelector(`[data-path-id="${polygon}"]`)?.getAttribute('style')).toContain('url(')
  })

  it('ajusta la tangente de un vértice y deshace el cambio de la curva',async()=>{
    running=await openExercise('/editor')
    const {host,editor}=running
    const id=editor.addClosedCurve([[-25,-10],[25,-10],[0,30]])!
    editor.setSelection(id)
    await nextTick()
    const canvas=host.querySelector('.drawing-canvas')!
    expect(canvas.querySelectorAll('.spline-guide')).toHaveLength(3)
    const path=canvas.querySelector(`[data-path-id="${id}"]`)!
    const initial=path.getAttribute('d')
    canvas.querySelector('[data-curve-grip="tangent-0"]')!.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))
    await nextTick()
    expect(path.getAttribute('d')).not.toBe(initial)
    expect(editor.project.operations.at(-1)?.params?.handles).toMatchObject([[expect.any(Number),expect.any(Number)],null,null])
    editor.undo()
    await nextTick()
    expect(path.getAttribute('d')).toBe(initial)
  })
})
