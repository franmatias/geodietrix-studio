<script setup lang="ts">
import { labelModes, type LabelMode } from '../domain/annotations'
const mode=defineModel<LabelMode>({required:true})
const props=withDefaults(defineProps<{ label?: string; caption?: string }>(), {label:'Tipo de etiquetado'})
</script>
<template>
  <label class="label-mode-control" :title="props.label">
    <span aria-hidden="true">Aa</span>
    <span v-if="props.caption">{{ props.caption }}</span>
    <select v-model="mode" :aria-label="props.label">
      <option v-for="(label,id) in labelModes" :key="id" :value="id">{{ label }}</option>
    </select>
  </label>
</template>
