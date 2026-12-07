import { ref, shallowRef } from 'vue'

export const availableUpdate = shallowRef<ServiceWorker | null>(null)
export const offlineReady = ref(false)
type InstallPrompt = Event & { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> }
export const installationPrompt = shallowRef<InstallPrompt>()

export function registerOfflineApp() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    installationPrompt.value = event as InstallPrompt
  })
  window.addEventListener('appinstalled', () => { installationPrompt.value = undefined })
  void navigator.serviceWorker.ready.then(() => { offlineReady.value = true })
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}service-worker.js`).then(registration => {
    function check(worker: ServiceWorker | null) {
      if (worker?.state === 'installed' && navigator.serviceWorker.controller) availableUpdate.value = worker
    }
    check(registration.waiting)
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing
      worker?.addEventListener('statechange', () => check(worker))
    })
  }).catch(error => console.warn('No se pudo preparar el acceso sin conexión.', error))
}
export async function installOfflineApp() {
  const prompt = installationPrompt.value
  if (!prompt) return
  installationPrompt.value = undefined
  await prompt.prompt()
}

export function applyAvailableUpdate() {
  if (!availableUpdate.value) return
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  availableUpdate.value.postMessage('activate-update')
}
