<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import SiteHeader from './components/SiteHeader.vue'
import { labelFonts, useStudioSettings } from './preferences'
import { applyAvailableUpdate, availableUpdate } from './offline'
import { storageNotice } from './domain/technical-storage'

const { locale } = useI18n({ useScope: 'global' })
const route = useRoute()
const embedded = computed(() => route.query.incrustado === '1')
const { density, language, contrast, backupReminder, lastBackup, labelFont } = useStudioSettings()
const backupDue = computed(() => backupReminder.value > 0 && Date.now() - lastBackup.value > backupReminder.value * 86400000)
watchEffect(() => {
  locale.value = language.value
  document.documentElement.dataset.interfaceSize = density.value
  document.documentElement.dataset.contrast = contrast.value
  document.documentElement.lang = language.value
  document.documentElement.style.setProperty('--drawing-label-font',labelFonts.find(font=>font.id===labelFont.value)!.family)
})
</script>

<template>
  <SiteHeader v-if="!embedded" />
  <aside v-if="availableUpdate" class="update-notice" aria-label="Actualización de la aplicación">
    <span role="status">Hay una nueva versión de GeoDietrix Studio.</span>
    <button class="studio-button" type="button" @click="applyAvailableUpdate">Actualizar y recargar</button>
  </aside>
  <p v-if="storageNotice" class="update-notice" role="status">{{ storageNotice }}</p>
  <RouterView />
  <footer v-if="!embedded" class="privacy-footer"><RouterLink to="/privacidad">{{ backupDue ? 'Recordatorio de copia de seguridad' : 'Privacidad y datos locales' }}</RouterLink></footer>
</template>
