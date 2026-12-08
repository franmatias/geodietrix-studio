<script setup lang="ts">
import type { ObjectSnap, SnapKind } from '../domain/object-snap'
defineProps<{ target: ObjectSnap; scale: number }>()
const symbols: Record<SnapKind,string> = {
  endpoint:'M-5 -5H5V5H-5Z', midpoint:'M0 6 6 -4H-6Z',
  center:'M5 0A5 5 0 1 1-5 0A5 5 0 1 1 5 0',
  intersection:'M-5 -5 5 5M-5 5 5 -5',
  tangent:'M4 -2A4 4 0 1 1-4 -2A4 4 0 1 1 4 -2M-6 4H6',
  perpendicular:'M-5 6V-5H6M-5 -1H-1V-5',
  edge:'M-5 0H5M0 -3V3',
}
const labels: Record<SnapKind,string> = {
  endpoint:'Punto final', midpoint:'Punto medio', center:'Centro',
  intersection:'Intersección', tangent:'Tangente', perpendicular:'Perpendicular',
  edge:'Borde',
}
</script>
<template>
  <g class="object-snap-marker" :data-snap-kind="target.kind" pointer-events="none"
    :transform="`translate(${target.at.join(' ')}) scale(${scale})`">
    <title>{{ labels[target.kind] }}</title>
    <path :d="symbols[target.kind]" class="snap-backdrop" />
    <path :d="symbols[target.kind]" />
  </g>
</template>
