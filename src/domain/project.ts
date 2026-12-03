import { z } from 'zod'

const RoleSchema = z.enum(['data', 'aux', 'solution', 'result'])

const PointSchema = z.object({
  type: z.literal('point'),
  role: RoleSchema,
  label: z.string(),
  at: z.tuple([z.number(), z.number()]),
}).passthrough()

const SegmentSchema = z.object({
  type: z.literal('segment'),
  role: RoleSchema,
  from: z.string(),
  to: z.string(),
}).passthrough()

export const EntitySchema = z.discriminatedUnion('type', [PointSchema, SegmentSchema])

export const OperationSchema = z.object({
  id: z.string(),
  type: z.enum(['create-point', 'segment']),
  inputs: z.array(z.string()),
  params: z.record(z.string(), z.unknown()).optional(),
  outputs: z.array(
    z.object({
      id: z.string(),
      type: z.enum(['point', 'segment']),
      label: z.string().optional(),
      role: z.enum(['aux', 'solution', 'result']),
    }).passthrough(),
  ),
}).passthrough()

export const ProjectSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string(),
  title: z.string(),
  exerciseId: z.string().optional(),
  canvas: z.object({ base: z.literal('cartesian') }).passthrough(),
  scene: z.object({ entities: z.record(z.string(), EntitySchema) }).passthrough(),
  operations: z.array(OperationSchema),
  updatedAt: z.string(),
}).passthrough()

export type Entity = z.infer<typeof EntitySchema>
export type PointEntity = z.infer<typeof PointSchema>
export type SegmentEntity = z.infer<typeof SegmentSchema>
export type Operation = z.infer<typeof OperationSchema>
export type Project = z.infer<typeof ProjectSchema>
export type Coordinates = readonly [x: number, y: number]
export type Role = z.infer<typeof RoleSchema>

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

export function getPointEntities(project: Project): [string, PointEntity][] {
  return Object.entries(project.scene.entities).filter(
    (entry): entry is [string, PointEntity] => entry[1].type === 'point',
  )
}

export function getSegmentEntities(project: Project): [string, SegmentEntity][] {
  return Object.entries(project.scene.entities).filter(
    (entry): entry is [string, SegmentEntity] => entry[1].type === 'segment',
  )
}

export function canMoveFreePoint(project: Project, id: string): boolean {
  const point = project.scene.entities[id]
  return (
    point?.type === 'point' &&
    point.role !== 'data' &&
    project.operations.some(
      (operation) =>
        operation.type === 'create-point' &&
        operation.outputs.some((output) => output.id === id),
    )
  )
}

export function canDeleteEntity(project: Project, id: string): boolean {
  const entity = project.scene.entities[id]
  return entity !== undefined && entity.role !== 'data'
}
