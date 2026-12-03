<script setup lang="ts">
import { watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import SiteHeader from './components/SiteHeader.vue'
import { useStudioSettings } from './preferences'

const { locale } = useI18n({ useScope: 'global' })
const { density, language } = useStudioSettings()
watchEffect(() => {
  locale.value = language.value
  document.documentElement.dataset.interfaceSize = density.value
})
</script>

<template>
  <SiteHeader />
  <RouterView />
</template>
