<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { directionIsLine, isDirectionMode, labelModeFor, type LabelMode } from '../domain/annotations'
import { ConicSchema } from '../domain/conic'
import { polygonSideLimit } from '../domain/polygon'
import { getCircleRadius, type Entity } from '../domain/project'
import { useEditorStore } from '../stores/editor'
import SegmentProperties from './SegmentProperties.vue'
import LabelModeSelector from './LabelModeSelector.vue'
import ModifierAction from './ModifierAction.vue'

const editor=useEditorStore()
const emit=defineEmits<{ erase:[id:string]; move:[] }>()
const selected=computed(()=>editor.selectedId ? editor.project.scene.entities[editor.selectedId] : undefined)
const operation=computed(()=>editor.project.operations.find(op=>op.outputs.some(out=>out.id===editor.selectedId)))
const directed=computed(()=>operation.value && isDirectionMode(operation.value.type) ? operation.value : undefined)
const writable=computed(()=>!!editor.selectedId&&editor.canDeleteEntity(editor.selectedId))
const points=computed(()=>editor.points.filter(([,p])=>p.available!==false))
const lines=computed(()=>[...editor.lines,...editor.segments,...editor.rays].filter(([id])=>id!==editor.selectedId))
const draft=ref({label:'',x:0,y:0,z:0,center:'',from:'',to:'',radius:0,degrees:0,ccw:true,direction:'after' as 'after'|'before'|'both',
  a:20,b:12,p:10,extent:2,angle:0,kind:'ellipse',line:'',anchor:'',length:1,sides:5})
const message=ref('')
watch([selected,directed],([entity,op])=>{
  if(!entity)return
  const d=draft.value
  d.label=typeof entity.label==='string'?entity.label:''
  if(entity.type==='point'||entity.type==='label') { [d.x,d.y]=entity.at; if(entity.type==='label')d.label=entity.text }
  if(entity.type==='d-point') [d.x,d.y,d.z]=entity.coords
  if(entity.type==='circle'){ d.center=entity.center;d.radius=getCircleRadius(editor.project,entity)??0 }
  if(entity.type==='arc'){
    Object.assign(d,{center:entity.center,from:entity.from,to:entity.to,ccw:entity.ccw,
      radius:entity.arc?.radius??0,degrees:entity.arc?.degrees??0,direction:entity.arc?.direction??'after'})
  }
  if(entity.type==='conic'){
    const c=entity.curve
    ;[d.x,d.y]=c.origin
    Object.assign(d,{kind:c.kind,angle:(c.angle??0)*180/Math.PI,a:'a' in c?c.a:20,b:'b' in c?c.b:12,
      p:'p' in c?c.p:10,extent:'extent' in c?c.extent:2})
  }
  if(entity.type==='segment'||entity.type==='line'||entity.type==='ray'){d.from=entity.from;d.to=entity.to}
  if(entity.type==='polygon'&&entity.polygon.kind==='regular')d.sides=entity.polygon.sides
  if(op){
    const [from,to,anchor]=op.inputs
    d.line=lines.value.find(([,line])=>line.from===from&&line.to===to)?.[0]??''
    d.anchor=anchor
    d.length=Number(op.params?.length??1)
  }
},{immediate:true})
watch(()=>editor.selectedId,()=>{message.value=''})
const canEdit=computed(()=>selected.value && (['point','d-point','label','circle','arc','conic','segment','line','ray'].includes(selected.value.type)||
  (selected.value.type==='polygon'&&selected.value.polygon.kind==='regular')))
const isLinear=computed(()=>selected.value?.type==='segment'||selected.value?.type==='line'||selected.value?.type==='ray')
const linearLabels=computed<LabelMode>({
  get:()=>{
    const entity=selected.value
    if (entity?.marks?.labelMode) return entity.marks.labelMode
    if (entity?.marks?.from==='letter'||entity?.marks?.to==='letter') return 'upper'
    if (entity?.type!=='line' && entity?.type!=='ray') return 'none'
    const name=points.value.find(([id,point])=>(id===entity.from||id===entity.to)&&point.visible!==false&&point.label)?.[1].label
    return labelModeFor(name)
  },
  set:labelMode=>{
    if(!editor.selectedId||!writable.value||!isLinear.value)return
    const {from,to}=selected.value?.marks??{}
    editor.updatePresentation(editor.selectedId,{marks:{from:from==='letter'?undefined:from,to:to==='letter'?undefined:to,labelMode}})
  },
})
const labelReferences=computed(()=>{
  const entity=selected.value, id=editor.selectedId
  if (!entity || !id || !writable.value) return []
  const refs:[string,string][]=[]
  if (entity.type==='point'||entity.type==='d-point'||entity.type==='d-plane') refs.push([id,''])
  if (entity.type==='circle'||entity.type==='arc') refs.push([entity.center,'Centro'])
  if (entity.type==='circle'&&typeof entity.radius!=='number') refs.push([entity.radius.through,'Punto de radio'])
  if (entity.type==='arc') refs.push([entity.from,'Inicio'],[entity.to,'Fin'])
  return refs.flatMap(([key,caption],index)=>{
    const point=editor.project.scene.entities[key]
    if (!point || (point.type!=='point'&&point.type!=='d-point'&&point.type!=='d-plane')) return []
    return editor.canDeleteEntity(key)&&point.visible!==false&&refs.findIndex(([ref])=>key===ref)===index
      ? [{id:key, caption, mode:labelModeFor(point.type==='d-plane' ? point.label??'α' : point.label)}] : []
  })
})
function save(){
  const id=editor.selectedId, source=selected.value, d=draft.value
  if(!id||!source)return
  let entity:Entity=source
  let ref: {from:string;to:string;anchor:string;length:number}|undefined
  switch(source.type){
    case 'point': entity={...source,label:d.label.trim(),at:[d.x,d.y]};break
    case 'd-point': entity={...source,label:d.label.trim(),coords:[d.x,d.y,d.z]};break
    case 'label': entity={...source,text:d.label.trim(),at:[d.x,d.y]};break
    case 'circle': entity={...source,center:d.center,radius:d.radius};break
    case 'polygon': if(source.polygon.kind==='regular')entity={...source,polygon:{...source.polygon,sides:d.sides}};break
    case 'arc': entity={...source,center:d.center,from:d.from,to:d.degrees?d.from:d.to,ccw:d.ccw,
      arc:{radius:d.radius||undefined,degrees:d.degrees||undefined,direction:d.direction}};break
    case 'conic': {
      const curve=ConicSchema.safeParse({kind:d.kind,origin:[d.x,d.y],angle:d.angle*Math.PI/180,a:d.a,b:d.b,p:d.p,extent:d.extent})
      if(!curve.success){message.value='Revisa las dimensiones de la cónica.';return}
      entity={...source,curve:curve.data};break
    }
    case 'segment': case 'line': case 'ray': {
      const op=directed.value
      if(op){
        const line=lines.value.find(([key])=>key===d.line)?.[1]
        ref={from:line?.from??op.inputs[0],to:line?.to??op.inputs[1],anchor:d.anchor,
          length:isDirectionMode(op.type)&&directionIsLine(op.type)?1:d.length}
      }else entity={...source,from:d.from,to:d.to}
    }
  }
  message.value=editor.editGeometry(id,entity,ref)?'Cambios aplicados.':'Revisa las medidas y las referencias. La construcción debe conservar una solución y evitar ciclos.'
}
</script>
<template>
  <section v-if="selected" class="object-modifiers" aria-label="Propiedades de la selección">
    <LabelModeSelector v-if="isLinear&&writable" v-model="linearLabels" />
    <LabelModeSelector v-for="reference in labelReferences" :key="reference.id" :model-value="reference.mode"
      :caption="reference.caption" :label="reference.caption ? `Tipo de etiquetado · ${reference.caption}` : undefined"
      @update:model-value="editor.setReferenceLabels([reference.id], $event)" />
    <SegmentProperties v-if="selected.type==='segment'&&editor.selectedId" :marks="selected.marks" :locked="!writable"
      @apply="(end,mark)=>editor.setSegmentMarks(editor.selectedId!,end,mark)" />
    <form v-if="canEdit" @submit.prevent="save">
      <fieldset class="coordinate-form" :disabled="!writable">
        <legend class="sr-only">Propiedades de la selección</legend>
        <label v-if="['point','d-point','label'].includes(selected.type)">Etiqueta
          <input v-model="draft.label" maxlength="120" :required="selected.type==='label'" />
        </label>
        <label v-if="selected.type==='conic'">Tipo <select v-model="draft.kind"><option value="ellipse">Elipse</option><option value="parabola">Parábola</option><option value="hyperbola">Hipérbola</option></select></label>
        <template v-if="['point','d-point','label','conic'].includes(selected.type) && (selected.type!=='point'||(editor.selectedId&&editor.canMoveFreePoint(editor.selectedId)))">
          <label>X <input v-model.number="draft.x" type="number" step="any" required /></label>
          <label>Y <input v-model.number="draft.y" type="number" step="any" required /></label>
          <label v-if="selected.type==='d-point'">Z <input v-model.number="draft.z" type="number" step="any" required /></label>
        </template>
        <template v-if="selected.type==='arc'||selected.type==='circle'">
          <label>Centro <select v-model="draft.center" required><option v-for="[id,p] in points" :key="id" :value="id">{{ p.label||p.at.join(', ') }}</option></select></label>
          <label>Radio (mm) <input v-model.number="draft.radius" type="number" step="any" :min="selected.type==='circle'?0.001:0" required /></label>
        </template>
        <template v-if="selected.type==='arc'">
          <label>Amplitud (°) <input v-model.number="draft.degrees" type="number" min="0" max="359.999" step="any" required /></label>
          <label>Sentido <select v-model="draft.ccw"><option :value="true">Antihorario</option><option :value="false">Horario</option></select></label>
          <label v-if="draft.degrees">Desde la referencia <select v-model="draft.direction"><option value="before">Antes</option><option value="after">Después</option><option value="both">Ambos lados</option></select></label>
        </template>
        <template v-if="directed">
          <label>Recta de referencia <select v-model="draft.line"><option value="">Conservar referencia actual</option><option v-for="[id,p] in lines" :key="id" :value="id">{{ p.label||points.find(([key])=>key===p.from)?.[1].label+' – '+points.find(([key])=>key===p.to)?.[1].label }}</option></select></label>
          <label>Punto de referencia <select v-model="draft.anchor" required><option v-for="[id,p] in points" :key="id" :value="id">{{ p.label||p.at.join(', ') }}</option></select></label>
          <label v-if="selected.type==='segment'">Longitud con signo (mm) <input v-model.number="draft.length" type="number" step="any" required /></label>
        </template>
        <template v-else-if="['arc','segment','line','ray'].includes(selected.type)">
          <label>Punto inicial <select v-model="draft.from" required><option v-for="[id,p] in points" :key="id" :value="id">{{ p.label||p.at.join(', ') }}</option></select></label>
          <label v-if="selected.type!=='arc'||!draft.degrees">Punto final <select v-model="draft.to" required><option v-for="[id,p] in points" :key="id" :value="id">{{ p.label||p.at.join(', ') }}</option></select></label>
        </template>
        <template v-if="selected.type==='conic'">
          <label>Giro (°) <input v-model.number="draft.angle" type="number" step="any" required /></label>
          <template v-if="draft.kind==='parabola'"><label>Vértice–foco <input v-model.number="draft.p" type="number" min=".001" step="any" required /></label></template>
          <template v-else>
            <label>Semieje A <input v-model.number="draft.a" type="number" min=".001" step="any" required /></label>
            <label>Semieje B <input v-model.number="draft.b" type="number" min=".001" step="any" required /></label>
          </template>
          <label v-if="draft.kind!=='ellipse'">{{ draft.kind==='parabola' ? 'Semiancho' : 'Intervalo t' }} <input v-model.number="draft.extent" type="number" min=".001" :max="draft.kind==='hyperbola'?4:undefined" step="any" required /></label>
        </template>
        <label v-if="selected.type==='polygon'&&selected.polygon.kind==='regular'">Lados
          <input v-model.number="draft.sides" type="number" min="3" :max="polygonSideLimit" step="1" required />
        </label>
        <ModifierAction submit icon="apply" label="Aplicar propiedades" />
      </fieldset>
    </form>
    <div class="coordinate-form">
      <ModifierAction v-if="editor.tool!=='move'" icon="move" label="Mover selección" :disabled="!writable" @click="emit('move')" />
      <ModifierAction icon="erase" label="Borrar selección" :disabled="!writable" @click="editor.selectedId && emit('erase',editor.selectedId)" />
    </div>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>
