import { PolylineSchema } from './polyline'
import { z } from 'zod'
import { matchesTechnicalRefs, technicalReferenceType, TechnicalRecipeSchema, toolSpec } from './technical-tools'
import { matchesPointRecipe, PointRecipeSchema } from './point-constraints'
import { CanvasSchema, EntitySchema, PresentationSchema, presentationOf, type Entity, type Project } from './project'
import { LineStyleSchema } from './line-style'
import { resolveDerivedPoints } from './construction'
import { ConicSchema } from './conic'
import { SpiralSchema } from './spiral'
import { PolygonSchema } from './polygon'
import { GeometryCheckSchema } from './geometry-checks'
import { ArcSettingsSchema, ClosedCurveSchema, CoordinateSchema, isDirectionMode, NurbsWeightsSchema, SplineHandlesSchema } from './annotations'

const I18nTextSchema = z.record(z.string().min(2), z.string().min(1))
const outputBase = z.object({ ...PresentationSchema.shape, id: z.string(), label: z.string().optional(), role: z.enum(['aux', 'solution', 'result']) })
const directionalShape = {
  id: z.string().min(1), inputs: z.tuple([z.string(), z.string(), z.string()]),
  params: z.object({ length: z.number().refine((length) => Math.abs(length) > 1e-8) }),
  outputs: z.tuple([outputBase.extend({ type: z.literal('point') }), outputBase.extend({ type: z.literal('segment') })]),
}

const GeometryOperationSchema = z.discriminatedUnion('type', [
  z.object({id:z.string().min(1),type:z.literal('polygon'),inputs:z.tuple([]),
    params:z.object({polygon:PolygonSchema}),outputs:z.tuple([outputBase.extend({type:z.literal('polygon')})])}).passthrough(),
  z.object({ id:z.string().min(1), type:z.literal('technical'), inputs:z.array(z.string()).max(24),
    params:TechnicalRecipeSchema, outputs:z.tuple([outputBase.extend({type:z.literal('technical')})]) }).passthrough(),
  z.object({ id:z.string().min(1), type:z.literal('technical-point'), inputs:z.array(z.string()).max(24),
    params:PointRecipeSchema, outputs:z.tuple([outputBase.extend({type:z.literal('point')})]) }).passthrough(),
  z.object({ ...directionalShape, type: z.literal('parallel-segment') }).passthrough(),
  z.object({ ...directionalShape, type: z.literal('perpendicular-segment') }).passthrough(),
  z.object({ ...directionalShape, type: z.literal('parallel-line'),
    outputs: z.tuple([outputBase.extend({ type: z.literal('point') }), outputBase.extend({ type: z.literal('line') })]),
  }).passthrough(),
  z.object({ ...directionalShape, type: z.literal('perpendicular-line'),
    outputs: z.tuple([outputBase.extend({ type: z.literal('point') }), outputBase.extend({ type: z.literal('line') })]),
  }).passthrough(),
  z.object({
    id: z.string().min(1), type: z.literal('label'), inputs: z.tuple([]),
    params: z.object({ at: CoordinateSchema, text: z.string().trim().min(1).max(120) }),
    outputs: z.tuple([outputBase.extend({ type: z.literal('label') })]),
  }).passthrough(),
  z.object({
    id: z.string().min(1), type: z.literal('polyline'), inputs: z.tuple([]),
    params: z.object({ polyline: PolylineSchema }),
    outputs: z.tuple([outputBase.extend({ type: z.literal('polyline') })]),
  }).passthrough(),
  z.object({
    id: z.string().min(1), type: z.literal('closed-curve'), inputs: z.tuple([]),
    params: z.object({ vertices: ClosedCurveSchema, handles: SplineHandlesSchema.optional(), weights: NurbsWeightsSchema.optional() }),
    outputs: z.tuple([outputBase.extend({ type: z.literal('closed-curve') })]),
  }).passthrough(),
  z.object({
    id: z.string().min(1), type: z.literal('d-plane'), inputs: z.tuple([z.string(), z.string(), z.string()]),
    outputs: z.tuple([z.object({ ...PresentationSchema.shape, id: z.string(), type: z.literal('d-plane'), label: z.string().optional(), role: z.enum(['aux', 'solution', 'result']) })]),
  }).passthrough(),
  z.object({
    id: z.string().min(1), type: z.literal('conic'), inputs: z.tuple([]), params: ConicSchema,
    outputs: z.tuple([z.object({ ...PresentationSchema.shape, id: z.string(), type: z.literal('conic'), label: z.string().optional(), role: z.enum(['aux', 'solution', 'result']) })]),
  }).passthrough(),
  z.object({
    id: z.string().min(1), type: z.literal('spiral'), inputs: z.tuple([]), params: SpiralSchema,
    outputs: z.tuple([outputBase.extend({ type: z.literal('spiral') })]),
  }).passthrough(),
  z.object({
    id: z.string().min(1), type: z.literal('arc'),
    inputs: z.tuple([z.string(), z.string(), z.string()]), params: z.object({ ccw: z.boolean(), arc: ArcSettingsSchema.optional() }),
    outputs: z.tuple([z.object({
      ...PresentationSchema.shape,
      id: z.string().min(1), type: z.literal('arc'), label: z.string().optional(), role: z.enum(['aux', 'solution', 'result']),
    })]),
  }).passthrough(),
  z.object({
    id: z.string().min(1),
    type: z.literal('d-point'),
    inputs: z.tuple([]),
    params: z.object({ coords: z.tuple([z.number(), z.number(), z.number()]) }),
    outputs: z.tuple([z.object({
      ...PresentationSchema.shape,
      id: z.string().min(1),
      type: z.literal('d-point'),
      label: z.string().optional(),
      role: z.enum(['aux', 'solution', 'result']),
    })]),
  }).passthrough(),
  z.object({
    id: z.string().min(1),
    type: z.literal('intersect'),
    inputs: z.tuple([z.string(), z.string()]),
    branch: z.union([z.literal(0), z.literal(1)]).optional(),
    params: z.object({ branch: z.union([z.literal(0), z.literal(1)]) }).optional(),
    outputs: z.tuple([z.object({
      ...PresentationSchema.shape,
      id: z.string().min(1),
      type: z.literal('point'),
      label: z.string().optional(),
      role: z.enum(['aux', 'solution', 'result']),
    })]),
  }).passthrough(),
  z.object({
    id: z.string().min(1),
    type: z.literal('create-point'),
    inputs: z.array(z.string()),
    params: z.object({ at: z.tuple([z.number(), z.number()]) }),
    outputs: z.array(
      z.object({
        ...PresentationSchema.shape,
        id: z.string().min(1),
        type: z.literal('point'),
        label: z.string().optional(),
        role: z.enum(['aux', 'solution', 'result']),
      }),
    ).min(1),
  }).passthrough(),
  z.object({
    id: z.string().min(1),
    type: z.literal('midpoint'),
    inputs: z.tuple([z.string(), z.string()]),
    outputs: z.array(
      z.object({
        ...PresentationSchema.shape,
        id: z.string().min(1),
        type: z.literal('point'),
        label: z.string().optional(),
        role: z.enum(['aux', 'solution', 'result']),
      }),
    ).min(1),
  }).passthrough(),
  z.object({
    id: z.string().min(1),
    type: z.literal('segment'),
    inputs: z.tuple([z.string(), z.string()]),
    outputs: z.array(
      z.object({
        ...PresentationSchema.shape,
        id: z.string().min(1),
        type: z.literal('segment'),
        label: z.string().optional(),
        role: z.enum(['aux', 'solution', 'result']),
      }),
    ).min(1),
  }).passthrough(),
  z.object({
    id: z.string().min(1),
    type: z.literal('line'),
    inputs: z.tuple([z.string(), z.string()]),
    outputs: z.array(
      z.object({
        ...PresentationSchema.shape,
        id: z.string().min(1),
        type: z.literal('line'),
        label: z.string().optional(),
        role: z.enum(['aux', 'solution', 'result']),
      }),
    ).min(1),
  }).passthrough(),
  z.object({
    id: z.string().min(1),
    type: z.literal('ray'),
    inputs: z.tuple([z.string(), z.string()]),
    outputs: z.array(
      z.object({
        ...PresentationSchema.shape,
        id: z.string().min(1),
        type: z.literal('ray'),
        label: z.string().optional(),
        role: z.enum(['aux', 'solution', 'result']),
      }),
    ).min(1),
  }).passthrough(),
  z.object({
    id: z.string().min(1),
    type: z.literal('circle'),
    inputs: z.union([z.tuple([z.string(), z.string()]),z.tuple([z.string()])]), params: z.object({ radius: z.number().positive() }).optional(),
    outputs: z.array(
      z.object({
        ...PresentationSchema.shape,
        id: z.string().min(1),
        type: z.literal('circle'),
        label: z.string().optional(),
        role: z.enum(['aux', 'solution', 'result']),
      }),
    ).min(1),
  }).passthrough(),
])

const ExerciseOperationSchema = z.intersection(GeometryOperationSchema, z.object({
  style: LineStyleSchema.optional(),
}))

const ExerciseStepSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  title: I18nTextSchema.optional(),
  instruction: I18nTextSchema,
  explanation: I18nTextSchema.optional(),
  hints: z.array(I18nTextSchema),
  operations: z.array(ExerciseOperationSchema).min(1),
  highlight: z.array(z.string()),
}).passthrough()

const SolutionSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['correct', 'common-error']),
  name: I18nTextSchema,
  summary: I18nTextSchema.optional(),
  steps: z.array(ExerciseStepSchema).min(1),
}).passthrough()

export const ExerciseSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  kind: z.enum(['problem', 'lesson']),
  meta: z.object({
    title: I18nTextSchema,
    category: z.string().min(1),
    subtopic: z.string().trim().min(1).optional(),
    levels: z.array(z.enum(['eso', 'bachillerato', 'ciclos', 'universidad', 'otros'])).min(1),
    difficulty: z.enum(['basico', 'intermedio', 'avanzado']),
    tags: z.array(z.string()),
    authors: z.array(z.string().min(1)).min(1),
    license: z.string().min(1),
    createdAt: z.string().date(),
    updatedAt: z.string().date(),
  }).passthrough(),
  statement: z.object({
    text: I18nTextSchema,
    views: z.array(z.object({
      kind: z.enum(['front', 'top', 'left']),
      edges: z.array(z.object({ from: CoordinateSchema, to: CoordinateSchema, hidden: z.boolean().optional() })).min(1),
      dimensions: z.array(z.object({ from: CoordinateSchema, to: CoordinateSchema, offset: z.number() })
        .refine(({ from, to }) => (from[0] === to[0]) !== (from[1] === to[1]), 'A dimension must be horizontal or vertical')),
    })).length(3).refine(views => new Set(views.map(view => view.kind)).size === 3, 'Expected three distinct views').optional(),
    data: z.array(z.object({
      label: I18nTextSchema,
      value: z.union([z.number(), z.string()]),
      unit: z.enum(['mm', 'deg']).optional(),
      entity: z.string().optional(),
    })).optional(),
  }).passthrough(),
  canvas: CanvasSchema,
  scene: z.object({ entities: z.record(z.string(), EntitySchema) }).passthrough(),
  checks: z.array(z.object({ solution: z.string().optional(), geometry: GeometryCheckSchema })).optional(),
  solutions: z.array(SolutionSchema).min(1),
}).passthrough().superRefine((exercise, context) => {
  if (!exercise.solutions.some((solution) => solution.kind === 'correct')) {
    context.addIssue({
      code: 'custom',
      message: 'An exercise must include at least one correct solution',
      path: ['solutions'],
    })
  }
  const solutionIds = new Set(exercise.solutions.map(solution => solution.id))
  if (solutionIds.size !== exercise.solutions.length) {
    context.addIssue({ code: 'custom', message: 'Solution IDs must be unique', path: ['solutions'] })
  }
  for (const [index, check] of (exercise.checks ?? []).entries()) {
    if (check.solution && !solutionIds.has(check.solution)) {
      context.addIssue({ code: 'custom', message: 'Unknown solution in geometry check', path: ['checks', index, 'solution'] })
    }
  }

  for (const [id, entity] of Object.entries(exercise.scene.entities)) {
    if (entity.type === 'd-plane' && (new Set(entity.by.points).size !== 3 ||
      entity.by.points.some((point) => exercise.scene.entities[point]?.type !== 'd-point'))) {
      context.addIssue({ code: 'custom', message: `Plane "${id}" requires three distinct dihedral points`, path: ['scene', 'entities', id] })
    }
    if (
      entity.type === 'segment' ||
      entity.type === 'line' ||
      entity.type === 'ray' ||
      entity.type === 'circle' || entity.type === 'arc'
    ) {
      const references =
        entity.type === 'circle'
          ? [entity.center, ...(typeof entity.radius === 'number' ? [] : [entity.radius.through])]
          : entity.type === 'arc' ? [entity.center, entity.from, entity.to] : [entity.from, entity.to]
      for (const reference of references) {
        const referencedEntity = exercise.scene.entities[reference]
        if (!referencedEntity) {
          context.addIssue({
            code: 'custom',
            message: `Scene entity "${id}" references missing entity "${reference}"`,
            path: ['scene', 'entities', id],
          })
        } else if (referencedEntity.type !== 'point') {
          context.addIssue({
            code: 'custom',
            message: `Scene ${entity.type} "${id}" must reference points`,
            path: ['scene', 'entities', id],
          })
        }
      }
    }
  }

  for (const [solutionIndex, solution] of exercise.solutions.entries()) {
    const availableEntities = new Map(
      Object.entries(exercise.scene.entities).map(([id, entity]) => [id, entity.type]),
    )
    const operationIds = new Set<string>()
    for (const [stepIndex, step] of solution.steps.entries()) {
      if (step.order !== stepIndex + 1) {
        context.addIssue({
          code: 'custom',
          message: `Step order must be sequential; expected ${stepIndex + 1}`,
          path: ['solutions', solutionIndex, 'steps', stepIndex, 'order'],
        })
      }

      for (const [operationIndex, operation] of step.operations.entries()) {
        const validTechnicalInputs = operation.type === 'technical-point'
          ? matchesPointRecipe(operation.params,operation.inputs.length) && operation.inputs.every(id=>availableEntities.get(id)==='point')
          : operation.type !== 'technical' || (!toolSpec(operation.params.mode).point &&
              matchesTechnicalRefs(operation.params.mode,operation.inputs.length) &&
              operation.inputs.every((id,i)=>availableEntities.get(id)===technicalReferenceType(operation.params.mode,i)))
        if (!validTechnicalInputs) {
          context.addIssue({code:'custom',message:'Invalid technical construction inputs',path:['solutions',solutionIndex,'steps',stepIndex,'operations',operationIndex]})
        }
        if (operation.type === 'circle' && operation.inputs.length === 1 && !operation.params?.radius) {
          context.addIssue({code:'custom',message:'A circle with one point requires a numeric radius',path:['solutions',solutionIndex,'steps',stepIndex,'operations',operationIndex]})
        }
        if (operation.type === 'd-plane' && new Set(operation.inputs).size !== 3) {
          context.addIssue({ code: 'custom', message: 'A plane requires three distinct dihedral points', path: ['solutions', solutionIndex, 'steps', stepIndex, 'operations', operationIndex] })
        }
        if (operationIds.has(operation.id)) {
          context.addIssue({
            code: 'custom',
            message: `Operation id "${operation.id}" is not unique`,
            path: ['solutions', solutionIndex, 'steps', stepIndex, 'operations', operationIndex, 'id'],
          })
        }
        operationIds.add(operation.id)

        for (const input of operation.inputs) {
          const inputType = availableEntities.get(input)
          if (!inputType) {
            context.addIssue({
              code: 'custom',
              message: `Operation "${operation.id}" references unavailable entity "${input}"`,
              path: ['solutions', solutionIndex, 'steps', stepIndex, 'operations', operationIndex],
            })
          } else if (operation.type === 'd-plane' && inputType !== 'd-point') {
            context.addIssue({ code: 'custom', message: `Plane "${operation.id}" requires dihedral points`, path: ['solutions', solutionIndex, 'steps', stepIndex, 'operations', operationIndex] })
          } else if (operation.type === 'intersect' && inputType !== 'circle') {
            context.addIssue({
              code: 'custom',
              message: `Intersection "${operation.id}" requires circle inputs`,
              path: ['solutions', solutionIndex, 'steps', stepIndex, 'operations', operationIndex],
            })
          } else if (
            (operation.type === 'midpoint' ||
              operation.type === 'segment' ||
              operation.type === 'line' ||
              operation.type === 'ray' ||
              operation.type === 'circle' || operation.type === 'arc' ||
              isDirectionMode(operation.type)) &&
            inputType !== 'point'
          ) {
            context.addIssue({
              code: 'custom',
              message: `${operation.type} operation "${operation.id}" requires point inputs`,
              path: ['solutions', solutionIndex, 'steps', stepIndex, 'operations', operationIndex],
            })
          }
        }

        for (const output of operation.outputs) {
          if (availableEntities.has(output.id)) {
            context.addIssue({
              code: 'custom',
              message: `Operation output "${output.id}" is not unique`,
              path: ['solutions', solutionIndex, 'steps', stepIndex, 'operations', operationIndex],
            })
          }
          availableEntities.set(output.id, output.type)
        }
      }

      for (const highlight of step.highlight) {
        if (!availableEntities.has(highlight)) {
          context.addIssue({
            code: 'custom',
            message: `Step highlight references unavailable entity "${highlight}"`,
            path: ['solutions', solutionIndex, 'steps', stepIndex, 'highlight'],
          })
        }
      }
    }
  }
})

export type ExerciseOperation = z.infer<typeof ExerciseOperationSchema>
export type ExerciseStep = z.infer<typeof ExerciseStepSchema>
export type Exercise = z.infer<typeof ExerciseSchema>
export type LocalizedText = Record<string, string>

export function normalizeExerciseSearch(text: string): string {
  return text.toLocaleLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

export function localizeText(text: LocalizedText, locale: string): string {
  return text[locale] ?? text.es ?? Object.values(text)[0] ?? ''
}

export function getExerciseSolutionState(
  exercise: Exercise,
  completedSteps: number,
  solutionId?: string,
  nextOperations = 0,
): Project {
  const solution = exercise.solutions.find((candidate) => candidate.id === solutionId)
    ?? exercise.solutions.find((candidate) => candidate.kind === 'correct')
  if (!solution) throw new Error(`Exercise "${exercise.id}" has no correct solution`)

  const entities: Record<string, Entity> = Object.fromEntries(
    Object.entries(exercise.scene.entities).map(([id, entity]) => [id, EntitySchema.parse(entity)]),
  )
  const steps = solution.steps.slice(0, Math.max(0, Math.min(completedSteps, solution.steps.length)))
  const operations = [
    ...steps.flatMap((step) => step.operations),
    ...(solution.steps[steps.length]?.operations.slice(0, nextOperations) ?? []),
  ]

  for (const operation of operations) {
    if (operation.type === 'midpoint' || operation.type === 'intersect' || operation.type === 'technical-point') continue
    if (operation.type === 'parallel-segment' || operation.type === 'perpendicular-segment' || operation.type === 'parallel-line' || operation.type === 'perpendicular-line') {
      const [end, stroke] = operation.outputs
      entities[stroke.id] = { ...presentationOf(stroke), style: stroke.style ?? operation.style, type: stroke.type, role: stroke.role, from: operation.inputs[2], to: end.id }
      continue
    }
    for (const output of operation.outputs) {
      const presentation = { ...presentationOf(output), style: output.style ?? operation.style }
      if (operation.type === 'technical') {
        entities[output.id] = { ...presentation, type:'technical', label:output.label, role:output.role, recipe:operation.params, refs:operation.inputs }
      } else if (operation.type === 'label') {
        entities[output.id] = { ...presentation, type: 'label', role: output.role, ...operation.params }
      } else if (operation.type === 'polygon') {
        entities[output.id] = {...presentation,type:'polygon',role:output.role,polygon:operation.params.polygon}
      } else if (operation.type === 'polyline') {
        entities[output.id] = {...presentation,type:'polyline',role:output.role,polyline:operation.params.polyline}
      } else if (operation.type === 'closed-curve') {
        entities[output.id] = { ...presentation, type: 'closed-curve', role: output.role, ...operation.params }
      } else if (operation.type === 'd-plane') {
        entities[output.id] = { ...presentation, type: 'd-plane', role: output.role, label: output.label, by: { points: operation.inputs } }
      } else if (operation.type === 'conic') {
        entities[output.id] = { ...presentation, type: 'conic', role: output.role, label: output.label, curve: operation.params }
      } else if (operation.type === 'spiral') {
        entities[output.id] = { ...presentation, type: 'spiral', role: output.role, label: output.label, curve: operation.params }
      } else if (operation.type === 'd-point') {
        entities[output.id] = { ...presentation, type: 'd-point', role: output.role, label: output.label, coords: [...operation.params.coords] }
      } else if (operation.type === 'create-point') {
        entities[output.id] = {
          ...presentation,
          type: 'point',
          role: output.role,
          label: output.label ?? '',
          at: [...operation.params.at],
        }
      } else if (operation.type === 'arc') {
        const [center, from, to] = operation.inputs
        entities[output.id] = { ...presentation, type: 'arc', role: output.role, center, from, to, ...operation.params }
      } else if (operation.type === 'circle') {
        const [center, through] = operation.inputs
        entities[output.id] = { ...presentation, type: 'circle', role: output.role, center, radius: operation.params?.radius ?? { through: through! } }
      } else {
        const [from, to] = operation.inputs
        entities[output.id] = { ...presentation, type: operation.type, role: output.role, from, to }
      }
    }
  }

  const project: Project = {
    schemaVersion: 1,
    id: `solution-${exercise.id}`,
    title: localizeText(exercise.meta.title, 'es'),
    canvas: exercise.canvas,
    scene: { entities },
    operations,
    updatedAt: exercise.meta.updatedAt,
  }
  return { ...project, scene: { entities: resolveDerivedPoints(project) } }
}

export function getExerciseStepOutputIds(step: ExerciseStep): string[] {
  return step.operations.flatMap((operation) => operation.outputs.map((output) => output.id))
}
