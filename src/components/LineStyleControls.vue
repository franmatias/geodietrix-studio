<script setup lang="ts">
import { computed } from 'vue'
import { linePresets, paintDefaults, strokePaint, styleWidth, toneColor, type DrawingRole, type LineStyle } from '../domain/line-style'

const props = defineProps<{ style?: LineStyle; role: DrawingRole; target: string; fillable: boolean; fillTool?: boolean }>()
const emit = defineEmits<{ apply: [style: LineStyle | undefined, role: DrawingRole] }>()
const effectiveColor = computed(() => props.style?.color ?? toneColor[props.style?.tone ?? props.role])
const samples = [
  { dash: 'solid', label: 'Continua' },
  { dash: 'dashed', label: 'Trazos' },
  { dash: 'dash-dot', label: 'Punto-raya' },
] as const
function patch(changes: LineStyle) { emit('apply', { ...props.style, ...changes }, props.role) }
function choosePreset(preset: (typeof linePresets)[number]) { emit('apply', { ...preset.style }, preset.role) }
function matches(preset: (typeof linePresets)[number]) {
  const style = props.style
  return style?.tone === preset.style.tone && style.weight === preset.style.weight && style.dash === preset.style.dash
    && !style.color && !style.widthMm && style.opacity === undefined && !style.fill && props.role === preset.role
}
</script>

<template>
  <div class="line-style-controls" role="group" aria-label="Estilos de línea">
    <div class="line-style-main">
      <strong>{{ fillTool ? 'Relleno' : target }}</strong>
      <div class="line-presets" role="group" aria-label="Estilos rápidos">
        <button v-for="preset in linePresets" :key="preset.id" type="button" class="studio-button"
          :aria-pressed="matches(preset)" @click="choosePreset(preset)">
          <svg viewBox="0 0 30 12" aria-hidden="true"><line x1="1" y1="6" x2="29" y2="6" :style="strokePaint(preset.style)" /></svg>
          {{ preset.label }}
        </button>
      </div>
      <label class="quick-style-input">Color <input type="color" :aria-label="fillTool ? 'Color de relleno' : 'Color de línea'" :value="effectiveColor" @change="patch({ color: ($event.target as HTMLInputElement).value })" /></label>
      <label v-if="!fillTool" class="quick-style-input">Grosor (mm)
        <input type="number" aria-label="Grosor de línea" min="0.1" max="2" step="0.05" :value="styleWidth(style)"
          @change="(event) => { const field = event.target as HTMLInputElement; if (field.value && field.checkValidity()) patch({ widthMm: field.valueAsNumber }); else field.value = String(styleWidth(style)) }" />
      </label>
      <label v-if="!fillTool" class="quick-style-input">Tipo
        <select aria-label="Tipo de línea" :value="style?.dash ?? 'solid'" @change="patch({ dash: ($event.target as HTMLSelectElement).value as LineStyle['dash'] })">
          <option v-for="sample in samples" :key="sample.dash" :value="sample.dash">{{ sample.label }}</option>
        </select>
      </label>
      <label v-if="!fillTool" class="quick-style-input">Opacidad
        <input type="range" min="0.1" max="1" step="0.05" aria-label="Opacidad de línea" :value="style?.opacity ?? 1"
          @change="patch({ opacity: ($event.target as HTMLInputElement).valueAsNumber })" />
      </label>
      <label v-if="fillable" class="quick-style-input"><input type="checkbox" :checked="!!style?.fill" @change="patch({ fill: ($event.target as HTMLInputElement).checked })" /> Rellenar figura cerrada</label>
      <button class="studio-button" type="button" @click="emit('apply', undefined, paintDefaults.role)">Restablecer</button>
    </div>
  </div>
</template>
