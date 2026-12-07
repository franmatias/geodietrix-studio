import { describe, expect, it, vi } from 'vitest'
import { canvasGestures } from './canvas-gestures'
import type { Camera } from './viewport'

const pointer = (pointerType: string,pointerId: number,timeStamp: number,extra: Partial<PointerEvent> = {}) =>
  ({pointerType,pointerId,timeStamp,width:10,height:10,clientX:0,clientY:0,type:'pointerdown',...extra}) as PointerEvent

describe('gestos táctiles del lienzo', () => {
  function setup() {
    let camera: Camera = {center:[0,0],zoom:1}
    const surface = {setPointerCapture:vi.fn(),hasPointerCapture:()=>true,releasePointerCapture:vi.fn()}
    const element = surface as unknown as SVGSVGElement
    const gestures = canvasGestures(()=>camera,next=>{camera=next},()=>1,(x,y)=>[x,y])
    return {element,surface,gestures,camera:()=>camera}
  }

  it('mantiene el rechazo de palma mientras el lápiz permanece apoyado', () => {
    const {element,surface,gestures}=setup()
    gestures.down(pointer('touch',1,10),element)
    gestures.down(pointer('pen',2,20),element)
    expect(surface.releasePointerCapture).toHaveBeenCalledWith(1)
    gestures.down(pointer('touch',3,1500),element)
    expect(gestures.end(pointer('touch',3,1510,{type:'pointerup'})).tap).toBeUndefined()
    gestures.end(pointer('pen',2,2000,{type:'pointerup'}))
    gestures.down(pointer('touch',4,2200),element)
    expect(gestures.end(pointer('touch',4,2210,{type:'pointerup'})).tap).toBeUndefined()
    gestures.down(pointer('touch',5,2400),element)
    expect(gestures.end(pointer('touch',5,2410,{type:'pointerup'})).tap?.pointerId).toBe(5)
  })

  it('conserva un toque legítimo si se levanta antes un contacto rechazado', () => {
    const {element,gestures}=setup()
    gestures.down(pointer('touch',1,0),element)
    gestures.down(pointer('touch',2,1,{width:55}),element)
    gestures.end(pointer('touch',2,2,{type:'pointerup'}))
    expect(gestures.end(pointer('touch',1,3,{type:'pointerup'})).tap?.pointerId).toBe(1)
  })

  it('hace zoom con dos dedos sin producir un clic', () => {
    const {element,gestures,camera}=setup()
    gestures.down(pointer('touch',1,0),element)
    gestures.down(pointer('touch',2,10,{clientX:20}),element)
    gestures.move(pointer('touch',2,20,{clientX:40,type:'pointermove'}))
    expect(camera().zoom).toBe(2)
    expect(gestures.end(pointer('touch',1,30,{type:'pointerup'})).tap).toBeUndefined()
    expect(gestures.end(pointer('touch',2,40,{type:'pointerup'})).tap).toBeUndefined()
  })
})
