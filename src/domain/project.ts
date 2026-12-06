import { z } from 'zod'
import { LineStyleSchema } from './line-style'
import { ConicSchema } from './conic'
import { SpiralSchema } from './spiral'
import { ClosedCurveSchema, CoordinateSchema, SegmentMarksSchema } from './annotations'

const RoleSchema = z.enum(['data', 'aux', 'solution', 'result'])
export const PresentationSchema = z.object({
  style: LineStyleSchema.optional(),
  visible: z.boolean().optional(),
  locked: z.boolean().optional(),
  layer: z.string().optional(),
  marks: SegmentMarksSchema.optional(),
})
const presentation = PresentationSchema.shape

const PointSchema = z.object({
  ...presentation,
  type: z.literal('point'),
  role: RoleSchema,
  label: z.string(),
  at: z.tuple([z.number(), z.number()]),
  available: z.boolean().optional(),
}).passthrough()

const SegmentSchema = z.object({
  ...presentation,
  type: z.literal('segment'),
  role: RoleSchema,
  from: z.string(),
  to: z.string(),
}).passthrough()

const LineSchema = z.object({
  ...presentation,
  type: z.literal('line'),
  role: RoleSchema,
  from: z.string(),
  to: z.string(),
}).passthrough()

const RaySchema = z.object({
  ...presentation,
  type: z.literal('ray'),
  role: RoleSchema,
  from: z.string(),
  to: z.string(),
}).passthrough()

const CircleSchema = z.object({
  ...presentation,
  type: z.literal('circle'),
  role: RoleSchema,
  center: z.string(),
  radius: z.union([
    z.number().positive(),
    z.object({ through: z.string() }),
  ]),
}).passthrough()

const ArcSchema = z.object({
  ...presentation,
  type: z.literal('arc'), role: RoleSchema, center: z.string(), from: z.string(), to: z.string(), ccw: z.boolean(),
}).passthrough()

export const DihedralPointSchema = z.object({
  ...presentation,
  type: z.literal('d-point'),
  role: RoleSchema,
  label: z.string().optional(),
  coords: z.tuple([z.number(), z.number(), z.number()]),
}).passthrough()

const DihedralPlaneSchema = z.object({
  ...presentation, type: z.literal('d-plane'), role: RoleSchema, label: z.string().optional(),
  by: z.object({ points: z.tuple([z.string(), z.string(), z.string()]) }),
}).passthrough()

const ConicEntitySchema = z.object({
  ...presentation, type: z.literal('conic'), role: RoleSchema, label: z.string().optional(), curve: ConicSchema,
}).passthrough()

const SpiralEntitySchema = z.object({
  ...presentation, type: z.literal('spiral'), role: RoleSchema, label: z.string().optional(), curve: SpiralSchema,
}).passthrough()

const LabelSchema = z.object({
  ...presentation, type: z.literal('label'), role: RoleSchema, at: CoordinateSchema,
  text: z.string().trim().min(1).max(120),
}).passthrough()

const ClosedCurveEntitySchema = z.object({
  ...presentation, type: z.literal('closed-curve'), role: RoleSchema, vertices: ClosedCurveSchema,
}).passthrough()

export const EntitySchema = z.discriminatedUnion('type', [
  PointSchema,
  SegmentSchema,
  LineSchema,
  RaySchema,
  CircleSchema,
  ArcSchema,
  DihedralPointSchema,
  DihedralPlaneSchema,
  ConicEntitySchema,
  SpiralEntitySchema,
  LabelSchema,
  ClosedCurveEntitySchema,
])

export const OperationSchema = z.object({
  id: z.string(),
  type: z.enum(['create-point', 'midpoint', 'segment', 'line', 'ray', 'circle', 'arc', 'intersect', 'd-point', 'd-plane', 'conic', 'spiral', 'label', 'closed-curve', 'parallel-segment', 'perpendicular-segment', 'parallel-line']),
  inputs: z.array(z.string()),
  params: z.record(z.string(), z.unknown()).optional(),
  branch: z.number().int().nonnegative().optional(),
  style: LineStyleSchema.optional(),
  outputs: z.array(
    z.object({
      ...presentation,
      id: z.string(),
      type: z.enum(['point', 'segment', 'line', 'ray', 'circle', 'arc', 'd-point', 'd-plane', 'conic', 'spiral', 'label', 'closed-curve']),
      label: z.string().optional(),
      role: z.enum(['aux', 'solution', 'result']),
    }).passthrough(),
  ),
}).passthrough()

export const CanvasSchema = z.object({
  base: z.enum(['blank', 'cartesian', 'line', 'ground-line']),
  grid: z.object({
    step: z.number().positive(),
    snap: z.boolean().optional(),
    style: z.enum(['lines', 'dots', 'isometric']).optional(),
    orientation: z.enum(['horizontal', 'vertical']).optional(),
  }).optional(),
  axes: z.object({ show: z.boolean(), labels: z.boolean().optional() }).optional(),
  view: z.object({ center: z.tuple([z.number(), z.number()]), zoom: z.number().min(0.25).max(32) }).optional(),
  dihedral: z.object({ profile: z.boolean(), show3d: z.boolean() }).optional(),
}).passthrough()

export const ProjectSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string(),
  title: z.string(),
  exerciseId: z.string().optional(),
  canvas: CanvasSchema,
  scene: z.object({ entities: z.record(z.string(), EntitySchema) }).passthrough(),
  operations: z.array(OperationSchema),
  updatedAt: z.string(),
}).passthrough()

export type Entity = z.infer<typeof EntitySchema>
export type PointEntity = z.infer<typeof PointSchema>
export type SegmentEntity = z.infer<typeof SegmentSchema>
export type LineEntity = z.infer<typeof LineSchema>
export type RayEntity = z.infer<typeof RaySchema>
export type CircleEntity = z.infer<typeof CircleSchema>
export type ArcEntity = z.infer<typeof ArcSchema>
export type Operation = z.infer<typeof OperationSchema>
export type Project = z.infer<typeof ProjectSchema>
export type Coordinates = readonly [x: number, y: number]
export type SpatialCoordinates = readonly [x: number, distance: number, elevation: number]
export type DihedralPoint = z.infer<typeof DihedralPointSchema>
export type DihedralPlane = z.infer<typeof DihedralPlaneSchema>
export type Role = z.infer<typeof RoleSchema>
export type Presentation = z.infer<typeof PresentationSchema>
export function presentationOf(entity: Presentation): Presentation {
  return {
    ...(entity.style ? { style: entity.style } : {}),
    ...(entity.visible !== undefined ? { visible: entity.visible } : {}),
    ...(entity.locked !== undefined ? { locked: entity.locked } : {}),
    ...(entity.layer !== undefined ? { layer: entity.layer } : {}),
    ...(entity.marks ? { marks: entity.marks } : {}),
  }
}
export function isStroke(entity: Entity) {
  return entity.type !== 'point' && entity.type !== 'd-point' && entity.type !== 'd-plane' && entity.type !== 'label'
}

export function createPointEntity(
  id: string,
  label: string,
  at: Coordinates,
  role: Role = 'data',
): PointEntity {
  return { type: 'point', role, label, at: [at[0], at[1]] }
}

export function createSegmentEntity(from: string, to: string, role: Role = 'data'): SegmentEntity {
  return { type: 'segment', role, from, to }
}

export function createLineEntity(from: string, to: string, role: Role = 'data'): LineEntity {
  return { type: 'line', role, from, to }
}

export function createRayEntity(from: string, to: string, role: Role = 'data'): RayEntity {
  return { type: 'ray', role, from, to }
}

export function createCircleEntity(
  center: string,
  through: string,
  role: Role = 'data',
): CircleEntity {
  return { type: 'circle', role, center, radius: { through } }
}

export function getPointEntities(project: Project): [string, PointEntity][] {
  return Object.entries(project.scene.entities).filter(
    (entry): entry is [string, PointEntity] => entry[1].type === 'point' && entry[1].available !== false,
  )
}

export function getSegmentEntities(project: Project): [string, SegmentEntity][] {
  return Object.entries(project.scene.entities).filter(
    (entry): entry is [string, SegmentEntity] => entry[1].type === 'segment',
  )
}

export function getLineEntities(project: Project): [string, LineEntity][] {
  return Object.entries(project.scene.entities).filter(
    (entry): entry is [string, LineEntity] => entry[1].type === 'line',
  )
}

export function getRayEntities(project: Project): [string, RayEntity][] {
  return Object.entries(project.scene.entities).filter(
    (entry): entry is [string, RayEntity] => entry[1].type === 'ray',
  )
}

export function getCircleEntities(project: Project): [string, CircleEntity][] {
  return Object.entries(project.scene.entities).filter(
    (entry): entry is [string, CircleEntity] => entry[1].type === 'circle',
  )
}

export function getCircleRadius(project: Project, circle: CircleEntity): number | null {
  const center = project.scene.entities[circle.center]
  if (center?.type !== 'point' || center.available === false) return null
  if (typeof circle.radius === 'number') return circle.radius
  const through = project.scene.entities[circle.radius.through]
  if (through?.type !== 'point' || through.available === false) return null
  return Math.hypot(center.at[0] - through.at[0], center.at[1] - through.at[1])
}

export function canMoveFreePoint(project: Project, id: string): boolean {
  const point = project.scene.entities[id]
  return (
    point?.type === 'point' &&
    point.role !== 'data' &&
    point.locked !== true &&
    project.operations.some(
      (operation) =>
        operation.type === 'create-point' &&
        operation.outputs.some((output) => output.id === id),
    )
  )
}

export function canDeleteEntity(project: Project, id: string): boolean {
  const entity = project.scene.entities[id]
  return entity !== undefined && entity.role !== 'data' && entity.locked !== true
}

export function projectHasValidReferences(project: Project): boolean {
  const entities = project.scene.entities
  for (const entity of Object.values(entities)) {
    if (entity.type === 'point' || entity.type === 'd-point' || entity.type === 'conic' || entity.type === 'spiral' || entity.type === 'label' || entity.type === 'closed-curve') continue
    if (entity.type === 'd-plane') {
      if (new Set(entity.by.points).size !== 3 || entity.by.points.some((id) => !Object.hasOwn(entities, id) || entities[id].type !== 'd-point')) return false
      continue
    }
    const ids = entity.type === 'circle'
      ? [entity.center, ...(typeof entity.radius === 'number' ? [] : [entity.radius.through])]
      : entity.type === 'arc' ? [entity.center, entity.from, entity.to] : [entity.from, entity.to]
    if (ids.some((id) => !Object.hasOwn(entities, id) || entities[id].type !== 'point')) return false
  }
  const outputIds = new Set(project.operations.flatMap(({ outputs }) => outputs.map(({ id }) => id)))
  const available = new Set(Object.keys(entities).filter((id) => !outputIds.has(id)))
  for (const operation of project.operations) {
    if (operation.inputs.some((id) => !available.has(id))) return false
    for (const output of operation.outputs) {
      if (available.has(output.id) || !Object.hasOwn(entities, output.id) || entities[output.id].type !== output.type) return false
      available.add(output.id)
    }
  }
  return true
}
