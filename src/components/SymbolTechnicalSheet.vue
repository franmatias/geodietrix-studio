<script setup lang="ts">
import { computed, ref } from 'vue'
import { artworkPath, symbolDrawings } from '../content/symbol-exercises'

const props = defineProps<{ drawing: (typeof symbolDrawings)[number] }>()
const sheet = ref<SVGSVGElement>()
const guides = computed(() => artworkPath(props.drawing.stages.filter(stage => stage.guide).flatMap(stage => stage.strokes)))
const result = computed(() => artworkPath(props.drawing.stages.filter(stage => !stage.guide).flatMap(stage => stage.strokes)))
const splitData = computed(() => Math.ceil(props.drawing.data.length / 2))
const isNetwork = computed(() => props.drawing.id === 'simbolo-cubo-metatron')
const euro = computed(() => props.drawing.id === 'simbolo-euro-compas')
const dollar = computed(() => props.drawing.id === 'simbolo-dolar-arcos')

function download() {
  if (!sheet.value) return
  const contents = new XMLSerializer().serializeToString(sheet.value)
  const url = URL.createObjectURL(new Blob([contents], { type: 'image/svg+xml;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${props.drawing.id}-A4.svg`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<template>
  <div class="symbol-technical-sheet">
    <details>
      <summary>Datos de trazado y lámina técnica A4</summary>
      <ul><li v-for="datum in drawing.data" :key="datum">{{ datum }}</li></ul>
      <button type="button" class="site-button" @click="download">Descargar lámina A4 (SVG)</button>
      <svg ref="sheet" width="210mm" height="297mm" viewBox="0 0 210 297"
        role="img" :aria-label="`Lámina técnica de ${drawing.title}`">
        <title>{{ drawing.title }}</title>
        <rect width="210" height="297" fill="white" />
        <g fill="#15242a" font-family="sans-serif">
          <text x="12" y="20" font-size="4.3" font-weight="bold">{{ drawing.title }}</text>
          <text x="12" y="28" font-size="3">TRAZADO GEOMÉTRICO · COTAS EN MILÍMETROS</text>
          <path d="M12 32 H198 M105 44 V149 M12 158 H198" fill="none" stroke="#a1abb1" stroke-width=".25" />
          <text x="12" y="42" font-size="3.3" font-weight="bold">Construcción</text>
          <text x="112" y="42" font-size="3.3" font-weight="bold">Acabado</text>
          <g :transform="`translate(57 ${isNetwork ? 85 : 96})`" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path :d="guides" stroke="#6b8491" stroke-width=".25" stroke-dasharray="2 1" />
            <path :d="result" stroke="#15242a" stroke-width=".5" />
            <g v-if="euro" stroke="#15242a" stroke-width=".25">
              <path d="M-33 -1V6 M-33 9V12 M-39 -7H-34 M-39 -3H-34 M-38 -13V3 M-38 -7l-.7 -2h1.4Z M-38 -3l-.7 2h1.4Z" />
              <path d="M0 0L-19.92 -23.75L-30 -30 M0 0L-8.55 23.49L-12 30" />
              <g fill="#15242a" stroke="none" font-size="2.8">
                <text x="-43" y="-4">4</text>
                <text x="-36" y="-32">R31</text>
                <text x="-21" y="33">R25</text>
              </g>
            </g>
            <g v-if="dollar" stroke="#15242a" stroke-width=".25">
              <path d="M2 -39H31 M2 39H31 M29 -39V39 M29 -39l-.8 2.4h1.6Z M29 39l-.8 -2.4h1.6Z" />
              <path d="M0 -16L-19 -16L-26 -21 M0 16L13 16L22 22 M0 -32L3 -32L11 -38" />
              <g fill="#15242a" stroke="none" font-size="2.8">
                <text x="32" y="1">78</text>
                <text x="-31" y="-23">R19</text>
                <text x="18" y="25">R13</text>
                <text x="11" y="-39">R3</text>
              </g>
            </g>
          </g>
          <g :transform="`translate(156 ${isNetwork ? 85 : 96})`" stroke-linecap="round" stroke-linejoin="round">
            <template v-if="drawing.fills">
              <path v-for="(fill, i) in drawing.fills" :key="i" :d="artworkPath(fill.strokes, true)"
                :fill="fill.paper ? 'white' : '#15242a'" />
              <path v-if="drawing.id === 'simbolo-taijitu'" :d="result" fill="none" stroke="#15242a" stroke-width=".35" />
            </template>
            <path v-else :d="result" fill="none" stroke="#15242a"
              :stroke-width="drawing.id === 'simbolo-arroba' ? 2 : .5" />
          </g>
          <text x="12" y="168" font-size="3.4" font-weight="bold">Datos de construcción</text>
          <text v-for="(datum, i) in drawing.data" :key="datum" :x="drawing.data.length > 10 && i >= splitData ? 108 : 12"
            :y="177 + (drawing.data.length > 10 ? i % splitData : i) * 6" font-size="2.8">{{ datum }}</text>
          <g stroke="#15242a" stroke-width=".25" fill="none">
            <rect x="10" y="10" width="190" height="277" />
            <path d="M10 263 H200 M10 275 H200 M149 263 V287 M179 263 V287" />
            <path d="M12 254 V251 M12 252.5 H62 M62 254 V251" />
          </g>
          <text x="12" y="249" font-size="2.8">Control de impresión · 50 mm</text>
          <text x="13" y="271" font-size="3.4" font-weight="bold">GeoDietrix Studio</text>
          <text x="13" y="282" font-size="3">{{ drawing.title }}</text>
          <text x="152" y="271" font-size="3">1:1</text>
          <text x="152" y="282" font-size="3">Escala</text>
          <text x="182" y="271" font-size="3">A4</text>
          <text x="182" y="282" font-size="3">1 / 1</text>
        </g>
      </svg>
    </details>
  </div>
</template>

<style scoped>
.symbol-technical-sheet { margin-block: 1rem; }
.symbol-technical-sheet summary { cursor: pointer; font-weight: 650; }
.symbol-technical-sheet li { margin-block: .2rem; }
.symbol-technical-sheet svg { display: block; width: min(100%, 42rem); height: auto; margin: 1rem auto 0; }
</style>
