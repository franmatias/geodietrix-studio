<script setup lang="ts">
import { computed, useId } from 'vue'
import { radial, slotOffsets, type Pose, type Tool } from '../domain/drafting-board'

const props=defineProps<{ id:Tool; pose:Pose; active:boolean; radius:number; scale:number; pinned?:boolean; tilt?:number }>()
const emit=defineEmits<{ drag:[event:PointerEvent,action:'move'|'rotate'|'radius']; pin:[event:MouseEvent] }>()
const name=useId()
const paint=(key:string)=>`url(#${name}-${key})`
const tickLength=(i:number)=>i%10===0?4:i%5===0?2.8:1.55
const ticks=Array.from({length:151},(_,i)=>i)
const degrees=Array.from({length:181},(_,i)=>i)
const squareTop=computed(()=>props.id==='escuadra'?68:90/Math.sqrt(3))
const squareWidth=computed(()=>props.id==='escuadra'?68:90)
const isRuler=computed(()=>props.id==='regla'||props.id==='escalimetro')
const handle=computed(()=>{
  if(props.id==='cartabon'||props.id==='escuadra') return [squareWidth.value*.35,-squareTop.value*.25]
  if(isRuler.value) return [146,props.id==='regla'?11:14]
  if(props.id==='transportador') return [51,-14]
  if(props.id==='plantilla') return [19,-13]
  if(props.id==='puente') return [41,-22]
  return [10,-13]
})
const grip=computed(()=>[props.radius*.5,-35+Math.min(props.radius,65)*.08])
</script>

<template>
  <g :transform="`translate(${pose.at.join(' ')}) rotate(${-pose.angle})`" class="drafting-instrument"
    :class="{ 'instrument-pinned': pinned }" @pointerdown.stop="emit('drag',$event,'move')" @contextmenu.prevent.stop="emit('pin',$event)">
    <defs>
      <linearGradient :id="`${name}-acrylic`" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
        <stop stop-color="#e6fffa" stop-opacity=".76"/><stop offset=".48" stop-color="#8bdccf" stop-opacity=".52"/>
        <stop offset="1" stop-color="#2aa9a2" stop-opacity=".62"/>
      </linearGradient>
      <linearGradient :id="`${name}-steel`" x1="0" x2="1" y1="0" y2=".25">
        <stop stop-color="#71838e"/><stop offset=".26" stop-color="#edf6fa"/><stop offset=".43" stop-color="#bac8ce"/>
        <stop offset=".64" stop-color="#fbfdff"/><stop offset="1" stop-color="#667983"/>
      </linearGradient>
      <linearGradient :id="`${name}-paper`" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="#fffefa" stop-opacity=".94"/><stop offset="1" stop-color="#e6e5d7" stop-opacity=".83"/>
      </linearGradient>
      <filter :id="`${name}-shadow`" x="-35%" y="-50%" width="180%" height="210%">
        <feDropShadow dx=".8" dy="1.25" stdDeviation="1.05" flood-color="#152a33" flood-opacity=".28"/>
      </filter>
    </defs>
    <g :filter="paint('shadow')">
      <template v-if="id === 'escuadra' || id === 'cartabon'">
        <path :d="`M0 0H${squareWidth}L0 ${-squareTop}Z M11 -10H${squareWidth*.58}L11 ${-squareTop*.57}Z`"
          fill-rule="evenodd" :fill="paint('acrylic')" stroke="#348b89" stroke-width=".45" stroke-linejoin="round"/>
        <path :d="`M1 -1 H${squareWidth-3} M1 -2V${2-squareTop}`" fill="none" stroke="#f6fffe" stroke-opacity=".85" stroke-width=".35"/>
        <g stroke="#23545d" stroke-width=".23" pointer-events="none">
          <path v-for="i in ticks.slice(1,squareWidth)" :key="i" :d="`M${i} -.35v${-tickLength(i)}`" />
          <path v-for="i in ticks.slice(1,Math.floor(squareTop))" :key="`v${i}`" :d="`M.35 ${-i}h${tickLength(i)}`" />
        </g>
        <g font-size="2" fill="#204554" stroke="none" text-anchor="middle">
          <text v-for="n in Math.floor((squareWidth-4)/10)" :key="n" :x="n*10" y="-4.8">{{ n }}</text>
          <text x="15" :y="-squareTop*.34">{{ id === 'escuadra' ? '45°' : '30° / 60°' }}</text>
        </g>
      </template>
      <template v-else-if="isRuler">
        <rect x="-.4" y="0" width="151" :height="id === 'regla' ? 12 : 16" rx=".8"
          :fill="id === 'regla' ? paint('acrylic') : paint('paper')" :stroke="id === 'regla' ? '#3d8584' : '#9d9c8b'" stroke-width=".45"/>
        <path v-if="id === 'escalimetro'" d="M.8 7.5H150.2L149.7 15.1H1Z" fill="#92a8ad" opacity=".3"/>
        <path d="M0 .7H150" stroke="#fff" stroke-width=".35"/>
        <path v-for="i in ticks" :key="i" :d="`M${i} .4v${tickLength(i)}`" stroke="#27454b" stroke-width=".2" />
        <text v-for="n in 15" :key="n" :x="n*10-.4" y="7" text-anchor="end" fill="#344952" font-size="2.25">
          {{ id === 'regla' ? n : (n*scale/100).toLocaleString('es') }}
        </text>
        <text x="4" :y="id === 'regla' ? 10.1 : 13.2" fill="#28525d" font-size="2.4">{{ id === 'regla' ? 'cm · ACERO DE REFERENCIA' : `1:${scale} · m` }}</text>
      </template>
      <template v-else-if="id === 'transportador'">
        <path d="M-58 0A58 58 0 0 1 58 0H-58Z M-24 -6A25 25 0 0 1 24 -6Z" fill-rule="evenodd"
          :fill="paint('acrylic')" stroke="#367d85" stroke-width=".38"/>
        <path d="M-53 0a53 53 0 0 1 106 0M-46 0a46 46 0 0 1 92 0" fill="none" stroke="#39818b" stroke-width=".19"/>
        <line v-for="d in degrees" :key="d" :x1="radial([0,0],58,d)[0]" :y1="radial([0,0],58,d)[1]"
          :x2="radial([0,0],58-tickLength(d),d)[0]" :y2="radial([0,0],58-tickLength(d),d)[1]" stroke="#27545d" stroke-width=".2"/>
        <g text-anchor="middle" font-size="2.1">
          <g v-for="d in 19" :key="d">
            <text :x="radial([0,0],51,10*(d-1))[0]" :y="radial([0,0],51,10*(d-1))[1]-1" fill="#254753">{{ 10*(d-1) }}</text>
            <text :x="radial([0,0],44,10*(d-1))[0]" :y="radial([0,0],44,10*(d-1))[1]-1" fill="#164261">{{ 180-10*(d-1) }}</text>
          </g>
        </g>
        <path d="M-8 0H8M0 -7V2" stroke="#263b4d" stroke-width=".4"/>
        <circle r="2.4" fill="none" stroke="#266579" stroke-width=".24"/>
      </template>
      <template v-else-if="id === 'compas'">
        <g :transform="`skewX(${tilt ?? 0})`">
          <path :d="`M${grip.join(' ')}L0 -5 M${grip.join(' ')}L${radius} -5`"
            :stroke="paint('steel')" stroke-width="4.3" stroke-linecap="round"/>
          <path :d="`M0 -7V-.8L-.5 0L.6 -1 M${radius-1.6} -6l.3 4.7 1.3 1.3 1.2 -1.5 .4 -4.5`"
            :fill="paint('steel')" stroke="#4b5359" stroke-width=".3"/>
          <path :d="`M${radius-.95} -2.1L${radius} 0l1 -2.1Z`" fill="#25252b"/>
          <rect :x="grip[0]-1.6" :y="grip[1]-10" width="3.2" height="9" rx=".8" :fill="paint('steel')" stroke="#536970" stroke-width=".25"/>
          <circle :cx="grip[0]" :cy="grip[1]" r="3.9" :fill="paint('steel')" stroke="#596f79" stroke-width=".35"/>
          <path :d="`M${radius*.21} -14H${radius*.79}`" stroke="#77848a" stroke-width="1.3"/>
          <rect :x="radius*.5-2.7" y="-16" width="5.4" height="4" rx=".55" fill="#667a83" stroke="#243944" stroke-width=".35"
            data-radius-wheel="" @pointerdown.stop="emit('drag',$event,'radius')"/>
        </g>
        <circle v-if="active" :cx="radius" cy="0" r="2.3" fill="#fffdf3" stroke="#277f85" stroke-width=".65"
          @pointerdown.stop="emit('drag',$event,'radius')"/>
      </template>
      <template v-else-if="id === 'plantilla'">
        <path :d="`M-23 -15H23V15H-23Z ${slotOffsets.map(y=>`M-10 ${y-1.4}h20v2.8h-20Z`).join(' ')}`"
          :fill="paint('steel')" fill-rule="evenodd" stroke="#63737c" stroke-width=".35"/>
        <text x="-20" y="12" font-size="1.9" fill="#334754">PLANTILLA DE BORRAR</text>
      </template>
      <template v-else-if="id === 'puente'">
        <path d="M-45 -25h84l6 6v44h-90Z" :fill="paint('paper')" stroke="#c3c0ac" stroke-width=".26"/>
        <path d="M39 -25l6 6h-6Z" fill="#e1ddc8" stroke="#c3c0ac" stroke-width=".25"/>
      </template>
      <template v-else-if="id === 'goma'">
        <rect x="-12" y="-7" width="24" height="14" rx="1.5" :fill="paint('paper')" stroke="#b6ae98" stroke-width=".42"/>
        <rect x="-7" y="-7" width="12" height="14" fill="#608b9b" opacity=".68"/>
      </template>
      <template v-else-if="id === 'cepillo'">
        <path d="M-18 2Q-8 -8 19 -6L22 -2L-15 6Z" fill="#b8814e" stroke="#6e4a31" stroke-width=".45"/>
        <path v-for="n in 15" :key="n" :d="`M${n*2-17} ${3-n*.21}l-1 6`" stroke="#5d4838" stroke-width=".56" stroke-linecap="round"/>
      </template>
    </g>
    <circle v-if="active && id !== 'compas' && id !== 'goma' && id !== 'cepillo' && id !== 'lapiz'" :cx="handle[0]" :cy="handle[1]" r="2.15"
      fill="#f3fffd" stroke="#277981" stroke-width=".6" class="instrument-rotate" @pointerdown.stop="emit('drag',$event,'rotate')"/>
  </g>
</template>

<style scoped>
.drafting-instrument { cursor: grab; }
.drafting-instrument:active { cursor: grabbing; }
.instrument-pinned { cursor: default; }
.instrument-rotate { cursor: crosshair; }
</style>
