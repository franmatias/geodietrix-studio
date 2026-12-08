<script setup lang="ts">
import { ref } from 'vue'
import FloatingTools from './FloatingTools.vue'
import { colorValues, modelingTools, solids, traces, type Tool } from '../domain/piece-workbench'

const props=defineProps<{tool:Tool;docked?:boolean}>()
const emit=defineEmits<{choose:[tool:Tool]}>()
const library=defineModel<'solids'|'traces'>('library',{required:true})
const color=defineModel<string>('color',{required:true})
const expanded=ref(true)
const icons:Record<Tool,string>={
  cube:'M12 2 22 7v10l-10 5-10-5V7Zm0 10 10-5M2 7l10 5v10',
  slab:'m2 10 10-5 10 5v5l-10 5-10-5Zm0 0 10 5 10-5m-10 5v5',
  wedge:'M2 16 15 3l7 4v11l-13 4Zm0 0 7 6 13-15M15 3v10l7 5',
  corner:'M3 19 10 3l11 12-9 7Zm0 0 18-4M10 3l2 19',
  pyramid:'M12 2 22 17l-10 5-10-5Zm0 0v20M2 17l10-4 10 4',
  cylinder:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0Zm0 0v12a8 3 0 0 0 16 0V6',
  cone:'M12 2 4 18a8 3 0 1 0 16 0Zm-8 16a8 3 0 0 1 16 0',
  sphere:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm0 0a10 4 0 0 1-20 0',
  hemisphere:'M2 16a10 11 0 0 1 20 0 10 4 0 1 1-20 0Zm0 0a10 4 0 0 1 20 0',
  quarter:'M4 3h7a10 5 0 0 1 10 5L4 11Zm0 8v10l17-4V8',
  hex:'m2 7 5-4h10l5 4-5 4H7Zm0 0v10l5 4h10l5-4V7m-15 4v10m10-10v10',
  tube:'M3 6a9 4 0 1 0 18 0 9 4 0 1 0-18 0Zm4 0a5 2 0 1 0 10 0 5 2 0 1 0-10 0ZM3 6v12a9 4 0 0 0 18 0V6',
  segment:'M4 20 20 4M2 20h4M18 4h4',
  axis:'M3 21l5-5m2-2 2-2m2-2 7-7',
  circle:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  triangle:'M12 3 22 21H2Z',
  arc:'M4 17a9 9 0 1 1 15-1',
  select:'M5 2l16 12-8 1-3 7Zm8 13 4 6',
  extrude:'M4 13l8-4 8 4-8 4Zm0 0v5l8 4 8-4v-5M12 12V2m-4 4 4-4 4 4',
  follow:'M3 16l5-3 5 3-5 3Zm0 0v3l5 3 5-3v-3m0-4h5a3 3 0 0 0 3-3V3m-3 3 3-3 3 3',
  move:'M12 2v20M2 12h20M9 5l3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  erase:'m3 14 9-10 9 8-8 9H9Zm5-5 9 8m-4 4h9',
  orbit:'M19 11a7 7 0 0 1-14 0 7 7 0 0 1 14 0Zm-16 1c-6 7 12 9 18 4 3-3-1-5-3-5',
}
const colors=['Verde','Azul','Ámbar','Coral','Violeta','Gris']
function select(group:'solids'|'traces'){
  library.value=group
  expanded.value=true
  emit('choose',group==='solids'?'cube':'segment')
}
</script>

<template>
  <component :is="docked ? 'aside' : FloatingTools" :class="docked ? 'piece-docked panel' : 'piece-floating'" v-bind="docked ? {'aria-label':'Herramientas de dibujo'} : {initialTop:58}">
    <div class="piece-palette-tabs button-segments" role="group" aria-label="Biblioteca de herramientas">
      <button type="button" :aria-pressed="library==='solids'" @click="select('solids')">Sólidos 3D</button>
      <button type="button" :aria-pressed="library==='traces'" @click="select('traces')">Trazado 2D</button>
      <button type="button" :aria-expanded="expanded" :aria-label="expanded?'Plegar paleta':'Desplegar paleta'" @click="expanded=!expanded">{{ expanded?'−':'+' }}</button>
    </div>
    <template v-if="expanded">
      <div class="piece-icon-grid" role="group" :aria-label="library==='solids'?'Formas sólidas':'Formas planas'">
        <button v-for="(label,id) in (library==='solids'?solids:traces)" :key="id" class="tool-button" type="button"
          :title="label" :aria-pressed="props.tool===id" :class="{active:props.tool===id}" @click="emit('choose',id)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons[id]" /></svg><span class="sr-only">{{ label }}</span>
        </button>
        <button v-for="[id,label] in ([['erase','Borrar'],['orbit','Orbitar']] as const)" :key="id" class="tool-button" type="button"
          :title="label" :aria-pressed="props.tool===id" :class="{active:props.tool===id}" @click="emit('choose',id)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons[id]" /></svg><span class="sr-only">{{ label }}</span>
        </button>
      </div>
      <div class="piece-icon-grid" role="group" aria-label="Modelado">
        <button v-for="(label,id) in modelingTools" :key="id" class="tool-button" type="button" :title="label"
          :aria-pressed="tool===id" :class="{active:tool===id}" @click="emit('choose',id)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons[id]" /></svg><span class="sr-only">{{ label }}</span>
        </button>
      </div>
      <div class="piece-swatches" role="group" aria-label="Color de la figura">
        <button v-for="(value,i) in colorValues" :key="value" type="button" :aria-label="colors[i]" :title="colors[i]"
          :aria-pressed="color===value" :style="{background:value}" @click="color=value" />
        <input v-model="color" type="color" aria-label="Color personalizado" title="Color personalizado" />
      </div>
    </template>
  </component>
</template>
