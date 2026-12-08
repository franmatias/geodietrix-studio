import { samplePolyline } from './polyline'
import { getExerciseSolutionState, type Exercise } from './exercise'
import { getCircleRadius, type Coordinates, type Entity, type Project } from './project'
import { circularArc } from './geometry'
import { polygonVertices } from './polygon'
import { sampleConic } from './conic'
import { sampleClosedCurve } from './annotations'
import { resolveTechnical } from './technical-scene'
import { sampleSpiral } from './spiral'

type Criterion = { type: Entity['type']; points: readonly (readonly number[])[]; radius?: number; text?: string; closed?: boolean }
type Scene = Project['scene']['entities']
const tolerance = 1
const near = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && Math.hypot(...a.map((value, i) => value - b[i])) <= tolerance

function criterion(entity: Entity, project: Project): Criterion | null {
  const scene: Scene = project.scene.entities
  const point = (id: string): Coordinates | undefined => {
    const ref = scene[id]
    return ref?.type === 'point' ? ref.at : undefined
  }
  switch (entity.type) {
    case 'point': return { type: entity.type, points: [entity.at] }
    case 'd-point': return { type: entity.type, points: [entity.coords] }
    case 'segment':
    case 'line':
    case 'ray': {
      const start = point(entity.from), end = point(entity.to)
      return start && end ? { type: entity.type, points: [start, end] } : null
    }
    case 'circle': {
      const center = point(entity.center), radius = getCircleRadius(project, entity)
      return center && radius !== null ? { type: entity.type, points: [center], radius } : null
    }
    case 'arc': {
      const center = point(entity.center), from = point(entity.from), to = point(entity.to)
      const arc = center && from && to ? circularArc(center, from, to, entity.ccw, entity.arc) : null
      return center && arc ? {
        type: entity.type, radius: arc.radius,
        points: Array.from({ length: 9 }, (_, i) => {
          const angle = arc.angle + arc.sweep * i / 8
          return [center[0]+arc.radius*Math.cos(angle), center[1]+arc.radius*Math.sin(angle)]
        }),
      } : null
    }
    case 'polyline': return { type: entity.type, points: samplePolyline(entity.polyline), closed: entity.polyline.closed }
    case 'polygon': return { type: entity.type, points: polygonVertices(entity.polygon), closed: true }
    case 'closed-curve': return { type: entity.type, points: sampleClosedCurve(entity.vertices,entity.handles,entity.weights), closed: true }
    case 'conic': return { type: entity.type, points: sampleConic(entity.curve).flat(), closed: entity.curve.kind === 'ellipse' }
    case 'spiral': return { type: entity.type, points: sampleSpiral(entity.curve) }
    case 'd-plane': {
      const points = entity.by.points.flatMap(id => scene[id]?.type === 'd-point' ? [scene[id].coords] : [])
      return points.length === 3 ? { type: entity.type, points } : null
    }
    case 'technical': {
      const geometry = resolveTechnical(entity, scene)
      const points = geometry?.spatial?.flat() ?? geometry?.paths?.flat()
      return points?.length ? { type: entity.type, points } : null
    }
    case 'label': return { type: entity.type, points: [entity.at], text: entity.text }
    default: return null
  }
}

function equivalent(expected: Criterion, actual: Criterion) {
  if (actual.type !== expected.type || actual.text !== expected.text ||
      expected.closed !== actual.closed || expected.points.length !== actual.points.length ||
      Math.abs((actual.radius ?? 0) - (expected.radius ?? 0)) > tolerance) return false
  if (expected.type === 'line' || expected.type === 'ray') {
    const [[ax,ay],[bx,by]] = expected.points
    const [[cx,cy],[dx,dy]] = actual.points
    const ux = bx-ax, uy = by-ay, vx = dx-cx, vy = dy-cy
    const width = Math.hypot(ux,uy)
    if (!width || Math.abs(ux*vy-uy*vx) > Math.sin(Math.PI/180)*width*Math.hypot(vx,vy)) return false
    return expected.type === 'line'
      ? Math.abs(ux*(cy-ay)-uy*(cx-ax)) <= tolerance*width
      : near([ax,ay],[cx,cy]) && ux*vx+uy*vy > 0
  }
  if (expected.points.every((point, index) => near(point, actual.points[index]))) return true
  const count = expected.points.length
  if (expected.closed) {
    const closedSamples = expected.type !== 'polygon' && near(actual.points[0], actual.points[count-1]) ? count-1 : count
    return actual.points.slice(0, closedSamples).some((point, start) => near(expected.points[0], point) &&
      [1,-1].some(direction => expected.points.slice(0,closedSamples).every((p, index) =>
        near(p, actual.points[(start+index*direction+closedSamples)%closedSamples]))))
  }
  return ['arc','segment','d-plane'].includes(expected.type) &&
    expected.points.every((point, index) => near(point, actual.points[count - 1 - index]))
}

export function solutionCriteria(exercise: Exercise, solutionId: string) {
  const steps = exercise.solutions.find(solution => solution.id === solutionId)?.steps ?? []
  const project = getExerciseSolutionState(exercise, steps.length, solutionId)
  const { entities } = project.scene
  return steps.map(step => step.operations.flatMap(operation => operation.outputs.map(({ id }) =>
    entities[id] ? criterion(entities[id], project) : null,
  )))
}

export function completedByDrawing(steps: ReturnType<typeof solutionCriteria>, project: Project) {
  const entities = project.scene.entities
  const ids = new Set(project.operations.flatMap(operation => operation.outputs.map(({ id }) => id)))
  const available = [...ids].flatMap(id => {
    const shape = entities[id] && criterion(entities[id], project)
    return shape ? [shape] : []
  })
  const firstMissing = steps.findIndex(step => !step.length || step.some(shape =>
    !shape || !available.some(candidate => equivalent(shape, candidate)),
  ))
  return firstMissing === -1 ? steps.length : firstMissing
}
