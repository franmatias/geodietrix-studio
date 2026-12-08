<script setup lang="ts">
import { shortcuts } from '../domain/tool-shortcuts'
import { useI18n } from 'vue-i18n'
import type { Tool } from '../stores/editor'
import FloatingTools from './FloatingTools.vue'

defineProps<{ active:Tool; spatial:boolean }>()
defineEmits<{ choose:[tool:Tool] }>()
const {t}=useI18n()
const icons: Partial<Record<Tool,string>> = {
  select:'m6 3 12 10-6 .7-3 5.3L6 3Z', erase:'m4 14 9-9 7 7-7 7H9Zm4-4 7 7m-2 2h8',
  move:'M12 3v18M3 12h18M9 6l3-3 3 3M6 9l-3 3 3 3m12-6 3 3-3 3',
  label:'M4 5h16M12 5v14m-4 0h8M4 5v4m16-4v4',
  point:'M12 3v6m0 6v6M3 12h6m6 0h6M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  midpoint:'M3 12h18m-9-4v8', segment:'M5 18 19 6M3 18h4m10-12h4',
  'angle-segment':'M3 19h18M3 19 17 4M10 19a7 7 0 0 0-2-5',
  line:'M3 20 21 4', ray:'M5 18 20 3m-6 0h6v6',
  circle:'M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16m0 8 6-5',
  arc:'M4 13a8 8 0 0 1 16-2m-8 2-6 7m6-7 6 7',
  intersect:'M8 6a6 6 0 1 1 0 12 6 6 0 1 1 0-12m8 0a6 6 0 1 1 0 12 6 6 0 1 1 0-12',
  conic:'M4 16c-4-4 12-15 16-10s-12 15-16 10Z',
  'parallel-segment':'m4 16 11-11m-6 14 11-11', 'parallel-line':'M2 16 16 2M8 22 22 8',
  'perpendicular-segment':'M4 19h16m-8 0V4m0 11h4v4',
  'perpendicular-line':'M2 12h20M12 2v20m0-14h4v4',
  'closed-curve':'M4 12C3 5 16 3 19 9s-1 12-6 11-8-3-9-8Z',
  polygon:'m12 3 9 6-3 11H6L3 9z',
  fill:'m4 12 7-7 8 8-7 7Zm2 2h11m3 2c-2 3-2 4 0 4s2-1 0-4',
  'd-point':'M3 12h18M12 4v16m-2-15h4m-4 14h4', 'd-plane':'M4 19 9 5l11 11Z',
}
const edit:Tool[]=['select','erase','move','label']
const planar:Tool[]=['point','midpoint','segment','angle-segment','line','ray','circle','arc','intersect','parallel-segment','parallel-line','perpendicular-segment','perpendicular-line','polygon','closed-curve','fill','conic']
const space:Tool[]=['d-point','d-plane']
const names:Partial<Record<Tool,string>>={arc:'Arco de compás',intersect:'Intersección de circunferencias','d-plane':'Plano por tres puntos'}
const localizable:Tool[]=['select','point','midpoint','segment','line','ray','circle']
const label=(tool:Tool)=>localizable.includes(tool)?t(`app.${tool}`):(names[tool]??shortcuts[tool][1])
</script>
<template>
  <FloatingTools data-drawing-toolbox>
    <template v-for="group in [{label:'Edición',tools:edit},{label:'Geometría',tools:spatial?space:planar}]" :key="group.label">
      <div v-if="group.tools!==edit" class="rail-separator"></div>
      <div class="tool-group" role="group" :aria-label="group.label">
        <p>{{ group.label }}</p>
        <button v-for="tool in group.tools" :key="tool" type="button" class="tool-button" :class="{active:active===tool}"
          :data-tool="tool" :aria-pressed="active===tool" :aria-label="label(tool)"
          :title="`${label(tool)} (${shortcuts[tool][0].toUpperCase()})`"
          :aria-keyshortcuts="shortcuts[tool][0].toUpperCase()" :data-shortcut="shortcuts[tool][0].toUpperCase()" @click="$emit('choose',tool)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons[tool]" /></svg>
        </button>
      </div>
    </template>
    <slot name="modifiers" />
  </FloatingTools>
</template>
