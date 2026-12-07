<script setup lang="ts">
import { computed, ref } from 'vue'
import { solidSurface, type Cell } from '../domain/solid'
import SolidProjection from './SolidProjection.vue'

const props = defineProps<{ model: Cell[] }>()
const open = ref(false)
const surface = computed(() => solidSurface(props.model, null))
const cells = new Set<string>()
</script>

<template>
  <details class="panel isometric-exercise-preview" @toggle="open = ($event.currentTarget as HTMLDetailsElement).open">
    <summary>Vista 3D de la figura</summary>
    <template v-if="open">
      <p>Arrastra para girar, usa la rueda para acercar y activa Mano para desplazar la vista.</p>
      <SolidProjection view="iso" :surface="surface" :cells="cells" :hidden="false" :editable="false"
        :remove="false" :section="null" auto-fit />
    </template>
  </details>
</template>
