<script setup lang="ts">
import { ref } from 'vue'
import type { Project } from '../domain/project'

const props = defineProps<{ setup: Project['canvas']; visibleLength?: number }>()
const emit = defineEmits<{ apply: [settings: Partial<Project['canvas']>]; fit: [] }>()
const defaultSheet = { size: 'A4', orientation: 'landscape', margin: 10, scale: 1, title: 'Dibujo técnico' } as const
const error = ref('')
const referenceLength = ref(0)
const actualLength = ref(0)
function sheet(patch: Partial<NonNullable<Project['canvas']['sheet']>>) {
  const next = { ...(props.setup.sheet ?? defaultSheet), ...patch }
  if (next.margin >= 0 && next.margin <= 95 && next.scale >= .01 && next.scale <= 100) emit('apply', { sheet: next })
}
async function load(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  error.value = ''
  if (file.size > 2_000_000 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    error.value = 'Selecciona PNG, JPEG o WebP de hasta 2 MB.'
    return
  }
  try {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
    const image = new Image()
    image.src = data
    await image.decode()
    const unit = 120 / Math.max(image.naturalWidth, image.naturalHeight)
    emit('apply', { background: { at: [0, 0], data, width: image.naturalWidth * unit, height: image.naturalHeight * unit, opacity: .48 } })
    referenceLength.value = 0
    actualLength.value = 0
  } catch {
    error.value = 'No se ha podido abrir la imagen.'
  }
}
function calibrate() {
  const image = props.setup.background
  const ratio = actualLength.value / referenceLength.value
  if (!image || !Number.isFinite(ratio) || ratio <= 0 ||
      Math.max(image.width, image.height) * ratio > 100000) {
    error.value = 'Introduce dos distancias positivas dentro del rango del lienzo.'
    return
  }
  error.value = ''
  emit('apply', { background: { ...image, width: image.width * ratio, height: image.height * ratio } })
  referenceLength.value = actualLength.value
}
</script>

<template>
  <details class="sheet-settings">
    <summary>Hoja e imagen de referencia</summary>
    <div class="coordinate-form">
      <label><input type="checkbox" :checked="!!setup.sheet" @change="($event.target as HTMLInputElement).checked ? sheet({}) : emit('apply', { sheet: undefined })" /> Mostrar hoja</label>
      <template v-if="setup.sheet">
        <label>Formato <select :value="setup.sheet.size" @change="sheet({ size: ($event.target as HTMLSelectElement).value as 'A4' | 'A3' })"><option>A4</option><option>A3</option></select></label>
        <label>Orientación <select :value="setup.sheet.orientation" @change="sheet({ orientation: ($event.target as HTMLSelectElement).value as 'portrait' | 'landscape' })"><option value="landscape">Horizontal</option><option value="portrait">Vertical</option></select></label>
        <label>Margen (mm) <input type="number" min="0" max="95" :value="setup.sheet.margin" @change="sheet({ margin: ($event.target as HTMLInputElement).valueAsNumber })" /></label>
        <label>Escala <input type="number" step="any" min=".01" max="100" :value="setup.sheet.scale" @change="sheet({ scale: ($event.target as HTMLInputElement).valueAsNumber })" /></label>
        <label>Cajetín <input :value="setup.sheet.title" maxlength="120" @change="sheet({ title: ($event.target as HTMLInputElement).value })" /></label>
        <button type="button" class="studio-button" @click="emit('fit')">Ajustar hoja</button>
      </template>
    </div>
    <form class="coordinate-form" @submit.prevent="calibrate">
      <label>Imagen <input type="file" accept="image/png,image/jpeg,image/webp" @change="load" /></label>
      <template v-if="setup.background">
        <label>Opacidad <input type="range" min="0" max="1" step=".05" :value="setup.background.opacity"
          @change="emit('apply',{background:{...setup.background,opacity:($event.target as HTMLInputElement).valueAsNumber}})" /></label>
        <label>Distancia medida (mm) <input v-model.number="referenceLength" type="number" min=".001" step="any" required /></label>
        <button v-if="visibleLength" type="button" class="studio-button" @click="referenceLength = visibleLength">Usar medida de la regla</button>
        <label>Distancia real (mm) <input v-model.number="actualLength" type="number" min=".001" step="any" required /></label>
        <button class="studio-button" type="submit">Calibrar</button>
        <button class="studio-button" type="button" @click="emit('apply',{ background: undefined })">Quitar imagen</button>
      </template>
    </form>
    <p v-if="error" role="status">{{ error }}</p>
  </details>
</template>

<style scoped>
.sheet-settings { padding: .5rem .85rem; }
.sheet-settings summary { cursor: pointer; }
.sheet-settings input[type=file] { width: min(100%, 16rem); }
</style>
