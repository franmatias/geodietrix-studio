<script setup lang="ts">
import { labelModes, type LabelMode } from '../domain/annotations'
const mode=defineModel<LabelMode>({required:true})
</script>
<template>
  <label class="label-mode-control" title="Tipo de etiquetado">
    <span aria-hidden="true">Aa</span>
    <select v-model="mode" aria-label="Tipo de etiquetado">
      <option v-for="(label,id) in labelModes" :key="id" :value="id">{{ label }}</option>
    </select>
  </label>
</template>
