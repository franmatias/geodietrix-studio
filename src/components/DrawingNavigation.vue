<script setup lang="ts">
import { computed } from 'vue'
import type { GeometryBounds } from '../domain/geometry'
import type { Coordinates, Project } from '../domain/project'
import { drawingBounds, sheetBounds } from '../domain/viewport'
import DrawingPaper from './DrawingPaper.vue'
import DihedralGeometry from './DihedralGeometry.vue'
import SolutionGeometry from './SolutionGeometry.vue'
import { useStudioSettings } from '../preferences'

const props = defineProps<{ project:Project; current:GeometryBounds; profile:boolean; cursor:Coordinates; map:boolean; lens:boolean }>()
const emit = defineEmits<{ center:[at:Coordinates] }>()
const settings=useStudioSettings()
type Mode='map'|'lens'
let drag:{mode:Mode;id:number;left:number;top:number;width:number;x:number;y:number;spaceX:number;spaceY:number;resize:boolean}|null=null
const limit=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
function begin(event:PointerEvent,mode:Mode,resize:boolean){
  if(event.button!==0)return
  const handle=event.currentTarget as HTMLElement
  const panel=handle.closest('figure')!
  const area=panel.parentElement!.getBoundingClientRect()
  const rect=panel.getBoundingClientRect()
  drag={mode,id:event.pointerId,left:rect.left-area.left,top:rect.top-area.top,width:rect.width,x:event.clientX,y:event.clientY,
    spaceX:Math.max(1,area.width-rect.width),spaceY:Math.max(1,area.height-rect.height),resize}
  handle.setPointerCapture?.(event.pointerId)
}
function move(event:PointerEvent){
  if(!drag||drag.id!==event.pointerId)return
  const {mode}=drag
  if(drag.resize) settings[`${mode}Width`].value=Math.round(limit(drag.width+event.clientX-drag.x,80,360))
  else{
    settings[`${mode}X`].value=limit((drag.left+event.clientX-drag.x)/drag.spaceX*100,0,100)
    settings[`${mode}Y`].value=limit((drag.top+event.clientY-drag.y)/drag.spaceY*100,0,100)
  }
}
function keyboard(event:KeyboardEvent,mode:Mode,resize=false){
  const delta={ArrowLeft:[-4,0],ArrowRight:[4,0],ArrowUp:[0,-4],ArrowDown:[0,4]}[event.key]
  if(!delta)return
  event.preventDefault()
  event.stopPropagation()
  if(resize) settings[`${mode}Width`].value=limit(settings[`${mode}Width`].value+(delta[0]||-delta[1])*2,80,360)
  else{
    for (const [i,axis] of (['X','Y'] as const).entries()){
      const field=settings[`${mode}${axis}`]
      field.value=limit(field.value+delta[i],0,100)
    }
  }
}
const extent = computed(() => {
  const drawing = drawingBounds(props.project, props.profile)
  const sheet = props.project.canvas.sheet ? sheetBounds(props.project.canvas.sheet) : null
  const frames = [props.current, drawing, sheet].filter((frame): frame is GeometryBounds => !!frame)
  const minX = Math.min(...frames.map(b=>b.minX)), maxX = Math.max(...frames.map(b=>b.maxX))
  const minY = Math.min(...frames.map(b=>b.minY)), maxY = Math.max(...frames.map(b=>b.maxY))
  return { minX, maxX, minY, maxY }
})
const lensBounds = computed(() => {
  const [x,y] = props.cursor
  const half = Math.max(.9, (props.current.maxX - props.current.minX) / 18)
  return { minX:x-half, maxX:x+half, minY:y-half, maxY:y+half }
})
const panels = computed<{mode:Mode;bounds:GeometryBounds;text:string}[]>(() => [
  ...(props.map ? [{ mode:'map' as const, bounds:extent.value, text:'Minimapa' }] : []),
  ...(props.lens ? [{ mode:'lens' as const, bounds:lensBounds.value, text:'Lupa' }] : []),
])
function jump(event: MouseEvent) {
  const source = event.currentTarget as SVGSVGElement
  const matrix = source.getScreenCTM()
  if (!matrix) return
  const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse())
  emit('center',[point.x,-point.y])
}
</script>

<template>
  <div v-if="panels.length" class="navigation-previews">
    <figure v-for="{mode, bounds, text} in panels" :key="mode"
      :style="{width:`min(${settings[`${mode}Width`].value}px, 60%)`,left:`${settings[`${mode}X`].value}%`,top:`${settings[`${mode}Y`].value}%`,transform:`translate(-${settings[`${mode}X`].value}%, -${settings[`${mode}Y`].value}%)`}">
      <figcaption><button type="button" :aria-label="`Mover ${text}`" @pointerdown="begin($event,mode,false)" @pointermove="move"
        @lostpointercapture="drag=null" @pointercancel="drag=null" @keydown="keyboard($event,mode)">{{ text }}</button></figcaption>
      <svg :class="{ 'navigation-map': mode === 'map' }" :viewBox="`${bounds.minX} ${-bounds.maxY} ${bounds.maxX-bounds.minX} ${bounds.maxY-bounds.minY}`"
        :aria-label="text" @click="mode === 'map' && jump($event)">
        <g transform="scale(1 -1)" pointer-events="none">
          <DrawingPaper :setup="project.canvas" :bounds="bounds" :grid="false" :scale=".5" />
          <DihedralGeometry v-if="project.canvas.base === 'ground-line'" :entities="project.scene.entities"
            :bounds="bounds" :scale=".5" :profile="profile" />
          <SolutionGeometry v-else :project="project" :bounds="bounds" :scale=".5" />
          <rect v-if="mode === 'map'" class="navigation-viewport" :x="current.minX" :y="current.minY" :width="current.maxX-current.minX" :height="current.maxY-current.minY" />
        </g>
      </svg>
      <button class="navigation-resize" type="button" :aria-label="`Redimensionar ${text}`" @pointerdown="begin($event,mode,true)" @pointermove="move"
        @lostpointercapture="drag=null" @pointercancel="drag=null" @keydown="keyboard($event,mode,true)">↘</button>
    </figure>
  </div>
</template>

<style scoped>
.navigation-previews { position: absolute; inset: .6rem; z-index: 2; pointer-events: none; }
figure { position:absolute; margin:0; border:1px solid var(--divider); border-radius:.45rem; overflow:hidden; background:var(--canvas,white); }
figcaption button,.navigation-resize { pointer-events:auto; touch-action:none; color:inherit; background:var(--canvas,white); border:0; cursor:move; min-height:24px; }
figcaption button { width:100%; text-align:left; font-size:.73rem; padding:.16rem .35rem; }
.navigation-resize { position:absolute; bottom:0; right:0; cursor:ew-resize; min-width:24px; }
svg { display: block; width: 100%; aspect-ratio: 1.28; }
.navigation-map { pointer-events: auto; cursor: crosshair; }
.navigation-viewport { stroke: var(--accent, #18705f); fill: none; vector-effect: non-scaling-stroke; }
</style>
