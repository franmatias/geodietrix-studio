import { ExerciseSchema, type Exercise } from './exercise'
import type { ExerciseTemplate } from './extensions'

export const mediatrixTemplate: ExerciseTemplate = {
  id: 'extension:mediatriz', label: 'Mediatriz', sourceId: 'construcciones-mediatriz-01',
  parameter: { label: 'Longitud AB (mm)', initial: 60, min: 10, max: 160 },
  create: mediatrixVariant,
}
export const bisectorTemplate: ExerciseTemplate = {
  id: 'extension:bisectriz', label: 'Bisectriz', sourceId: 'bisectriz-angulo-oblicuo',
  parameter: { label: 'Ángulo AOB (°)', initial: 65, min: 15, max: 160 },
  create(source, angle) {
    const theta = angle * Math.PI / 180
    const rotate = (radius: number) => [radius * Math.cos(theta), radius * Math.sin(theta)]
    const primary = source.solutions.find(solution => solution.kind === 'correct')!
    return {
      ...source,
      meta: { ...source.meta, title: { es: `Bisectriz de un ángulo de ${angle}°` } },
      statement: { text: { es: `Construye con regla y compás la bisectriz interior del ángulo AOB de ${angle}°.` } },
      scene: { entities: { ...source.scene.entities, b: { ...source.scene.entities.b, at: rotate(30) } } },
      solutions: [{
        ...primary,
        steps: primary.steps.map(step => ({
          ...step, operations: step.operations.map(operation =>
            operation.type === 'create-point' && operation.outputs[0].id === 'c'
              ? { ...operation, params: { at: rotate(40) } } : operation,
          ),
        })),
      }],
    }
  },
}

export function mediatrixVariant(template: Exercise, length: number) {
  if (template.id !== 'construcciones-mediatriz-01' || !Number.isFinite(length) || length < 10 || length > 160) {
    throw new Error('Elige una longitud entre 10 y 160 mm.')
  }
  const { entities } = template.scene
  const date = new Date().toISOString().slice(0, 10)
  return ExerciseSchema.parse({
    ...template,
    meta: { ...template.meta, title: { es: `Mediatriz de un segmento de ${length} mm` }, updatedAt: date },
    statement: {
      text: { es: `Dibuja la mediatriz de AB, de longitud ${length} mm. Usa AB como abertura del compás y conserva los trazos auxiliares.` },
      data: [{ label: { es: 'Longitud AB' }, value: length, unit: 'mm', entity: 'ab' }],
    },
    canvas: { ...template.canvas, view: { center: [0, 0], zoom: Math.min(1.15, 80 / length) } },
    scene: { entities: {
      ...entities, a: { ...entities.a, at: [-length / 2, 0] }, b: { ...entities.b, at: [length / 2, 0] },
    } },
    solutions: [template.solutions[0]],
    checks: template.checks?.filter(check => check.solution === template.solutions[0].id),
  })
}
