<script setup lang="ts">
import { computed } from 'vue'
import type { Entity } from '../domain/project'
import { hatchIdFor } from '../domain/line-style'

const props = defineProps<{ entities: Record<string, Entity>; prefix: string }>()
const patterns = computed(() => Object.entries(props.entities).flatMap(([id, entity]) => {
  const style = entity.style
  return style?.fill && style.hatch ? [{ id, ...style.hatch, color: style.fillColor ?? style.color ?? 'currentColor' }] : []
}))
</script>

<template>
  <defs v-if="patterns.length">
    <pattern v-for="pattern in patterns" :id="hatchIdFor(prefix,pattern.id)" :key="pattern.id"
      patternUnits="userSpaceOnUse" :width="pattern.spacing" :height="pattern.spacing" :patternTransform="`rotate(${pattern.angle})`">
      <path :d="`M0 ${pattern.spacing/2}H${pattern.spacing}`" :stroke="pattern.color" :stroke-width="Math.min(.3,pattern.spacing/3)" />
    </pattern>
  </defs>
</template>
