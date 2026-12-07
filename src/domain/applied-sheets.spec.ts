import { describe, expect, it } from 'vitest'
import { appliedExercises, appliedSheets } from '../content/applied-sheets'
import { artworkPath, ends, type ArtworkStroke } from '../content/planar-artwork'
import { dot, norm, perpendicular, sub, unit, type Point } from '../content/plane-construction'
import { getExerciseSolutionState } from './exercise'

describe('láminas de geometría aplicada',()=>{
  it('reproduce 25 fichas con cotas y geometría finita',()=>{
    expect(appliedSheets).toHaveLength(25)
    expect(new Set(appliedSheets.map(sheet=>sheet.id)).size).toBe(25)
    const series=[...new Set(appliedSheets.map(sheet=>sheet.series))]
    expect(series.map(group=>appliedSheets.filter(sheet=>sheet.series===group).length)).toEqual([5,5,5,5,5])
    for(const [i,sheet] of appliedSheets.entries()){
      const item=appliedExercises[i]
      const steps=item.solutions[0].steps
      expect(steps.length,sheet.id).toBeGreaterThanOrEqual(5)
      const final=getExerciseSolutionState(item,steps.length)
      const vertices=Object.values(final.scene.entities).flatMap(e=>e.type==='point'?e.at:[])
      expect(vertices.every(Number.isFinite),sheet.id).toBe(true)
      expect(sheet.notes.length,sheet.id).toBeGreaterThanOrEqual(4)
      expect(artworkPath(sheet.stages.flatMap(stage=>stage.strokes)),sheet.id).not.toMatch(/NaN|Infinity/)
    }
  })

  it('cierra los perfiles de tangencia con continuidad en cada acuerdo',()=>{
    for(const sheet of appliedSheets.slice(0,5)){
      const strokes=sheet.stages.filter(stage=>!stage.guide)
        .flatMap(stage=>stage.strokes.filter(s=>s.type!=='circle'))
      const geometry=sheet.id.includes('biela')||sheet.id.includes('llave')
        ? strokes.slice(0,8):sheet.id.includes('gancho')||sheet.id.includes('leva')?strokes.slice(0,4):strokes
      const edges=geometry.map(s=>({s,points:s.type==='line'?[s.a,s.b]:ends(s)}))
      const tangent=(s:ArtworkStroke,p:Point):Point=>s.type==='line'?unit(sub(s.b,s.a)):unit(perpendicular(sub(p,s.center)))
      for(const [i,{s,points}] of edges.entries()){
        for(const p of points){
          const adjacent=edges.filter((other,j)=>i!==j&&other.points.some(end=>norm(sub(end,p))<1e-6))
          expect(adjacent,sheet.id).toHaveLength(1)
          expect(Math.abs(dot(tangent(s,p),tangent(adjacent[0].s,p))),sheet.id).toBeCloseTo(1,8)
        }
      }
    }
  })
})
