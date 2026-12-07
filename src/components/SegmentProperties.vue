<script setup lang="ts">
import { markStyles, type DimensionMark, type SegmentMarks } from '../domain/annotations'

defineProps<{ marks?: SegmentMarks; locked: boolean }>()
const emit = defineEmits<{ apply: [end: 'from' | 'to' | 'both', mark?: DimensionMark] }>()
function apply(end: 'from' | 'to' | 'both', event: Event) {
  const field = event.target as HTMLSelectElement
  const mark = markStyles.find(({ value }) => value === field.value)?.value
  if (end === 'both' && field.value === 'mixed') return
  emit('apply', end, mark)
}
</script>

<template>
  <fieldset class="segment-properties" :disabled="locked">
    <legend class="sr-only">Puntas del segmento</legend>
    <label>Inicial
      <select aria-label="Punta inicial" :value="marks?.from === 'letter' ? '' : marks?.from ?? ''" @change="apply('from', $event)">
        <option value="">Sin marca</option>
        <option v-for="style in markStyles" :key="style.value" :value="style.value">{{ style.label }}</option>
      </select>
    </label>
    <label>Final
      <select aria-label="Punta final" :value="marks?.to === 'letter' ? '' : marks?.to ?? ''" @change="apply('to', $event)">
        <option value="">Sin marca</option>
        <option v-for="style in markStyles" :key="style.value" :value="style.value">{{ style.label }}</option>
      </select>
    </label>
    <label>Ambas
      <select aria-label="Inicial y final" :value="marks?.from === marks?.to ? (marks?.from === 'letter' ? '' : marks?.from ?? '') : 'mixed'" @change="apply('both', $event)">
        <option value="mixed" disabled>Estilos distintos</option>
        <option value="">Sin marca</option>
        <option v-for="style in markStyles" :key="style.value" :value="style.value">{{ style.label }}</option>
      </select>
    </label>
  </fieldset>
</template>
