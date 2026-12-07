import { describe, expect, it } from 'vitest'
import { add, type Point } from '../content/plane-construction'
import { angleTargets, bearing, contactLine, coupling, draftingTrianglesOverlap, evaluateBoard, healthOutline, insideSlot, lineMark,
  linkTemplate, poseToPaper, projectOn, radial, turnGap, type Mark, type Pose } from './drafting-board'

const state = (marks:Mark[] = []) => ({marks,debris:[],smudges:[],protectedErase:0,
  usedProtractor:false,measuredAngle:false,scaleRead:false,distance:null,angle:null})

describe('evaluación del taller de dibujo',()=>{
  it('mantiene el vértice de apoyo al girar y exige trazos únicos hechos con el patín',()=>{
    const bevel:Pose={at:[136,129],angle:45}
    const support=poseToPaper(coupling(bevel,42,false),[68,0])
    expect(draftingTrianglesOverlap(bevel,{...bevel})).toBe(true)
    expect(draftingTrianglesOverlap(bevel,coupling(bevel,42,false))).toBe(false)
    expect(draftingTrianglesOverlap(bevel,coupling(bevel,42,true))).toBe(false)
    expect(support[0]).toBeCloseTo(poseToPaper(coupling(bevel,42,true),[68,0])[0],10)
    expect(support[1]).toBeCloseTo(poseToPaper(coupling(bevel,42,true),[68,0])[1],10)
    const strokes=[24,32,40,48,56].flatMap(slide=>['base','lateral'].map(edge=>{
      const [a,b]=contactLine(coupling(bevel,slide,false),edge as 'base'|'lateral')
      return {...lineMark(a,b),tool:'escuadra' as const,coupled:true}
    }))
    expect(evaluateBoard('paralelas',state(strokes)).every(check=>check.pass)).toBe(true)
    expect(evaluateBoard('paralelas',state(strokes.map(s=>({...s,coupled:false})))).some(check=>check.pass)).toBe(false)
    expect(evaluateBoard('paralelas',state(Array(10).fill(strokes[0]))).some(check=>check.pass)).toBe(false)
  })

  it('valida ambos ángulos y registra el uso del transportador',()=>{
    const marks=angleTargets.map(({point,angle})=>({...lineMark(point,radial(point,32,angle)),combination:angle}))
    expect(evaluateBoard('angulos',state(marks)).every(check=>check.pass)).toBe(true)
    expect(evaluateBoard('angulos',{...state(marks),usedProtractor:true}).at(-1)?.pass).toBe(false)
    expect(evaluateBoard('angulos',state(marks.map(mark=>({...mark,a:add(mark.a,[2,0])})))).slice(0,2).every(check=>!check.pass)).toBe(true)
  })

  it('verifica ambos contactos del compás y rechaza un trazo desplazado',()=>{
    const {center,radius,tangencies}=linkTemplate
    const start=bearing(center,tangencies[0])
    const arc={type:'arc' as const,c:center,radius,start,sweep:turnGap(start,bearing(center,tangencies[1])),lead:'HB' as const}
    const marks=[lineMark([1,1],[2,2],'2H'),lineMark([2,4],[5,4],'2H'),arc]
    expect(evaluateBoard('enlace',state(marks)).every(check=>check.pass)).toBe(true)
    const shifted={...arc,start:start+2}
    expect(evaluateBoard('enlace',state([...marks.slice(0,2),shifted])).at(-1)?.pass).toBe(false)
  })

  it('evalúa lecturas calibradas y preservación de aristas en la limpieza',()=>{
    expect(evaluateBoard('medidas',{...state(),scaleRead:true,measuredAngle:true,distance:1.9,angle:111}).every(check=>check.pass)).toBe(true)
    expect(evaluateBoard('medidas',{...state(),scaleRead:true,measuredAngle:true,distance:1.91,angle:110.9}).every(check=>!check.pass)).toBe(true)
    expect(evaluateBoard('limpieza',{...state(healthOutline),protectedErase:5}).every(check=>check.pass)).toBe(true)
    expect(evaluateBoard('limpieza',{...state(healthOutline.slice(1)),protectedErase:5})[1].pass).toBe(false)
    const shield:Pose={at:[42,60],angle:20}
    expect(insideSlot(shield,poseToPaper(shield,[8,1]))).toBe(true)
    expect(insideSlot(shield,poseToPaper(shield,[0,4]))).toBe(false)
    const p:Point=projectOn([3,5],[0,0],[6,0],true)
    expect(p).toEqual([3,0])
  })
})
