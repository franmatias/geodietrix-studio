<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { glossary, glossaryWords } from '../content/glossary'
import { usePlayerStore } from '../stores/player'
import { localizeText } from '../domain/exercise'
import GlossaryExample from '../components/GlossaryExample.vue'
import GlossaryConstruction from '../components/GlossaryConstruction.vue'
import MediatrizConstruction from '../components/MediatrizConstruction.vue'

const route = useRoute()
const player = usePlayerStore()
const query = ref('')
const group = ref('')
const groups = [...new Set(glossary.map(term=>term.group))]
const terms = computed(() => {
  const tokens=glossaryWords(query.value).split(' ').filter(Boolean)
  return glossary.filter(term=> (!group.value||term.group===group.value) &&
    tokens.every(token=>glossaryWords([term.name,term.definition,term.group].join(' ')).includes(token)))
})
const term = computed(() => glossary.find(term=>term.id===(route.params.term||'mediatriz')))
const related = computed(()=>player.catalog.find(item=>item.id===term.value?.exercise))
</script>

<template>
  <main class="home-shell glossary-page">
    <h1>Glosario ilustrado</h1>
    <div class="glossary-layout">
      <aside class="glossary-index">
        <label>Buscar término <input v-model="query" type="search" placeholder="Ej. mediatriz" /></label>
        <label>Tema
          <select v-model="group"><option value="">Todos los temas</option>
            <option v-for="name in groups" :key="name">{{ name }}</option>
          </select>
        </label>
        <p role="status">{{ terms.length }} {{ terms.length===1?'término':'términos' }}</p>
        <nav aria-label="Términos del glosario">
          <RouterLink v-for="item in terms" :key="item.id" :to="`/glosario/${item.id}`"
            :aria-current="term?.id===item.id?'page':undefined">{{ item.name }}</RouterLink>
        </nav>
      </aside>

      <article v-if="term" :key="term.id">
        <header><span>{{ term.group }}</span><h2>{{ term.name }}</h2></header>
        <p><strong>{{ term.definition }}</strong></p>
        <p v-if="term.demo">{{ term.explanation }}</p>
        <h3>Cómo se construye o se calcula</h3>
        <p>{{ term.method ?? term.explanation }}</p>
        <MediatrizConstruction v-if="term.id==='mediatriz'" />
        <details v-if="term.id==='mediatriz'">
          <summary>Comprueba la igualdad de distancias</summary>
          <GlossaryExample v-if="term.demo" :term="term.demo" />
        </details>
        <GlossaryExample v-else-if="term.demo" :term="term.demo" />
        <GlossaryConstruction v-else :exercise-id="term.exercise" />
        <div class="glossary-practice">
          <RouterLink class="site-button primary" :to="term.practiceRoute ?? `/ejercicio/${term.exercise}`">
            {{ term.practiceRoute ? 'Practicar el corte horizontal en Piezas' : related ? `Practicar · ${localizeText(related.meta.title,'es')}` : 'Abrir ejercicio relacionado' }}
          </RouterLink>
        </div>
      </article>
      <p v-else>Ese término no está en el glosario. Puedes buscar otro en el índice.</p>
    </div>
  </main>
</template>

<style scoped>
.glossary-layout { display:grid; grid-template-columns: minmax(13rem, 19rem) minmax(0, 1fr); align-items:start; gap:clamp(1rem, 4vw, 3rem); }
.glossary-index { position:sticky; top:.75rem; min-width:0; display:grid; gap:.6rem; }
.glossary-index label { display:grid; gap:.2rem; }
.glossary-index input,.glossary-index select { width:100%; min-width:0; max-width:100%; padding:.45rem; }
.glossary-index p, article h2, article h3, article p { margin:0; }
nav { display:grid; gap:.15rem; overflow:auto; max-height:min(65vh, 38rem); }
nav a { display:block; padding:.3rem .5rem; border-radius:.4rem; }
nav [aria-current='page'] { font-weight:700; color:var(--accent); background:var(--surface-alt); }
article { display:grid; grid-template-columns:minmax(0,1fr); gap:.9rem; max-width:52rem; min-width:0; overflow-wrap:anywhere; }
.glossary-page :deep(input[type="range"]) { margin-inline:0; }
article header span { color:var(--text-soft); }
summary { cursor:pointer; }
details :deep(.glossary-example) { margin-top:.75rem; }
.glossary-practice a { max-width:100%; white-space:normal; }
@media (max-width: 700px) {
  .glossary-layout { grid-template-columns:minmax(0,1fr); }
  .glossary-index { position:static; }
  nav { grid-template-columns:repeat(auto-fit,minmax(min(100%, 8rem),1fr)); max-height:8rem; }
}
</style>
