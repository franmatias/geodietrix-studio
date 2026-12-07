import { intersectCircles, midpoint } from './geometry'
import { directedUnit, isDirectionMode } from './annotations'
import { getCircleRadius, presentationOf, type Coordinates, type Entity, type Operation, type Project } from './project'
import { constructTechnical } from './technical-tools'
import { PointRecipeSchema, solveCombinedConstraints } from './point-constraints'

export function circleIntersection(project: Project, firstId: string, secondId: string, branch: number) {
  const entities = project.scene.entities
  const first = entities[firstId]
  const second = entities[secondId]
  if (first?.type !== 'circle' || second?.type !== 'circle') return null
  const firstCenter = entities[first.center]
  const secondCenter = entities[second.center]
  const firstRadius = getCircleRadius(project, first)
  const secondRadius = getCircleRadius(project, second)
  if (firstCenter?.type !== 'point' || secondCenter?.type !== 'point' || !firstRadius || !secondRadius) return null
  return intersectCircles(firstCenter.at, firstRadius, secondCenter.at, secondRadius)?.[branch] ?? null
}

export function derivedPoint(project: Project, operation: Operation): Coordinates | null {
  if (operation.type === 'technical-point') {
    const recipe = PointRecipeSchema.safeParse(operation.params)
    if (!recipe.success) return null
    const points = operation.inputs.flatMap(id => {
      const point = project.scene.entities[id]
      return point?.type === 'point' && point.available !== false ? [point.at] : []
    })
    return recipe.data.mode === 'combined' ? solveCombinedConstraints(recipe.data,points) : constructTechnical(recipe.data, points)?.point ?? null
  }
  const [firstId, secondId] = operation.inputs
  if (!firstId || !secondId) return null
  if (operation.type === 'intersect') {
    return circleIntersection(project, firstId, secondId, (operation.branch ?? operation.params?.branch) === 1 ? 1 : 0)
  }
  const first = project.scene.entities[firstId]
  const second = project.scene.entities[secondId]
  if (first?.type !== 'point' || second?.type !== 'point' || first.available === false || second.available === false) return null
  if (isDirectionMode(operation.type)) {
    const anchor = project.scene.entities[operation.inputs[2]]
    const direction = directedUnit(first.at, second.at, operation.type)
    const length = operation.params?.length
    if (!direction || anchor?.type !== 'point' || anchor.available === false || typeof length !== 'number' || !Number.isFinite(length)) return null
    return [anchor.at[0] + direction[0] * length, anchor.at[1] + direction[1] * length]
  }
  return midpoint(first.at, second.at)
}

export function resolveDerivedPoints(project: Project): Record<string, Entity> {
  const entities = { ...project.scene.entities }
  const working = { ...project, scene: { entities } }
  for (const operation of project.operations) {
    if (operation.type !== 'midpoint' && operation.type !== 'intersect' && operation.type !== 'technical-point' && !isDirectionMode(operation.type)) continue
    const position = derivedPoint(working, operation)
    for (const output of operation.outputs) {
      if (output.type !== 'point') continue
      const previous = entities[output.id]
      entities[output.id] = {
        ...presentationOf(previous ?? {}),
        ...presentationOf(output),
        style: output.style ?? operation.style ?? previous?.style,
        type: 'point',
        role: output.role,
        label: output.label ?? '',
        at: position ? [...position] : previous?.type === 'point' ? previous.at : [0, 0],
        ...(position ? {} : { available: false }),
      }
    }
  }
  return entities
}
