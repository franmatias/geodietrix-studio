<script setup lang="ts">
import { computed } from 'vue'
import { segmentMetrics } from '../domain/annotations'
import type { Coordinates } from '../domain/project'
import { displayLength, useStudioSettings } from '../preferences'

const props = defineProps<{ from: Coordinates; to: Coordinates; scale: number }>()
const { units } = useStudioSettings()
const metrics = computed(() => segmentMetrics(props.from, props.to))
const interval = computed(() => [1, 2, 5, 10, 20, 50, 100, 200].find((step) => step >= props.scale * 6) ?? 500)
const ticks = computed(() => Array.from({ length: Math.min(250, Math.floor(metrics.value.length / interval.value) + 1) }, (_, index) => index * interval.value))
const angle = computed(() => metrics.value.angle ?? 0)
const readableAngle = computed(() => angle.value > 90 && angle.value <= 270 ? 180 : 0)
const format = new Intl.NumberFormat('es', { maximumFractionDigits: 2 })
</script>

<template>
  <g class="measurement-ruler" pointer-events="none">
    <g :transform="`translate(${from[0]} ${from[1]}) rotate(${angle})`">
      <rect :y="-14 * scale" :width="metrics.length" :height="14 * scale" />
      <line v-for="(tick, index) in ticks" :key="tick" :x1="tick" :x2="tick" y1="0" :y2="-(index % 5 === 0 ? 8 : 4) * scale" />
      <circle :r="2.8 * scale" /><circle :cx="metrics.length" :r="2.8 * scale" />
      <g :transform="`translate(${metrics.length / 2} ${8 * scale}) rotate(${readableAngle}) scale(1 -1)`">
        <text :font-size="11 * scale" text-anchor="middle">{{ format.format(displayLength(metrics.length, units)) }} {{ units }} · {{ metrics.angle == null ? '—' : `${format.format(metrics.angle)}°` }}</text>
      </g>
    </g>
  </g>
</template>
