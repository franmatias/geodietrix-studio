<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import type { conceptDemos } from '../content/glossary'
import DraftingInstrument from './DraftingInstrument.vue'
import PlaybackButtons from './PlaybackButtons.vue'
import type { Instrument } from '../domain/timeline'
import type { Coordinates } from '../domain/project'
import { useReducedMotion } from '../preferences'

const { term } = defineProps<{ term: typeof conceptDemos[number] }>()
const value = ref<number>(term.control.start)
const compare = ref(false)
const playing = ref(false)
const reduced = useReducedMotion()
let frame = 0
const format = new Intl.NumberFormat('es', { maximumFractionDigits: 1 })
const show = (number: number) => format.format(number)
const comparisons: Partial<Record<typeof term.id, string>> = {
  mediatriz: 'Sacar P de la mediatriz', bisectriz: 'Desviar la semirrecta', tangencia: 'Convertir la tangente en secante',
}
const polar = (x: number, y: number, radius: number, angle: number) => {
  const radians = angle * Math.PI / 180
  return [x + radius * Math.cos(radians), y - radius * Math.sin(radians)] as const
}
const diagram = computed<{ base: string; guide: string; labels: [number, number, string][]; result: string; point?: [number,number] }>(() => {
  const v = value.value
  switch (term.id) {
    case 'mediatriz': {
      const x = compare.value ? 68 : 60, y = 36 - 1.6*v
      return { base: 'M28 36H92 M60 4V68', guide: `M28 36L${x} ${y} 92 36`,
        labels: [[25,45,'A'],[92,45,'B'],[x+3,Math.max(5,y-3),'P']],
        result: `PA = ${show(Math.hypot((x-28)/1.6,v))} mm · PB = ${show(Math.hypot((92-x)/1.6,v))} mm` }
    }
    case 'bisectriz': {
      const half = v/2, direction = compare.value ? half/2 : 0
      return { base: `M${polar(24,36,32,half).join(' ')}L24 36 ${polar(24,36,32,-half).join(' ')}`,
        guide: `M24 36L${polar(24,36,60,direction).join(' ')}`,
        labels: [[15,39,'V']], result: `${show(half-direction)}° + ${show(half+direction)}° = ${show(v)}°` }
    }
    case 'tangencia': {
      const tip = polar(60,36,20,v)
      const contact = compare.value ? polar(60,36,11,v) : tip
      const line = [polar(...contact,23,v+90),polar(...contact,23,v-90)]
      return { base: 'M80 36a20 20 0 1 0-40 0a20 20 0 1 0 40 0', guide: `M60 36L${tip.join(' ')} M${line[0].join(' ')}L${line[1].join(' ')}`,
        labels: [[62,35,'O'],[tip[0]+2,tip[1]-3,'T']],
        result: compare.value ? 'Distancia al centro menor que el radio · dos cortes' : 'Radio ⟂ tangente · un punto de contacto' }
    }
    case 'proyeccion':
      return { base: 'M12 37H108 M48 7V65', guide: `M48 52V${37-v} M48 ${37-v}h5 M48 52h5`,
        labels: [[101,35,'LT'],[55,35-v,'A′'],[55,56,'A']],
        result: `Alzado · cota ${show(v)} mm. Planta · alejamiento 15 mm.` }
    case 'abatimiento': {
      const radians = v*Math.PI/180
      const C = [64 + 14*Math.sin(radians),54 - 39*Math.cos(radians)]
      return { base: 'M15 54H108 M28 54L64 15 92 54', guide: `M28 54L${C.join(' ')} 92 54Z`,
        labels: [[23,62,'A'],[94,62,'B'],[C[0]+2,C[1]-3,'C']],
        result: `Altura proyectada ${show(24*Math.cos(radians))} mm · altura real 24 mm` }
    }
    case 'seccion': {
      const r = Math.sqrt(400-v*v)
      const y = 36-v
      return { base: 'M49 36a20 20 0 1 0-40 0a20 20 0 1 0 40 0 M65 36H104',
        guide: `M${29-r} ${y}H${29+r} M${85+r} 36a${r} ${r} 0 1 0 ${-2*r} 0a${r} ${r} 0 1 0 ${2*r} 0`,
        labels: [[16,65,'Alzado'],[62,65,'Verdadera forma']], result: `Radio de sección √(20² − ${show(v)}²) = ${show(r)} mm`,
        point: r===0 ? [85,36] : undefined }
    }
    case 'traza': {
      const trace = 35 + 12/Math.tan(v*Math.PI/180)
      return {base:'M10 44H110',guide:`M35 32L${trace} 44 L${trace+(trace-35)/3} 48`,
        labels:[[29,29,'A′'],[100,41,'LT'],[trace+1,51,'H′']],
        result:`H′ está en la línea de tierra · distancia horizontal a A de ${show(trace-35)} mm`,
        point:[trace,44]}
    }
    case 'verdadera-magnitud': {
      const [x,y]=polar(30,52,40,v)
      return {base:'M15 52H100',guide:`M30 52L${x} ${y}V52H30`,
        labels:[[24,58,'A'],[x+3,y-3,'B'],[87,58,'Plano']],
        result:`Segmento real 40 mm · proyección ${show(x-30)} mm`}
    }
  }
})

const measuring = computed<{kind:Instrument;start:Coordinates;end:Coordinates;radius?:number;angle?:number;sweep?:number}>(() => {
  const v=value.value
  switch(term.id){
    case 'mediatriz': return {kind:'ruler',start:[28,36],end:[compare.value?68:60,36+1.6*v]}
    case 'bisectriz': return {kind:'protractor',start:[24,36],end:[24+32*Math.cos(v*Math.PI/360),36+32*Math.sin(v*Math.PI/360)]}
    case 'tangencia': {
      const [x,y]=polar(60,36,compare.value?11:20,v)
      const [a,b]=polar(x,y,23,v+90),[c,d]=polar(x,y,23,v-90)
      return {kind:'set-square',start:[a,72-b],end:[c,72-d],sweep:0}
    }
    case 'proyeccion': return {kind:'set-square',start:[48,20],end:[48,35+v]}
    case 'abatimiento': return {kind:'protractor',start:[64,18],end:[64+24*Math.cos(v*Math.PI/180),18+24*Math.sin(v*Math.PI/180)]}
    case 'seccion': return {kind:'compass',start:[85,36],end:[85,36],radius:Math.sqrt(400-v*v),angle:0,sweep:0}
    case 'traza': return {kind:'ruler',start:[35,40],end:[35+12/Math.tan(v*Math.PI/180),28]}
    case 'verdadera-magnitud': {
      const [x,y]=polar(30,52,40,v)
      return {kind:'ruler',start:[30,20],end:[x,72-y]}
    }
  }
})

function pause() {
  cancelAnimationFrame(frame)
  playing.value = false
}
function play() {
  if (playing.value) { pause(); return }
  const { start, end } = term.control
  if (reduced.value) { value.value = value.value === end ? start : end; return }
  const from = value.value === end ? start : value.value
  let first: number | undefined
  playing.value = true
  function draw(now: number) {
    first ??= now
    const progress = Math.min(1,(now-first)/2800)
    value.value = Math.round(from + (end-from)*progress)
    if (progress === 1) pause()
    else frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
}
onUnmounted(pause)
</script>

<template>
  <div class="glossary-example">
    <p>{{ term.example }}</p>
    <svg viewBox="0 0 120 72" role="img" :aria-label="term.name">
      <path :d="diagram.base" class="base" />
      <path :d="diagram.guide" class="guide" />
      <circle v-if="diagram.point" :cx="diagram.point[0]" :cy="diagram.point[1]" r="1.5" />
      <text v-for="[x,y,caption] in diagram.labels" :key="caption" :x="x" :y="y">{{ caption }}</text>
      <g v-if="playing" transform="translate(0 72) scale(1 -1)">
        <DraftingInstrument v-bind="measuring" :scale=".38" :progress=".72" />
      </g>
    </svg>
    <output :aria-live="playing ? 'off' : 'polite'">{{ diagram.result }}</output>
    <label class="example-range">
      <span>{{ term.control.label }}</span> <strong aria-hidden="true">{{ value }}</strong>
      <input v-model.number="value" type="range" :min="term.control.min" :max="term.control.max" @input="pause" />
    </label>
    <label v-if="comparisons[term.id]"><input v-model="compare" type="checkbox" /> {{ comparisons[term.id] }}</label>
    <PlaybackButtons compact :playing="playing" :at-start="value===term.control.start&&!compare&&!playing"
      restart-label="Reiniciar" :play-label="reduced ? 'Siguiente estado' : 'Animar ejemplo'"
      @toggle="play" @restart="pause(); value=term.control.start; compare=false" />
  </div>
</template>

<style scoped>
.glossary-example { display: grid; gap: .55rem; min-width: 0; }
.glossary-example p { margin: 0; }
svg { width: 100%; max-height: 16rem; background: var(--canvas); border: 1px solid var(--divider); border-radius: .6rem; }
path { fill: none; stroke-width: .8; }
.base { stroke: var(--text-soft); }
.guide { stroke: var(--accent); stroke-width: 1.15; }
circle, text { fill: var(--ink); }
text { font: 4px var(--mono); paint-order: stroke; stroke: var(--canvas); stroke-width: .6; }
output { font-variant-numeric: tabular-nums; font-weight: 650; }
.example-range { display: grid; grid-template-columns: 1fr auto; gap: .3rem; }
.example-range input { grid-column: 1 / -1; width: 100%; accent-color: var(--accent); }

</style>
