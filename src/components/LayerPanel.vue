<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Entity, Presentation, Role } from '../domain/project'

const props = defineProps<{ entities: Record<string, Entity>; selectedId: string | null; open: boolean }>()
const emit = defineEmits<{ select: [id: string]; change: [id: string, changes: Presentation]; 'update:open': [value: boolean];
  duplicate: []; reorder: [front: boolean]; group: [ids: string[], name: string]; visibility: [name: string, visible: boolean] }>()
const checked = ref<string[]>([])
const name = ref('')
const members = computed(() => checked.value.filter(id => props.entities[id] && props.entities[id].role !== 'data' && !props.entities[id].locked))
const layers = computed(() => [...new Set(Object.values(props.entities).map(entity => entity.layer || 'General'))])
const roleNames: Record<Role, string> = { data: 'Datos', aux: 'Auxiliares', solution: 'Solución', result: 'Resultado' }
const entityNames: Record<Entity['type'], string> = {
  point: 'Punto', segment: 'Segmento', line: 'Recta', ray: 'Semirrecta', circle: 'Circunferencia', arc: 'Arco', 'd-point': 'Punto diédrico',
  'd-plane': 'Plano', conic: 'Cónica', spiral: 'Espiral', 'closed-curve': 'Curva cerrada', polygon:'Polígono plano', label: 'Etiqueta', technical:'Construcción',
}
const groups = computed(() => {
  const grouped = new Map<string, [string, Entity, string][]>()
  for (const [id, entity] of Object.entries(props.entities).sort((a,b)=>(b[1].order??0)-(a[1].order??0))) {
    const name = `${entity.layer || 'General'} · ${roleNames[entity.role]}`
    const entries = grouped.get(name) ?? []
    const from = typeof entity.from === 'string' ? props.entities[entity.from]?.label : undefined
    const to = typeof entity.to === 'string' ? props.entities[entity.to]?.label : undefined
    const label = entity.type === 'label' ? entity.text : entity.label || (from && to ? `${from}-${to}` : '')
    entries.push([id, entity, `${entityNames[entity.type]}${label ? ` ${label}` : ` ${entries.length + 1}`}`])
    grouped.set(name, entries)
  }
  return [...grouped]
})
const selected = computed(() => props.selectedId ? props.entities[props.selectedId] : undefined)
</script>

<template>
  <details class="layer-panel" :open="open" @toggle="emit('update:open', ($event.currentTarget as HTMLDetailsElement).open)">
    <summary>Capas y elementos</summary>
    <p v-if="!groups.length">Aún no hay elementos.</p>
    <div v-if="selected && selected.role !== 'data' && !selected.locked" class="coordinate-form">
      <button type="button" class="studio-button" @click="emit('duplicate')">Duplicar</button>
      <button type="button" class="studio-button" @click="emit('reorder',true)">Al frente</button>
      <button type="button" class="studio-button" @click="emit('reorder',false)">Al fondo</button>
    </div>
    <form v-if="members.length" class="coordinate-form" @submit.prevent="emit('group',members,name); checked=[]">
      <label>Capa del grupo <input v-model.trim="name" maxlength="60" placeholder="General" /></label>
      <button type="submit" class="studio-button">Agrupar {{ members.length }}</button>
    </form>
    <div v-for="layer in layers" :key="layer" class="coordinate-form">
      <button type="button" class="studio-button" @click="emit('visibility',layer,false)">Ocultar capa {{ layer }}</button>
      <button type="button" class="studio-button" @click="emit('visibility',layer,true)">Mostrar capa {{ layer }}</button>
    </div>
    <label v-if="selected && selectedId && selected.role !== 'data' && !selected.locked">
      Capa del elemento seleccionado
      <input :value="selected.layer ?? ''" maxlength="60" placeholder="General"
        @change="emit('change', selectedId, { layer: ($event.target as HTMLInputElement).value.trim() || undefined })" />
    </label>
    <section v-for="[name, entries] in groups" :key="name" class="layer-group">
      <h3>{{ name }}</h3>
      <ul>
        <li v-for="[id, entity, label] in entries" :key="id">
          <input v-if="entity.role !== 'data' && !entity.locked" v-model="checked" :value="id" type="checkbox" :aria-label="`Agrupar ${label}`" />
          <button type="button" class="studio-button" :aria-pressed="selectedId === id" @click="emit('select', id)">{{ label }}</button>
          <button type="button" class="studio-button" :aria-label="`Visibilidad de ${label}`" :aria-pressed="entity.visible !== false"
            @click="emit('change', id, { visible: entity.visible === false })">{{ entity.visible === false ? 'Oculto' : 'Visible' }}</button>
          <button v-if="entity.role !== 'data'" type="button" class="studio-button" :aria-label="`Bloqueo de ${label}`" :aria-pressed="!!entity.locked"
            @click="emit('change', id, { locked: !entity.locked })">{{ entity.locked ? 'Bloqueado' : 'Bloquear' }}</button>
          <span v-else class="layer-fixed">Dato fijo</span>
        </li>
      </ul>
    </section>
  </details>
</template>
