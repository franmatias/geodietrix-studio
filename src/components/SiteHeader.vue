<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { usePlayerStore } from '../stores/player'
import { usePreference } from '../preferences'
import StudioSettings from './StudioSettings.vue'
import ExerciseSearch from './ExerciseSearch.vue'

type Theme = 'light' | 'dark' | 'system'
const themes = [
  { value: 'light', label: 'Claro', icon: '☀' },
  { value: 'dark', label: 'Oscuro', icon: '☾' },
  { value: 'system', label: 'Sistema', icon: '◩' },
] as const
const player = usePlayerStore()
const route = useRoute()
const { t } = useI18n()
const theme = usePreference<Theme>('theme', 'system', (value): value is Theme => themes.some((item) => item.value === value))
const media = window.matchMedia('(prefers-color-scheme: dark)')
const systemDark = ref(media.matches)
const activeTheme = computed(() => themes.find(({ value }) => value === theme.value)!)
const menu = ref<HTMLDetailsElement | null>(null)
const settingsMenu = ref<HTMLDetailsElement | null>(null)
watch(() => route.path, () => {
  menu.value?.removeAttribute('open')
  settingsMenu.value?.removeAttribute('open')
})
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
      <RouterLink to="/">{{ t('ui.home') }}</RouterLink>
      <RouterLink to="/ejercicios">{{ t('ui.exercises') }}</RouterLink>
      <RouterLink :to="player.exerciseId ? `/ejercicio/${player.exerciseId}` : '/ejercicios'">{{ t('ui.studio') }}</RouterLink>
      <RouterLink to="/editor">{{ t('ui.editor') }}</RouterLink>
      <RouterLink to="/piezas">{{ t('ui.parts') }}</RouterLink>
      <RouterLink to="/ayuda" :class="{ 'router-link-exact-active': route.name === 'help' || route.name === 'drafting-lab' }">{{ t('ui.help') }}</RouterLink>
      <RouterLink to="/glosario">{{ t('ui.glossary') }}</RouterLink>
    </nav>
    <div class="site-settings-controls">
    <ExerciseSearch />
    <details ref="menu" class="theme-menu" @keydown.esc="closeThemeMenu" @toggle="menu?.open && settingsMenu?.removeAttribute('open')">
      <summary :title="`Tema: ${activeTheme.label}`" :aria-label="`Tema de color: ${activeTheme.label}`">{{ activeTheme.icon }} <span>{{ activeTheme.label }}</span> <small>⌄</small></summary>
      <div class="theme-options" role="group" aria-label="Tema de color">
        <button v-for="item in themes" :key="item.value" type="button" :aria-pressed="theme === item.value"
          @click="theme = item.value; closeThemeMenu()"><span aria-hidden="true">{{ item.icon }}</span>{{ item.label }}</button>
      </div>
    </details>
    <details ref="settingsMenu" class="theme-menu settings-menu"
      @toggle="settingsMenu?.open && menu?.removeAttribute('open')"
      @keydown.esc.stop="settingsMenu?.removeAttribute('open'); settingsMenu?.querySelector('summary')?.focus()">
      <summary :aria-label="t('ui.settings')" :title="t('ui.settings')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3h4l.6 2.5 2 .9 2.2-1.3 2.8 2.8-1.3 2.2.9 2 2.5.6v3.8l-2.5.6-.9 2 1.3 2.2-2.8 2.8-2.2-1.3-2 .9L14 26h-4l-.6-2.5-2-.9-2.2 1.3-2.8-2.8 1.3-2.2-.9-2L.3 16v-3.8l2.5-.6.9-2-1.3-2.2 2.8-2.8 2.2 1.3 2-.9Z" transform="translate(2 0) scale(.83)" /><circle cx="12" cy="12" r="3" /></svg>
      </summary>
      <StudioSettings class="theme-options" />
    </details>
    </div>
  </header>
</template>
