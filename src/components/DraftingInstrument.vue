<script setup lang="ts">
import { computed, useId } from 'vue'
import type { Coordinates } from '../domain/project'
import type { Instrument } from '../domain/timeline'
import ProtractorOverlay from './ProtractorOverlay.vue'
import { instrumentRenderer } from '../domain/extensions'

const props = defineProps<{
  kind: Instrument; start: Coordinates; end: Coordinates; scale: number; progress: number; angle?: number; radius?: number; sweep?: number; support?: boolean
}>()
const id = useId()
const renderer = computed(() => instrumentRenderer(props.kind))
const clamp = (value: number) => Math.min(1, Math.max(0, value))
const trace = computed(() => clamp((props.progress - .18) / .70))
const entrance = computed(() => (1 - clamp(props.progress / .18)) * 14)
const fade = computed(() => clamp(props.progress / .12) * clamp((1 - props.progress) / .12))
const dx = computed(() => props.end[0] - props.start[0])
const dy = computed(() => props.end[1] - props.start[1])
const length = computed(() => Math.hypot(dx.value, dy.value))
const angle = computed(() => Math.atan2(dy.value, dx.value) * 180 / Math.PI)
const guideLength = computed(() => Math.max(55, Math.min(145, length.value / props.scale + 24)))
const guideTip = computed(() => length.value / props.scale * trace.value)
const guideStart = computed(() => Math.max(-12, Math.min(guideTip.value - 16, length.value / props.scale - guideLength.value + 12)))
const compass = computed(() => {
  const radius = (props.radius ?? 0) / props.scale
  const span = radius * (.66 + .34 * clamp(props.progress / .18))
  const lift = Math.max(17, Math.min(45, span * .46))
  const rotation = ((props.angle ?? 0) + trace.value * (props.sweep ?? 2 * Math.PI)) * 180 / Math.PI
  return { span, lift, rotation }
})
const squareHeight = computed(() => props.kind === 'set-square' ? guideLength.value : guideLength.value / Math.sqrt(3))
const ticks = computed(() => {
  const ticks = []
  const interval = Math.max(1, 2 ** Math.ceil(Math.log2(props.scale * 3)))
  for (let index = 0; index * interval / props.scale <= guideLength.value - 9; index++) {
    ticks.push({ x: 5 + index * interval / props.scale, major: index % 5 === 0, label: index * interval })
  }
  return ticks
})
</script>

<template>
  <g class="drafting-instrument" :data-instrument="kind" :opacity="fade" aria-hidden="true">
    <defs>
      <linearGradient :id="`${id}-metal`">
        <stop stop-color="#555e68" /><stop offset=".29" stop-color="#e0e8ee" />
        <stop offset=".57" stop-color="#a1adba" /><stop offset=".7" stop-color="#f8fafc" /><stop offset="1" stop-color="#66727e" />
      </linearGradient>
      <linearGradient :id="`${id}-plastic`" x2="0" y2="1">
        <stop stop-color="#f8dc91" stop-opacity=".85" /><stop offset="1" stop-color="#e3a34d" stop-opacity=".69" />
      </linearGradient>
    </defs>
    <component v-if="renderer" :is="renderer" v-bind="props" />
    <g v-else-if="kind === 'compass'" :transform="`translate(${start[0]} ${start[1]}) scale(${scale}) rotate(${compass.rotation}) translate(0 ${entrance})`">
      <path :d="`M0 0 L1 12 L${compass.span / 2 - 3} ${compass.lift + 1} L${compass.span / 2 + 3} ${compass.lift - 3} L4 7Z`"
        :fill="`url(#${id}-metal)`" stroke="#525d6b" stroke-width=".8" />
      <path :d="`M${compass.span} 0 l-4 9 L${compass.span / 2 - 2} ${compass.lift - 3} L${compass.span / 2 + 3} ${compass.lift + 1} L${compass.span - 2} 12Z`"
        :fill="`url(#${id}-metal)`" stroke="#525d6b" stroke-width=".8" />
      <circle :cx="compass.span / 2" :cy="compass.lift" r="5" :fill="`url(#${id}-metal)`" stroke="#56616d" />
      <circle :cx="compass.span / 2" :cy="compass.lift" r="1.7" fill="#4d5966" />
      <rect :x="compass.span / 2 - 2" :y="compass.lift + 4" width="4" height="6" rx="1" fill="#53616e" />
      <path :d="`M0 -1V6 M${compass.span} -1v6`" stroke="#28333d" stroke-width="1.5" />
    </g>
    <ProtractorOverlay v-else-if="kind==='protractor'" :center="start" :target="end" :scale="scale" :radius="34*scale" :baseline="0" />
    <g v-else :transform="`translate(${start[0]} ${start[1]}) rotate(${angle+(support?90:0)}) scale(${scale}) translate(0 ${-entrance})`">
      <g v-if="kind !== 'pencil'" :transform="`translate(${guideStart} -1.5)`">
        <rect v-if="kind === 'ruler'" x="0" y="-25" :width="guideLength" height="25" rx="2.5"
          :fill="`url(#${id}-plastic)`" stroke="#a9773e" stroke-width="1" />
        <path v-else :d="`M0 0 H${guideLength} L0 ${-squareHeight} Z M10 -10 H${guideLength * .57} L10 ${-squareHeight * .56} Z`"
          fill-rule="evenodd" :fill="`url(#${id}-plastic)`" stroke="#a9773e" stroke-width="1" stroke-linejoin="round" />
        <template v-for="tick in ticks" :key="tick.x">
          <path :d="`M${tick.x} 0v${tick.major ? -7 : -4}`" stroke="#6b4d2e" stroke-width=".8" />
          <text v-if="tick.major && kind === 'ruler'" :x="tick.x" y="13" transform="scale(1 -1)" fill="#5c4027" font-size="5" text-anchor="middle">{{ tick.label }}</text>
        </template>
      </g>
      <g v-if="!support" :transform="`translate(${guideTip} 0) rotate(34)`">
        <path d="M0 0 8 -3 8 3Z" fill="#d9ba92" stroke="#8c6645" stroke-width=".6" />
        <path d="M0 0 3 -1.1 3 1.1Z" fill="#384049" />
        <rect x="8" y="-3" width="22" height="6" rx=".8" fill="#347775" stroke="#285658" stroke-width=".6" />
        <path d="M9 1.6h19" stroke="#9ac5b9" stroke-width=".6" />
        <rect x="29" y="-3" width="5" height="6" rx="1" fill="#8996a2" />
        <rect x="33" y="-3" width="4" height="6" rx="1.4" fill="#c48b84" />
      </g>
    </g>
  </g>
</template>
