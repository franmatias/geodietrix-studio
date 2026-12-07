<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { locusOptions, PointRecipeSchema, type LocusKind } from '../domain/point-constraints'
import { useEditorStore } from '../stores/editor'

const editor = useEditorStore()
const conditionKinds = Object.keys(locusOptions) as LocusKind[]
const newCondition = (kind: LocusKind) => ({ kind, refs: locusOptions[kind].refs.map(() => '') })
const conditions = ref([newCondition('line'),newCondition('circle')])
const branch = ref<0|1>(0)
const message = ref('')
const operation = computed(() => {
  const id = editor.selectedId
  if (!id || !editor.canDeleteEntity(id)) return undefined
  return editor.project.operations.find(op =>
    (op.type === 'create-point' || op.type === 'technical-point') &&
    op.outputs.length === 1 && op.outputs[0].id === id)
})
const points = computed(() => Object.entries(editor.project.scene.entities).flatMap(([id,point]) =>
  point.type === 'point' && point.available !== false && id !== editor.selectedId ? [{id,label:point.label||id}] : []))
watch(()=>editor.selectedId,()=>{ message.value='' })
watch(operation, op => {
  const parsed = PointRecipeSchema.safeParse(op?.params)
  branch.value = 0
  if (!parsed.success || parsed.data.mode !== 'combined' || !op) {
    conditions.value = [newCondition('line'),newCondition('circle')]
    return
  }
  branch.value = parsed.data.branch
  let start = 0
  conditions.value = parsed.data.conditions.map(kind => {
    const end = start+locusOptions[kind].refs.length
    const refs = op.inputs.slice(start,end)
    start = end
    return { kind,refs }
  })
},{ immediate:true })

function changeKind(index: number, event: Event) {
  conditions.value[index] = newCondition((event.target as HTMLSelectElement).value as LocusKind)
}
function apply() {
  const id = editor.selectedId
  if (!id) return
  const updated = editor.constrainPoint(id,{
    mode:'combined', conditions:conditions.value.map(condition=>condition.kind), branch:branch.value,
  },conditions.value.flatMap(condition=>condition.refs))
  message.value = updated ? 'Condiciones aplicadas al punto.' : 'Las condiciones requieren una solución común aislada y referencias sin ciclos.'
}
</script>

<template>
  <details v-if="operation" class="point-constraints">
    <summary>Combinar restricciones del punto seleccionado</summary>
    <form class="coordinate-form" @submit.prevent="apply">
      <fieldset v-for="(condition,index) in conditions" :key="index">
        <legend>Condición {{ index+1 }}</legend>
        <label>Tipo
          <select :value="condition.kind" @change="changeKind(index,$event)">
            <option v-for="kind in conditionKinds" :key="kind" :value="kind">{{ locusOptions[kind].label }}</option>
          </select>
        </label>
        <label v-for="(label,i) in locusOptions[condition.kind].refs" :key="i">{{ label }}
          <select v-model="condition.refs[i]" required>
            <option value="" disabled>Elige un punto</option>
            <option v-for="point in points" :key="point.id" :value="point.id">{{ point.label }}</option>
          </select>
        </label>
      </fieldset>
      <label>Solución si hay dos
        <select v-model="branch"><option :value="0">Primera</option><option :value="1">Segunda</option></select>
      </label>
      <button type="button" class="studio-button" :disabled="conditions.length === 4" @click="conditions.push(newCondition('line'))">Añadir condición</button>
      <button type="button" class="studio-button" :disabled="conditions.length === 2" @click="conditions.pop()">Quitar última</button>
      <button type="submit" class="studio-button">Aplicar restricciones</button>
    </form>
    <p v-if="message" role="status">{{ message }}</p>
  </details>
</template>

<style scoped>
.point-constraints { margin: .5rem .4rem; }
fieldset { display: flex; flex-wrap: wrap; gap: .45rem; border: 1px solid var(--divider); border-radius: .4rem; min-width: 0; }
.coordinate-form { align-items: flex-end; }
</style>
