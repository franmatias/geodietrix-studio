import { z } from 'zod'
import { transformPolygon } from './polygon'
import { ExerciseSchema, getExerciseSolutionState, type Exercise } from './exercise'
import { projectHasValidReferences, type Coordinates, type Project } from './project'
import { recordExercise } from './recording'

const storageKey = 'geodietrix-studio:construction-macros:v1'
const storedMacros = z.array(ExerciseSchema).max(30)

export function readMacros(storage: Pick<Storage, 'getItem'>): Exercise[] {
  try {
    const result = storedMacros.safeParse(JSON.parse(storage.getItem(storageKey) ?? '[]'))
    return result.success ? result.data : []
  } catch {
    return []
  }
}

export function saveMacros(storage: Pick<Storage, 'setItem'>, macros: Exercise[]) {
  storage.setItem(storageKey, JSON.stringify(storedMacros.parse(macros)))
}

export function captureMacro(project: Project, title: string): Exercise {
  const outputs = new Set(project.operations.flatMap(op => op.outputs.map(output => output.id)))
  if (!project.operations.length || project.operations.some(op => op.inputs.some(id => !outputs.has(id)))) {
    throw new Error('Dibuja una secuencia que incluya todos sus puntos de partida.')
  }
  const { base } = project.canvas
  return recordExercise({ ...project, canvas: { base } }, {}, title, 'Secuencia de construcción reutilizable.', {})
}

export function macroInputs(macro: Exercise) {
  return macro.solutions[0]?.steps.flatMap(step=>step.operations.flatMap(op=>
    op.type==='create-point'||op.type==='d-point'?op.outputs.map(output=>({ id:output.id,label:output.label??'Punto',type:output.type })):[]))??[]
}

export function applyMacro(target: Project, macro: Exercise, offset: Coordinates, bindings: Record<string,string> = {}): Project {
  if ((target.canvas.base === 'ground-line') !== (macro.canvas.base === 'ground-line') || !offset.every(Number.isFinite)) {
    throw new Error('Abre un espacio de dibujo compatible con la macro.')
  }
  const ids = new Map<string, string>()
  const inputs = new Map(macroInputs(macro).map(input=>[input.id,input.type]))
  const draft = structuredClone(macro)
  for (const [source,id] of Object.entries(bindings)) {
    if (!id) continue
    const point=target.scene.entities[id]
    if (!point||point.type!==inputs.get(source)) throw new Error('Selecciona puntos de partida compatibles.')
    ids.set(source,id)
    draft.scene.entities[id]=point
  }
  const remap = (id: string) => {
    if (!ids.has(id)) ids.set(id, `macro-${crypto.randomUUID()}`)
    return ids.get(id)!
  }
  const shift = ([x, y]: Coordinates): [number, number] => [x + offset[0], y + offset[1]]
  for (const solution of draft.solutions) for (const step of solution.steps) {
    step.highlight = step.highlight.map(remap)
    step.operations = step.operations.filter(op=>{
      if(op.type!=='create-point'&&op.type!=='d-point') return true
      return !op.outputs.every(output=>bindings[output.id])
    })
    for (const op of step.operations) {
      if(op.type==='create-point'||op.type==='d-point') {
        op.outputs = op.outputs.filter(output=>!bindings[output.id]) as typeof op.outputs
      }
      op.id = `op-${crypto.randomUUID()}`
      op.inputs.forEach((id, i) => { op.inputs[i] = remap(id) })
      op.outputs.forEach(output => { output.id = remap(output.id) })
      switch (op.type) {
        case 'create-point':
        case 'label': op.params.at = shift(op.params.at); break
        case 'closed-curve':
          op.params.vertices = op.params.vertices.map(shift)
          op.params.handles = op.params.handles?.map(handle => handle ? shift(handle) : null)
          break
        case 'polyline': op.params.polyline={...op.params.polyline,vertices:op.params.polyline.vertices.map(shift)}; break
        case 'polygon': op.params.polygon = transformPolygon(op.params.polygon,shift); break
        case 'd-point': op.params.coords = [op.params.coords[0] + offset[0], op.params.coords[1] + offset[1], op.params.coords[2]]; break
        case 'conic':
        case 'spiral': op.params.origin = shift(op.params.origin); break
      }
    }
  }
  const solution = draft.solutions[0]
  const replay = getExerciseSolutionState(draft, solution.steps.length, solution.id)
  const project = { ...target,
    scene: { entities: { ...target.scene.entities, ...replay.scene.entities } },
    operations: [...target.operations, ...replay.operations],
  }
  if (!projectHasValidReferences(project)) throw new Error('La macro contiene referencias que no se han podido reproducir.')
  return project
}
