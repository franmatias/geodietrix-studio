<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const props = defineProps<{ surface: HTMLElement | null; label: string }>()
const active = ref(false)
let fallbackElement: HTMLElement | null = null
let nativeElement: HTMLElement | null = null

function sync() {
  if (document.fullscreenElement) nativeElement = document.fullscreenElement === props.surface ? props.surface : null
  else nativeElement = null
  active.value = !!(fallbackElement || nativeElement)
}
function closeFallback() {
  fallbackElement?.classList.remove('canvas-fullscreen-fallback')
  fallbackElement = null
  sync()
}
function openFallback(surface: HTMLElement) {
  fallbackElement = surface
  surface.classList.add('canvas-fullscreen-fallback')
  sync()
}
async function toggle() {
  const surface = props.surface
  if (!surface) return
  if (fallbackElement) { closeFallback(); return }
  if (document.fullscreenElement === surface) {
    try { await document.exitFullscreen() } catch { sync() }
    return
  }
  if (!surface.requestFullscreen) { openFallback(surface); return }
  try { await surface.requestFullscreen(); sync() } catch {
    if (surface.isConnected) openFallback(surface)
  }
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && fallbackElement) closeFallback()
}
onMounted(() => {
  document.addEventListener('fullscreenchange', sync)
  document.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  document.removeEventListener('fullscreenchange', sync)
  document.removeEventListener('keydown', onKeydown)
  closeFallback()
})
</script>

<template>
  <button type="button" :aria-label="active ? 'Salir de pantalla completa' : label" :title="active ? 'Salir de pantalla completa' : 'Pantalla completa'"
    :aria-pressed="active" @click="toggle">
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path v-if="active" d="M4 7h3V4m7 3h-3V4M4 11h3v3m7-3h-3v3" />
      <path v-else d="M3 7V3h4m4 0h4v4M3 11v4h4m8-4v4h-4" />
    </svg>
  </button>
</template>
