import { describe, expect, it } from 'vitest'
import { angleReferenceAt, objectSnap } from './object-snap'
import type { Entity, Project } from './project'

describe('referencias a objetos',()=>{
  const project:Project={schemaVersion:1,id:'snap',title:'Referencias',canvas:{base:'blank'},scene:{entities:{}},operations:[],updatedAt:new Date().toISOString()}
  const point=(at:[number,number]):Entity=>({type:'point',role:'data',label:'',at})
  project.scene.entities={
    a:point([0,0]),b:point([20,0]),c:point([15,-5]),d:point([15,10]),o:point([40,20]),
    horizontal:{type:'segment',role:'data',from:'a',to:'b'},
    vertical:{type:'segment',role:'data',from:'c',to:'d'},
    circle:{type:'circle',role:'data',center:'o',radius:5},
  }
  it('distingue extremos, puntos medios, centros y cruces bajo el cursor',()=>{
    expect(objectSnap(project,[.1,0],.4)).toMatchObject({kind:'endpoint',id:'a'})
    expect(objectSnap(project,[10,.2],.4)).toMatchObject({kind:'midpoint',at:[10,0]})
    expect(objectSnap(project,[15,.1],.4)).toMatchObject({kind:'intersection',at:[15,0]})
    expect(objectSnap(project,[39.9,20],.4)).toMatchObject({kind:'center',id:'o'})
  })
  it('calcula la perpendicular y la tangencia desde el origen del trazo',()=>{
    expect(objectSnap(project,[8,.1],.4,[8,5])).toMatchObject({kind:'perpendicular',at:[8,0]})
    expect(objectSnap(project,[42.5,24.3],.4,[50,20])).toMatchObject({kind:'tangent',at:[42.5,expect.closeTo(24.3301,3)]})
    expect(objectSnap(project,[42.5,24.3],.4)).toBeNull()
  })
  it('elige el cuerpo del segmento y proyecta el origen sobre la recta completa', () => {
    const withLine: Project = { ...project, scene: { entities: {
      ...project.scene.entities,
      p: point([30,30]), q: point([40,40]), diagonal: { type: 'line', role: 'data', from: 'p', to: 'q' },
    } } }
    expect(angleReferenceAt(withLine,[4,.3],.5,true)).toMatchObject({
      id:'horizontal', origin:{kind:'edge',at:[4,0]}, bearing:0,
    })
    expect(angleReferenceAt(withLine,[10,.3],.5,true)?.origin.kind).toBe('midpoint')
    expect(angleReferenceAt(withLine,[50,50.2],.5,true)).toMatchObject({
      id:'diagonal', origin:{kind:'edge',at:[expect.closeTo(50.1),expect.closeTo(50.1)]}, bearing:Math.PI/4,
    })
    expect(angleReferenceAt(withLine,[24,0],.5,true)).toBeNull()
  })
})
