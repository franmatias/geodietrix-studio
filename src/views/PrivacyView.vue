<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { createLocalBackup, restoreLocalBackup } from '../domain/local-backup'
import { downloadBlob } from '../domain/download'
import { useStudioSettings } from '../preferences'
import { availableUpdate, installOfflineApp, installationPrompt, offlineReady } from '../offline'
import { diagnosticErrors } from '../domain/diagnostics'
import { storageNotice } from '../domain/technical-storage'

const { backupReminder: reminder, lastBackup } = useStudioSettings()
const production = import.meta.env.PROD
const base = import.meta.env.BASE_URL
const status = ref('')
const report = ref('')
const quota = ref('')
const persistent = ref(false)
const reminderDue = computed(() => reminder.value > 0 && Date.now() - lastBackup.value > reminder.value * 86400000)
const printBytes = (bytes: number) => `${(bytes / 1048576).toLocaleString('es', { maximumFractionDigits: 2 })} MB`

async function checkStorage() {
  try {
    const estimate = await navigator.storage?.estimate?.()
    if (estimate?.quota) quota.value = `${printBytes(estimate.usage ?? 0)} usados de ${printBytes(estimate.quota)} para este sitio.`
    persistent.value = await navigator.storage?.persisted?.() ?? false
  } catch { quota.value = '' }
}
onMounted(checkStorage)

async function requestPersistence() {
  try {
    persistent.value = await navigator.storage?.persist?.() ?? false
    status.value = persistent.value ? 'El navegador ha concedido almacenamiento persistente.' : 'El navegador mantiene su política de almacenamiento habitual.'
  } catch { status.value = 'El navegador no pudo cambiar la persistencia.' }
}
function backup() {
  try {
    const data = createLocalBackup(localStorage)
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `geodietrix-copia-${data.createdAt.slice(0, 10)}.json`)
    lastBackup.value = Date.now()
    status.value = 'Copia preparada para descargar.'
  } catch { status.value = 'No se pudo leer el almacenamiento local.' }
}
async function restore(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const contents: unknown = JSON.parse(await file.text())
    if (!confirm('¿Restaurar esta copia y reemplazar los datos locales de GeoDietrix Studio?')) return
    await restoreLocalBackup(localStorage, contents)
    location.reload()
  } catch {
    status.value = 'No se pudo restaurar la copia. Comprueba el formato del archivo y el espacio disponible.'
  }
}
async function copyReport() {
  report.value = [
    'GeoDietrix Studio',
    `Fecha: ${new Date().toISOString()}`,
    `Navegador: ${navigator.userAgent}`,
    `Idioma: ${navigator.language}`,
    `Conexión: ${navigator.onLine ? 'en línea' : 'sin conexión'}`,
    `Actualización pendiente: ${availableUpdate.value ? 'sí' : 'no'}`,
    `Almacenamiento persistente: ${persistent.value ? 'sí' : 'no'}`,
    quota.value,
    storageNotice.value,
    ...diagnosticErrors(),
  ].filter(Boolean).join('\n')
  try {
    await navigator.clipboard.writeText(report.value)
    status.value = 'Informe de diagnóstico copiado.'
  } catch { status.value = 'Selecciona el texto del informe para copiarlo.' }
}
</script>

<template>
  <main class="home-shell local-data">
    <h1>Privacidad y datos locales</h1>
    <p>GeoDietrix Studio guarda en este navegador tus dibujos, ejercicios, preferencias y progreso. Puedes exportarlos y restaurarlos en otro navegador. Si borras los datos del sitio o cambias de dispositivo, necesitarás una copia para recuperarlos.</p>
    <p>Los enlaces de ejercicios locales llevan una copia del ejercicio dentro de la propia URL. Cualquier persona a la que le envíes el enlace podrá leer su contenido.</p>
    <section aria-labelledby="backup-heading">
      <h2 id="backup-heading">Copia de seguridad</h2>
      <p v-if="reminderDue">Ya toca descargar una copia de seguridad.</p>
      <div class="sheet-actions">
        <button class="studio-button" type="button" @click="backup">Descargar copia</button>
        <label class="studio-button">Restaurar copia
          <input type="file" accept=".json,application/json" @change="restore" />
        </label>
        <label>Recordatorio
          <select v-model.number="reminder">
            <option :value="0">Desactivado</option><option :value="7">Cada semana</option>
            <option :value="30">Cada mes</option><option :value="90">Cada tres meses</option>
          </select>
        </label>
      </div>
    </section>
    <section aria-labelledby="storage-heading">
      <h2 id="storage-heading">Almacenamiento</h2>
      <p v-if="quota">{{ quota }}</p>
      <button class="studio-button" type="button" :disabled="persistent" @click="requestPersistence">
        {{ persistent ? 'Almacenamiento persistente activo' : 'Solicitar almacenamiento persistente' }}
      </button>
      <p v-if="production">{{ offlineReady ? 'El banco está disponible sin conexión.' : 'El navegador está preparando el acceso sin conexión.' }}</p>
      <button v-if="installationPrompt" class="studio-button" type="button" @click="installOfflineApp">Instalar GeoDietrix Studio</button>
    </section>
    <section v-if="production" aria-labelledby="schemas-heading">
      <h2 id="schemas-heading">Esquemas de intercambio</h2>
      <div class="sheet-actions">
        <a :href="`${base}schema/exercise-v1.json`">Esquema de ejercicio JSON</a>
        <a :href="`${base}schema/project-v1.json`">Esquema de dibujo JSON</a>
      </div>
    </section>
    <section aria-labelledby="report-heading">
      <h2 id="report-heading">Diagnóstico</h2>
      <button class="studio-button" type="button" @click="copyReport">Copiar informe de diagnóstico</button>
      <textarea v-if="report" v-model="report" aria-label="Informe de diagnóstico" readonly rows="8"></textarea>
    </section>
    <p v-if="status" role="status">{{ status }}</p>
  </main>
</template>

<style scoped>
.local-data { max-width: 56rem; margin-inline: auto; }
.local-data section { margin-block: 1.5rem; }
.local-data textarea { display: block; width: 100%; margin-top: .8rem; }
.sheet-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; }
</style>
