<script setup lang="ts">
import { computed, ref } from 'vue'
import { useEditorStore } from '../stores/editor'
import { applyMacro, captureMacro, macroInputs, readMacros, saveMacros } from '../domain/construction-macros'

const editor = useEditorStore()
const items = ref(readMacros(localStorage))
const title = ref('')
const id = ref('')
const x = ref(12)
const y = ref(-12)
const message = ref('')
const selected = computed(() => items.value.find(item => item.id === id.value))
const bindings=ref<Record<string,string>>({})
const inputs=computed(()=>selected.value?macroInputs(selected.value):[])
function save() {
  try {
    const macro = captureMacro(editor.project, title.value)
    const next = [...items.value, macro]
    saveMacros(localStorage, next)
    items.value = next
    id.value = macro.id
    bindings.value = {}
    title.value = ''
    message.value = 'Macro guardada.'
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'No se ha podido guardar la macro.'
  }
}
function replay() {
  if (!selected.value) return
  try {
    const validated = JSON.parse(JSON.stringify(selected.value)) as NonNullable<typeof selected.value>
    editor.commit(applyMacro(editor.project, validated, [x.value, y.value],bindings.value))
    message.value = 'Macro insertada.'
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'No se ha podido insertar la macro.'
  }
}
</script>

<template>
  <details class="construction-macros">
    <summary>Macros de dibujo</summary>
    <form class="coordinate-form" @submit.prevent="save">
      <label>Nombre <input v-model.trim="title" maxlength="80" required /></label>
      <button type="submit" class="studio-button" :disabled="!title || !editor.project.operations.length || items.length >= 30">Guardar secuencia actual</button>
    </form>
    <form v-if="items.length" class="coordinate-form" @submit.prevent="replay">
      <label>Macro <select v-model="id" required @change="bindings={}"><option disabled value="">Selecciona una</option><option v-for="item in items" :key="item.id" :value="item.id">{{ item.meta.title.es }}</option></select></label>
      <label>Desplazamiento X <input v-model.number="x" type="number" step="any" required /></label>
      <label>Desplazamiento Y <input v-model.number="y" type="number" step="any" required /></label>
      <label v-for="point in inputs" :key="point.id">Entrada {{ point.label }}
        <select v-model="bindings[point.id]">
          <option :value="undefined">Crear punto de la macro</option>
          <option v-for="[key,entity] in Object.entries(editor.project.scene.entities).filter(([,e])=>e.type===point.type)" :key="key" :value="key">{{ entity.label || 'Punto' }}</option>
        </select>
      </label>
      <button type="submit" class="studio-button" :disabled="!selected">Insertar macro</button>
    </form>
    <p v-if="message" role="status">{{ message }}</p>
  </details>
</template>

<style scoped>
.construction-macros { padding: .5rem .85rem; }
.construction-macros summary { cursor: pointer; }
</style>
