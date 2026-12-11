<script setup lang="ts">
import { computed, ref } from 'vue'
import DraftingInstrument from './DraftingInstrument.vue'
import PlaybackButtons from './PlaybackButtons.vue'
import { useGlossaryPlayback } from './useGlossaryPlayback'

const {time,playing,end,go,next,toggle,previous}=useGlossaryPlayback(()=>[0,1,2,3],()=>[1450,1450,1250])
const phase=computed(()=>Math.ceil(time.value)+1)
const progress=computed(()=>time.value%1||1)
const tracing=computed(()=>Math.min(1,Math.max(0,(progress.value-.18)/.70)))
function dash(atPhase:number){return phase.value===atPhase ? 100*(1-tracing.value) : 0}
const radius=ref(25)
const instructions=[
  'Marca los extremos A y B del segmento de 40 mm.',
  'Pincha en A y dibuja un arco con la abertura elegida.',
  'Sin cambiar la abertura, pincha en B y traza el segundo arco.',
  'Une C y D. La recta resultante corta AB a 90° en M.',
]
const h=computed(()=>Math.sqrt(Math.max(0,radius.value**2-20**2))*1.6)
const intersections=computed(()=>radius.value===20?1:radius.value>20?2:0)
function arc(x:number,side:number){
  const r=radius.value*1.6
  const dx=side*r*Math.cos(Math.PI*52/180),dy=r*Math.sin(Math.PI*52/180)
  return `M${x+dx} ${36-dy} A${r} ${r} 0 0 ${Number(side===1)} ${x+dx} ${36+dy}`
}
</script>

<template>
  <section class="mediatriz-construction" aria-label="Trazado con regla y compás">
    <h3>Traza la mediatriz con regla y compás</h3>
    <svg viewBox="0 0 120 72" role="img" aria-label="Segmento AB y arcos de compás">
      <path d="M28 36H92" class="given" />
      <path v-if="phase>=2" :d="arc(28,1)" class="arc" pathLength="100" stroke-dasharray="100 100" :stroke-dashoffset="dash(2)" />
      <path v-if="phase>=3" :d="arc(92,-1)" class="arc" pathLength="100" stroke-dasharray="100 100" :stroke-dashoffset="dash(3)" />
      <g v-if="time>=2 && intersections">
        <circle cx="60" :cy="36-h" r="1.25" />
        <text x="64" :y="35-h">C</text>
        <template v-if="intersections===2">
          <circle cx="60" :cy="36+h" r="1.25" />
          <text x="64" :y="39+h">D</text>
        </template>
      </g>
      <g v-if="phase===4 && intersections===2">
        <path :d="time===end ? 'M60 4V68 M60 31h5v5' : `M60 ${36-h}V${36-h+2*h*tracing}`" class="result" />
        <text x="56" y="46">M</text>
      </g>
      <text x="25" y="44">A</text><text x="92" y="44">B</text>
      <g v-if="time%1" transform="translate(0 72) scale(1 -1)">
        <DraftingInstrument v-if="phase===2 || phase===3" kind="compass"
          :start="[phase===2?28:92,36]" :end="[phase===2?28:92,36]" :scale=".45"
          :radius="radius*1.6" :angle="(phase===2?52:128)*Math.PI/180"
          :sweep="(phase===2?-104:104)*Math.PI/180" :progress="progress" />
        <DraftingInstrument v-else-if="intersections===2" kind="ruler"
          :start="[60,36+h]" :end="[60,36-h]" :scale=".45" :progress="progress" />
      </g>
    </svg>
    <label>Abertura del compás · {{ radius }} mm
      <input v-model.number="radius" type="range" min="16" max="27" />
    </label>
    <p aria-live="polite">
      <strong>Paso {{ phase }} de 4.</strong> {{ phase===4&&intersections<2?'Aumenta la abertura hasta que los arcos se crucen dos veces.':instructions[phase-1] }}
      <template v-if="phase>=3"> {{ intersections===2?'Hay dos cruces.':intersections===1?'Hay un solo contacto con r = 20 mm.':'Los arcos no se cruzan con r < 20 mm.' }}</template>
      <template v-if="phase===4&&intersections===2"> AM = MB = 20 mm.</template>
    </p>
    <div class="player-controls">
      <PlaybackButtons :playing="playing" :at-start="time===0&&radius===25" :at-end="time===end"
        restart-label="Reiniciar trazado" @restart="go(0); radius=25" @previous="previous" @next="next"
        @toggle="toggle" @finish="go(end)" />
      <input class="player-progress" type="range" min="0" :max="end" step="any" :value="time"
        aria-label="Progreso del trazado" @input="go(($event.target as HTMLInputElement).valueAsNumber)" />
    </div>
  </section>
</template>

<style scoped>
.mediatriz-construction { display:grid; gap:.55rem; }
h3,p { margin:0; }
svg { width:100%; max-height:16rem; background:var(--canvas); border:1px solid var(--divider); border-radius:.6rem; }
path { fill:none; stroke-width:.8; }
.given { stroke:var(--text-soft); }
.arc { stroke:var(--text-soft); }
.result { stroke:var(--accent); stroke-width:1.15; }
text,circle { fill:var(--ink); }
text { font:4px var(--mono); paint-order:stroke; stroke:var(--canvas); stroke-width:.6; }
label { display:grid; }
input { width:100%; accent-color:var(--accent); }

</style>
