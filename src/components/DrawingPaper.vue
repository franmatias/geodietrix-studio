<script setup lang="ts">
import { computed, useId } from 'vue'
import type { GeometryBounds } from '../domain/geometry'
import type { Project } from '../domain/project'
import type { AxesMode } from '../domain/viewport'

const props = defineProps<{ setup: Project['canvas']; bounds: GeometryBounds; grid: boolean; scale: number; axes?: AxesMode }>()
const defaultAxes = computed(() => props.setup.axes?.show ?? props.setup.base !== 'blank')
const horizontal = computed(() => props.axes === 'x' || props.axes === 'full' || (props.axes === 'positive' && props.bounds.maxX > 0) ||
  ((!props.axes || props.axes === 'exercise') && defaultAxes.value))
const vertical = computed(() => props.axes === 'y' || props.axes === 'full' || (props.axes === 'positive' && props.bounds.maxY > 0) ||
  ((!props.axes || props.axes === 'exercise') && defaultAxes.value && props.setup.base === 'cartesian'))
const step = computed(() => {
  const base = props.setup.grid?.step ?? 10
  const multiple = (12 * props.scale) / base
  return base * 2 ** Math.max(0, Math.ceil(Math.log2(multiple)))
})
const isometric = computed(() => props.setup.grid?.style === 'isometric')
const height = computed(() => isometric.value ? step.value * Math.sqrt(3) : step.value)
const gridPath = computed(() => {
  const w = step.value
  const h = height.value
  return isometric.value
    ? `M0 0H${w}M0 ${h / 2}H${w}M0 0L${w} ${h}M${w} 0L0 ${h}`
    : `M0 ${h}V0H${w}`
})
const patternId = useId()
</script>

<template>
  <defs>
    <pattern :id="patternId" :width="step" :height="height" patternUnits="userSpaceOnUse"
      :patternTransform="isometric && setup.grid?.orientation === 'vertical' ? 'rotate(90)' : undefined">
      <circle v-if="setup.grid?.style === 'dots'" :r="scale" class="paper-grid-dot" />
      <path v-else :d="gridPath" class="paper-grid-line" />
    </pattern>
  </defs>
  <rect
    :x="bounds.minX" :y="bounds.minY"
    :width="bounds.maxX - bounds.minX" :height="bounds.maxY - bounds.minY"
    class="technical-paper"
  />
  <rect
    v-if="grid" :x="bounds.minX" :y="bounds.minY"
    :width="bounds.maxX - bounds.minX" :height="bounds.maxY - bounds.minY"
    :fill="`url(#${patternId})`"
  />
  <g v-if="horizontal || vertical" class="paper-axes">
    <line v-if="horizontal" :x1="axes === 'positive' ? Math.max(0, bounds.minX) : bounds.minX" :x2="bounds.maxX" y1="0" y2="0" />
    <line v-if="vertical" x1="0" x2="0" :y1="axes === 'positive' ? Math.max(0, bounds.minY) : bounds.minY" :y2="bounds.maxY" />
    <g v-if="setup.axes?.labels !== false || (axes && axes !== 'exercise')" class="paper-axis-labels">
      <text v-if="horizontal && setup.base === 'ground-line'" :x="bounds.maxX - 25 * scale" :y="9 * scale" :font-size="11 * scale" transform="scale(1 -1)">LT</text>
      <text v-else-if="horizontal && (setup.base === 'cartesian' || (axes && axes !== 'exercise'))" :x="bounds.maxX - 16 * scale" :y="-7 * scale" :font-size="11 * scale" transform="scale(1 -1)">x</text>
      <text v-if="vertical" :x="7 * scale" :y="-bounds.maxY + 15 * scale" :font-size="11 * scale" transform="scale(1 -1)">y</text>
    </g>
  </g>
</template>
