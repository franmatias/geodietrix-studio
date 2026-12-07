<script setup lang="ts">
import { computed } from 'vue'
import type { Coordinates } from '../domain/project'

const props=defineProps<{ center:Coordinates; target:Coordinates; scale:number; radius:number; baseline:number }>()
const radius=computed(()=>props.radius)
const steps=computed(()=>Array.from({ length:36 },(_,i)=>i*10))
const degree=computed(()=>Math.atan2(props.target[1]-props.center[1],props.target[0]-props.center[0])*180/Math.PI-props.baseline)
const mark=(angle:number,r:number):Coordinates=>[r*Math.cos(angle*Math.PI/180),r*Math.sin(angle*Math.PI/180)]
</script>
<template>
  <g class="read-protractor" :transform="`translate(${center[0]} ${center[1]}) rotate(${baseline})`" pointer-events="none">
    <circle :r="radius" />
    <line :x1="-radius" :x2="radius" />
    <line :y1="-radius" :y2="radius" />
    <g v-for="angle in steps" :key="angle" :transform="`rotate(${angle})`">
      <line :x1="radius" :x2="radius-(angle%30 ? 4 : 7)*scale" />
    </g>
    <g v-for="angle in steps.filter(a=>a%30===0)" :key="angle">
      <text :transform="`translate(${mark(angle,radius-Math.min(13*scale,radius/3)).join(' ')}) rotate(${-baseline}) scale(1 -1)`"
        :font-size="Math.min(8*scale,radius/5)" text-anchor="middle" dominant-baseline="middle">{{ angle }}°</text>
    </g>
    <line class="read-angle" :x2="mark(degree,radius)[0]" :y2="mark(degree,radius)[1]" />
  </g>
</template>
<style scoped>
.read-protractor { color: var(--accent, #18705f); }
.read-protractor circle { fill: color-mix(in srgb,currentColor 14%,transparent); }
.read-protractor circle,.read-protractor line { stroke: currentColor; vector-effect: non-scaling-stroke; }
.read-protractor text { fill: var(--text,#203a37); }
.read-protractor .read-angle { stroke-width: 2; }
</style>
