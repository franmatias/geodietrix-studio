<script setup lang="ts">
import type { AxesMode } from '../domain/viewport'

defineProps<{ label: string }>()
const grid = defineModel<boolean>('grid', { required: true })
const axes = defineModel<AxesMode>('axes', { required: true })
const modes = [
  { value: 'exercise', text: 'Original' },
  { value: 'none', text: 'Sin ejes' },
  { value: 'x', text: 'Solo X' },
  { value: 'y', text: 'Solo Y' },
  { value: 'positive', text: 'X+ e Y+' },
  { value: 'full', text: 'X e Y' },
] as const
</script>

<template>
  <div class="paper-options" role="group" :aria-label="label">
    <button class="studio-button" type="button" :aria-pressed="grid" @click="grid = !grid">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3h14v14H3Zm0 5h14M3 12h14M8 3v14m4-14v14" /></svg>
      Cuadrícula
    </button>
    <div class="button-segments" role="group" aria-label="Ejes de coordenadas">
      <button v-for="mode in modes" :key="mode.value" type="button" :aria-pressed="axes === mode.value" @click="axes = mode.value">{{ mode.text }}</button>
    </div>
    <slot />
  </div>
</template>
