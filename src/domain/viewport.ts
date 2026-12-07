import { circularArc, type GeometryBounds } from './geometry'
import { getCircleRadius, type Coordinates, type Project } from './project'
import { profileOrigin, projectDihedralPoint } from './dihedral'
import { sampleConic } from './conic'
import { sampleSpiral } from './spiral'

export type Camera = { center: Coordinates; zoom: number }
export type AxesMode = 'exercise' | 'none' | 'x' | 'y' | 'positive' | 'full'
export type ViewportSize = { width: number; height: number }

export function initialCamera(canvas: Project['canvas']): Camera {
  return canvas.view ?? { center: [0, 0], zoom: 1 }
}

export function viewport(camera: Camera, size: ViewportSize) {
  const scale = 160 / (Math.min(size.width, size.height) * camera.zoom)
  const width = size.width * scale
  const height = size.height * scale
  const [x, y] = camera.center
  const bounds: GeometryBounds = {
    minX: x - width / 2, maxX: x + width / 2,
    minY: y - height / 2, maxY: y + height / 2,
  }
  return { scale, width, height, bounds, viewBox: `${bounds.minX} ${-bounds.maxY} ${width} ${height}` }
}

export function zoomCamera(camera: Camera, multiplier: number, anchor = camera.center): Camera {
  const zoom = Math.max(0.25, Math.min(32, camera.zoom * multiplier))
  const ratio = camera.zoom / zoom
  return {
    zoom,
    center: [
      anchor[0] + (camera.center[0] - anchor[0]) * ratio,
      anchor[1] + (camera.center[1] - anchor[1]) * ratio,
    ],
  }
}

export function drawingBounds(project: Project, showProfile = false): GeometryBounds | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  function include([x, y]: Coordinates) {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  function point(id: string) {
    const entity = project.scene.entities[id]
    return entity?.type === 'point' && entity.available !== false ? entity.at : null
  }
  for (const entity of Object.values(project.scene.entities)) {
    if (entity.visible === false) continue
    if (entity.type === 'point') {
      if (entity.available !== false) include(entity.at)
    } else if (entity.type === 'label') {
      include(entity.at)
    } else if (entity.type === 'closed-curve') {
      entity.vertices.forEach(include)
    } else if (entity.type === 'd-point') {
      const { elevation, plan, profile } = projectDihedralPoint(entity.coords)
      include(elevation)
      include(plan)
      if (showProfile) include([profileOrigin + profile[0], profile[1]])
    } else if (entity.type === 'd-plane') {
      for (const id of entity.by.points) {
        const vertex = project.scene.entities[id]
        if (vertex?.type !== 'd-point') continue
        const { elevation, plan, profile } = projectDihedralPoint(vertex.coords)
        include(elevation)
        include(plan)
        if (showProfile) include([profileOrigin + profile[0], profile[1]])
      }
    } else if (entity.type === 'conic') {
      for (const branch of sampleConic(entity.curve)) branch.forEach(include)
    } else if (entity.type === 'spiral') {
      sampleSpiral(entity.curve).forEach(include)
    } else if (entity.type === 'circle') {
      const origin = point(entity.center)
      const radius = getCircleRadius(project, entity)
      if (origin && radius) {
        include([origin[0] - radius, origin[1] - radius])
        include([origin[0] + radius, origin[1] + radius])
      }
    } else {
      const start = point(entity.from)
      const end = point(entity.to)
      if (!start || !end) continue
      if (entity.type !== 'arc') {
        include(start)
        include(end)
        continue
      }
      const origin = point(entity.center)
      const arc = origin && circularArc(origin, start, end, entity.ccw)
      if (!origin || !arc) continue
      const turn = 2 * Math.PI
      const direction = Math.sign(arc.sweep)
      const angles = [arc.angle, arc.angle + arc.sweep]
      for (const angle of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
        const offset = ((direction * (angle - arc.angle) % turn) + turn) % turn
        if (offset <= Math.abs(arc.sweep)) angles.push(angle)
      }
      for (const angle of angles) include([origin[0] + arc.radius * Math.cos(angle), origin[1] + arc.radius * Math.sin(angle)])
    }
  }
  return minX === Infinity ? null : { minX, minY, maxX, maxY }
}

export function centerCamera(camera: Camera, project: Project, showProfile = false): Camera {
  const bounds = drawingBounds(project, showProfile)
  return { zoom: camera.zoom, center: bounds
    ? [bounds.minX / 2 + bounds.maxX / 2, bounds.minY / 2 + bounds.maxY / 2] : initialCamera(project.canvas).center }
}
