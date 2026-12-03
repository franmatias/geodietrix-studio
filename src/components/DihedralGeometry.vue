<script setup lang="ts">
import { computed } from 'vue'
import { profileOrigin, projectDihedralPoint } from '../domain/dihedral'
import type { Coordinates, Entity } from '../domain/project'

const props = defineProps<{
  entities: Record<string, Entity>; scale: number; selected?: string | null; excluded?: string[]
  highlighted?: string[]; display?: 'all' | 'result' | 'focus'; overlay?: boolean
  draft?: { elevation: Coordinates; plan: Coordinates } | null; profile?: boolean; pickable?: boolean
}>()
const points = computed(() => Object.entries(props.entities).flatMap(([id, entity]) =>
  entity.type === 'd-point' && entity.visible !== false && !props.excluded?.includes(id)
    && (!props.overlay || entity.role !== 'data') && (props.display !== 'result' || entity.role !== 'aux')
    ? [{ id, entity, ...projectDihedralPoint(entity.coords) }] : [],
))
</script>

<template>
  <g class="dihedral-geometry" pointer-events="none">
    <path v-if="profile" :d="`M${profileOrigin} -68v136`" class="projection-guide" />
    <g v-for="({ id, entity, elevation, plan, profile: side }, index) in points" :key="id" :data-projection-id="id"
      :class="{ 'projection-selected': selected === id || highlighted?.includes(id), 'projection-active': selected === id, 'projection-muted': display === 'focus' && selected !== id && !highlighted?.includes(id) }">
      <line :x1="elevation[0]" :x2="plan[0]" :y1="elevation[1]" :y2="plan[1]" class="projection-guide" />
      <circle :cx="elevation[0]" :cy="elevation[1]" :r="4 * scale" class="projection-elevation" :pointer-events="pickable ? 'all' : undefined" />
      <circle :cx="plan[0]" :cy="plan[1]" :r="4 * scale" class="projection-plan" :pointer-events="pickable ? 'all' : undefined" />
      <text :x="elevation[0] + 8 * scale" :y="-elevation[1] - (8 + index % 2 * 4) * scale" :font-size="12 * scale" transform="scale(1 -1)">{{ entity.label }}′</text>
      <text :x="plan[0] + 8 * scale" :y="-plan[1] + (13 + index % 2 * 4) * scale" :font-size="12 * scale" transform="scale(1 -1)">{{ entity.label }}</text>
      <template v-if="profile">
        <line :x1="elevation[0]" :x2="profileOrigin + side[0]" :y1="elevation[1]" :y2="side[1]" class="projection-guide" />
        <circle :cx="profileOrigin + side[0]" :cy="side[1]" :r="4 * scale" class="projection-profile" :pointer-events="pickable ? 'all' : undefined" />
        <text :x="profileOrigin + side[0] + 8 * scale" :y="-side[1] - 8 * scale" :font-size="12 * scale" transform="scale(1 -1)">{{ entity.label }}″</text>
      </template>
    </g>
    <g v-if="draft" class="projection-draft">
      <line :x1="draft.elevation[0]" :x2="draft.plan[0]" :y1="draft.elevation[1]" :y2="draft.plan[1]" class="projection-guide" />
      <circle :cx="draft.elevation[0]" :cy="draft.elevation[1]" :r="4 * scale" class="projection-elevation" />
      <circle :cx="draft.plan[0]" :cy="draft.plan[1]" :r="4 * scale" class="projection-plan" />
    </g>
  </g>
</template>
