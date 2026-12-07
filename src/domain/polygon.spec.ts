import { describe, expect, it } from 'vitest'
import { movePolygonVertex, PolygonSchema, polygonVertices, rectangleOnSide, transformPolygon, type Polygon } from './polygon'
import type { Coordinates } from './project'

const length=(a:Coordinates,b:Coordinates)=>Math.hypot(b[0]-a[0],b[1]-a[1])

describe('polígonos planos',()=>{
  it('mantiene los lados iguales al arrastrar cualquier vértice, incluso con 360 lados',()=>{
    for (const sides of [3,4,5,11,360]) {
      const regular:Polygon={kind:'regular',center:[4,3],vertex:[14,3],sides}
      const moved=movePolygonVertex(regular,sides-1,[10,18])!
      const vertices=polygonVertices(moved)
      expect(vertices).toHaveLength(sides)
      expect(vertices.at(-1)?.[0]).toBeCloseTo(10)
      expect(vertices.at(-1)?.[1]).toBeCloseTo(18)
      const side=length(vertices[0],vertices[1])
      for (const [i,vertex] of vertices.entries())expect(length(vertex,vertices[(i+1)%sides])).toBeCloseTo(side,9)
    }
  })

  it('conserva el ángulo recto y fija la esquina opuesta al editar cada vértice',()=>{
    const shape=rectangleOnSide([4,1],[9,6],[1,8])
    const original=polygonVertices(shape)
    for(const i of [0,1,2,3]){
      const target:[number,number]=[original[i][0]+2,original[i][1]+3]
      const vertices=polygonVertices(movePolygonVertex(shape,i,target)!)
      const far=(i+2)%4
      expect(length(vertices[far],original[far])).toBeCloseTo(0,10)
      expect(length(vertices[i],target)).toBeCloseTo(0,10)
      const [a,b,c]=vertices
      expect((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])).toBeCloseTo(0,9)
    }
    const turned=polygonVertices(transformPolygon(shape,([x,y])=>[-y,x],Math.PI/2))
    for(const [i,[x,y]] of original.entries())expect(length(turned[i],[-y,x])).toBeCloseTo(0,9)
  })

  it('acepta los contornos cóncavos y rechaza el cruce al mover un vértice',()=>{
    const concave={kind:'free',vertices:[[0,0],[8,0],[4,2],[8,8],[0,8]]}
    expect(PolygonSchema.safeParse(concave).success).toBe(true)
    const square:Polygon={kind:'free',vertices:[[0,0],[8,0],[8,8],[0,8]]}
    expect(movePolygonVertex(square,1,[-5,5])).toBeNull()
    expect(movePolygonVertex(square,1,[10,1])).not.toBeNull()
  })
})
