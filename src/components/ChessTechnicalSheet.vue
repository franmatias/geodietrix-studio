<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { technicalViews, principalRadii, polygonPath } from '../content/chess-technical-drawings'
import type { ChessPiece } from '../content/chess-technical-models'
import { norm, sub } from '../content/plane-construction'

const props = defineProps<{ piece: ChessPiece }>()
const sheet = ref<SVGSVGElement | null>(null)
const open = ref(false)
const showGuides = ref(true)
const uid = useId()
const fmt = new Intl.NumberFormat('es', { maximumFractionDigits: 2 })
const radii = computed(() => principalRadii(props.piece).map(radius => `R${fmt.format(radius)}`).join(' · '))
const arcs = computed(() => [...props.piece.profile, ...(props.piece.head?.outline ?? [])].flatMap(stroke =>
  stroke.type === 'arc' ? [stroke] : []))
const coordinates = (point: [number, number]) => point.map(value => fmt.format(value)).join(' / ')
const placements = computed(() => {
  const views = technicalViews(props.piece)
  return [
    { ...views.front, x: 87, y: 233, labelY: 257 },
    { ...views.side, x: 208, y: 233, labelY: 257 },
    { ...views.top, x: 87, y: 316, labelY: 370 },
    { ...views.section, x: 208, y: 316, labelY: 370 },
    ...(views.oblique ? [{ ...views.oblique, x: 208, y: 61, labelY: 89 }] : []),
  ]
})
const top = computed(() => 233 - 2 * props.piece.height)
const half = computed(() => props.piece.diameter)
const firstTier = computed(() => props.piece.height * .21)
const holeWidth = computed(() => 2 * props.piece.recess.radius)
const dimensions = computed(() => {
  const piece = props.piece
  const result = [
    { x1: 29, x2: 29, y1: top.value, y2: 233, x: 26, y: (top.value + 233) / 2, turn: true, label: fmt.format(piece.height) },
    { x1: 87 - half.value, x2: 87 + half.value, y1: 245, y2: 245, x: 87, y: 243, turn: false, label: `Ø${fmt.format(piece.diameter)}` },
    { x1: 147, x2: 147, y1: 233 - firstTier.value * 2, y2: 233, x: 144, y: 233 - firstTier.value, turn: true, label: fmt.format(firstTier.value) },
  ]
  result.push(
    { x1: 208 - holeWidth.value, x2: 208 + holeWidth.value, y1: 329, y2: 329, x: 208, y: 327, turn: false, label: `Ø${fmt.format(holeWidth.value)}` },
    { x1: 265, x2: 265, y1: 316 - piece.recess.depth * 2, y2: 316, x: 262, y: 316 - piece.recess.depth, turn: true, label: fmt.format(piece.recess.depth) },
  )
  if (piece.crown) result.push({
    x1: 258, x2: 258, y1: 233 - piece.crown.tip * 2, y2: 233 - piece.crown.floor * 2, x: 255,
    y: 233 - piece.crown.tip - piece.crown.floor, turn: true, label: fmt.format(piece.crown.tip - piece.crown.floor),
  })
  return result
})

function download() {
  if (!sheet.value) return
  const svg = new XMLSerializer().serializeToString(sheet.value)
  const href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = href
  link.download = `${props.piece.id}-A3.svg`
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}
</script>

<template>
  <div class="chess-technical-sheet">
    <details>
      <summary>Datos del perfil y de los remates</summary>
      <p>Coordenadas en mm reales desde el eje y el plano de apoyo. Los radios de la tabla son los de construcción en los vértices antes de limitar el arco por sus tangencias.</p>
      <table>
        <caption>Estaciones del perfil derecho</caption>
        <thead><tr><th scope="col">Distancia al eje</th><th scope="col">Altura</th><th scope="col">Radio de acuerdo</th></tr></thead>
        <tbody>
          <tr v-for="([x, y, radius], index) in piece.stations" :key="index">
            <td>{{ fmt.format(x) }}</td><td>{{ fmt.format(y) }}</td><td>{{ radius ? fmt.format(radius) : '—' }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="piece.order === 1">Acuerdo del fuste R23. Centro de la esfera en (0; 43,5), radio 6,5 y contacto derecho en (3,9; 38,3).</p>
      <p v-if="piece.crown">Corona de {{ piece.crown.teeth }} divisiones. Radios exterior e interior {{ piece.crown.outer }} y {{ piece.crown.inner }} mm. Fondo a cota {{ piece.crown.floor }} mm y coronación a cota {{ piece.crown.tip }} mm.</p>
      <p v-if="piece.mitre">Centro de la mitra a cota {{ piece.mitre.center }} mm. Semiejes horizontal y vertical {{ piece.mitre.a }} y {{ piece.mitre.b }} mm. Corte {{ piece.mitre.angle }}° y ancho de hendidura {{ fmt.format(piece.mitre.slot) }} mm.</p>
      <table v-if="piece.head || piece.cross">
        <caption>{{ piece.head ? 'Vértices de construcción de la cabeza' : 'Vértices de la cruz patada' }}</caption>
        <thead><tr><th scope="col">Abscisa</th><th scope="col">Altura</th><th v-if="piece.head" scope="col">Radio de acuerdo</th></tr></thead>
        <tbody>
          <tr v-for="(station, index) in piece.head?.stations ?? piece.cross?.outline" :key="index">
            <td>{{ fmt.format(station[0]) }}</td><td>{{ fmt.format(station[1]) }}</td>
            <td v-if="piece.head">{{ station[2] ? fmt.format(station[2]) : '—' }}</td>
          </tr>
        </tbody>
      </table>
      <table>
        <caption>Centros y puntos de contacto calculados</caption>
        <thead><tr><th scope="col">Centro</th><th scope="col">X / altura</th><th scope="col">Radio</th><th scope="col">Entrada</th><th scope="col">Salida</th></tr></thead>
        <tbody>
          <tr v-for="(arc, index) in arcs" :key="index">
            <th scope="row">O{{ index + 1 }}</th><td>{{ coordinates(arc.center) }}</td>
            <td>{{ fmt.format(norm(sub(arc.from, arc.center))) }}</td>
            <td>{{ coordinates(arc.from) }}</td><td>{{ coordinates(arc.to) }}</td>
          </tr>
        </tbody>
      </table>
    </details>

    <details @toggle="open = ($event.currentTarget as HTMLDetailsElement).open">
      <summary>Lámina A3 resuelta · E 2:1</summary>
      <template v-if="open">
        <button type="button" class="studio-button" @click="download">Descargar lámina A3 en SVG</button>
        <label><input v-model="showGuides" type="checkbox" /> Mostrar radios auxiliares y contactos</label>
        <p>Imprime el SVG en A3 al 100 % para conservar la escala. Las cotas indican valores reales.</p>
        <svg ref="sheet" xmlns="http://www.w3.org/2000/svg" width="297mm" height="420mm" viewBox="0 0 297 420"
          class="chess-sheet-svg" :aria-label="`Lámina A3 de ${piece.name}`" role="img"
          font-family="Arial, sans-serif" fill="#172022" color="#172022">
          <title>{{ piece.name }} Staunton · Lámina técnica</title>
          <defs>
            <pattern :id="`hatch-${uid}`" width="1.45" height="1.45" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <path d="M0 0v1.45" stroke="#424c50" stroke-width=".1" />
            </pattern>
            <marker :id="`arrow-${uid}`" viewBox="0 0 4 2" markerWidth="3" markerHeight="1.5" refX="4" refY="1"
              markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0 4 1 0 2Z" /></marker>
          </defs>
          <rect x="0" y="0" width="297" height="420" fill="#fff" />
          <rect x="20" y="10" width="267" height="400" fill="none" stroke="currentColor" stroke-width=".5" />
          <text x="25" y="20" font-size="5" font-weight="700">{{ piece.name.toUpperCase() }} STAUNTON</text>
          <text x="25" y="27" font-size="3.3">Proyecciones ortogonales · Cotas en mm</text>
          <g v-for="view in placements" :key="view.label">
            <g :transform="`translate(${view.x} ${view.y}) scale(2)`" fill="none" stroke="currentColor" stroke-linejoin="round">
              <path v-for="(hatch, index) in view.hatch" :key="`h${index}`" :d="hatch" :fill="`url(#hatch-${uid})`" stroke="none" />
              <path v-for="(path, index) in view.paths" :key="`p${index}`" :d="path" stroke-width=".25" />
              <path v-for="(path, index) in view.hidden" :key="`o${index}`" :d="path" stroke-width=".1" stroke-dasharray="1.05 .5" />
              <path v-for="(path, index) in view.axes" :key="`e${index}`" :d="path" stroke-width=".1" stroke-dasharray="2.4 .45 .35 .45" />
              <text v-for="mark in view.marks" :key="`${mark.x}:${mark.y}`" :x="mark.x" :y="-mark.y - .8" font-size="1.8"
                text-anchor="middle" fill="currentColor" stroke="none">{{ mark.label }}</text>
            </g>
            <text :x="view.x" :y="view.labelY" font-size="3.3" text-anchor="middle" font-weight="700">{{ view.label }}</text>
          </g>
          <g v-if="showGuides" transform="translate(87 233) scale(2)" fill="none" stroke="#647077" stroke-width=".1">
            <g v-for="(arc, index) in arcs" :key="index">
              <path :d="polygonPath([arc.from, arc.center, arc.to], false)" />
              <circle :cx="arc.from[0]" :cy="-arc.from[1]" r=".22" fill="#424c50" />
              <circle :cx="arc.to[0]" :cy="-arc.to[1]" r=".22" fill="#424c50" />
              <text v-if="index % 2 === 0" :x="arc.center[0] + .5" :y="-arc.center[1] - .4"
                font-size="1.25" fill="#424c50" stroke="none">O{{ index + 1 }}</text>
            </g>
          </g>
          <g stroke="currentColor" stroke-width=".2" fill="none">
            <path :d="`M29 ${top}H85M29 233H${87 - half}M${87 - half} 234v13M${87 + half} 234v13M${87 + half} 233h61M111 ${233 - firstTier * 2}H149`" />
            <path :d="`M${208 - holeWidth} 317v14M${208 + holeWidth} 317v14M236 316h31M236 ${316 - piece.recess.depth * 2}h31`" />
            <path v-if="piece.crown" :d="`M${208 + 2 * piece.crown.outer} ${233 - 2 * piece.crown.tip}H260M${208 + 2 * piece.crown.outer} ${233 - 2 * piece.crown.floor}H260`" />
          </g>
          <g v-for="dimension in dimensions" :key="`${dimension.x1}:${dimension.y1}`">
            <line :x1="dimension.x1" :x2="dimension.x2" :y1="dimension.y1" :y2="dimension.y2" stroke="currentColor" stroke-width=".2"
              :marker-start="`url(#arrow-${uid})`" :marker-end="`url(#arrow-${uid})`" />
            <text :x="dimension.x" :y="dimension.y" font-size="3.3" text-anchor="middle"
              :transform="dimension.turn ? `rotate(-90 ${dimension.x} ${dimension.y})` : undefined">{{ dimension.label }}</text>
          </g>
          <text v-if="piece.mitre" x="208" y="96" font-size="3.2" text-anchor="middle">Plano {{ piece.mitre.angle }}° · semiejes de la mitra {{ piece.mitre.a }} × {{ piece.mitre.b }}</text>
          <text v-if="piece.head" x="208" y="194" font-size="3.2" text-anchor="middle">Espesor de cabeza {{ piece.head.thickness }}</text>
          <text v-if="piece.cross" x="208" y="102" font-size="3.2" text-anchor="middle">Espesor de cruz {{ piece.cross.thickness }}</text>
          <text x="25" y="380" font-size="3.2">Radios de acuerdo {{ radii }}</text>
          <path d="M20 384h267M20 396h267M180 384v26M229 384v26M258 384v26" stroke="currentColor" stroke-width=".25" fill="none" />
          <text x="25" y="392" font-size="4.3" font-weight="700">{{ piece.name }} · Serie de competición</text>
          <text x="25" y="404" font-size="3.5">GeoDietrix Studio · Dibujo técnico</text>
          <text x="184" y="392" font-size="3.4">Escala 2:1</text>
          <text x="184" y="404" font-size="3.4">Rayado 45°</text>
          <text x="233" y="392" font-size="3.4">A3</text>
          <text x="233" y="404" font-size="3.4">mm</text>
          <text x="262" y="392" font-size="3.4">{{ piece.order }}/6</text>
          <text x="262" y="404" font-size="3.4">Ejercicio</text>
        </svg>
      </template>
    </details>
  </div>
</template>
