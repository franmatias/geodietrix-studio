<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { localizeText, normalizeExerciseSearch } from '../domain/exercise'
import { exerciseResultCount, searchTerms } from '../domain/exercise-search'
import { solidExercises } from '../content/solid-exercises'
import { usePlayerStore } from '../stores/player'

const route = useRoute()
const { locale, t } = useI18n()
const player = usePlayerStore()
const trigger = ref<HTMLButtonElement | null>(null)
const dialog = ref<HTMLDialogElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const resultsList = ref<HTMLUListElement | null>(null)
const query = ref('')
const terms = computed(() => searchTerms(query.value))
watch(query, value => { if (value.trim()) void player.loadSearchIndex().catch(() => undefined) })
const entries = computed(() => [
  ...player.catalog.map(({ id, meta }) => ({
    url: `/ejercicio/${id}`, title: localizeText(meta.title, locale.value),
    detail: id.startsWith('local-') ? 'Ejercicio local' : 'Banco de ejercicios',
    keywords: terms.value.length ? player.searchIndex.get(id) ?? '' : '',
  })),
  ...solidExercises.filter(({ id }) => !player.catalog.some(exercise => exercise.id === id)).map(({ id, title, section }) => ({
    url: `/piezas/${id}`, title, detail: section ? 'Piezas · Cortes' : 'Piezas · Construcción',
    keywords: normalizeExerciseSearch(`${title} piezas isométrica ${section ? 'corte sección' : 'construcción'}`),
  })),
])
const results = computed(() => {
  const words = terms.value
  if (!words.length) return entries.value.slice(0, 8)
  return entries.value.filter(entry => words.every(word => entry.keywords.includes(word)))
})

function openSearch() {
  if (!dialog.value) return
  if (!dialog.value.open) {
    query.value = ''
    dialog.value.showModal()
  }
  input.value?.focus()
}
function closeSearch() {
  if (dialog.value?.open) dialog.value.close()
}
function focusFirstResult(activate = false) {
  const first = resultsList.value?.querySelector('a')
  if (activate) first?.click()
  else first?.focus()
}
function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || !(event.ctrlKey || event.metaKey) ||
    event.shiftKey || event.altKey || event.key.toLowerCase() !== 'k') return
  event.preventDefault()
  if (!event.repeat) openSearch()
}
watch(() => route.fullPath, closeSearch)
onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <button ref="trigger" class="studio-button exercise-search-trigger" type="button" :aria-label="t('ui.search')"
    aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" :title="`${t('ui.search')} (Ctrl+K)`" @click="openSearch">
    <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="4.5" /><path d="m12 12 4 4" /></svg>
    <span>{{ t('ui.search') }}</span><kbd aria-hidden="true">Ctrl+K</kbd>
  </button>
  <dialog ref="dialog" class="exercise-search-dialog" aria-labelledby="exercise-search-title"
    @close="trigger?.focus()" @keydown.esc.stop.prevent="closeSearch">
    <div class="exercise-search-heading">
      <h2 id="exercise-search-title">{{ t('ui.search') }}</h2>
      <button class="studio-button" type="button" :aria-label="t('ui.closeSearch')" :title="t('ui.closeSearch')" @click="closeSearch">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
      </button>
    </div>
    <input ref="input" v-model="query" type="search" :aria-label="t('ui.searchPlaceholder')" :placeholder="t('ui.searchPlaceholder')"
      @keydown.down.prevent="focusFirstResult()" @keydown.enter.prevent="focusFirstResult(true)" />
    <p class="search-result-count" role="status">{{ terms.length ? exerciseResultCount(results.length) : '' }}</p>
    <ul v-if="results.length" ref="resultsList" class="exercise-search-results" aria-label="Ejercicios encontrados">
      <li v-for="entry in results" :key="entry.url">
        <RouterLink :to="entry.url" @click="closeSearch">
          <strong>{{ entry.title }}</strong><small>{{ entry.detail }}</small>
        </RouterLink>
      </li>
    </ul>
  </dialog>
</template>
