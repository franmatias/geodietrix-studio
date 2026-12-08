import { describe, expect, it } from 'vitest'
import { closedCurvePath, sampleClosedCurve } from './annotations'
import { isocircle } from './conic'
import { usePolylineDraft } from './polyline-draft'
import { emptyEdge, edgeAt, offsetPolyline, polyArc, polylineGeometry, roundPolyline, splitPolyEdge, throughBulge, type Polyline } from './polyline'

const rectangle:Polyline={vertices:[[0,0],[20,0],[20,12],[0,12]],edges:Array.from({length:4},()=>({...emptyEdge})),closed:true}

describe('geometría CAD',()=>{
  it('aplica las cotas relativas, permite retroceder y cierra sin repetir el origen',()=>{
    let result:Polyline|undefined
    const draft=usePolylineDraft(polyline=>{result=polyline;return true},()=>{})
    draft.addPoint([0,0])
    draft.addPoint([10,1],true)
    expect(draft.shape.value.vertices[1][1]).toBe(0)
    draft.undo()
    draft.length.value=10;draft.degrees.value=0
    draft.addPoint([5,2])
    draft.length.value=10;draft.degrees.value=90
    draft.addPoint([2,4])
    draft.length.value=Math.sqrt(200);draft.degrees.value=135
    draft.addPoint([3,5])
    expect(result?.closed).toBe(true)
    expect(result?.vertices).toHaveLength(3)
    expect(result?.vertices[2][1]).toBeCloseTo(10)
  })
  it('proyecta el radio en los tres planos con la reducción ortogonal opcional',()=>{
    for(const [plane,angle] of [['xy',0],['xz',Math.PI/3],['yz',-Math.PI/3]] as const){
      expect(isocircle([3,5],12,plane,true)).toMatchObject({kind:'ellipse',origin:[3,5],a:12,b:12/Math.sqrt(3),angle})
      expect(isocircle([3,5],12,plane)).toMatchObject({a:12*Math.sqrt(3/2),angle})
    }
  })
  it('ajusta localmente el tramo racional y conserva el cierre y la lectura de curvas anteriores',()=>{
    const v=rectangle.vertices, handles=[[4,-4],null,null,null] as const
    const original=closedCurvePath(v,handles)
    expect(original).toMatch(/^M.*C.*Z$/)
    const uniform=sampleClosedCurve(v,handles,[1,1,1,1]), weighted=sampleClosedCurve(v,handles,[1,4,1,1])
    expect(weighted[0]).toEqual(v[0])
    expect(weighted[16][0]).toBeGreaterThan(uniform[16][0])
    expect(weighted.slice(64)).toEqual(uniform.slice(64))
    expect(closedCurvePath(v,handles,[1,4,1,1])).toMatch(/^M.*L.*Z$/)
  })
  it('conserva el radio y la anchura al insertar un vértice en un arco',()=>{
    const a:[number,number]=[0,0],m:[number,number]=[5,-5],b:[number,number]=[10,0]
    const bulge=throughBulge(a,m,b)!
    expect(bulge).toBeCloseTo(1)
    expect(edgeAt(a,b,bulge,.5)[1]).toBeCloseTo(-5)
    const split=splitPolyEdge({closed:false,vertices:[a,b],edges:[{bulge,startWidth:1,endWidth:3}]},0)!
    expect(split.edges.map(e=>[e.startWidth,e.endWidth])).toEqual([[1,2],[2,3]])
    expect(polyArc(split.vertices[0],split.vertices[1],split.edges[0].bulge)?.radius).toBeCloseTo(5)
    expect(polylineGeometry(split).widths).toHaveLength(2)
  })
  it('empalma, achaflana y desfasa con medidas verificables',()=>{
    const rounded=roundPolyline(rectangle,1,3,true)!
    expect(rounded.vertices).toEqual([[0,0],[17,0],[20,3],[20,12],[0,12]])
    expect(polyArc(rounded.vertices[1],rounded.vertices[2],rounded.edges[1].bulge)?.radius).toBeCloseTo(3)
    expect(roundPolyline(rectangle,null,2,false)?.vertices).toHaveLength(8)
    expect(roundPolyline(rectangle,null,8,true)).toBeNull()
    expect(offsetPolyline(rectangle,2)?.vertices).toEqual([[-2,-2],[22,-2],[22,14],[-2,14]])
    expect(offsetPolyline(rectangle,-2)?.vertices).toEqual([[2,2],[18,2],[18,10],[2,10]])
    expect(offsetPolyline(rectangle,-8)).toBeNull()
    const curved:Polyline={closed:false,vertices:[[0,0],[10,0],[20,10]],edges:[{...emptyEdge},{...emptyEdge,bulge:-.2}]}
    const joined=roundPolyline(curved,1,2,true)!
    expect(polyArc(joined.vertices[1],joined.vertices[2],joined.edges[1].bulge)?.radius).toBeCloseTo(2)
    expect(joined.edges[2].bulge).toBeLessThan(0)
  })
})
