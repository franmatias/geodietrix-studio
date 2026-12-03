<script setup lang="ts">
import { computed } from 'vue'
import { clipStraightEntity } from '../domain/geometry'
import {
  getCircleEntities,
  getCircleRadius,
  getLineEntities,
  getPointEntities,
  getRayEntities,
  getSegmentEntities,
  type LineEntity,
  type Project,
  type RayEntity,
} from '../domain/project'

const solutionBounds = { minX: -70, maxX: 70, minY: -60, maxY: 60 }

const props = defineProps<{
  project: Project
  animatedIds: string[]
  stepKey: number
  label: string
}>()

const points = computed(() => getPointEntities(props.project))
const segments = computed(() => getSegmentEntities(props.project))
const lines = computed(() => getLineEntities(props.project))
const rays = computed(() => getRayEntities(props.project))
const circles = computed(() => getCircleEntities(props.project))

function pointPosition(id: string) {
  const point = props.project.scene.entities[id]
  return point?.type === 'point' ? point.at : null
}

function lineEndpoints(entity: LineEntity | RayEntity) {
  const start = pointPosition(entity.from)
  const through = pointPosition(entity.to)
  if (!start || !through) return null
  return clipStraightEntity(start, through, solutionBounds, entity.type)
}
</script>

<template>
  <svg
    :key="stepKey"
    class="solution-canvas"
    viewBox="-70 -60 140 120"
    role="img"
    :aria-label="label"
  >
    <rect x="-70" y="-60" width="140" height="120" class="solution-paper" />
    <g class="solution-grid" transform="scale(1 -1)">
      <path d="M-70 -60H70M-70 -40H70M-70 -20H70M-70 0H70M-70 20H70M-70 40H70M-70 60H70" />
      <path d="M-60 -60V60M-40 -60V60M-20 -60V60M0 -60V60M20 -60V60M40 -60V60M60 -60V60" />
      <path class="solution-axis" d="M-70 0H70M0 -60V60" />
    </g>
    <g class="solution-entities" transform="scale(1 -1)">
      <circle
        v-for="[id, circle] in circles"
        :key="id"
        :cx="pointPosition(circle.center)?.[0]"
        :cy="pointPosition(circle.center)?.[1]"
        :r="getCircleRadius(project, circle) ?? 0"
        :class="['solution-circle', { 'draw-in': animatedIds.includes(id) }]"
        pathLength="100"
      />
      <line
        v-for="[id, line] in lines"
        :key="id"
        :x1="lineEndpoints(line)?.[0][0]"
        :y1="lineEndpoints(line)?.[0][1]"
        :x2="lineEndpoints(line)?.[1][0]"
        :y2="lineEndpoints(line)?.[1][1]"
        :class="['solution-line', { 'draw-in': animatedIds.includes(id) }]"
        pathLength="100"
      />
      <line
        v-for="[id, ray] in rays"
        :key="id"
        :x1="lineEndpoints(ray)?.[0][0]"
        :y1="lineEndpoints(ray)?.[0][1]"
        :x2="lineEndpoints(ray)?.[1][0]"
        :y2="lineEndpoints(ray)?.[1][1]"
        :class="['solution-ray', { 'draw-in': animatedIds.includes(id) }]"
        pathLength="100"
      />
      <line
        v-for="[id, segment] in segments"
        :key="id"
        :x1="pointPosition(segment.from)?.[0]"
        :y1="pointPosition(segment.from)?.[1]"
        :x2="pointPosition(segment.to)?.[0]"
        :y2="pointPosition(segment.to)?.[1]"
        :class="['solution-segment', { 'draw-in': animatedIds.includes(id) }]"
        pathLength="100"
      />
      <g v-for="[id, point], index in points" :key="id" class="solution-point">
        <circle :cx="point.at[0]" :cy="point.at[1]" r="1.5" />
        <text
          :x="point.at[0] + 3"
          :y="point.at[1] + (index % 2 === 0 ? -4 : 7)"
          :transform="`translate(${point.at[0] + 3} ${point.at[1] + (index % 2 === 0 ? -4 : 7)}) scale(1 -1) translate(${-point.at[0] - 3} ${-point.at[1] - (index % 2 === 0 ? -4 : 7)})`"
        >{{ point.label }}</text>
      </g>
    </g>
  </svg>
</template>
