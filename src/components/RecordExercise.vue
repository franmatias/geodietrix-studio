<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import type { Operation } from '../domain/project'
import { localizeText, type Exercise } from '../domain/exercise'
import { operationLabels, readOperationAnimation, type OperationNotes } from '../domain/recording'
import { instrumentOptions } from '../domain/timeline'

const props = defineProps<{ operations: Operation[]; exercise?: Exercise }>()
const emit = defineEmits<{ save: [title: string, statement: string, notes: Record<string, OperationNotes>] }>()
const title = ref(props.exercise ? localizeText(props.exercise.meta.title, 'es') : '')
const statement = ref(props.exercise ? localizeText(props.exercise.statement.text, 'es') : '')
const notes = reactive<Record<string, OperationNotes>>({})
for (const step of props.exercise?.solutions.find(({ kind }) => kind === 'correct')?.steps ?? []) {
  step.operations.forEach((operation, index) => {
    notes[operation.id] = {
      ...readOperationAnimation(operation.animation),
      join: index > 0,
      instruction: typeof operation.authorInstruction === 'string' ? operation.authorInstruction
        : index === 0 ? localizeText(step.instruction, 'es') : '',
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
const straight = instrumentOptions.filter(({ id }) => id !== 'compass')
function options(type: Operation['type']) {
  if (type === 'circle' || type === 'arc') return instrumentOptions.filter(({ id }) => id === 'compass')
  if (type === 'segment' || type === 'line' || type === 'ray' || type === 'parallel-segment' || type === 'perpendicular-segment' || type === 'parallel-line') return straight
  return instrumentOptions.filter(({ id }) => id === 'pencil')
}
</script>

<template>
  <details ref="panel" class="record-exercise">
    <summary>Guardar como ejercicio animado <span>{{ operations.length }} {{ operations.length === 1 ? 'operación' : 'operaciones' }}</span></summary>
    <p v-if="!operations.length">Dibuja en el lienzo. Los puntos y trazos quedarán registrados aquí en el orden en que se han construido.</p>
    <form v-else ref="form" @submit.prevent="emit('save', title, statement, notes)">
      <label>Título del ejercicio <input v-model.trim="title" required maxlength="120" /></label>
      <label>Enunciado <textarea v-model.trim="statement" required rows="2" maxlength="1600"></textarea></label>
      <ol class="record-steps">
        <li v-for="(operation, index) in operations" :key="operation.id">
          <strong>{{ operationLabels[operation.type] }} {{ operation.outputs[0]?.label }}</strong>
          <label>Instrucción <input v-model.trim="noteFor(operation.id).instruction" maxlength="300" /></label>
          <label v-if="operation.type !== 'conic' && operation.type !== 'd-plane'">Instrumento
            <select v-model="noteFor(operation.id).instrument"><option :value="undefined">Automático</option>
              <option v-for="item in options(operation.type)" :key="item.id" :value="item.id">{{ item.label }}</option>
            </select>
          </label>
          <label>Duración (ms)
            <input v-model.number="noteFor(operation.id).durationMs" type="number" min="150" max="10000" step="any" placeholder="Automática" />
          </label>
          <label v-if="index" class="record-join"><input v-model="noteFor(operation.id).join" type="checkbox" /> Agrupar con el paso anterior</label>
        </li>
      </ol>
      <button class="site-button primary" type="submit">Guardar y abrir la solución</button>
    </form>
  </details>
</template>
