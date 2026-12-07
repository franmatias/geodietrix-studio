<script setup lang="ts">
import { computed } from 'vue'
import type { Entity } from '../domain/project'
import { linePath, projectTechnical, projectViews, resolveTechnical, type TechnicalPart } from '../domain/technical-scene'
import { useTechnicalProjections } from '../domain/technical-projections'
import { rotateSpatial } from '../domain/technical-tools'
import { strokePaint } from '../domain/line-style'

const props=defineProps<{
  entities:Record<string,Entity>; scale:number; selected?:string|null; profile?:boolean
  interactive?:boolean; display?:'all'|'result'|'focus'; overlay?:boolean; excluded?:string[]
  hidden?:boolean; fold?:number
  animated?:string[]; progress?:number
  only?:string
  part?:TechnicalPart|null
}>()
const entries=computed(()=>props.only ? [[props.only,props.entities[props.only]] as const] : Object.entries(props.entities))
const shapes=computed(()=>entries.value.flatMap(([id,entity])=>{
  if(entity.type!=='technical'||entity.visible===false||props.excluded?.includes(id)||
     (props.display==='result'&&entity.role==='aux')||(props.overlay&&entity.role==='data')) return []
  const drawing=resolveTechnical(entity,props.entities)
  if(!drawing) return []
  const {fold}=drawing
  if(fold&&props.selected===id&&props.fold!==undefined){
    drawing.spatial?.splice(1,1,[...fold.axis,rotateSpatial(fold.point,fold.axis,fold.angle*props.fold),fold.axis[0]])
    if(props.fold < 1) drawing.markers=[]
  }
  return [{ id,entity,drawing }]
}))
const { projections } = useTechnicalProjections(computed(() => ({
  ids: shapes.value.map(shape => shape.id), drawings: shapes.value.map(shape => shape.drawing), profile: !!props.profile,
  work: shapes.value.reduce((sum, { drawing }) => sum + (drawing.faces?.length ?? 0) + (drawing.spatial?.length ?? 0), 0),
})))
const items=computed(()=>shapes.value.map(({id,entity,drawing})=>{
  const views=projections.value.get(id) ?? { spatial: [], labels: [] }
  const paths=[...(drawing.paths??[]).map(points=>({points,hidden:false,edge:undefined})),...views.spatial].filter(line=>props.hidden!==false||!line.hidden)
  const progress=props.animated?.includes(id)?props.progress??1:1
  const faces=projectViews(!!props.profile).flatMap(view=>(drawing.faces??[]).map((face,i)=>({
    key:`${i+1}`,view,points:face.map(p=>projectTechnical(p,view).join(',')).join(' '),
  })))
  return {id,entity,paths,faces,auxiliary:drawing.auxiliary??[],foldLines:drawing.foldLines??[],
    labels:[...(drawing.labels??[]),...views.labels],paint:strokePaint(entity.style),progress}
}).sort((a,b)=>(a.entity.order??0)-(b.entity.order??0)))
</script>

<template>
  <g class="technical-geometry">
    <g v-for="item in items" :key="item.id" :class="{ 'technical-selected': selected===item.id }"
      :data-path-id="item.id" :data-projection-id="item.id">
      <path v-if="item.auxiliary.length" :d="item.auxiliary.map(linePath).join(' ')" class="technical-auxiliary"
        fill="none" vector-effect="non-scaling-stroke" :style="{opacity:item.progress*.7}" pointer-events="none" />
      <path v-if="item.foldLines.length" :d="item.foldLines.map(linePath).join(' ')" class="technical-auxiliary"
        fill="none" vector-effect="non-scaling-stroke" stroke-dasharray="4 3" :style="{opacity:item.progress}" pointer-events="none" />
      <polygon v-for="face in item.faces" :key="`${face.view}-${face.key}`" :points="face.points" :data-technical-face="face.key"
        :pointer-events="interactive ? 'fill' : 'none'" class="technical-face"
        :class="{'part-selected':part?.id===item.id && part.kind==='face' && part.key===face.key}" />
      <path v-for="(trace,i) in item.paths" :key="i" :d="linePath(trace.points)" fill="none" vector-effect="non-scaling-stroke"
        :data-technical-edge="trace.edge"
        :style="{ ...item.paint, fill:'none', opacity:(item.paint?.opacity??1)*(trace.hidden ? .63*item.progress : 1),
          strokeDasharray:trace.hidden?'4 3':item.progress<1?'1 1':item.paint?.strokeDasharray,
          strokeDashoffset:!trace.hidden&&item.progress<1?1-item.progress:undefined }"
        :pathLength="item.progress < 1 && !trace.hidden ? 1 : undefined"
        :class="{ 'technical-hidden': trace.hidden, 'part-selected':part?.id===item.id && part.kind==='edge' && part.key===trace.edge }" :pointer-events="interactive?'stroke':'none'" />
      <text v-for="(label,i) in item.labels" :key="i" :x="label.at[0]+3*scale" :y="-label.at[1]-3*scale" :opacity="item.progress"
        :font-size="11*scale" transform="scale(1 -1)" pointer-events="none">{{ label.text }}</text>
    </g>
  </g>
</template>

<style scoped>
.technical-geometry path { stroke: var(--line-tone-result, #176a57); stroke-width: 1.65; }
.technical-geometry .technical-hidden { opacity: .63; }
.technical-geometry .technical-selected path { stroke: var(--accent, #18705f); stroke-width: 2.5; }
.technical-geometry path.technical-auxiliary { stroke-width: .8; }
.technical-face { fill: transparent; }
.technical-face.part-selected { fill: color-mix(in srgb,var(--accent,#18705f) 24%,transparent); }
.technical-geometry path.part-selected { stroke-width: 4; stroke: var(--accent,#18705f); }
.technical-geometry text { fill: var(--text, #314742); stroke: var(--canvas, white); stroke-width: 2px; vector-effect: non-scaling-stroke; paint-order: stroke; }
</style>
