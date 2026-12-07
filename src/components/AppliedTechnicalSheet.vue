<script setup lang="ts">
import { computed, ref } from 'vue'
import { add, mul, norm, perpendicular, sub, unit, type Point } from '../content/plane-construction'
import { artworkPath } from '../content/planar-artwork'
import type { AppliedSheet } from '../content/applied-profiles'

const props = defineProps<{ drawing: AppliedSheet }>()
const mode = ref<'practica' | 'solucion'>('practica')
const sheet = ref<SVGSVGElement>()
const pageCenter = computed<Point>(() => {
  const [x,y] = props.drawing.center ?? [0,0]
  return [105-x, 157+y]
})
const guides = computed(() => artworkPath(props.drawing.stages.filter(stage => stage.guide && stage.ink !== 'axis').flatMap(stage => stage.strokes)))
const axes = computed(() => artworkPath(props.drawing.stages.filter(stage => stage.ink === 'axis').flatMap(stage => stage.strokes)))
const fine = computed(() => artworkPath(props.drawing.stages.filter(stage => stage.ink === 'fine').flatMap(stage => stage.strokes)))
const result = computed(() => artworkPath(props.drawing.stages.filter(stage => !stage.guide && !stage.ink).flatMap(stage => stage.strokes)))

function wrap(text: string, limit: number) {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const last = lines.at(-1)
    if (last && last.length + word.length + 1 <= limit) lines[lines.length-1] += ` ${word}`
    else lines.push(word)
  }
  return lines
}
const data = computed(() => props.drawing.data.flatMap(text => wrap(text,115)))
const task = computed(() => wrap(props.drawing.task,125))
const marker = (p: Point) => `M${p[0]-1.5} ${-p[1]}h3m-1.5 -1.5v3`
const coords = ([x,y]: Point) => `${x} ${-y}`
function leader(target: Point, end: Point) {
  if (norm(sub(end,target)) < .1) return ''
  const axis = unit(sub(end,target))
  const base = add(target,mul(axis,2.4)), wing = mul(perpendicular(axis),.65)
  return `M ${coords(end)} L ${coords(target)} M ${coords(add(base,wing))} L ${coords(target)} L ${coords(sub(base,wing))}`
}

function download() {
  if (!sheet.value) return
  const contents = new XMLSerializer().serializeToString(sheet.value)
  const url = URL.createObjectURL(new Blob([contents], { type: 'image/svg+xml;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${props.drawing.id}-${mode.value}-A4.svg`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<template>
  <details class="applied-technical-sheet">
    <summary>Lámina técnica A4</summary>
    <div class="applied-sheet-controls" role="group" aria-label="Versión de la lámina">
      <button class="site-button" type="button" :aria-pressed="mode === 'practica'" @click="mode = 'practica'">Práctica</button>
      <button class="site-button" type="button" :aria-pressed="mode === 'solucion'" @click="mode = 'solucion'">Solución acotada</button>
      <button class="site-button primary" type="button" @click="download">Descargar A4 (SVG)</button>
    </div>
    <p>Imprime al 100 % y comprueba la línea de control de 50 mm.</p>
    <svg ref="sheet" width="210mm" height="297mm" viewBox="0 0 210 297" role="img"
      :aria-label="`Lámina de ${mode === 'practica' ? 'práctica' : 'solución'} · ${drawing.title}`">
      <title>{{ drawing.title }}</title>
      <rect width="210" height="297" fill="#ffffff" />
      <g fill="#121619" font-family="sans-serif">
        <path d="M10 10H200V287H10Z M10 35H200 M10 235H200 M10 262H200 M10 275H200 M127 262V287 M171 262V287"
          fill="none" stroke="#15191b" stroke-width=".25" />
        <text x="15" y="19" font-size="3.1">{{ drawing.series }} · {{ mode === 'practica' ? 'PRÁCTICA' : 'SOLUCIÓN' }}</text>
        <text x="15" y="29" font-size="4.65" font-weight="bold">{{ drawing.title }}</text>
        <text x="15" y="42" font-size="3.15" font-weight="bold">Datos de partida</text>
        <text v-for="(row,i) in data" :key="i" x="15" :y="48+i*4.25" font-size="2.85">{{ row }}</text>
        <g :transform="`translate(${pageCenter.join(' ')})`" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <template v-if="mode === 'solucion'">
            <path :d="guides" stroke="#637982" stroke-width=".22" stroke-dasharray="1.7 1.15" />
            <path :d="axes" stroke="#637982" stroke-width=".25" stroke-dasharray="5 1.3 .7 1.3" />
            <path :d="fine" stroke="#15191b" stroke-width=".25" />
            <path :d="result" stroke="#15191b" stroke-width=".50" />
            <g v-for="(point,name) in drawing.landmarks" :key="name" stroke="#536972" stroke-width=".19">
              <path :d="marker(point)" />
              <text :x="point[0]+1.6" :y="-point[1]-1.25" fill="#536972" stroke="#fff" stroke-width=".5"
                paint-order="stroke" font-size="2">{{ name }}</text>
            </g>
            <template v-for="note in drawing.notes" :key="note.text">
              <path v-if="note.target" :d="leader(note.target,note.at)" stroke="#15191b" stroke-width=".23" />
              <text :x="note.at[0]" :y="-note.at[1]-1" :text-anchor="note.at[0] > 44 ? 'end' : 'start'"
                fill="#15191b" font-size="2.8" font-weight="550" paint-order="stroke" stroke="#ffffff" stroke-width=".85">{{ note.text }}</text>
            </template>
          </template>
          <g v-for="(point,name) in drawing.given" :key="name" stroke="#536972" stroke-width=".25">
            <path :d="marker(point)" />
            <text :x="point[0]+1.8" :y="-point[1]-1.7" fill="#536972" stroke="#fff" stroke-width=".55"
              paint-order="stroke" font-size="2.3">{{ name }}</text>
          </g>
        </g>
        <text v-for="(row,i) in task" :key="`task-${i}`" x="15" :y="242+i*4.2" font-size="2.8">{{ row }}</text>
        <path d="M15 256h50m-50 -1.5v3m50 -3v3" fill="none" stroke="#161a1c" stroke-width=".22" />
        <text x="69" y="257" font-size="2.65">Control de impresión · 50 mm</text>
        <text x="15" y="270" font-size="3.1" font-weight="bold">GeoDietrix Studio</text>
        <text x="15" y="282" font-size="2.7">{{ mode === 'practica' ? 'Alumno/a ........................................................................' : 'Cotas en mm salvo indicación expresa' }}</text>
        <text x="132" y="270" font-size="3.1">{{ drawing.scale ?? '1:1' }}</text>
        <text x="132" y="282" font-size="2.7">Escala</text>
        <text x="176" y="270" font-size="3.1">A4</text>
        <text x="176" y="282" font-size="2.7">Hoja 1 / 1</text>
      </g>
    </svg>
  </details>
</template>

<style scoped>
.applied-technical-sheet { margin-block: 1rem; }
.applied-technical-sheet summary { cursor: pointer; font-weight: 650; }
.applied-sheet-controls { display: flex; flex-wrap: wrap; gap: .5rem; margin-block: .8rem; }
.applied-sheet-controls [aria-pressed="true"] { border-color: var(--accent); color: var(--accent); }
.applied-technical-sheet svg { display: block; width: min(100%, 42rem); height: auto; margin: 1rem auto 0; border: 1px solid var(--divider); }
</style>
