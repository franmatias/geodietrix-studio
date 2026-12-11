<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{
  playing:boolean; atStart?:boolean; atEnd?:boolean; operations?:boolean; compact?:boolean
  playLabel?:string; restartLabel?:string
}>()
const emit=defineEmits<{
  restart:[]; previous:[]; next:[]; toggle:[]; finish:[]; operation:[direction:-1|1]
}>()
const {t}=useI18n()
</script>

<template>
  <div class="player-buttons">
    <button
      class="player-icon-button" type="button"
      :aria-label="restartLabel ?? t('app.restart')"
      :title="restartLabel ?? t('app.restart')"
      :disabled="atStart"
      @click="emit('restart')"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M4.5 5.5V10h4.2M5 9a6 6 0 1 1-.2 2" />
      </svg>
    </button>
    <button
      class="player-icon-button" type="button"
      v-if="!compact" :aria-label="t('app.previousStep')"
      :title="t('app.previousStep')"
      :disabled="atStart"
      @click="emit('previous')"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="m12.5 4-6 6 6 6M6.5 4v12" />
      </svg>
    </button>
    <button v-if="operations" class="player-icon-button" type="button" aria-label="Operación anterior"
      title="Operación anterior (Mayús + ←)" aria-keyshortcuts="Shift+ArrowLeft"
      :disabled="atStart" @click="emit('operation', -1)">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 4-6 6 6 6" /></svg>
    </button>
    <button
      class="player-play-button" type="button"
      :aria-label="playing ? t('app.pause') : playLabel ?? t('app.play')"
      :title="playing ? t('app.pause') : playLabel ?? t('app.play')"
      @click="emit('toggle')"
    >
      <svg v-if="playing" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M7 5v10m6-10v10" />
      </svg>
      <svg v-else viewBox="0 0 20 20" aria-hidden="true">
        <path d="m7 4 9 6-9 6V4Z" />
      </svg>
    </button>
    <button v-if="operations" class="player-icon-button" type="button" aria-label="Operación siguiente"
      title="Operación siguiente (Mayús + →)" aria-keyshortcuts="Shift+ArrowRight"
      :disabled="atEnd" @click="emit('operation', 1)">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 4 6 6-6 6" /></svg>
    </button>
    <button
      class="player-icon-button" type="button"
      v-if="!compact" :aria-label="t('app.nextStep')"
      :title="t('app.nextStep')"
      :disabled="atEnd"
      @click="emit('next')"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="m7.5 4 6 6-6 6m6-12v12" />
      </svg>
    </button>
    <button
      v-if="!compact" class="player-icon-button" type="button" aria-label="Ir al final" title="Ir al final"
      :disabled="atEnd" @click="emit('finish')"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 4 6 6-6 6m8-12v12m2-12v12" /></svg>
    </button>
    <slot />
  </div>
</template>

<style scoped>
.player-buttons { flex-wrap:wrap; }
</style>
