import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { i18n } from './i18n'
import { router } from './router'
import { registerOfflineApp } from './offline'
import { initializeDrawingStorage } from './domain/technical-storage'
import { trackAppErrors } from './domain/diagnostics'
import './style.css'
import './site.css'

trackAppErrors()
void initializeDrawingStorage().then(() => {
  createApp(App).use(createPinia()).use(i18n).use(router).mount('#app')
  registerOfflineApp()
})
