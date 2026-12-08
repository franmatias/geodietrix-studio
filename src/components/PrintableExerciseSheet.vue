<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import type { SolidExercise } from '../content/solid-exercises'
import { localizeText, type Exercise } from '../domain/exercise'
import { exercisePrintProject, orthographicSheets, projectSheet, solidSheets, type PrintDrawing, type PrintStroke } from '../domain/printable-drawing'
import { axes } from '../domain/solid'

const props=defineProps<{ exercise?:Exercise; solid?:SolidExercise; locale?:string }>()
const mode=ref<'practica'|'solucion'>('practica')
const opened=ref(false)
const pageIndex=ref(0)
const sheet=ref<SVGSVGElement>()
const id=useId()
watch([mode,()=>props.locale],()=>{pageIndex.value=0})
const translated=(text:Record<string,string>)=>localizeText(text,props.locale??'es')
const filename=computed(()=>props.exercise?.id??props.solid?.id)
const title=computed(()=>props.exercise?translated(props.exercise.meta.title):props.solid?.title??'')
const difficulty=computed(()=>props.exercise
  ? ({basico:'Básico',intermedio:'Intermedio',avanzado:'Avanzado'})[props.exercise.meta.difficulty] : props.solid?.level)
const solved=computed(()=>mode.value==='solucion')

// Use physical line widths and paginate the text before allocating space to the construction.
function wrap(text:string,millimetres:number,fontSize:number) {
  const width=(value:string)=>Array.from(value).reduce((sum,c)=>sum+(/[ilíI.,:;!' ]/.test(c)?.27:/[MW@%]/.test(c)?.85:.56)*fontSize,0)
  return text.replaceAll('\r','').split('\n').flatMap(paragraph=>{
    const lines:string[]=[]
    let remaining=paragraph.trim()
    while(remaining) {
      if(width(remaining)<=millimetres) {lines.push(remaining);break}
      const characters=Array.from(remaining)
      let end=1
      while(end<characters.length&&width(characters.slice(0,end+1).join(''))<=millimetres) end++
      const cut=characters.slice(0,end).join('')
      const space=cut.lastIndexOf(' ')
      const split=space>0?space:cut.length
      lines.push(remaining.slice(0,split))
      remaining=remaining.slice(split).trimStart()
    }
    return lines.length?lines:['']
  })
}

const titleLines=computed(()=>{
  const lines=wrap(title.value,176,4.4)
  return lines.length>3?[...lines.slice(0,2),lines[2].slice(0,-1)+'…']:lines
})
const bodyTop=computed(()=>28+titleLines.value.length*5.1)
const rows=computed(()=>{
  const exercise=props.exercise
  const values=exercise?.statement.data?.map(({label,value,unit})=>
    `${translated(label)}: ${typeof value==='number'?Number(value).toLocaleString(props.locale??'es'):value}${unit==='mm'?' mm':unit==='deg'?'°':''}`)??[]
  const written=exercise?translated(exercise.statement.text):props.solid?.statement??''
  const section=props.solid?.section
  if(section) values.push(`Plano de corte: ${axes[section.axis]} = ${section.at}. Conservar ${axes[section.axis]} ${section.keep==='low'?'<':'≥'} ${section.at}.`)
  return wrap([written,...values].join('\n'),176,3.05)
})
const pages=computed(()=>{
  const all=rows.value
  const finalRows=Math.max(8,Math.min(18,Math.floor((119-bodyTop.value)/4.3)))
  if(all.length<=finalRows) return [all]
  const fullRows=Math.max(8,Math.floor((245-bodyTop.value)/4.3))
  const preceding=all.slice(0,-finalRows)
  return [...Array.from({length:Math.ceil(preceding.length/fullRows)},(_,i)=>preceding.slice(i*fullRows,(i+1)*fullRows)),all.slice(-finalRows)]
})
const pageRows=computed(()=>pages.value[pageIndex.value]??[])
const lastPage=computed(()=>pageIndex.value===pages.value.length-1)
const drawingY=computed(()=>Math.max(64,bodyTop.value+pageRows.value.length*4.3+10))
const drawingHeight=computed(()=>249-drawingY.value)

const solution=computed(()=>props.exercise?exercisePrintProject(props.exercise,solved.value):null)
const drawings=computed<PrintDrawing[]>(()=>{
  if(props.solid) return solidSheets(props.solid.model,props.solid.section??null,solved.value,props.solid.shapes)
  const views=props.exercise?.statement.views
  if(views&&!solved.value) return orthographicSheets([...views].sort((a,b)=>['front','left','top'].indexOf(a.kind)-['front','left','top'].indexOf(b.kind)))
  const result=solution.value
  if(!result) return []
  const {project,bounds,profile}=result
  const k=Math.min(170/(bounds.maxX-bounds.minX),(drawingHeight.value-14)/(bounds.maxY-bounds.minY))
  return [projectSheet(project,bounds,profile,1/k)]
})
const tiles=computed(()=>{
  if(!lastPage.value) return []
  const single=drawings.value.length===1
  const w=single?178:86,h=single?drawingHeight.value:drawingHeight.value/2-2
  const commonScale=Math.min(...drawings.value.slice(0,3).map(({bounds})=>Math.min(
    (w-8)/(bounds.maxX-bounds.minX),(h-13)/(bounds.maxY-bounds.minY))))
  return drawings.value.map((drawing,i)=>{
    const {bounds:b,title}=drawing
    const x=16+(single?0:i%2*92),y=drawingY.value+(single?0:Math.floor(i/2)*(h+4))
    const k=i===3?Math.min((w-8)/(b.maxX-b.minX),(h-13)/(b.maxY-b.minY)):commonScale
    const center=[x+w/2-(b.minX+b.maxX)/2*k,y+4+h/2-(b.minY+b.maxY)/2*k]
    return {drawing,title:title??(solved.value?'Construcción resuelta':'Datos gráficos y espacio de trazado'),x,y,w,h,k,center}
  })
})
function pen(stroke:PrintStroke) {
  return stroke.width??(stroke.tone==='guide'||stroke.tone==='axis'?.22:stroke.tone==='point'?0:.44)
}

function download() {
  if(!sheet.value||!filename.value) return
  const contents=new XMLSerializer().serializeToString(sheet.value)
  const url=URL.createObjectURL(new Blob([contents],{type:'image/svg+xml;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=url
  a.download=`${filename.value}-${mode.value}-A4${pages.value.length>1?`-${pageIndex.value+1}`:''}.svg`
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
</script>

<template>
  <details class="printable-exercise-sheet" @toggle="opened = ($event.currentTarget as HTMLDetailsElement).open">
    <summary>Lámina técnica A4</summary>
    <template v-if="opened">
    <div class="sheet-actions" role="group" aria-label="Versión de la lámina">
      <button type="button" class="site-button" :aria-pressed="!solved" @click="mode='practica'">Práctica</button>
      <button type="button" class="site-button" :aria-pressed="solved" @click="mode='solucion'">Solución</button>
      <button type="button" class="site-button primary" @click="download">Descargar A4 (SVG)</button>
    </div>
    <div v-if="pages.length > 1" class="sheet-actions" role="group" aria-label="Páginas de la lámina">
      <button type="button" class="site-button" :disabled="pageIndex === 0" @click="pageIndex--">Anterior</button>
      <span>Página {{ pageIndex + 1 }} de {{ pages.length }}</span>
      <button type="button" class="site-button" :disabled="lastPage" @click="pageIndex++">Siguiente</button>
    </div>
    <p>Imprime al 100 %. Conserva las cotas del enunciado al trasladar el dibujo.</p>
    <svg ref="sheet" width="210mm" height="297mm" viewBox="0 0 210 297" role="img"
      :aria-label="`Lámina de ${solved?'solución':'práctica'} · ${title}`">
      <title>{{ title }}</title>
      <rect width="210" height="297" fill="#ffffff"/>
      <g fill="#191c1e" font-family="sans-serif">
        <path d="M10 10H200V287H10Z M10 260H200 M10 275H200 M140 260V287 M171 260V287"
          fill="none" stroke="#1b2122" stroke-width=".27" />
        <text x="16" y="18.5" font-size="3.1">{{ solved?'SOLUCIÓN':'PRÁCTICA' }} · {{ difficulty }}</text>
        <text v-for="(row,i) in titleLines" :key="`title${i}`" x="16" :y="28+i*5.1" font-size="4.4" font-weight="bold">{{ row }}</text>
        <line x1="16" :y1="bodyTop-1.6" x2="194" :y2="bodyTop-1.6" stroke="#aab1b3" stroke-width=".23" />
        <text v-for="(row,i) in pageRows" :key="`line${i}`" x="16" :y="bodyTop+4.4+i*4.3" font-size="3.05">{{ row }}</text>
        <g v-for="(tile,i) in tiles" :key="i">
          <defs>
            <pattern :id="`${id}-hatch-${i}`" :width="2.4/tile.k" :height="2.4/tile.k" patternUnits="userSpaceOnUse">
              <path :d="`M0 ${2.4/tile.k}L${2.4/tile.k} 0`" fill="none" stroke="#656d70" :stroke-width=".23/tile.k" />
            </pattern>
            <template v-for="(stroke,j) in tile.drawing.strokes" :key="j">
              <pattern v-if="stroke.hatch" :id="`${id}-custom-hatch-${i}-${j}`" :width="stroke.hatch.spacing" :height="stroke.hatch.spacing"
                patternUnits="userSpaceOnUse" :patternTransform="`rotate(${-stroke.hatch.angle})`">
                <path :d="`M0 ${stroke.hatch.spacing/2}H${stroke.hatch.spacing}`" :stroke="stroke.fill??'#171a1b'" stroke-width=".25" />
              </pattern>
            </template>
            <clipPath :id="`${id}-frame-${i}`"><rect :x="tile.x" :y="tile.y+9" :width="tile.w" :height="tile.h-9" /></clipPath>
          </defs>
          <rect :x="tile.x" :y="tile.y" :width="tile.w" :height="tile.h" fill="none" stroke="#c1c5c6" stroke-width=".21"/>
          <text :x="tile.x+3" :y="tile.y+5.4" font-size="2.85" font-weight="bold">{{ tile.title }}</text>
          <g :clip-path="`url(#${id}-frame-${i})`">
            <g :transform="`translate(${tile.center.join(' ')}) scale(${tile.k})`">
              <path v-for="(stroke,j) in tile.drawing.strokes" :key="j" :d="stroke.path"
                :stroke="stroke.tone==='guide'||stroke.tone==='axis'?'#6a7275':'#171a1b'" :stroke-width="pen(stroke)/tile.k"
                :stroke-dasharray="(stroke.dash??(stroke.tone==='axis'?'5 1 .8 1':'')).split(' ').filter(Boolean).map(n=>Number(n)/tile.k).join(' ')||undefined"
                :fill="stroke.hatch?`url(#${id}-custom-hatch-${i}-${j})`:stroke.fill==='hatch'?`url(#${id}-hatch-${i})`:stroke.fill??(stroke.tone==='point'?'#171a1b':'none')"
                :opacity="stroke.opacity" stroke-linecap="round" stroke-linejoin="round" />
              <text v-for="(label,j) in tile.drawing.labels" :key="j" :x="label.at[0]" :y="label.at[1]"
                :transform="label.rotate?`rotate(${label.rotate} ${label.at.join(' ')})`:undefined"
                :font-size="2.8/tile.k" :text-anchor="label.side==='middle'?'middle':'start'"
                fill="#171a1b" stroke="#fff" :stroke-width=".5/tile.k" paint-order="stroke">{{ label.text }}</text>
            </g>
          </g>
        </g>
        <path d="M16 254.8h50m-50 -1.6v3.2m50 -3.2v3.2" fill="none" stroke="#1b2122" stroke-width=".25" />
        <text x="70" y="255.8" font-size="2.6">Control de impresión · 50 mm</text>
        <text x="16" y="269" font-size="3.2" font-weight="bold">GeoDietrix Studio</text>
        <text x="16" y="282" font-size="2.8">{{ solved?'Cotas según el enunciado':'Nombre y grupo ................................................................' }}</text>
        <text x="145" y="269" font-size="3">Ilustración</text>
        <text x="145" y="282" font-size="2.7">Escala ajustada</text>
        <text x="176" y="269" font-size="3">DIN A4</text>
        <text x="176" y="282" font-size="2.7">Hoja {{ pageIndex+1 }} / {{ pages.length }}</text>
      </g>
    </svg>
    </template>
  </details>
</template>

<style scoped>
.printable-exercise-sheet { margin-block: 1rem; }
.printable-exercise-sheet summary { cursor: pointer; font-weight: 650; }
.printable-exercise-sheet svg { display: block; width: min(100%, 42rem); height: auto; margin: .8rem auto 0; border: 1px solid var(--divider); }
.sheet-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-block: .8rem; }
.sheet-actions [aria-pressed="true"] { border-color: var(--accent); color: var(--accent); }
</style>
