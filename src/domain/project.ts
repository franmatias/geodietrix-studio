import { PolylineSchema } from './polyline'
import { z } from 'zod'
import { LineStyleSchema } from './line-style'
import { ConicSchema } from './conic'
import { SpiralSchema } from './spiral'
import { ArcSettingsSchema, ClosedCurveSchema, CoordinateSchema, endpointHasLabel, sequenceLabel, SegmentMarksSchema, NurbsWeightsSchema, SplineHandlesSchema, type LabelMode } from './annotations'
import { matchesTechnicalRefs, technicalReferenceType, TechnicalRecipeSchema, toolSpec } from './technical-tools'
import { matchesPointRecipe, PointRecipeSchema } from './point-constraints'
import { PolygonSchema } from './polygon'

const RoleSchema = z.enum(['data', 'aux', 'solution', 'result'])
export const PresentationSchema = z.object({
  style: LineStyleSchema.optional(),
  visible: z.boolean().optional(),
  locked: z.boolean().optional(),
  layer: z.string().optional(),
  marks: SegmentMarksSchema.optional(),
  order: z.number().optional(),
  showPoint: z.boolean().optional(),
  constructionAnchor: z.boolean().optional(),
  labelOffsets: z.object({ elevation: CoordinateSchema.optional(), plan: CoordinateSchema.optional(), profile: CoordinateSchema.optional() }).optional(),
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
  type: z.literal('arc'), role: RoleSchema, center: z.string(), from: z.string(), to: z.string(), ccw: z.boolean(), arc: ArcSettingsSchema.optional(),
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

const PolylineEntitySchema = z.object({
  ...presentation, type: z.literal('polyline'), role: RoleSchema, polyline: PolylineSchema,
}).passthrough()
const ClosedCurveEntitySchema = z.object({
  ...presentation, type: z.literal('closed-curve'), role: RoleSchema, vertices: ClosedCurveSchema, handles: SplineHandlesSchema.optional(), weights: NurbsWeightsSchema.optional(),
}).passthrough()
export const TechnicalEntitySchema = z.object({
  ...presentation, type: z.literal('technical'), role: RoleSchema, label: z.string().optional(),
  recipe: TechnicalRecipeSchema, refs: z.array(z.string()).max(24),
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
  PolylineEntitySchema,
  z.object({ ...presentation,type:z.literal('polygon'),role:RoleSchema,polygon:PolygonSchema }).passthrough(),
  TechnicalEntitySchema,
])

export const OperationSchema = z.object({
  id: z.string(),
  type: z.enum(['create-point', 'midpoint', 'segment', 'line', 'ray', 'circle', 'arc', 'intersect', 'd-point', 'd-plane', 'conic', 'spiral', 'label', 'closed-curve', 'polygon', 'polyline', 'parallel-segment', 'perpendicular-segment', 'parallel-line', 'perpendicular-line', 'technical', 'technical-point']),
  inputs: z.array(z.string()),
  params: z.record(z.string(), z.unknown()).optional(),
  branch: z.number().int().nonnegative().optional(),
  style: LineStyleSchema.optional(),
  outputs: z.array(
    z.object({
      ...presentation,
      id: z.string(),
      type: z.enum(['point', 'segment', 'line', 'ray', 'circle', 'arc', 'd-point', 'd-plane', 'conic', 'spiral', 'label', 'closed-curve', 'polygon', 'polyline', 'technical']),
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
  sheet: z.object({
    size:z.enum(['A4','A3']), orientation:z.enum(['portrait','landscape']), margin:z.number().min(0).max(95),
    scale:z.number().positive().max(1000), title:z.string().max(120),
  }).optional(),
  background:z.object({
    data:z.string().max(3_000_000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/),
    width:z.number().positive().max(100000), height:z.number().positive().max(100000),
    at:CoordinateSchema, opacity:z.number().min(0).max(1),
  }).optional(),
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
    ...(entity.order !== undefined ? { order: entity.order } : {}),
    ...(entity.showPoint !== undefined ? { showPoint: entity.showPoint } : {}),
    ...(entity.constructionAnchor !== undefined ? { constructionAnchor: entity.constructionAnchor } : {}),
    ...(entity.labelOffsets ? { labelOffsets: entity.labelOffsets } : {}),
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
function segmentEndLabels(entities:Record<string,Entity>,mode?:LabelMode):Record<string,string> {
  if(mode==='none') return {}
  const points=Object.entries(entities).filter((entry):entry is [string,PointEntity]=>entry[1].type==='point')
  const pattern=mode==='upper'?/^[A-Z]+$/:mode==='lower'?/^[a-z]+$/:mode==='number'?/^\d+$/:/./
  const occupied=new Set(points.map(([,point])=>point.label).filter(label=>pattern.test(label)))
  let index=0
  return Object.fromEntries(points.map(([id,point])=>{
    if(pattern.test(point.label))return [id,point.label]
    while(occupied.has(sequenceLabel(index,mode??'upper')))index++
    return [id,sequenceLabel(index++,mode??'upper')]
  }))
}
export function segmentLabelMaps(entities:Record<string,Entity>){
  return {
    legacy:segmentEndLabels(entities),
    upper:segmentEndLabels(entities,'upper'), lower:segmentEndLabels(entities,'lower'),
    number:segmentEndLabels(entities,'number'), none:{} as Record<string,string>,
  }
}

export function linearAnnotation(entity: Entity, entities: Record<string, Entity>, maps: ReturnType<typeof segmentLabelMaps>) {
  if ((entity.type !== 'segment' && entity.type !== 'line' && entity.type !== 'ray') || !entity.marks) return null
  const { from, to } = entity
  const a = entities[from], b = entities[to]
  if (a?.type !== 'point' || b?.type !== 'point' || a.available === false || b.available === false) return null
  const marks = entity.marks
  const names = maps[marks.labelMode ?? 'legacy']
  const labels: [string, string] = [
    a.visible !== false && endpointHasLabel(marks, 'from') ? names[from] ?? '' : '',
    b.visible !== false && endpointHasLabel(marks, 'to') ? names[to] ?? '' : '',
  ]
  return {
    ends: [a.at, b.at] as [Coordinates, Coordinates], marks, labels, color: entity.style?.color,
    displayed: !!(marks.from || marks.to || labels.some(Boolean)),
    managedIds: [labels[0] || (entity.type !== 'segment' && marks.labelMode !== undefined && a.role !== 'data') ? from : '',
      labels[1] || (entity.type !== 'segment' && marks.labelMode !== undefined && b.role !== 'data') ? to : ''].filter(Boolean),
  }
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
    if (entity.type === 'technical') {
      const spec=toolSpec(entity.recipe.mode)
      if(spec.point||!matchesTechnicalRefs(entity.recipe.mode,entity.refs.length)||
        entity.refs.some((id,i)=>entities[id]?.type!==technicalReferenceType(entity.recipe.mode,i))) return false
      continue
    }
    if (entity.type === 'point' || entity.type === 'd-point' || entity.type === 'conic' || entity.type === 'spiral' || entity.type === 'label' || entity.type === 'closed-curve' || (entity.type==='polygon'||entity.type==='polyline')) continue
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
    if(operation.type==='polygon'&&(operation.inputs.length!==0||operation.outputs.length!==1||
      operation.outputs[0].type!=='polygon'||!PolygonSchema.safeParse(operation.params?.polygon).success)) return false
    if (operation.type === 'technical-point') {
      const recipe = PointRecipeSchema.safeParse(operation.params)
      if (!recipe.success || !matchesPointRecipe(recipe.data,operation.inputs.length) ||
        operation.inputs.some(id => entities[id]?.type !== 'point') ||
        operation.outputs.length !== 1 || operation.outputs[0].type !== 'point') return false
    } else if (operation.type === 'technical') {
      const recipe = TechnicalRecipeSchema.safeParse(operation.params)
      if (!recipe.success) return false
      const spec = toolSpec(recipe.data.mode)
      if (spec.point || !matchesTechnicalRefs(recipe.data.mode,operation.inputs.length) ||
        operation.inputs.some((id,i) => entities[id]?.type !== technicalReferenceType(recipe.data.mode,i))) return false
    }
    for (const output of operation.outputs) {
      if (available.has(output.id) || !Object.hasOwn(entities, output.id) || entities[output.id].type !== output.type) return false
      available.add(output.id)
    }
  }
  return true
}
