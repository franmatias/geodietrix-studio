import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { solidExercises } from '../content/solid-exercises'
import { usePlayerStore } from '../stores/player'
import { exercisePrintProject, orthographicSheets, projectSheet, solidSheets, type PrintDrawing } from './printable-drawing'

function expectDrawable(drawing:PrintDrawing,id:string) {
  const {minX,maxX,minY,maxY}=drawing.bounds
  expect([minX,maxX,minY,maxY].every(Number.isFinite),id).toBe(true)
  expect(maxX,id).toBeGreaterThan(minX)
  expect(maxY,id).toBeGreaterThan(minY)
  for(const stroke of drawing.strokes) expect(stroke.path,id).not.toMatch(/NaN|Infinity|undefined/)
}

describe('láminas imprimibles del catálogo',()=>{
  const player=usePlayerStore(createPinia())

  it('encuadra los datos iniciales y la construcción final en todo el banco',()=>{
    expect(player.exercises).toHaveLength(378)
    for(const exercise of player.exercises){
      for(const solved of [false,true]){
        if(!solved&&exercise.statement.views){
          const drawings=orthographicSheets(exercise.statement.views)
          expect(drawings,exercise.id).toHaveLength(3)
          for(const diagram of drawings) expectDrawable(diagram,exercise.id)
        }else{
          const {project,bounds,profile}=exercisePrintProject(exercise,solved)
          expectDrawable(projectSheet(project,bounds,profile,1),exercise.id)
        }
      }
    }
  })

  it('mantiene aislados los datos de práctica y representa las trazas en la solución diédrica',()=>{
    const example=player.exercises.find(exercise=>exercise.id==='plano-oblicuo-trazas-lt')!
    const given=exercisePrintProject(example,false)
    const finished=exercisePrintProject(example,true)
    expect(projectSheet(given.project,given.bounds,given.profile,1).labels.map(label=>label.text)).not.toContain('pα')
    const result=projectSheet(finished.project,finished.bounds,finished.profile,1)
    expect(finished.profile).toBe(true)
    expect(result.strokes.length).toBeGreaterThan(4)
    expect(result.labels.some(label=>label.text.endsWith('″'))).toBe(true)
  })

  it('genera alzado, planta y perfil en práctica y añade la isométrica y el corte en la solución',()=>{
    for(const exercise of solidExercises){
      const practice=solidSheets(exercise.model,exercise.section??null,false,exercise.shapes)
      const solved=solidSheets(exercise.model,exercise.section??null,true,exercise.shapes)
      expect(practice,exercise.id).toHaveLength(3)
      expect(solved,exercise.id).toHaveLength(4)
      expect(practice.some(item=>item.strokes.some(stroke=>stroke.fill==='hatch')),exercise.id).toBe(false)
      if(exercise.shapes?.length){
        const base=solidSheets(exercise.model,null,true)
        for(let i=0;i<4;i++)expect(solved[i].strokes.length).toBeGreaterThan(base[i].strokes.length)
      }
      if(exercise.section) expect(solved.some(item=>item.strokes.some(stroke=>stroke.fill==='hatch')),exercise.id).toBe(true)
      for(const diagram of [...practice,...solved]) expectDrawable(diagram,exercise.id)
    }
  })
})
