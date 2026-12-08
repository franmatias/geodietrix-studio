import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useEditorStore } from '../stores/editor'
import { applyMacro, captureMacro, macroInputs } from './construction-macros'
import { getExerciseSolutionState } from './exercise'
import { projectHasValidReferences, type Coordinates, type SpatialCoordinates } from './project'
import { recordExercise } from './recording'
import { resolveTechnical, spatialVisibility } from './technical-scene'
import { constructTechnical, rotateSpatial } from './technical-tools'
import { sectionSolid, unfoldSolid } from './technical-solid'

describe('construcciones técnicas', () => {
  it('resuelve las ramas de enlaces recta–circunferencia y respeta los contactos interiores y exteriores', () => {
    const line:Coordinates[] = [[-20,0],[20,0],[0,0],[0,10]]
    for (const contact of [1,-1]) for (const branch of [1,-1]) {
      const drawing = constructTechnical({mode:'lineCircleFillet',values:[4,1,contact,branch]},line)!
      const [center,a,b]=drawing.labels!.map(mark=>mark.at)
      expect(center[1]).toBeCloseTo(4)
      expect(Math.sign(center[0])).toBe(branch)
      expect(a).toEqual([center[0],0])
      expect(Math.hypot(...b)).toBeCloseTo(10)
      expect(Math.hypot(b[0]-center[0],b[1]-center[1])).toBeCloseTo(4)
      expect(center[0]*b[1]-center[1]*b[0]).toBeCloseTo(0)
    }
    expect(constructTechnical({mode:'lineCircleFillet',values:[4,-1,1,1]},[[-20,0],[20,0],[0,40],[0,50]])).toBeNull()
  })

  it('enlaza dos circunferencias con contacto mixto y cierra los cuatro arcos del óvalo', () => {
    const drawing=constructTechnical({mode:'circleFillet',values:[12,1,-1,1]},[[0,0],[10,0],[24,0],[32,0]])!
    const [center,a,b]=drawing.labels!.map(mark=>mark.at)
    expect(Math.hypot(...a)).toBeCloseTo(10)
    expect(Math.hypot(b[0]-24,b[1])).toBeCloseTo(8)
    for (const point of [a,b]) expect(Math.hypot(point[0]-center[0],point[1]-center[1])).toBeCloseTo(12)
    for (const path of drawing.paths!) for (const [x,y] of path) expect(Math.hypot(x-center[0],y-center[1])).toBeCloseTo(12)
    const paths=constructTechnical({mode:'oval',values:[30,18]},[[0,0],[1,0]])!.paths!
    expect(paths).toHaveLength(4)
    paths.forEach((path,index)=> {
      const a=path.at(-1)!,b=paths[(index+1)%paths.length][0]
      expect(Math.hypot(a[0]-b[0],a[1]-b[1])).toBeCloseTo(0)
    })
  })
  it('conserva la coincidencia y la tangencia después de editar, grabar y cargar', () => {
    setActivePinia(createPinia())
    const editor = useEditorStore()
    const exterior = editor.addPoint([10,0])
    const center = editor.addPoint([0,0])
    const edge = editor.addPoint([0,5])
    const touching = editor.addTechnical({ mode:'tangentPoint', values:[1] },[exterior,center,edge])!
    const coincident = editor.addTechnical({ mode:'coincidentPoint', values:[] },[touching])!
    editor.addSegment(exterior,coincident)
    editor.movePoint(exterior,[20,0])
    const point = editor.project.scene.entities[touching]
    if(point.type!=='point') throw new Error('Falta el punto de tangencia')
    const [x,y]=point.at
    expect(Math.hypot(x,y)).toBeCloseTo(5)
    expect(x*(20-x)-y*y).toBeCloseTo(0)
    expect(editor.project.scene.entities[coincident]).toMatchObject({ at:point.at })
    const recorded=recordExercise(editor.project,{},'Tangencia','Construye la tangente.',{})
    const solution=getExerciseSolutionState(recorded,100)
    expect(projectHasValidReferences(solution)).toBe(true)
    expect(solution.scene.entities[coincident]).toMatchObject({ at:point.at })
    editor.movePoint(exterior,[1,0])
    expect(editor.project.scene.entities[coincident]).toMatchObject({ available:false })
    editor.undo()
    expect(editor.project.scene.entities[coincident]?.available).not.toBe(false)
  })

  it('inserta dos veces una secuencia y mantiene las dependencias de cada copia', () => {
    setActivePinia(createPinia())
    const editor=useEditorStore()
    const first=editor.addPoint([0,0]), last=editor.addPoint([8,0])
    editor.addTechnical({ mode:'bisector',values:[] },[first,last])
    const macro=captureMacro(editor.project,'Mediatriz')
    const copy=applyMacro(editor.project,macro,[30,10])
    const two=applyMacro(copy,macro,[-30,10])
    expect(two.operations).toHaveLength(9)
    const [initial,positive,negative]=Object.values(two.scene.entities).flatMap(entity =>
      entity.type==='technical'?[resolveTechnical(entity,two.scene.entities)?.labels?.[0].at]:[])
    expect(initial).toEqual([4,0])
    expect(positive).toEqual([34,10])
    expect(negative).toEqual([-26,10])
    const [bound] = macroInputs(macro)
    const withBinding=applyMacro(editor.project,macro,[30,10],{[bound.id]:first})
    expect(withBinding.operations).toHaveLength(5)
    expect(withBinding.operations.at(-1)?.inputs[0]).toBe(first)
  })

  it('aplica una restricción a un punto existente y rechaza ciclos', () => {
    setActivePinia(createPinia())
    const editor=useEditorStore()
    const first=editor.addPoint([0,0]), last=editor.addPoint([8,0])
    expect(editor.constrainPoint(first,{ mode:'coincidentPoint',values:[] },[last])).toBe(true)
    expect(editor.constrainPoint(last,{ mode:'coincidentPoint',values:[] },[first])).toBe(false)
    editor.movePoint(last,[15,4])
    expect(editor.project.scene.entities[first]).toMatchObject({ at:[15,4] })
  })

  it('resuelve tres condiciones a la vez y conserva la rama en la solución grabada', () => {
    setActivePinia(createPinia())
    const editor=useEditorStore()
    const result=editor.addPoint([0,0])
    const a=editor.addPoint([-12,0]), b=editor.addPoint([12,0])
    const center=editor.addPoint([0,0]), radial=editor.addPoint([0,5])
    const guide=editor.addPoint([5,-5]), guideEnd=editor.addPoint([5,5])
    const refs=[a,b,center,radial]
    expect(editor.constrainPoint(result,{mode:'combined',conditions:['line','circle'],branch:1},refs)).toBe(true)
    expect(editor.project.scene.entities[result]).toMatchObject({at:[5,0]})
    expect(editor.constrainPoint(result,{
      mode:'combined',conditions:['line','circle','line'],branch:0,
    },[...refs,guide,guideEnd])).toBe(true)
    const exercise=recordExercise(editor.project,{},'Lugares geométricos','Localiza el punto.',{})
    expect(getExerciseSolutionState(exercise,100).scene.entities[result]).toMatchObject({at:[5,0]})
    editor.movePoint(radial,[0,3])
    expect(editor.project.scene.entities[result]).toMatchObject({available:false})
    editor.undo()
    expect(editor.project.scene.entities[result]).toMatchObject({at:[5,0]})
  })

  it('mantiene continuidad en los cuatro arcos del óvalo y su semieje solicitado', () => {
    const oval=constructTechnical({ mode:'ellipseIsometric',values:[30] },[[0,0],[1,0]])!
    const paths=oval.paths!
    expect(paths).toHaveLength(4)
    for (const [i,path] of paths.entries()) {
      const end=path.at(-1)!
      const next=paths[(i+1)%paths.length][0]
      expect(Math.hypot(end[0]-next[0],end[1]-next[1])).toBeLessThan(1e-8)
    }
    expect(Math.max(...paths.flat().map(([x])=>x))).toBeCloseTo(30,1)
  })

  it('abate sobre la charnela y conserva las distancias a sus extremos', () => {
    const A:SpatialCoordinates=[0,0,0], B:SpatialCoordinates=[20,0,0], C:SpatialCoordinates=[5,12,16]
    const fold=constructTechnical({mode:'dFold',values:[]},[A,B,C])!.fold!
    const flat=rotateSpatial(C,fold.axis,fold.angle)
    expect(flat[2]).toBeCloseTo(0)
    expect(Math.hypot(flat[1],flat[2])).toBeCloseTo(20)
    expect(flat[0]).toBeCloseTo(5)
  })

  it('valida una base poligonal y divide los bordes al pasar tras una cara', () => {
    const solid=constructTechnical({mode:'dPolyPrism',values:[5]},[[0,0,0],[2,0,0],[2,2,0],[0,2,0]])!
    expect(solid.faces).toHaveLength(6)
    expect(constructTechnical({mode:'dPolygon',values:[]},[[0,0,0],[2,0,0],[2,2,0],[0,2,1]])).toBeNull()
    const projected=spatialVisibility([[[-1,1,-1],[3,1,-1]]],[[[0,0,0],[2,0,0],[2,2,0],[0,2,0]]],point=>point)
    const lengths=projected.reduce(([visible,hidden],span):Coordinates=>{
      const width=span.points[1][0]-span.points[0][0]
      return span.hidden?[visible,hidden+width]:[visible+width,hidden]
    },[0,0])
    expect(lengths).toEqual([2,2])
  })

  it('construye los cinco poliedros y calcula la verdadera forma y el desarrollo de un prisma', () => {
    const expected=[[4,6],[6,12],[8,12],[12,30],[20,30]]
    for (const [mode,[faces,edges]] of expected.entries()) {
      const shape=constructTechnical({mode:'dPlatonic',values:[mode]},[[0,0,0],[10,0,0]])!
      expect(shape.faces).toHaveLength(faces)
      expect(shape.spatial).toHaveLength(edges)
      const net=unfoldSolid(shape,'dPlatonic')!
      expect(net.foldLines).toHaveLength(faces-1)
      expect(net.paths).toHaveLength(2*(edges-faces+1))
      const [[a,b]]=shape.spatial!
      const length=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
      for (const [first,last] of [...net.paths!,...net.foldLines!]) {
        expect(Math.hypot(first[0]-last[0],first[1]-last[1])).toBeCloseTo(length,8)
      }
    }
    const prism=constructTechnical({mode:'dBox',values:[]},[[0,0,0],[20,10,5]])!
    const shape=sectionSolid(prism,[[0,0,2],[5,0,2],[0,5,2]])!
    const profile=shape.paths![0]
    expect(profile).toHaveLength(5)
    expect(Math.max(...profile.map(point=>point[0]))-Math.min(...profile.map(point=>point[0]))).toBeCloseTo(20)
    expect(Math.max(...profile.map(point=>point[1]))-Math.min(...profile.map(point=>point[1]))).toBeCloseTo(10)
    expect(unfoldSolid(prism,'dBox')?.paths).toHaveLength(6)
  })

  it('construye la envolvente convexa sin convertir puntos interiores o coplanares en aristas', () => {
    const corners: SpatialCoordinates[] = [0, 10].flatMap(x => [0, 10].flatMap(y =>
      [0, 10].map((z): SpatialCoordinates => [x, y, z]),
    ))
    const mode = { mode: 'dConvexHull', values: [] } as const
    const solid = constructTechnical({ ...mode, values: [] }, [...corners, [5, 5, 0], [5, 5, 5], [0,0,0]])!
    expect(solid.faces).toHaveLength(6)
    expect(solid.faces?.every(face => face.length === 4)).toBe(true)
    expect(solid.spatial).toHaveLength(12)
    expect(unfoldSolid(solid, mode.mode)?.foldLines).toHaveLength(5)
    expect(sectionSolid(solid, [[0,0,5],[1,0,5],[0,1,5]])?.paths?.[0]).toHaveLength(5)
    expect(constructTechnical({ ...mode, values: [] }, corners.filter(point => point[2] === 0))).toBeNull()
  })

  it('obtiene puntos de las superficies curvas y de las tapas de un sólido', () => {
    const sphere=constructTechnical({mode:'dSphere',values:[]},[[0,0,0],[10,0,0]])!
    const circle=sectionSolid(sphere,[[0,0,6],[1,0,6],[0,1,6]])!
    for (const [x,y,z] of circle.spatial![0]) {
      expect(z).toBeCloseTo(6,10)
      expect(Math.hypot(x,y)).toBeCloseTo(8,10)
    }
    for (const mode of ['dCylinder','dCone'] as const) {
      const body=constructTechnical({mode,values:[10]},[[0,0,0],[0,0,15]])!
      const ring=sectionSolid(body,[[0,0,4],[1,0,5],[0,1,4]])!.spatial![0]
      for (const [x,y,z] of ring) {
        const radius=mode==='dCylinder' ? 10 : 10*(1-z/15)
        const distance=Math.hypot(x,y)
        expect(z).toBeCloseTo(4+x,10)
        expect(z).toBeGreaterThanOrEqual(-1e-8)
        expect(distance).toBeLessThanOrEqual(radius+1e-8)
        expect(Math.min(z,15-z,Math.abs(radius-distance))).toBeCloseTo(0,8)
      }
    }
  })
})
