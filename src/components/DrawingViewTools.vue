<script setup lang="ts">
import { snapShortcut, shortcuts } from '../domain/tool-shortcuts'
import type { Tool } from '../stores/editor'

const props = defineProps<{ tool: Tool; snap: boolean; protractor: boolean }>()
const active = (tool: Tool) => props.tool === tool && !(tool === 'measure' && props.protractor)
defineEmits<{ tool: [value: 'pan' | 'measure' | 'measurement-hud']; snap: []; protractor: [] }>()
const tools = [
  { id: 'pan', path: 'M12 3v18M3 12h18m-15-3-3 3 3 3m12-6 3 3-3 3M9 6l3-3 3 3m-6 12 3 3 3-3' },
  { id: 'measure', path: 'M3 16 16 3l5 5L8 21Zm7-7 2 2m1-5 2 2m-8 4 2 2m-5 1 2 2' },
  { id: 'measurement-hud', path: 'M3 5h18v13H3zM6 14l4-5 3 3 4-4M7 21h10' },
] as const
</script>

<template>
  <div class="view-tools drawing-view-tools" role="group" aria-label="Vista y medidas">
    <button v-for="{ id, path } in tools" :key="id" class="tool-button" type="button"
      :class="{ active: active(id) }" :data-tool="id" :aria-pressed="active(id)" :aria-label="shortcuts[id][1]"
      :title="`${shortcuts[id][1]} (${shortcuts[id][0].toUpperCase()})`"
      :aria-keyshortcuts="shortcuts[id][0].toUpperCase()" :data-shortcut="shortcuts[id][0].toUpperCase()"
      @click="$emit('tool', id)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="path" /></svg>
    </button>
    <button class="tool-button" type="button" aria-label="Transportador" title="Transportador"
      :aria-pressed="tool==='measure' && protractor" :class="{ active:tool==='measure' && protractor }" @click="$emit('protractor')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 18a10 10 0 0 1 20 0ZM12 8v3M5 11l2 2m12-2-2 2m-5 2v3" /></svg>
    </button>
    <button class="tool-button" type="button" :class="{ active: snap }" :aria-pressed="snap"
      aria-label="Imán a cuadrícula" title="Imán a cuadrícula (G)"
      :aria-keyshortcuts="snapShortcut.toUpperCase()" :data-shortcut="snapShortcut.toUpperCase()" @click="$emit('snap')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v14H5zM8 12h8M12 8v8M4 4l4 4m12-4-4 4M4 20l4-4m12 4-4-4" /></svg>
    </button>
  </div>
</template>
