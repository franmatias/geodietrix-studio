<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { glossary } from '../content/glossary'
import GlossaryExample from '../components/GlossaryExample.vue'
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
      <div><h2>{{ term.name }}</h2><p><strong>{{ term.definition }}</strong></p><p>{{ term.explanation }}</p></div>
      <GlossaryExample :term="term" />
    </article>
  </main>
</template>

<style scoped>
nav { display: flex; flex-wrap: wrap; gap: .75rem; }
article { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: 1.25rem 2rem; align-items: start; padding: 1.5rem 0; border-top: 1px solid var(--divider); }
h2 { margin-top: 0; }
nav { margin-block: 1rem 1.5rem; }
</style>
