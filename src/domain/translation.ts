import { resolveDerivedPoints } from './construction'
import { isDirectionMode } from './annotations'
import { canMoveFreePoint, type Coordinates, type Entity, type Project } from './project'

export function movablePoints(project: Project, id: string): string[] | null {
  const entity = project.scene.entities[id]
  if (!entity || entity.role === 'data' || entity.locked) return null
  if (entity.type === 'label' || entity.type === 'closed-curve' || entity.type === 'conic' || entity.type === 'spiral') return []
  if (entity.type === 'd-point' || entity.type === 'd-plane') return null
  const directed = project.operations.find((operation) =>
    isDirectionMode(operation.type) && operation.outputs.some((output) => output.id === id && output.type !== 'point'),
  )
  const points = directed ? [directed.inputs[2]] : entity.type === 'point' ? [id] :
    entity.type === 'circle' ? [entity.center, ...(typeof entity.radius === 'number' ? [] : [entity.radius.through])] :
    entity.type === 'arc' ? [entity.center, entity.from, entity.to] : [entity.from, entity.to]
  return points.every((point) => canMoveFreePoint(project, point)) ? [...new Set(points)] : null
}

export function translatedProject(project: Project, id: string, delta: Coordinates): Project | null {
  const points = movablePoints(project, id)
  if (!points || !delta.every(Number.isFinite) || (!delta[0] && !delta[1])) return null
  const shift = (at: Coordinates): [number, number] => [at[0] + delta[0], at[1] + delta[1]]
  const entity = project.scene.entities[id]
  const changes = new Map<string, { entity: Entity; params: Record<string, unknown> }>()
  if (entity.type === 'label') {
    const at = shift(entity.at)
    changes.set(id, { entity: { ...entity, at }, params: { at } })
  } else if (entity.type === 'closed-curve') {
    const vertices = entity.vertices.map(shift)
    changes.set(id, { entity: { ...entity, vertices }, params: { vertices } })
  } else if (entity.type === 'conic') {
    const curve = { ...entity.curve, origin: shift(entity.curve.origin) }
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
