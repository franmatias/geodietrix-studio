<script setup lang="ts">
import { useStudioSettings } from '../preferences'
import { shortcuts, snapShortcut } from '../domain/tool-shortcuts'

const { language, density, motion, units, keyboard, grid, axes, snap, layers } = useStudioSettings()
</script>

<template>
  <div class="studio-settings">
    <label>Idioma de los controles
      <select v-model="language"><option value="es">Español</option><option value="en">English</option></select>
    </label>
    <label>Tamaño de interfaz
      <select v-model="density"><option value="normal">Normal</option><option value="large">Grande</option></select>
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
      <summary>Guía de atajos</summary>
      <dl>
        <div v-for="[key, label] in shortcuts" :key="key"><dt>{{ label }}</dt><dd><kbd>{{ key.toUpperCase() }}</kbd></dd></div>
        <div><dt>Imán a cuadrícula</dt><dd><kbd>{{ snapShortcut.toUpperCase() }}</kbd></dd></div>
      </dl>
    </details>
  </div>
</template>
