<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { usePlayerStore } from '../stores/player'
import { getExerciseSolutionState, localizeText, type Exercise } from '../domain/exercise'
import { drawingBounds, initialCamera, type Camera } from '../domain/viewport'
import { locateOperation, solutionTimeline } from '../domain/timeline'
import { readOperationAnimation } from '../domain/recording'
import { useGlossaryPlayback } from './useGlossaryPlayback'
import PlaybackButtons from './PlaybackButtons.vue'
import SolutionCanvas from './SolutionCanvas.vue'

const props = defineProps<{ exerciseId: string }>()
const player = usePlayerStore()
const exercise = ref<Exercise>()
const failure = ref(false)
const steps = computed(() => exercise.value?.solutions.find(solution=>solution.kind==='correct')?.steps ?? [])
const marks = computed(()=>solutionTimeline(steps.value))
const durations = computed(()=>steps.value.flatMap(step=>step.operations.map(operation=>readOperationAnimation(operation.animation).durationMs??1200)))
const {time,playing,speed,end,reduced,go,next,toggle,previous,operation,playUntil}=useGlossaryPlayback(()=>marks.value,()=>durations.value)
const position = computed(()=>locateOperation(marks.value,time.value))
const step = computed(()=>position.value.completedSteps + Number(position.value.operations>0))
const activeOperation = computed(()=>steps.value[position.value.completedSteps]?.operations[position.value.operations-1])
const animation = computed(()=>readOperationAnimation(activeOperation.value?.animation))
const animatedIds = computed(()=>activeOperation.value?.outputs.map(output=>output.id)??[])
const project = computed(() => exercise.value &&
  getExerciseSolutionState(exercise.value,position.value.completedSteps,undefined,position.value.operations))
const complete = computed(() => exercise.value && getExerciseSolutionState(exercise.value,steps.value.length))
const camera = computed<Camera>(() => exercise.value ? initialCamera(exercise.value.canvas) : { center:[0,0], zoom:1 })
const bounds = computed(() => complete.value ? drawingBounds(complete.value) : null)
watch(()=>props.exerciseId,async (id,_,onCleanup)=>{
  let current=true
  onCleanup(()=>{current=false})
  go(0)
  exercise.value=undefined
  failure.value=false
  try {
    const loaded=await player.loadExercise(id)
    if(current){exercise.value=loaded;failure.value=!loaded}
  } catch {
    if(current)failure.value=true
  }
},{immediate:true})
</script>

<template>
  <section class="glossary-construction" aria-label="Construcción guiada">
    <h3>Construcción guiada</h3>
    <template v-if="project && steps.length">
      <div class="solution-canvas-wrap glossary-canvas">
        <SolutionCanvas :project="project" :model-value="camera" :fit-bounds="bounds" :animated-ids="animatedIds"
          :progress="reduced ? 1 : position.progress" :instrument="animation.instrument" :secondary-instrument="animation.secondaryInstrument"
          label="Construcción del ejercicio relacionado" :instruments="!reduced" :highlighted="[]"
          display="all" :grid="false" :profile="false" :interactive="false" :hidden="true" />
      </div>
      <p class="construction-step" :aria-live="playing?'off':'polite'">
        <strong>{{ step ? `Paso ${step} de ${steps.length}` : 'Datos iniciales' }}</strong>
        {{ step ? localizeText(steps[step-1].instruction,'es') : 'Avanza para ver cómo se construye la figura.' }}
      </p>
      <div class="player-controls">
        <PlaybackButtons :playing="playing" :at-start="time===0" :at-end="time>=end" operations
          @restart="go(0)" @previous="previous" @next="next" @toggle="toggle" @finish="go(end)" @operation="operation">
          <select v-model.number="speed" class="player-play-button glossary-speed"
            aria-label="Velocidad de reproducción" title="Velocidad de reproducción">
            <option v-for="rate in [.5,1,1.5,2]" :key="rate" :value="rate">{{ rate }}×</option>
          </select>
        </PlaybackButtons>
        <div class="progress-label">
          <span>Paso {{ position.completedSteps }} de {{ steps.length }}</span>
          <span>{{ Math.round(time / Math.max(end,1) * 100) }}%</span>
        </div>
        <input class="player-progress" type="range" min="0" :max="end" step="any" :value="time"
          aria-label="Progreso de la construcción" @input="go(($event.target as HTMLInputElement).valueAsNumber)" />
        <ol class="step-navigation" aria-label="Pasos de la construcción">
          <li v-for="(item,index) in steps" :key="item.id">
            <button type="button" :aria-current="step===index+1?'step':undefined"
              :aria-label="`Paso ${index+1}. ${localizeText(item.title??item.instruction,'es')}`"
              @click="go(marks[index]);playUntil(marks[index+1])">{{ index+1 }}</button>
          </li>
        </ol>
      </div>
    </template>
    <p v-else-if="failure" role="status">No se pudo cargar la demostración. Puedes abrir el ejercicio relacionado.</p>
    <p v-else role="status">Cargando la construcción…</p>
  </section>
</template>

<style scoped>
.glossary-construction { display:grid; grid-template-columns:minmax(0,1fr); gap:.6rem; min-width:0; }
h3, p { margin:0; }
.glossary-canvas { --paper-height: clamp(180px, 52vw, 270px); min-width:0; }
.glossary-canvas :deep(.solution-canvas) { cursor:default; touch-action:auto; }
.construction-step { min-height: 3em; }
.construction-step strong { display:block; }
.player-play-button.glossary-speed {
  display:block;
  width:auto;
  min-width:3.5rem;
  padding-inline:.4rem;
  font:650 .8rem var(--mono);
  font-variant-numeric:tabular-nums;
}
.glossary-speed:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
.glossary-speed option { background:var(--surface); color:var(--ink); }
input { width:100%; min-width:0; accent-color:var(--accent); }

</style>
