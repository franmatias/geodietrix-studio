<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const props=withDefaults(defineProps<{initialTop?:number}>(),{initialTop:8})
const box = ref<HTMLElement | null>(null)
const position = ref({ left: 8, top: props.initialTop })
let drag: { id: number; x: number; y: number } | undefined
let observer: ResizeObserver | undefined

function move(left: number, top: number) {
  const area = box.value?.parentElement
  if (!area || !box.value) return
  position.value = {
    left: Math.max(0, Math.min(left, area.clientWidth - box.value.offsetWidth)),
    top: Math.max(0, Math.min(top, area.clientHeight - box.value.offsetHeight)),
  }
}
function start(event: PointerEvent) {
  if (event.button !== 0) return
  const bounds = box.value!.parentElement!.getBoundingClientRect()
  drag = { id: event.pointerId, x: event.clientX - bounds.left - position.value.left, y: event.clientY - bounds.top - position.value.top }
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture?.(event.pointerId)
}
function dragTo(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  const bounds = box.value!.parentElement!.getBoundingClientRect()
  move(event.clientX - bounds.left - drag.x, event.clientY - bounds.top - drag.y)
}
function shift(event: KeyboardEvent) {
  const delta = { ArrowUp: [0, -16], ArrowDown: [0, 16], ArrowLeft: [-16, 0], ArrowRight: [16, 0] }[event.key]
  if (!delta && event.key !== 'Home') return
  event.preventDefault()
  event.stopPropagation()
  if (delta) move(position.value.left + delta[0], position.value.top + delta[1])
  else reset()
}
function reset(){move(8,props.initialTop)}
onMounted(() => {
  observer = new ResizeObserver(() => {
    if (box.value?.offsetWidth) move(position.value.left, position.value.top)
  })
  if (box.value?.parentElement) observer.observe(box.value.parentElement)
  if (box.value) observer.observe(box.value)
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <aside ref="box" class="tool-rail floating-tools" aria-label="Herramientas de dibujo"
    :style="{ left: `${position.left}px`, top: `${position.top}px` }">
    <button class="tool-handle" type="button" aria-label="Mover caja de herramientas"
      title="Arrastra o usa las flechas. Pulsa Inicio o haz doble clic para restablecer."
      @pointerdown="start" @pointermove="dragTo" @lostpointercapture="drag = undefined"
      @pointercancel="drag = undefined" @keydown="shift" @dblclick="reset" @click="(event) => { if (!event.detail) reset() }">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5h.01M13 5h.01M7 10h.01M13 10h.01M7 15h.01M13 15h.01" /></svg>
    </button>
    <div class="floating-tool-groups"><slot /></div>
  </aside>
</template>
