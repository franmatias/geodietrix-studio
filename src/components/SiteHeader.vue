<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watchEffect } from 'vue'
import { usePlayerStore } from '../stores/player'
import { usePreference } from '../preferences'

type Theme = 'light' | 'dark' | 'system'
const themes = [
  { value: 'light', label: 'Claro', icon: '☀' },
  { value: 'dark', label: 'Oscuro', icon: '☾' },
  { value: 'system', label: 'Sistema', icon: '◩' },
] as const
const player = usePlayerStore()
const theme = usePreference<Theme>('theme', 'system', (value): value is Theme => themes.some((item) => item.value === value))
const media = window.matchMedia('(prefers-color-scheme: dark)')
const systemDark = ref(media.matches)
const activeTheme = computed(() => themes.find(({ value }) => value === theme.value)!)
const menu = ref<HTMLDetailsElement | null>(null)
function closeThemeMenu() {
  menu.value?.removeAttribute('open')
  menu.value?.querySelector('summary')?.focus()
}
function updateSystem(event: MediaQueryListEvent) { systemDark.value = event.matches }
onMounted(() => media.addEventListener?.('change', updateSystem))
onUnmounted(() => media.removeEventListener?.('change', updateSystem))
watchEffect(() => {
  document.documentElement.dataset.theme = theme.value === 'system' ? (systemDark.value ? 'dark' : 'light') : theme.value
})
</script>

<template>
  <header class="site-header">
    <RouterLink class="site-brand" to="/" aria-label="GeoDietrix Studio, inicio">
      <span class="site-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M5 25 16 6l11 19H5Zm11-19v19M10 17h12" /><circle cx="16" cy="17" r="2" /></svg></span>
      <span>GeoDietrix <b>Studio</b></span>
    </RouterLink>
    <nav aria-label="Navegación principal">
      <RouterLink to="/">Inicio</RouterLink>
      <RouterLink to="/ejercicios">Ejercicios</RouterLink>
      <RouterLink :to="player.exerciseId ? `/ejercicio/${player.exerciseId}` : '/ejercicios'">Estudio</RouterLink>
      <RouterLink to="/editor">Editor</RouterLink>
    </nav>
    <details ref="menu" class="theme-menu" @keydown.esc="closeThemeMenu">
      <summary :title="`Tema: ${activeTheme.label}`" :aria-label="`Tema de color: ${activeTheme.label}`">{{ activeTheme.icon }} <span>{{ activeTheme.label }}</span> <small>⌄</small></summary>
      <div class="theme-options" role="group" aria-label="Tema de color">
        <button v-for="item in themes" :key="item.value" type="button" :aria-pressed="theme === item.value"
          @click="theme = item.value; closeThemeMenu()"><span aria-hidden="true">{{ item.icon }}</span>{{ item.label }}</button>
      </div>
    </details>
  </header>
</template>
