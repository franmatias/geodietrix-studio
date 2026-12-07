<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import type { Operation } from '../domain/project'
import { localizeText, type Exercise } from '../domain/exercise'
import { operationLabels, readOperationAnimation, type ExerciseNotes, type OperationNotes } from '../domain/recording'
import { instrumentOptions } from '../domain/timeline'
import { extensionInstruments } from '../domain/extensions'

const props = defineProps<{ operations: Operation[]; exercise?: Exercise }>()
const emit = defineEmits<{ save: [title: string, statement: string, notes: Record<string, OperationNotes>, extra: ExerciseNotes] }>()
const title = ref(props.exercise ? localizeText(props.exercise.meta.title, 'es') : '')
const statement = ref(props.exercise ? localizeText(props.exercise.statement.text, 'es') : '')
const notes = reactive<Record<string, OperationNotes>>({})
const titles = reactive({ ...props.exercise?.meta.title })
const statements = reactive({ ...props.exercise?.statement.text })
const primary = props.exercise?.solutions.find(({ kind }) => kind === 'correct')
const alternatives = ref(JSON.stringify(props.exercise?.solutions.filter(solution => solution !== primary) ?? [], null, 2))
const checks = ref(JSON.stringify(props.exercise?.checks ?? [], null, 2))
const error = ref('')
function save() {
  error.value = ''
  try {
    const solutions: unknown = JSON.parse(alternatives.value)
    const geometry: unknown = JSON.parse(checks.value)
    if (!Array.isArray(solutions) || !Array.isArray(geometry)) throw new Error()
    emit('save', title.value, statement.value, notes, { titles, statements, alternatives: solutions, checks: geometry })
  } catch { error.value = 'Introduce listas JSON en los campos de soluciones alternativas y comprobaciones.' }
}
for (const step of props.exercise?.solutions.find(({ kind }) => kind === 'correct')?.steps ?? []) {
  step.operations.forEach((operation, index) => {
    notes[operation.id] = {
      ...readOperationAnimation(operation.animation),
      join: index > 0,
      instruction: typeof operation.authorInstruction === 'string' ? operation.authorInstruction
        : index === 0 ? localizeText(step.instruction, 'es') : '',
      ...(index === 0 ? {
        explanation: step.explanation?.es,
        hintLines: step.hints.map(text => text.es ?? localizeText(text, 'es')).join('\n'),
        translations: Object.fromEntries(Object.entries(step.instruction).filter(([language]) => language !== 'es')),
      } : {}),
    }
  })
}
const panel = ref<HTMLDetailsElement | null>(null)
const form = ref<HTMLFormElement | null>(null)
async function openAndSave() {
  if (!panel.value) return
  panel.value.open = true
  await nextTick()
  form.value?.requestSubmit()
}
defineExpose({ openAndSave })
function noteFor(id: string) { return notes[id] ??= {} }
function translationsFor(id: string) { return noteFor(id).translations ??= {} }
const languages = { en: 'Inglés', ca: 'Catalán', gl: 'Gallego', eu: 'Euskera' }
const straight = instrumentOptions.filter(({ id }) => id !== 'compass')
function options(type: Operation['type']) {
  if (type === 'circle' || type === 'arc') return instrumentOptions.filter(({ id }) => id === 'compass')
  if (type === 'segment' || type === 'line' || type === 'ray' || type === 'parallel-segment' || type === 'perpendicular-segment' || type === 'parallel-line' || type === 'perpendicular-line') return straight
  return instrumentOptions.filter(({ id }) => id === 'pencil')
}
</script>

<template>
  <details ref="panel" class="record-exercise">
    <summary>Guardar como ejercicio animado <span>{{ operations.length }} {{ operations.length === 1 ? 'operación' : 'operaciones' }}</span></summary>
    <p v-if="!operations.length">Dibuja en el lienzo. Los puntos y trazos quedarán registrados aquí en el orden en que se han construido.</p>
    <form v-else ref="form" @submit.prevent="save">
      <label>Título del ejercicio <input v-model.trim="title" required maxlength="120" /></label>
      <label>Enunciado <textarea v-model.trim="statement" required rows="2" maxlength="1600"></textarea></label>
      <details>
        <summary>Traducciones y soluciones alternativas</summary>
        <fieldset v-for="(language, code) in languages" :key="code">
          <legend>{{ language }}</legend>
          <label>Título <input v-model.trim="titles[code]" maxlength="120" /></label>
          <label>Enunciado <textarea v-model.trim="statements[code]" rows="2" maxlength="1600"></textarea></label>
        </fieldset>
        <label>Métodos alternativos y errores comunes (JSON)
          <textarea v-model="alternatives" rows="8" spellcheck="false"></textarea>
        </label>
        <label>Comprobaciones geométricas (JSON)
          <textarea v-model="checks" rows="4" spellcheck="false"></textarea>
        </label>
      </details>
      <ol class="record-steps">
        <li v-for="(operation, index) in operations" :key="operation.id">
          <strong>{{ operationLabels[operation.type] }} {{ operation.outputs[0]?.label }}</strong>
          <label>Instrucción <input v-model.trim="noteFor(operation.id).instruction" maxlength="300" /></label>
          <details v-if="!noteFor(operation.id).join">
            <summary>Pistas, explicación y traducciones</summary>
            <label>Explicación <textarea v-model.trim="noteFor(operation.id).explanation" rows="2"></textarea></label>
            <label>Pistas, una por línea de menor a mayor ayuda <textarea v-model="noteFor(operation.id).hintLines" rows="3"></textarea></label>
            <label v-for="(language, code) in languages" :key="code">Instrucción en {{ language }}
              <input v-model.trim="translationsFor(operation.id)[code]" maxlength="300" />
            </label>
          </details>
          <label v-if="operation.type !== 'conic' && operation.type !== 'd-plane'">Instrumento
            <select v-model="noteFor(operation.id).instrument"><option :value="undefined">Automático</option>
              <option v-for="item in [...options(operation.type), ...extensionInstruments()]" :key="item.id" :value="item.id">{{ item.label }}</option>
            </select>
          </label>
          <label v-if="options(operation.type) === straight">Instrumento de apoyo
            <select v-model="noteFor(operation.id).secondaryInstrument"><option :value="undefined">Ninguno</option>
              <option v-for="item in [...straight, ...extensionInstruments()]" :key="item.id" :value="item.id">{{ item.label }}</option>
            </select>
          </label>
          <label>Duración (ms)
            <input v-model.number="noteFor(operation.id).durationMs" type="number" min="150" max="10000" step="any" placeholder="Automática" />
          </label>
          <label v-if="index" class="record-join"><input v-model="noteFor(operation.id).join" type="checkbox" /> Agrupar con el paso anterior</label>
        </li>
      </ol>
      <button class="site-button primary" type="submit">Guardar y abrir la solución</button>
      <p v-if="error" role="alert">{{ error }}</p>
    </form>
  </details>
</template>
