import { ExerciseSchema, type Exercise, type LocalizedText } from './exercise'
import { presentationOf, type Entity, type Operation, type Project } from './project'
import { isInstrument, type Instrument } from './timeline'

export const operationLabels: Record<Operation['type'], string> = {
  'create-point': 'Punto', midpoint: 'Punto medio', segment: 'Segmento', line: 'Recta',
  ray: 'Semirrecta', circle: 'Circunferencia', arc: 'Arco', intersect: 'Intersección', 'd-point': 'Punto diédrico',
  'd-plane': 'Plano por tres puntos', conic: 'Cónica', spiral: 'Espiral',
  label: 'Etiqueta', 'closed-curve': 'Curva cerrada', polygon:'Polígono plano', polyline:'Polilínea',
  'parallel-segment': 'Segmento paralelo', 'perpendicular-segment': 'Segmento perpendicular',
  'parallel-line': 'Recta paralela', 'perpendicular-line': 'Recta perpendicular',
  technical: 'Construcción geométrica',
  'technical-point': 'Punto restringido',
}
export type OperationNotes = {
  instruction?: string; join?: boolean; instrument?: Instrument | ''; secondaryInstrument?: Instrument | ''; durationMs?: number
  explanation?: string; hintLines?: string; translations?: LocalizedText
}
export type ExerciseNotes = { titles: LocalizedText; statements: LocalizedText; alternatives?: unknown; checks?: unknown }

export function readOperationAnimation(value: unknown): { instrument?: Instrument; secondaryInstrument?: Instrument; durationMs?: number } {
  if (!value || typeof value !== 'object') return {}
  const { instrument, secondaryInstrument, durationMs } = value as Record<string, unknown>
  return {
    instrument: isInstrument(instrument) ? instrument : undefined,
    secondaryInstrument: isInstrument(secondaryInstrument) ? secondaryInstrument : undefined,
    durationMs: typeof durationMs === 'number' && durationMs >= 150 && durationMs <= 10000 ? durationMs : undefined,
  }
}

export function recordExercise(
  project: Project, initialEntities: Record<string, Entity>, title: string, statement: string,
  notes: Record<string, OperationNotes>, origin?: Exercise | null, revision?: Exercise, exerciseNotes?: ExerciseNotes,
): Exercise {
  const steps: { id: string; order: number; instruction: { es: string }; hints: []; operations: { id: string }[]; highlight: string[] }[] = []
  for (const operation of project.operations) {
    const note = notes[operation.id]
    const label = operation.outputs.map((output) => output.label).filter(Boolean).join(', ')
    const wording = note?.join && note.instruction === '' ? '' :
      note?.instruction?.trim() || `${operationLabels[operation.type]}${label ? ` ${label}` : ''}.`
    const outputIds = operation.outputs.map(({ id }) => id)
    const outputs = operation.outputs.map((output) => {
      const entity = project.scene.entities[output.id]
      return entity ? { ...output, ...presentationOf(entity) } : output
    })
    const recorded = { ...operation, outputs, animation: readOperationAnimation(note), authorInstruction: wording }
    const previous = steps.at(-1)
    if (previous && note?.join) {
      previous.operations.push(recorded)
      previous.highlight.push(...outputIds)
      if (wording) previous.instruction.es += ` ${wording}`
    } else {
      steps.push({ id: `paso-${steps.length + 1}`, order: steps.length + 1, instruction: { es: wording }, hints: [], operations: [recorded], highlight: outputIds })
    }
  }
  const date = new Date().toISOString().slice(0, 10)
  const primary = revision?.solutions.find(({ kind }) => kind === 'correct')
  const previousSteps = new Map(primary?.steps.map(step => [JSON.stringify(step.operations.map(operation => operation.id)), step]))
  const available = new Set(Object.keys(initialEntities))
  const recordedSteps = steps.map((step, index) => {
    step.highlight.forEach(id => available.add(id))
    const previous = previousSteps.get(JSON.stringify(step.operations.map(operation => operation.id)))
    const note = notes[step.operations[0].id]
    const hints = note?.hintLines === undefined ? previous?.hints ?? step.hints : note.hintLines.split('\n').flatMap((line, index) =>
      line.trim() ? [{ ...previous?.hints[index], es: line.trim() }] : [],
    )
    return {
      ...previous,
      ...step,
      order: index + 1,
      instruction: {
        ...previous?.instruction,
        ...Object.fromEntries(Object.entries(note?.translations ?? {}).filter(([, text]) => text.trim())),
        ...step.instruction,
      },
      explanation: note?.explanation === undefined ? previous?.explanation : note.explanation.trim()
        ? { ...previous?.explanation, es: note.explanation.trim() } : undefined,
      hints,
      highlight: previous ? previous.highlight.filter(id => available.has(id)) : step.highlight,
    }
  })
  const solution = { id: 'grabada', kind: 'correct', name: { es: 'Construcción grabada' }, ...primary, steps: recordedSteps }
  const nonEmpty = (texts: LocalizedText | undefined) => Object.fromEntries(Object.entries(texts ?? {}).filter(([, text]) => text.trim()))
  return ExerciseSchema.parse({
    ...revision,
    schemaVersion: 1,
    id: revision?.id ?? `local-${crypto.randomUUID()}`,
    kind: revision?.kind ?? 'problem',
    meta: {
      ...revision?.meta,
      title: { ...revision?.meta.title, ...nonEmpty(exerciseNotes?.titles), es: title.trim() }, category: origin?.meta.category ?? 'geometria-plana',
      levels: origin?.meta.levels ?? ['otros'], difficulty: origin?.meta.difficulty ?? 'basico',
      tags: origin?.meta.tags ?? [], authors: revision?.meta.authors ?? [...(origin?.meta.authors ?? []), 'Autor local'],
      license: origin?.meta.license ?? 'Uso local', createdAt: revision?.meta.createdAt ?? date, updatedAt: date,
    },
    canvas: project.canvas,
    statement: { ...(revision ?? origin)?.statement, text: { ...revision?.statement.text, ...nonEmpty(exerciseNotes?.statements), es: statement.trim() } },
    scene: { entities: Object.fromEntries(Object.entries(initialEntities).map(([id, entity]) => [
      id, { ...entity, ...presentationOf(project.scene.entities[id] ?? entity) },
    ])) },
    checks: exerciseNotes?.checks ?? revision?.checks,
    solutions: [solution, ...(Array.isArray(exerciseNotes?.alternatives)
      ? exerciseNotes.alternatives : revision?.solutions.filter(item => item !== primary) ?? [])],
  })
}
