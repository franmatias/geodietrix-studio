import { resolveDerivedPoints } from './construction'
import { isDirectionMode } from './annotations'
import { canDeleteEntity, canMoveFreePoint, type Coordinates, type SpatialCoordinates, type Entity, type Project } from './project'
import { rotateSpatial } from './technical-tools'
import { transformPolygon } from './polygon'

export function movablePoints(project: Project, id: string): string[] | null {
  const entity = project.scene.entities[id]
  if (!entity || entity.role === 'data' || entity.locked) return null
  if (entity.type === 'label' || entity.type === 'polyline' || entity.type === 'closed-curve' || entity.type === 'polygon' || entity.type === 'conic' || entity.type === 'spiral') return []
  if (entity.type === 'd-point' || entity.type === 'd-plane') return null
  if (entity.type === 'technical') {
    return entity.refs.every((point) => canMoveFreePoint(project, point)) ? [...new Set(entity.refs)] : null
  }
  const directed = project.operations.find((operation) =>
    isDirectionMode(operation.type) && operation.outputs.some((output) => output.id === id && output.type !== 'point'),
  )
  const points = directed ? [directed.inputs[2]] : entity.type === 'point' ? [id] :
    entity.type === 'circle' ? [entity.center, ...(typeof entity.radius === 'number' ? [] : [entity.radius.through])] :
    entity.type === 'arc' ? [entity.center, entity.from, entity.to] : [entity.from, entity.to]
  return points.every((point) => canMoveFreePoint(project, point)) ? [...new Set(points)] : null
}

export function translatedProject(project: Project, id: string, delta: Coordinates, angle=0, pivot:Coordinates=[0,0]): Project | null {
  const points = movablePoints(project, id)
  if (!points || ![...delta,...pivot,angle].every(Number.isFinite) || (!delta[0] && !delta[1]&&!angle)) return null
  const c=Math.cos(angle),s=Math.sin(angle)
  const shift = ([x,y]: Coordinates): [number, number] => [
    pivot[0]+delta[0]+(x-pivot[0])*c-(y-pivot[1])*s,
    pivot[1]+delta[1]+(x-pivot[0])*s+(y-pivot[1])*c,
  ]
  const entity = project.scene.entities[id]
  const changes = new Map<string, { entity: Entity; params: Record<string, unknown> }>()
  if (entity.type === 'label') {
    const at = shift(entity.at)
    changes.set(id, { entity: { ...entity, at }, params: { at } })
  } else if (entity.type === 'polyline') {
    const polyline={...entity.polyline,vertices:entity.polyline.vertices.map(shift)}
    changes.set(id,{entity:{...entity,polyline},params:{polyline}})
  } else if (entity.type === 'polygon') {
    const polygon=transformPolygon(entity.polygon,shift,angle)
    changes.set(id,{entity:{...entity,polygon},params:{polygon}})
  } else if (entity.type === 'closed-curve') {
    const vertices = entity.vertices.map(shift)
    const handles = entity.handles?.map(handle => handle ? shift(handle) : null)
    changes.set(id, { entity: { ...entity, vertices, handles }, params: { vertices, handles, weights:entity.weights } })
  } else if (entity.type === 'conic') {
    const curve = { ...entity.curve, origin: shift(entity.curve.origin), angle:(entity.curve.angle??0)+angle }
    changes.set(id, { entity: { ...entity, curve }, params: curve })
  } else if (entity.type === 'spiral') {
    const curve = { ...entity.curve, origin: shift(entity.curve.origin) }
    changes.set(id, { entity: { ...entity, curve }, params: curve })
  }
  for (const point of points) {
    const current = project.scene.entities[point]
    if (current?.type !== 'point') continue
    const at = shift(current.at)
    changes.set(point, { entity: { ...current, at }, params: { at } })
  }
  const entities = { ...project.scene.entities }
  for (const [key, change] of changes) entities[key] = change.entity
  const operations = project.operations.map((operation) => {
    const changed = operation.outputs.map((output) => changes.get(output.id)).find(Boolean)
    return changed ? { ...operation, params: { ...operation.params, ...changed.params } } : operation
  })
  const result = { ...project, scene: { ...project.scene, entities }, operations }
  return { ...result, scene: { ...result.scene, entities: resolveDerivedPoints(result) } }
}

export function spatiallyTransformedProject(project:Project,id:string,axis:'x'|'y'|'z',distance:number,degrees:number):Project|null {
  const entity=project.scene.entities[id]
  if(!canDeleteEntity(project,id)||![distance,degrees].every(Number.isFinite)||(!distance&&!degrees))return null
  const ids=entity.type==='d-point'?[id]:entity.type==='d-plane'?entity.by.points:entity.type==='technical'?entity.refs:[]
  if(!ids.length||ids.some(key=>project.scene.entities[key]?.type!=='d-point'||!canDeleteEntity(project,key)))return null
  const direction:SpatialCoordinates=[Number(axis==='x'),Number(axis==='y'),Number(axis==='z')]
  const changes=new Map<string,[number,number,number]>()
  for(const key of ids){
    const point=project.scene.entities[key]
    if(point.type!=='d-point')continue
    const [x,y,z]=rotateSpatial(point.coords,[[0,0,0],direction],degrees*Math.PI/180)
    changes.set(key,[x+direction[0]*distance,y+direction[1]*distance,z+direction[2]*distance])
  }
  const entities={...project.scene.entities}
  for(const [key,coords] of changes){
    const point=entities[key]
    if(point.type==='d-point')entities[key]={...point,coords}
  }
  const operations=project.operations.map(operation=>{
    const coords=operation.type==='d-point'?changes.get(operation.outputs[0]?.id):undefined
    return coords?{...operation,params:{coords}}:operation
  })
  return {...project,scene:{entities},operations}
}
