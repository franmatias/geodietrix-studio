<script setup lang="ts">
import { computed } from 'vue'
import type { Entity } from '../domain/project'

const props = defineProps<{
  entities: Record<string, Entity>; scale: number; selected?: string | null
  overlay?: boolean; display?: 'all' | 'result' | 'focus'; highlighted?: string[]; excluded?: string[]; pickable?: boolean
}>()
const labels = computed(() => Object.entries(props.entities).flatMap(([id, entity]) =>
  entity.type === 'label' && entity.visible !== false && (!props.overlay || entity.role !== 'data') &&
  (props.display !== 'result' || entity.role !== 'aux') && !props.excluded?.includes(id) ? [{ id, entity }] : [],
))
</script>

<template>
  <g class="drawing-labels">
    <text v-for="{ id, entity } in labels" :key="id" :data-path-id="pickable ? id : undefined" :x="entity.at[0]" :y="-entity.at[1]"
      :font-size="14 * scale" :style="{ fill: entity.style?.color, opacity: entity.style?.opacity }" transform="scale(1 -1)"
      :class="{ 'selected': selected === id, 'projection-muted': display === 'focus' && !highlighted?.includes(id) }"
      :pointer-events="pickable ? 'bounding-box' : 'none'">{{ entity.text }}</text>
  </g>
</template>
