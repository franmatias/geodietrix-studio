<script setup lang="ts">
import { computed } from 'vue'
import { endpointHasLabel, type SegmentMarks } from '../domain/annotations'
import type { Coordinates } from '../domain/project'
import { displayLength, useStudioSettings } from '../preferences'

const props = defineProps<{ ends: [Coordinates, Coordinates]; marks: SegmentMarks; scale: number; color?: string; labels?:[string,string] }>()
const { units } = useStudioSettings()
const drawing = computed(() => {
  const [a, b] = props.ends
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const length = Math.hypot(dx, dy)
  if (!length) return null
  const [ux, uy] = [dx / length, dy / length]
  const arrowLength = Math.min(9 * props.scale, length * .35)
  const width = Math.min(3 * props.scale, arrowLength * .45)
  const angle = Math.atan2(dy, dx) * 180 / Math.PI
  return {
    length,
    angle: angle > 90 ? angle - 180 : angle < -90 ? angle + 180 : angle,
    mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    ends: ([['from', a, 1], ['to', b, -1]] as const).flatMap(([side, tip, dir]) => {
      const mark = props.marks[side]
      if (!mark || mark==='letter') return []
      const rootX = tip[0] + dir * ux * arrowLength
      const rootY = tip[1] + dir * uy * arrowLength
      const left = [rootX - uy * width, rootY + ux * width]
      const right = [rootX + uy * width, rootY - ux * width]
      return [{ side, mark, tip, polygon: `${tip} ${left} ${right}`, open: `${left} ${tip} ${right}`,
        diamond: `${tip} ${[tip[0] + dir * ux * arrowLength / 2 - uy * width, tip[1] + dir * uy * arrowLength / 2 + ux * width]} ${[rootX, rootY]} ${[tip[0] + dir * ux * arrowLength / 2 + uy * width, tip[1] + dir * uy * arrowLength / 2 - ux * width]}`,
        tick: [tip[0] - uy * props.scale * 7, tip[1] + ux * props.scale * 7, tip[0] + uy * props.scale * 7, tip[1] - ux * props.scale * 7],
        slash: [tip[0] - (ux + uy) * width, tip[1] + (ux - uy) * width, tip[0] + (ux + uy) * width, tip[1] - (ux - uy) * width] }]
    }),
  }
})
const format = new Intl.NumberFormat('es', { maximumFractionDigits: 2 })
</script>

<template>
  <g v-if="drawing" class="segment-dimensions" :style="{ color }" pointer-events="none">
    <g v-for="marker in drawing.ends" :key="marker.side" :data-dimension-end="marker.side">
      <polygon v-if="marker.mark === 'arrow' || marker.mark === 'dimension'" :points="marker.polygon" />
      <polyline v-else-if="marker.mark === 'open-arrow'" :points="marker.open" />
      <polygon v-else-if="marker.mark === 'diamond'" :points="marker.diamond" />
      <circle v-else-if="marker.mark === 'dot'" :cx="marker.tip[0]" :cy="marker.tip[1]" :r="2.8 * scale" />
      <circle v-else-if="marker.mark === 'ring'" :cx="marker.tip[0]" :cy="marker.tip[1]" :r="3.1 * scale" style="fill:none" />
      <line v-else :x1="marker.slash[0]" :y1="marker.slash[1]" :x2="marker.slash[2]" :y2="marker.slash[3]" />
      <line v-if="marker.mark === 'dimension'" :x1="marker.tick[0]" :y1="marker.tick[1]" :x2="marker.tick[2]" :y2="marker.tick[3]" />
    </g>
    <template v-for="(end,i) in ends" :key="i">
      <text v-if="endpointHasLabel(marks,i===0?'from':'to') && labels?.[i] !== ''" class="segment-end-label" :x="end[0]+5*scale" :y="-end[1]-6*scale"
        :font-size="11*scale" transform="scale(1 -1)">{{ labels?.[i] ?? (i===0?'A':'B') }}</text>
    </template>
    <g v-if="drawing.ends.some((mark) => mark.mark === 'dimension')" :transform="`translate(${drawing.mid[0]} ${drawing.mid[1]}) rotate(${drawing.angle}) scale(1 -1)`">
      <text :y="-6 * scale" :font-size="11 * scale" text-anchor="middle">{{ format.format(displayLength(drawing.length, units)) }} {{ units }}</text>
    </g>
  </g>
</template>
