import { z } from 'zod'
import { EntitySchema, type Entity, type Project } from './project'
import { midpoint } from './geometry'

const I18nTextSchema = z.record(z.string().min(2), z.string().min(1))

const ExerciseOperationSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().min(1),
    type: z.literal('create-point'),
    inputs: z.array(z.string()),
    params: z.object({ at: z.tuple([z.number(), z.number()]) }),
    outputs: z.array(
      z.object({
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
    inputs: z.tuple([z.string(), z.string()]),
    outputs: z.array(
      z.object({
        id: z.string().min(1),
        type: z.literal('circle'),
        label: z.string().optional(),
        role: z.enum(['aux', 'solution', 'result']),
      }),
    ).min(1),
  }).passthrough(),
])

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
    data: z.array(z.object({
      label: I18nTextSchema,
      value: z.union([z.number(), z.string()]),
      unit: z.enum(['mm', 'deg']).optional(),
      entity: z.string().optional(),
    })).optional(),
  }).passthrough(),
  canvas: z.object({
    base: z.enum(['blank', 'cartesian', 'line', 'ground-line']),
    grid: z.object({
      step: z.number().positive(),
      snap: z.boolean(),
      style: z.enum(['lines', 'dots', 'isometric']),
    }).optional(),
  }).passthrough(),
  scene: z.object({ entities: z.record(z.string(), EntitySchema) }).passthrough(),
  solutions: z.array(SolutionSchema).min(1),
}).passthrough().superRefine((exercise, context) => {
  if (!exercise.solutions.some((solution) => solution.kind === 'correct')) {
    context.addIssue({
      code: 'custom',
      message: 'An exercise must include at least one correct solution',
      path: ['solutions'],
    })
  }

  for (const [id, entity] of Object.entries(exercise.scene.entities)) {
    if (
      entity.type === 'segment' ||
      entity.type === 'line' ||
      entity.type === 'ray' ||
      entity.type === 'circle'
    ) {
      const references =
        entity.type === 'circle'
          ? [entity.center, ...(typeof entity.radius === 'number' ? [] : [entity.radius.through])]
          : [entity.from, entity.to]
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
          } else if (
            (operation.type === 'midpoint' ||
              operation.type === 'segment' ||
              operation.type === 'line' ||
              operation.type === 'ray' ||
              operation.type === 'circle') &&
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

export function localizeText(text: LocalizedText, locale: string): string {
  return text[locale] ?? text.es ?? Object.values(text)[0] ?? ''
}

export function getExerciseSolutionState(exercise: Exercise, completedSteps: number): Project {
  const solution = exercise.solutions.find((candidate) => candidate.kind === 'correct')
  if (!solution) throw new Error(`Exercise "${exercise.id}" has no correct solution`)

  const entities: Record<string, Entity> = Object.fromEntries(
    Object.entries(exercise.scene.entities).map(([id, entity]) => [id, EntitySchema.parse(entity)]),
  )
  const steps = solution.steps.slice(0, Math.max(0, Math.min(completedSteps, solution.steps.length)))

  for (const step of steps) {
    for (const operation of step.operations) {
      for (const output of operation.outputs) {
        if (operation.type === 'create-point') {
          entities[output.id] = {
            type: 'point',
            role: output.role,
            label: output.label ?? '',
            at: [...operation.params.at],
          }
        } else if (operation.type === 'midpoint') {
          const [firstId, secondId] = operation.inputs
          const first = entities[firstId]
          const second = entities[secondId]
          if (first?.type !== 'point' || second?.type !== 'point') {
            throw new Error(`Midpoint operation "${operation.id}" requires available points`)
          }
          entities[output.id] = {
            type: 'point',
            role: output.role,
            label: output.label ?? '',
            at: [...midpoint(first.at, second.at)],
          }
        } else if (operation.type === 'circle') {
          const [center, through] = operation.inputs
          entities[output.id] = {
            type: 'circle',
            role: output.role,
            center,
            radius: { through },
          }
        } else {
          const [from, to] = operation.inputs
          entities[output.id] = {
            type: operation.type,
            role: output.role,
            from,
            to,
          }
        }
      }
    }
  }

  return {
    schemaVersion: 1,
    id: `solution-${exercise.id}`,
    title: localizeText(exercise.meta.title, 'es'),
    canvas: { base: 'cartesian' },
    scene: { entities },
    operations: steps.flatMap((step) => step.operations),
    updatedAt: exercise.meta.updatedAt,
  }
}

export function getExerciseStepOutputIds(step: ExerciseStep): string[] {
  return step.operations.flatMap((operation) => operation.outputs.map((output) => output.id))
}
