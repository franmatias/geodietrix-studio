import { labelModeFor, nextSequenceLabel } from './annotations'
import { resolveDerivedPoints } from './construction'
import { transformPolygon } from './polygon'
import { canDeleteEntity, projectHasValidReferences, type Coordinates, type Entity, type Operation, type Project, type SpatialCoordinates } from './project'

/** Shift geometry stored directly on an entity. Referenced geometry follows its points. */
export function offsetEntity(entity: Entity, delta: SpatialCoordinates): { entity: Entity; params?: Record<string, unknown> } {
  const shift = ([x,y]: Coordinates): [number,number] => [x+delta[0],y+delta[1]]
  switch (entity.type) {
    case 'point': case 'label': {
      const at = shift(entity.at)
      return { entity: { ...entity, at }, params: { at } }
    }
    case 'd-point': {
      const coords: [number,number,number] = [entity.coords[0]+delta[0],entity.coords[1]+delta[1],entity.coords[2]+delta[2]]
      return { entity: { ...entity, coords }, params: { coords } }
    }
    case 'conic': case 'spiral': {
      const curve = { ...entity.curve, origin: shift(entity.curve.origin) }
      return { entity: { ...entity, curve } as Entity, params: curve }
    }
    case 'polygon': {
      const polygon = transformPolygon(entity.polygon,shift)
      return { entity: { ...entity, polygon }, params: { polygon } }
    }
    case 'polyline': {
      const polyline={...entity.polyline,vertices:entity.polyline.vertices.map(shift)}
      return {entity:{...entity,polyline},params:{polyline}}
    }
    case 'closed-curve': {
      const vertices = entity.vertices.map(shift)
      const handles = entity.handles?.map(handle => handle ? shift(handle) : null)
      return { entity: { ...entity, vertices, handles }, params: { vertices, handles, weights:entity.weights } }
    }
    default: return { entity }
  }
}

function remapEntity(entity: Entity, ref: (id:string)=>string): Entity {
  switch (entity.type) {
    case 'line': case 'ray': case 'segment': return {...entity,from:ref(entity.from),to:ref(entity.to)}
    case 'arc': return {...entity,center:ref(entity.center),from:ref(entity.from),to:ref(entity.to)}
    case 'circle': return {...entity,center:ref(entity.center),radius:typeof entity.radius==='number'?entity.radius:{through:ref(entity.radius.through)}}
    case 'd-plane': return {...entity,by:{points:[ref(entity.by.points[0]),ref(entity.by.points[1]),ref(entity.by.points[2])]}}
    case 'technical': return {...entity,refs:entity.refs.map(ref)}
    default: return entity
  }
}

export function copySelection(project:Project, selection:string[], delta:SpatialCoordinates, layer?:string) {
  if (!selection.length || !selection.every(id=>canDeleteEntity(project,id))) return null
  const entities = { ...project.scene.entities }
  const producers = new Map(project.operations.flatMap(op=>op.outputs.map(output=>[output.id,op] as const)))
  const included = new Set<Operation>()
  function collect(id:string) {
    const operation = producers.get(id)
    if (!operation || included.has(operation) || !canDeleteEntity(project,id)) return
    included.add(operation)
    operation.inputs.forEach(collect)
  }
  selection.forEach(collect)
  const ordered = project.operations.filter(operation=>included.has(operation))
  const ids = new Map(ordered.flatMap(op=>op.outputs.map(({id})=>[id,`copy-${crypto.randomUUID()}`] as const)))
  if (!selection.every(id=>ids.has(id))) return null
  const ref = (id:string) => ids.get(id) ?? id
  const used = Object.values(entities).flatMap(entity=>typeof entity.label==='string'?[entity.label]:[])
  const operations = ordered.map(operation=>{
    let params=operation.params
    const outputs=operation.outputs.map(output=>{
      const source=entities[output.id]
      const shifted=offsetEntity(remapEntity(source,ref),delta)
      const id=ref(output.id)
      const current=shifted.entity
      let entity:Entity={...current,layer:layer??source.layer}
      let label=output.label
      if (current.type==='point'||current.type==='d-point') {
        label=nextSequenceLabel(used,labelModeFor(current.label))
        used.push(label)
        entity={...current,layer:entity.layer,label}
      }
      entities[id]=entity
      if (shifted.params && (entity.type!=='point'||operation.type==='create-point')) params={...params,...shifted.params}
      return {...output,id,layer:entity.layer,label}
    })
    return {...operation,id:`op-${crypto.randomUUID()}`,inputs:operation.inputs.map(ref),params,outputs}
  })
  const result={...project,scene:{entities},operations:[...project.operations,...operations]}
  return projectHasValidReferences(result) ? {
    project:{...result,scene:{entities:resolveDerivedPoints(result)}}, ids: selection.map(ref),
  } : null
}

export function moveSelection(project:Project, ids:string[], delta:SpatialCoordinates):Project|null {
  if (!delta.every(Number.isFinite)||!delta.some(Boolean)) return null
  const source=project.scene.entities
  const producers=new Map(project.operations.flatMap(op=>op.outputs.map(output=>[output.id,op] as const)))
  const moving=new Set<string>()
  const seen=new Set<string>()
  function visit(id:string):boolean {
    if (seen.has(id)) return true
    if (!canDeleteEntity(project,id)) return false
    seen.add(id)
    const operation=producers.get(id)
    if (!operation) return false
    // A directed stroke moves by its anchor. Its angular reference stays put unless also in the group.
    const anchored=operation.type==='parallel-line'||operation.type==='perpendicular-line'||
      operation.type==='parallel-segment'||operation.type==='perpendicular-segment'
    if (operation.inputs.length) return (anchored?[operation.inputs[2]]:operation.inputs).every(visit)
    moving.add(id)
    return true
  }
  if (!ids.every(visit)||!moving.size) return null
  const changes = new Map([...moving].map(id=>[id,offsetEntity(source[id],delta)] as const))
  const entities={...source}
  for (const [id,change] of changes) entities[id]=change.entity
  const operations=project.operations.map(operation=>{
    const changed=operation.outputs.map(output=>changes.get(output.id)?.params).find(Boolean)
    return changed ? {...operation,params:{...operation.params,...changed}} : operation
  })
  const result={...project,scene:{entities},operations}
  return {...result,scene:{entities:resolveDerivedPoints(result)}}
}
