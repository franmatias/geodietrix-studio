<script setup lang="ts">
defineProps<{ icon:'move'|'erase'|'apply'|'mark'|'reset'; label:string; submit?:boolean; disabled?:boolean }>()
const paths={
  move:'M9 2v14M2 9h14M6 5l3-3 3 3M5 6 2 9l3 3m8-6 3 3-3 3m-7 1 3 3 3-3',
  erase:'M3 5h12m-10 0 1 10h6l1-10M7 5V3h4v2M8 7v5m2-5v5',
  apply:'m3 9 4 4 8-8',
  mark:'M9 3v12M3 9h12',
  reset:'M3 8a6 6 0 1 1 1.1 5M3 3v5h5',
}
</script>
<template>
  <button class="studio-button modifier-action" :type="submit?'submit':'button'" :disabled="disabled" :title="label" :aria-label="label">
    <svg viewBox="0 0 18 18" aria-hidden="true"><path :d="paths[icon]" /></svg>
  </button>
</template>
