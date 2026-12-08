<script setup lang="ts">
import { labelFonts, navigationDefaults, useStudioSettings } from '../preferences'
import { shortcuts, snapShortcut } from '../domain/tool-shortcuts'
import { useI18n } from 'vue-i18n'

const settings=useStudioSettings()
const { t } = useI18n()
const { language, density, contrast, motion, units, keyboard, grid, axes, snap, layers, labelFont,
  mapVisible, lensVisible, mapWidth, lensWidth, mapX, mapY, lensX, lensY } = settings
function resetNavigation(){
  for(const key of Object.keys(navigationDefaults) as (keyof typeof navigationDefaults)[]) settings[key].value=navigationDefaults[key]
}
</script>

<template>
  <div class="studio-settings">
    <label>{{ t('ui.language') }}
      <select v-model="language"><option value="es">Español</option><option value="en">English</option>
        <option value="ca">Català</option><option value="gl">Galego</option><option value="eu">Euskara</option>
      </select>
    </label>
    <label>{{ t('ui.density') }}
      <select v-model="density"><option value="normal">Normal</option><option value="large">Grande</option></select>
    </label>
    <label>Tipografía de etiquetas
      <select v-model="labelFont"><option v-for="font in labelFonts" :key="font.id" :value="font.id">{{ font.label }}</option></select>
    </label>
    <label>{{ t('ui.contrast') }}
      <select v-model="contrast"><option value="system">Como el sistema</option><option value="high">Alto contraste</option></select>
    </label>
    <label>Animaciones
      <select v-model="motion"><option value="system">Como el sistema</option><option value="reduced">Reducidas</option><option value="full">Completas</option></select>
    </label>
    <label>Unidades en las medidas
      <select v-model="units"><option value="mm">Milímetros</option><option value="cm">Centímetros</option><option value="in">Pulgadas</option></select>
    </label>
    <label>Cuadrícula
      <select v-model="grid"><option value="exercise">Según el ejercicio</option><option value="on">Visible</option><option value="off">Oculta</option></select>
    </label>
    <label>Ejes de coordenadas
      <select v-model="axes">
        <option value="exercise">Según el ejercicio</option><option value="none">Sin ejes</option>
        <option value="x">Solo X</option><option value="y">Solo Y</option><option value="positive">X+ e Y+</option><option value="full">X e Y</option>
      </select>
    </label>
    <label>Imán a cuadrícula
      <select v-model="snap"><option value="exercise">Según el ejercicio</option><option value="on">Activado</option><option value="off">Desactivado</option></select>
    </label>
    <label>Atajos de herramientas
      <select v-model="keyboard"><option value="on">Activados</option><option value="off">Desactivados</option></select>
    </label>
    <label>Panel de capas y elementos al abrir el editor
      <select v-model="layers"><option value="collapsed">Plegado</option><option value="expanded">Abierto</option></select>
    </label>
    <details class="shortcut-guide">
      <summary>Minimapa y lupa</summary>
      <label>Minimapa al abrir <select v-model="mapVisible"><option value="off">Oculto</option><option value="on">Visible</option></select></label>
      <label>Lupa al abrir <select v-model="lensVisible"><option value="off">Oculta</option><option value="on">Visible</option></select></label>
      <label>Ancho del minimapa <input v-model.number="mapWidth" type="range" min="80" max="360" /> {{ mapWidth }} px</label>
      <label>Ancho de la lupa <input v-model.number="lensWidth" type="range" min="80" max="360" /> {{ lensWidth }} px</label>
      <label>Posición horizontal del minimapa <input v-model.number="mapX" type="range" min="0" max="100" step="any" /></label>
      <label>Posición vertical del minimapa <input v-model.number="mapY" type="range" min="0" max="100" step="any" /></label>
      <label>Posición horizontal de la lupa <input v-model.number="lensX" type="range" min="0" max="100" step="any" /></label>
      <label>Posición vertical de la lupa <input v-model.number="lensY" type="range" min="0" max="100" step="any" /></label>
      <button type="button" class="studio-button" @click="resetNavigation">Restablecer posición y tamaño</button>
    </details>
    <details class="shortcut-guide">
      <summary>Guía de atajos</summary>
      <dl>
        <div v-for="[key, label] in shortcuts" :key="key"><dt>{{ label }}</dt><dd><kbd>{{ key.toUpperCase() }}</kbd></dd></div>
        <div><dt>Imán a cuadrícula</dt><dd><kbd>{{ snapShortcut.toUpperCase() }}</kbd></dd></div>
      </dl>
    </details>
  </div>
</template>
