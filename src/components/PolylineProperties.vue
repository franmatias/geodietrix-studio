<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { offsetPolyline, removePolyVertex, roundPolyline, splitPolyEdge, type Polyline } from '../domain/polyline'
import type { Entity } from '../domain/project'
import { useEditorStore } from '../stores/editor'

const props=defineProps<{ id:string; entity:Extract<Entity,{type:'polyline'}> }>()
const active=defineModel<string>('grip',{required:true})
const editor=useEditorStore()
const part=ref(0), vertex=ref(0), size=ref(5), offset=ref(5), every=ref(false)
const opening=ref(0), ending=ref(0)
const message=ref('')
const poly=computed(()=>props.entity.polyline)
watch(active,key=>{
  const [kind,i]=key.split('-')
  if(kind==='edge')part.value=Number(i)
  if(kind==='vertex')vertex.value=Number(i)
})
watch(poly,p=>{
  part.value=Math.min(part.value,p.edges.length-1)
  vertex.value=Math.min(vertex.value,p.vertices.length-1)
},{immediate:true})
const edge=computed(()=>poly.value.edges[part.value])
watch(edge,e=>{opening.value=e?.startWidth??0;ending.value=e?.endWidth??0},{immediate:true})
function apply(shape:Polyline|null){
  message.value=shape&&editor.editGeometry(props.id,{...props.entity,polyline:shape})?'':'La operación requiere un trazado válido. Revisa los tramos o reduce la medida.'
}
function editEdge(change:Partial<Polyline['edges'][number]>){
  apply({...poly.value,edges:poly.value.edges.map((edge,i)=>i===part.value?{...edge,...change}:edge)})
}
function createOffset(){
  const shape=offsetPolyline(poly.value,offset.value)
  const id=shape&&editor.addPolyline(shape,props.entity)
  if(id)editor.setSelection(id)
  else message.value='El desfase no es válido con esa distancia.'
}
</script>

<template>
  <div class="coordinate-form" role="group" aria-label="Edición de polilínea">
    <label>Vértice <select v-model.number="vertex"><option v-for="(_,i) in poly.vertices" :key="i" :value="i">{{ i+1 }}</option></select></label>
    <button class="studio-button" type="button" :disabled="poly.vertices.length<=(poly.closed?3:2)" @click="apply(removePolyVertex(poly,vertex))">Eliminar vértice</button>
    <label>Tramo <select v-model.number="part"><option v-for="(_,i) in poly.edges" :key="i" :value="i">{{ i+1 }}</option></select></label>
    <button class="studio-button" type="button" @click="apply(splitPolyEdge(poly,part))">Añadir vértice</button>
    <button class="studio-button" type="button" @click="editEdge({bulge:edge.bulge?0:.25})">{{ edge.bulge ? 'Convertir en línea' : 'Convertir en arco' }}</button>
    <label>Grosor inicial (mm) <input v-model.number="opening" type="number" min="0" max="100" step="any" @change="editEdge({startWidth:opening})" /></label>
    <label>Grosor final (mm) <input v-model.number="ending" type="number" min="0" max="100" step="any" @change="editEdge({endWidth:ending})" /></label>
    <label>Medida de esquina (mm) <input v-model.number="size" type="number" min=".01" step="any" /></label>
    <label><input v-model="every" type="checkbox" /> Todos los vértices</label>
    <button class="studio-button" type="button" @click="apply(roundPolyline(poly,every?null:vertex,size,true))">Empalme</button>
    <button class="studio-button" type="button" @click="apply(roundPolyline(poly,every?null:vertex,size,false))">Chaflán</button>
    <label :title="poly.closed ? 'Positivo hacia fuera; negativo hacia dentro' : 'Positivo a la izquierda según el sentido del trazado'">Desfase (mm)
      <input v-model.number="offset" type="number" step="any" /></label>
    <button class="studio-button" type="button" @click="createOffset">Crear desfase</button>
    <button class="studio-button" type="button" @click="editor.explodePolyline(id) || (message='No se puede explotar porque otra construcción depende de esta polilínea.')">Explotar</button>
    <p v-if="message" role="status">{{ message }}</p>
  </div>
</template>
