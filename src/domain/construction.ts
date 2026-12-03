import { intersectCircles, midpoint } from './geometry'
import { getCircleRadius, presentationOf, type Coordinates, type Entity, type Operation, type Project } from './project'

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
  const [firstId, secondId] = operation.inputs
  if (!firstId || !secondId) return null
  if (operation.type === 'intersect') {
    return circleIntersection(project, firstId, secondId, (operation.branch ?? operation.params?.branch) === 1 ? 1 : 0)
  }
  const first = project.scene.entities[firstId]
  const second = project.scene.entities[secondId]
  if (first?.type !== 'point' || second?.type !== 'point' || first.available === false || second.available === false) return null
  return midpoint(first.at, second.at)
}

export function resolveDerivedPoints(project: Project): Record<string, Entity> {
  const entities = { ...project.scene.entities }
  const working = { ...project, scene: { entities } }
  for (const operation of project.operations) {
    if (operation.type !== 'midpoint' && operation.type !== 'intersect') continue
    const position = derivedPoint(working, operation)
    for (const output of operation.outputs) {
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
