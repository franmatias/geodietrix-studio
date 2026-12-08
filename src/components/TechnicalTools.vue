<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { platonicSolids, solidPerspectives, technicalChoices, technicalReferenceType, technicalTools, toolSpec, type TechnicalMode } from '../domain/technical-tools'
import { resolveTechnical } from '../domain/technical-scene'
import { supportsSolidUnfold } from '../domain/technical-solid'
import { useEditorStore } from '../stores/editor'
import PointConstraints from './PointConstraints.vue'
import LabelModeSelector from './LabelModeSelector.vue'
import type { LabelMode } from '../domain/annotations'

const props=defineProps<{ spatial:boolean }>()
const labelMode=defineModel<LabelMode>({required:true})
const open=ref(false)
const panel=ref<HTMLDetailsElement>()
const captureIndex=ref<number|null>(null)
const editor=useEditorStore()
const modes=computed(()=> (Object.keys(technicalTools) as TechnicalMode[]).filter(key=>!!toolSpec(key).spatial===props.spatial))
const families: { label:string; tools:TechnicalMode[] }[] = [
  { label:'Trazados y proporciones', tools:['bisector','angleBisector','divide','golden','regular','length','equal','angle','copyAngle','rectify','rectifyArc'] },
  { label:'Transformaciones', tools:['translate','rotate','reflect','central','scale','similarity','affinity'] },
  { label:'Tangencias y enlaces', tools:['tangent','commonTangents','fillet','lineCircleFillet','circleFillet'] },
  { label:'Curvas técnicas', tools:['oval','ellipseIsometric','ovoid','spiral','cycloid','involute'] },
  { label:'Acotación', tools:['dimLinear','dimAngle','dimRadius','dimDiameter'] },
  { label:'Puntos con restricciones', tools:['coincidentPoint','equalPoint','fixedAnglePoint','symmetricPoint','tangentPoint'] },
  { label:'Rectas, planos y operaciones', tools:['dLine','dParallel','dPerpendicular','dIntersection','dPlaneIntersection','dPointDistance','dLength','dFold','dRotate','dChange','dPolygon'] },
  { label:'Sólidos', tools:['dBox','dPrism','dPolyPrism','dPyramid','dCylinder','dCone','dSphere','dPlatonic','dConvexHull'] },
  { label:'Secciones y desarrollos', tools:['dSection','solidSection','dUnfold','solidUnfold'] },
  { label:'Perspectivas', tools:['iso','dimetric','trimetric','cabinet','military','perspective','solidPerspective'] },
]
const visibleFamilies=computed(()=>families.filter(group=>modes.value.includes(group.tools[0])))
const mode=ref<TechnicalMode>('bisector')
const spec=computed(()=>toolSpec(mode.value))
const values=ref<number[]>([])
const references=ref<string[]>([])
const referenceLabels=computed(()=>references.value.map((_,i)=>spec.value.refs[i]??`Vértice ${i+1}`))
const message=ref('')
const editing=ref<string|null>(null)
const selection=computed(()=>{
  const id=editor.selectedId
  const entity=id&&editor.project.scene.entities[id]
  return id&&entity&&entity.type==='technical'&&editor.canDeleteEntity(id)?{id,entity}:null
})
const points=computed(()=>Object.entries(editor.project.scene.entities).flatMap(([id,entity]):{id:string;label:string;coords:readonly number[]}[]=>{
  if(entity.type==='point'&&!props.spatial&&entity.available!==false) return [{id,label:entity.label||'Punto',coords:entity.at}]
  if(entity.type==='d-point'&&props.spatial) return [{id,label:entity.label||'Punto',coords:entity.coords}]
  return []
}))
const solids=computed(()=>Object.entries(editor.project.scene.entities).flatMap(([id,entity])=>{
  if(entity.type!=='technical'||toolSpec(entity.recipe.mode).solid||
    (mode.value==='solidUnfold'&&!supportsSolidUnfold(entity.recipe.mode))) return []
  const faces=resolveTechnical(entity,editor.project.scene.entities)?.faces
  return faces && faces.length>1 ? [{id,label:entity.label??'Sólido',coords:[]}] : []
}))
watch(modes,available=>{if(!available.includes(mode.value)) mode.value=available[0]}, {immediate:true})
watch(mode,()=>{
  captureIndex.value=null
  values.value=spec.value.numbers.map(([,value])=>value)
  references.value=spec.value.refs.map((_,i)=>points.value[i]?.id??'')
  if(spec.value.solid) references.value[0]=solids.value[0]?.id??''
  message.value=''
},{immediate:true,flush:'sync'})
watch(()=>editor.project.id,()=>{editing.value=null; captureIndex.value=null; references.value=spec.value.refs.map((_,i)=>points.value[i]?.id??'')})
const captureLabel = computed(() => captureIndex.value === null ? '' : referenceLabels.value[captureIndex.value] ?? '')
function openPanel() {
  if (panel.value) panel.value.open = true
  open.value = true
}
function captureFromViewer() {
  openPanel()
  captureIndex.value = captureIndex.value === null ? 0 : null
}
function acceptReference(id: string) {
  const index = captureIndex.value
  if (index === null || editor.project.scene.entities[id]?.type !== technicalReferenceType(mode.value, index)) return
  if (spec.value.solid && index === 0 && !solids.value.some(solid => solid.id === id)) return
  references.value[index] = id
  captureIndex.value = index + 1 < references.value.length ? index + 1 : null
}
function editFromViewer() {
  openPanel()
  load()
  panel.value?.scrollIntoView?.({ block: 'center' })
}
defineExpose({ captureFromViewer, acceptReference, editFromViewer, captureLabel, selection })
function load() {
  const item=selection.value
  if(!item) return
  editing.value=item.id
  mode.value=item.entity.recipe.mode
  values.value=[...item.entity.recipe.values]
  references.value=[...item.entity.refs]
}
function create() {
  if(editing.value){
    const updated=editor.updateTechnical(editing.value,{mode:mode.value,values:values.value},[...references.value])
    message.value=updated?'Construcción actualizada.':'Comprueba los parámetros y el orden de los puntos de partida.'
    if(updated) editing.value=null
    return
  }
  const id=editor.addTechnical({mode:mode.value,values:values.value},[...references.value],labelMode.value)
  message.value=id?'Construcción añadida. Puedes modificar sus puntos de partida.':'Revisa los puntos y los parámetros. La construcción no está definida con esos datos.'
  if(id){editor.setSelection(id);editor.setTool('select')}
}
function bindPoint() {
  const id=editor.selectedId
  if(!id) return
  const updated=editor.constrainPoint(id,{mode:mode.value,values:values.value},[...references.value])
  message.value=updated?'Restricción aplicada al punto seleccionado.':'La restricción no es válida con estos datos o formaría un ciclo.'
}
</script>

<template>
  <details ref="panel" class="technical-tools" @toggle="open = ($event.currentTarget as HTMLDetailsElement).open">
    <summary>{{ spatial ? 'Construcciones diédricas y perspectivas' : 'Construcciones y cotas' }}</summary>
    <form v-if="open" class="coordinate-form" @submit.prevent="create">
      <label>Operación <select v-model="mode">
        <optgroup v-for="group in visibleFamilies" :key="group.label" :label="group.label">
          <option v-for="key in group.tools" :key="key" :value="key">{{ technicalTools[key].label }}</option>
        </optgroup>
      </select></label>
      <LabelModeSelector v-if="spec.point && !editing" v-model="labelMode" />
      <button v-if="spatial && captureLabel" type="button" class="studio-button" @click="captureIndex=null">Cancelar selección de referencias</button>
      <label v-for="(reference,i) in referenceLabels" :key="`${mode}-ref-${i}`">{{ reference }}
        <select v-model="references[i]" required>
          <option value="" disabled>{{ spec.solid && i===0 ? 'Elige un sólido' : 'Elige un punto' }}</option>
          <option v-for="point in spec.solid && i===0 ? solids : points" :key="point.id" :value="point.id">
            {{ point.label }}{{ point.coords.length ? ` (${point.coords.map(n=>Number(n.toFixed(2))).join('; ')})` : '' }}
          </option>
        </select>
      </label>
      <button v-if="spec.polygon && references.length < 12" type="button" class="studio-button" @click="references.push('')">Añadir vértice</button>
      <button v-if="spec.polygon && references.length > spec.refs.length" type="button" class="studio-button" @click="references.pop()">Quitar último vértice</button>
      <label v-for="([name],i) in spec.numbers" :key="`${mode}-value-${i}`">{{ name }}
        <select v-if="(mode==='solidPerspective' || mode==='dPlatonic') && i===0" v-model="values[i]">
          <option v-for="(choice, index) in mode==='dPlatonic' ? platonicSolids : solidPerspectives" :key="choice" :value="index">{{ choice }}</option>
        </select>
        <select v-else-if="technicalChoices(mode,i)" v-model.number="values[i]">
          <option v-for="[choice, value] in technicalChoices(mode,i)" :key="value" :value="value">{{ choice }}</option>
        </select>
        <input v-else v-model.number="values[i]" type="number" step="any" min="-10000" max="10000" required>
      </label>
      <button type="submit" class="studio-button" :disabled="spec.solid ? !solids.length : !points.length">{{ editing ? 'Aplicar cambios' : 'Construir' }}</button>
      <button v-if="spec.point && editor.selectedId && editor.canMoveFreePoint(editor.selectedId)" type="button" class="studio-button" @click="bindPoint">Restringir punto seleccionado</button>
      <button v-if="selection && !editing" type="button" class="studio-button" @click="load">Editar selección</button>
      <button v-if="editing" type="button" class="studio-button" @click="editing = null">Cancelar edición</button>
    </form>
    <PointConstraints v-if="open && !spatial" />
    <p v-if="open && mode==='solidUnfold' && !solids.length">Construye primero un prisma, una pirámide, un cilindro, un cono o un poliedro regular.</p>
    <p v-if="!points.length">Coloca primero los puntos de partida en el lienzo.</p>
    <p v-if="message" role="status">{{ message }}</p>
  </details>
</template>

<style scoped>
.technical-tools { padding: .5rem .75rem; border-bottom: 1px solid var(--divider); }
.technical-tools summary { cursor: pointer; font-weight: 650; }
.technical-tools p { padding: 0 .4rem; margin-block: .4rem; }
.technical-tools select { max-width: min(100%, 19rem); }
</style>
