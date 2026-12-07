<script setup lang="ts">
import { ref } from 'vue'
import { downloadBlob } from '../domain/download'
import { drawingSvg, saveSvg, svgToPng } from '../domain/drawing-export'
import { projectSheet } from '../domain/printable-drawing'
import { drawingBounds, sheetBounds } from '../domain/viewport'
import type { Project } from '../domain/project'

const props = defineProps<{ project: Project; profile: boolean }>()
const size = ref<'real' | 'fit'>('real')
const status = ref('')
async function exportDrawing(format: 'svg' | 'png' | 'pdf') {
  status.value = ''
  try {
    const { project, profile } = props
    const sheet = project.canvas.sheet
    const bounds = sheet ? sheetBounds(sheet) : drawingBounds(project, profile)
    if (!bounds) throw new Error('Dibuja algún elemento antes de exportar.')
    const scale = size.value === 'real' ? 1 : Math.min(190 / Math.max(1, bounds.maxX - bounds.minX), 277 / Math.max(1, bounds.maxY - bounds.minY))
    const { svg, width, height } = drawingSvg(projectSheet(project, bounds, profile, 1 / scale), scale)
    const filename = project.exerciseId ?? 'dibujo'
    if (format === 'svg') saveSvg(svg, `${filename}.svg`)
    else if (format === 'png') downloadBlob(await svgToPng(svg, width, height), `${filename}.png`)
    else {
      const { saveDrawingPdf } = await import('../domain/vector-pdf')
      await saveDrawingPdf(svg, width, height, `${filename}.pdf`)
    }
  } catch (error) { status.value = error instanceof Error ? error.message : 'No se pudo exportar el dibujo.' }
}
</script>

<template>
  <details class="drawing-export">
    <summary>Exportar dibujo</summary>
    <label>Escala
      <select v-model="size"><option value="real">Real 1:1</option><option value="fit">Ajustada a A4</option></select>
    </label>
    <button class="studio-button" type="button" @click="exportDrawing('svg')">SVG</button>
    <button class="studio-button" type="button" @click="exportDrawing('png')">PNG</button>
    <button class="studio-button" type="button" @click="exportDrawing('pdf')">PDF vectorial</button>
    <output v-if="status" role="status">{{ status }}</output>
  </details>
</template>
