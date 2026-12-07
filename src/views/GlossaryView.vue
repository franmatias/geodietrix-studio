<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { glossary } from '../content/glossary'
const route = useRoute()
const terms = computed(() => route.params.term ? glossary.filter(term => term.id === route.params.term) : glossary)
</script>

<template>
  <main class="home-shell glossary-page">
    <h1>Glosario ilustrado</h1>
    <nav aria-label="Términos del glosario">
      <RouterLink to="/glosario">Ver todos</RouterLink>
      <RouterLink v-for="term in glossary" :key="term.id" :to="`/glosario/${term.id}`">{{ term.name }}</RouterLink>
    </nav>
    <p v-if="!terms.length">Ese término no está en el glosario.</p>
    <article v-for="term in terms" :key="term.id">
      <svg viewBox="0 0 120 72" aria-hidden="true">
        <path :d="term.base" fill="none" stroke="var(--text-soft)" />
        <path :d="term.highlight" fill="none" stroke="var(--accent)" stroke-width="2" />
      </svg>
      <div><h2>{{ term.name }}</h2><p>{{ term.definition }}</p></div>
    </article>
  </main>
</template>

<style scoped>
nav { display: flex; flex-wrap: wrap; gap: .75rem; }
article { display: grid; grid-template-columns: minmax(5rem, 11rem) 1fr; gap: 1.2rem; align-items: center; margin-block: 1.5rem; }
svg { width: 100%; background: var(--surface); border: 1px solid var(--divider); }
</style>
