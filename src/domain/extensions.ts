import { markRaw, shallowReactive, type Component } from 'vue'
import { ExerciseSchema, type Exercise } from './exercise'
import type { Coordinates } from './project'

export type CustomInstrument = `extension:${string}`
export type InstrumentFrame = {
  start: Coordinates; end: Coordinates; scale: number; progress: number
  support?: boolean; angle?: number; radius?: number; sweep?: number
}
export type ExerciseTemplate = {
  id: CustomInstrument
  label: string
  sourceId: string
  parameter: { label: string; initial: number; min: number; max: number }
  create(source: Exercise, value: number): unknown
}
export type StudioExtension = {
  apiVersion: 1
  instruments?: { id: CustomInstrument; label: string; renderer: Component<InstrumentFrame> }[]
  exerciseTemplates?: ExerciseTemplate[]
}

const instruments = shallowReactive(new Map<CustomInstrument, NonNullable<StudioExtension['instruments']>[number]>())
const templates = shallowReactive(new Map<CustomInstrument, ExerciseTemplate>())
const validId = (id: string) => /^extension:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)

export function registerStudioExtension(extension: StudioExtension) {
  if (extension.apiVersion !== 1) throw new Error('Esta extensión requiere otra versión de la API.')
  const instrumentList = extension.instruments ?? []
  const templateList = extension.exerciseTemplates ?? []
  const ids = [...instrumentList, ...templateList].map(entry => entry.id)
  if (new Set(ids).size !== ids.length || ids.some(id => !validId(id) || instruments.has(id) || templates.has(id))) {
    throw new Error('Un identificador de extensión es inválido o ya está registrado.')
  }
  for (const entry of instrumentList) instruments.set(entry.id, { ...entry, renderer: markRaw(entry.renderer) })
  for (const entry of templateList) templates.set(entry.id, entry)
}

export const extensionInstruments = () => [...instruments.values()]
export const instrumentRenderer = (id: string) => instruments.get(id as CustomInstrument)?.renderer
export const exerciseTemplates = () => [...templates.values()]

export function buildTemplate(template: ExerciseTemplate, source: Exercise, value: number) {
  if (!Number.isFinite(value) || value < template.parameter.min || value > template.parameter.max) {
    throw new Error(`Elige un valor entre ${template.parameter.min} y ${template.parameter.max}.`)
  }
  return ExerciseSchema.parse(template.create(source, value))
}
