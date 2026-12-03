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
    <legend>Propiedades del segmento</legend>
    <label>Punta inicial
      <select :value="marks?.from ?? ''" @change="apply('from', $event)">
        <option value="">Sin marca</option>
        <option v-for="style in markStyles" :key="style.value" :value="style.value">{{ style.label }}</option>
      </select>
    </label>
    <label>Punta final
      <select :value="marks?.to ?? ''" @change="apply('to', $event)">
        <option value="">Sin marca</option>
        <option v-for="style in markStyles" :key="style.value" :value="style.value">{{ style.label }}</option>
      </select>
    </label>
    <label>Inicial y final
      <select :value="marks?.from === marks?.to ? marks?.from ?? '' : 'mixed'" @change="apply('both', $event)">
        <option value="mixed" disabled>Estilos distintos</option>
        <option value="">Sin marca</option>
        <option v-for="style in markStyles" :key="style.value" :value="style.value">{{ style.label }}</option>
      </select>
    </label>
  </fieldset>
</template>
