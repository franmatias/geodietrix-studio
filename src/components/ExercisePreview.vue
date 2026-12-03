<script setup lang="ts">
import { computed } from 'vue'
import { getExerciseSolutionState, type Exercise } from '../domain/exercise'
import { initialCamera, viewport } from '../domain/viewport'
import DrawingPaper from './DrawingPaper.vue'
import SolutionGeometry from './SolutionGeometry.vue'
import DihedralGeometry from './DihedralGeometry.vue'

const props = defineProps<{ exercise: Exercise }>()
const project = computed(() => getExerciseSolutionState(props.exercise,
  props.exercise.solutions.find(({ kind }) => kind === 'correct')?.steps.length ?? 0))
const frame = computed(() => viewport(initialCamera(project.value.canvas), { width: 360, height: 190 }))
</script>

<template>
  <svg :viewBox="frame.viewBox" class="exercise-preview" aria-hidden="true">
    <g transform="scale(1 -1)">
      <DrawingPaper :setup="project.canvas" :bounds="frame.bounds" :scale="frame.scale" :grid="!!project.canvas.grid" />
      <DihedralGeometry v-if="project.canvas.base === 'ground-line'" :entities="project.scene.entities" :scale="frame.scale" :bounds="frame.bounds" />
      <SolutionGeometry v-else :project="project" :bounds="frame.bounds" :scale="frame.scale" />
    </g>
  </svg>
</template>
