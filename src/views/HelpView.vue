<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import SolutionCanvas from '../components/SolutionCanvas.vue'
import { helpGroups } from '../content/help-lessons'
import { getExerciseSolutionState } from '../domain/exercise'
import { locateOperation, playbackDelta, solutionTimeline } from '../domain/timeline'
import { initialCamera, type Camera } from '../domain/viewport'
import { useReducedMotion } from '../preferences'
import { usePlayerStore } from '../stores/player'

const route = useRoute()
const player = usePlayerStore()
const all = helpGroups.flatMap(group => group.lessons)
const lesson = computed(() => all.find(item => item.id === route.params.leccion) ?? all[0])
watch(lesson, current => {
  if ('exercise' in current && typeof current.exercise === 'string') void player.loadExercise(current.exercise).catch(() => undefined)
}, { immediate: true })
const demoSteps = computed(() => 'demo' in lesson.value ? lesson.value.demo : [])
const exercise = computed(() => {
  const active = lesson.value
  return 'exercise' in active ? player.exercises.find(item => item.id === active.exercise) : undefined
})
const bankSteps = computed(() => exercise.value?.solutions[0]?.steps ?? [])
const steps = computed(() => demoSteps.value.length ? demoSteps.value.map(step => step.text) : bankSteps.value.map(step => step.instruction.es))
const marks = computed(() => demoSteps.value.length ? Array.from({ length: steps.value.length + 1 }, (_, i) => i) : solutionTimeline(bankSteps.value))
const durations = computed(() => demoSteps.value.length
  ? steps.value.map(text => Math.max(2700, text.length * 38))
  : bankSteps.value.flatMap(step => step.operations.map(() => Math.max(420, step.instruction.es.length * 40 / step.operations.length))))
const time = ref(0)
const speed = ref(1)
const playing = ref(false)
const reduced = useReducedMotion()
const camera = ref<Camera>({ center: [0, 0], zoom: 1 })
const last = computed(() => marks.value.at(-1) ?? 0)
const position = computed(() => locateOperation(marks.value, time.value))
const selected = computed(() => {
  const { completedSteps, operations } = position.value
  return Math.min(steps.value.length - 1, operations ? completedSteps : Math.max(0, completedSteps - 1))
})
const project = computed(() => exercise.value
  ? getExerciseSolutionState(exercise.value, position.value.completedSteps, undefined, position.value.operations)
  : null)
const animated = computed(() => bankSteps.value[position.value.completedSteps]?.operations[position.value.operations - 1]?.outputs.map(({ id }) => id) ?? [])
const nextLesson = computed(() => all[all.indexOf(lesson.value) + 1])
const visibleDemo = computed(() => demoSteps.value.slice(0, time.value === 0 ? 0 : selected.value + 1))
const motionProgress = computed(() => reduced.value ? 1 : position.value.progress)
const tool = computed(() => visibleDemo.value.at(-1)?.tool)
const toolTransform = computed(() => {
  const active = tool.value
  if (!active) return undefined
  const [dx, dy] = active.shift ?? [0, 0]
  const [x, y] = active.at
  const p = motionProgress.value
  return `translate(${x + dx * p} ${y + dy * p}) rotate(${(active.turn ?? 0) * p})`
})
let frame = 0
let stamp = 0

function pause() {
  playing.value = false
  cancelAnimationFrame(frame)
}

function tick(now: number) {
  time.value = playbackDelta(time.value, Math.min(80, now - stamp) * speed.value, last.value, durations.value)
  stamp = now
  if (time.value >= last.value) pause()
  else frame = requestAnimationFrame(tick)
}

function play() {
  if (!last.value) return
  if (time.value >= last.value) time.value = 0
  stamp = performance.now()
  playing.value = true
  frame = requestAnimationFrame(tick)
}

function go(index: number) {
  pause()
  time.value = marks.value[Math.min(steps.value.length, Math.max(0, index + 1))]
}

watch(lesson, () => {
  pause()
  time.value = 0
  if (exercise.value) camera.value = initialCamera(exercise.value.canvas)
}, { immediate: true })
onMounted(() => {
  if (exercise.value) camera.value = initialCamera(exercise.value.canvas)
})
onUnmounted(pause)
</script>

<template>
  <main class="home-shell help-shell">
    <header>
      <h1>Ayuda de dibujo técnico</h1>
      <p>Aprende a usar los instrumentos, construir figuras y preparar planos. Reproduce el trazado o detente en cualquier paso.</p>
      <RouterLink class="site-button primary" :to="{ name: 'drafting-lab' }">Abrir el taller de dibujo</RouterLink>
    </header>
    <div class="help-layout">
      <nav class="help-index" aria-label="Lecciones">
        <details v-for="group in helpGroups" :key="group.title" :open="group.lessons.includes(lesson)">
          <summary>{{ group.title }}</summary>
          <ul>
            <li v-for="item in group.lessons" :key="item.id">
              <RouterLink :to="{ name: 'help', params: { leccion: item.id } }"
                :aria-current="item === lesson ? 'page' : undefined">{{ item.title }}</RouterLink>
            </li>
          </ul>
        </details>
      </nav>
      <article class="help-lesson">
        <h2>{{ lesson.title }}</h2>
        <p>{{ lesson.goal }}</p>
        <div class="help-stage">
          <svg v-if="demoSteps.length" class="help-drawing" viewBox="0 0 430 244" role="img"
            :aria-label="`Demostración de ${lesson.title}`">
            <g v-for="(step, index) in visibleDemo" :key="`${lesson.id}-${index}`">
              <path v-for="(line, i) in step.traces" :key="i" :d="line.d" :class="line.tone ?? 'normal'" pathLength="1"
                :style="index === selected && motionProgress < 1
                  ? line.tone === 'hidden' || line.tone === 'axis'
                    ? { opacity: motionProgress } : { strokeDasharray: '1', strokeDashoffset: 1 - motionProgress }
                  : undefined" />
              <text v-for="caption in step.captions" :key="`${caption.text}-${caption.at.join(',')}`"
                :x="caption.at[0]" :y="caption.at[1]" :opacity="index === selected ? motionProgress : 1">{{ caption.text }}</text>
            </g>
            <path v-if="tool" class="moving-tool" :d="tool.d" :transform="toolTransform" />
            <text v-if="!time" x="215" y="128" text-anchor="middle" class="help-placeholder">Reproduce la demostración o elige un paso</text>
          </svg>
          <SolutionCanvas v-else-if="project" :key="lesson.id" v-model="camera" :project="project" :animated-ids="animated"
            :progress="motionProgress" :label="`Demostración de ${lesson.title}`" :instruments="!reduced" :highlighted="[]"
            display="all" :grid="false" :profile="false" />
          <p v-else class="help-placeholder">Demostración no disponible.</p>
        </div>
        <div class="help-controls" role="group" aria-label="Controles de la demostración">
          <button type="button" class="site-button primary" :disabled="!last" @click="playing ? pause() : play()">{{ playing ? 'Pausar' : 'Reproducir' }}</button>
          <button type="button" class="site-button" :disabled="!time" @click="go(selected - 1)">Anterior</button>
          <button type="button" class="site-button" :disabled="time >= last" @click="go(time ? selected + 1 : 0)">Siguiente</button>
          <button type="button" class="site-button" :disabled="!time" @click="go(-1)">Reiniciar</button>
          <label>Velocidad <select v-model.number="speed"><option :value=".5">0,5×</option><option :value="1">1×</option><option :value="1.5">1,5×</option><option :value="2">2×</option></select></label>
        </div>
        <ol class="help-steps" aria-label="Pasos de la lección">
          <li v-for="(step, index) in steps" :key="index">
            <button type="button" :aria-current="time && selected === index ? 'step' : undefined" @click="go(index)">
              <span aria-hidden="true">{{ index + 1 }}</span>{{ step }}
            </button>
          </li>
        </ol>
        <aside v-if="'notes' in lesson && lesson.notes?.length" class="help-notes" aria-label="Conceptos para recordar">
          <p v-for="note in lesson.notes" :key="note">{{ note }}</p>
        </aside>
        <footer class="help-controls">
          <RouterLink v-if="exercise" class="site-button" :to="`/ejercicio/${exercise.id}`">Practicar en el estudio</RouterLink>
          <RouterLink v-if="nextLesson" class="site-button" :to="{ name: 'help', params: { leccion: nextLesson.id } }">Siguiente lección →</RouterLink>
        </footer>
      </article>
    </div>
  </main>
</template>

<style scoped>
.help-shell > header { margin-bottom: 1.6rem; }
.help-shell h1 { font-size: clamp(2rem, 3.5vw, 3.2rem); margin: 0 0 .5rem; }
.help-shell p { color: var(--text-soft); line-height: 1.55; }
.help-layout { display: grid; grid-template-columns: minmax(14rem, 19rem) minmax(0, 1fr); gap: clamp(1rem, 3vw, 2.5rem); align-items: start; }
.help-index, .help-lesson { border: 1px solid var(--line); background: var(--surface); border-radius: 12px; overflow-wrap: anywhere; }
.help-index { padding: .5rem 1rem; }
.help-index details + details { border-top: 1px solid var(--line); }
.help-index summary { padding: .8rem 0; font-weight: 650; cursor: pointer; }
.help-index ul, .help-steps { list-style: none; padding: 0; margin: 0; }
.help-index a { display: block; color: var(--text-soft); text-decoration: none; padding: .45rem .6rem; border-radius: 6px; }
.help-index a:hover, .help-index a[aria-current] { color: var(--accent); background: var(--surface-alt); }
.help-lesson { padding: clamp(1rem, 3vw, 2rem); }
.help-lesson h2 { margin: 0; }
.help-stage { background: var(--canvas); border: 1px solid var(--line); border-radius: 9px; overflow: hidden; }
.help-stage > svg {
  position: static;
  display: block;
  width: 100%;
  height: clamp(250px, 42vw, 440px);
}
.help-drawing path { stroke: var(--ink); fill: none; stroke-width: 1.5; stroke-linejoin: round; }
.help-drawing .heavy { stroke-width: 3; }
.help-drawing .tool { stroke: var(--accent); }
.help-drawing .moving-tool { stroke: var(--accent); fill: var(--surface-alt); fill-opacity: .65; }
.help-drawing .guide { stroke: var(--line-tone-aux); }
.help-drawing .axis { stroke: var(--line-tone-aux); stroke-dasharray: .035 .012 .006 .012; }
.help-drawing .hidden { stroke-dasharray: .025 .015; }
.help-drawing text { fill: var(--ink); font: 11px system-ui, sans-serif; }
.help-drawing .help-placeholder { fill: var(--text-soft); }
.help-controls { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-block: 1rem; }
.help-controls label { display: flex; align-items: center; gap: .4rem; margin-inline-start: auto; }
.help-controls select { padding: .5rem; color: inherit; background: var(--surface); border: 1px solid var(--line); border-radius: 6px; }
.help-steps li + li { margin-top: .35rem; }
.help-steps button { width: 100%; display: flex; gap: .65rem; align-items: baseline; text-align: left; padding: .6rem; border: 1px solid transparent; border-radius: 6px; color: inherit; background: transparent; cursor: pointer; }
.help-steps button[aria-current], .help-steps button:hover { border-color: var(--line); background: var(--surface-alt); }
.help-steps span { color: var(--accent); font-weight: 700; }
.help-notes { border-inline-start: 2px solid var(--accent); padding-inline: .8rem; }
@media (max-width: 780px) {
  .help-layout { grid-template-columns: minmax(0, 1fr); }
  .help-controls label { margin-inline-start: 0; }
}
</style>
