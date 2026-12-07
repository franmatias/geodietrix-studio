<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import WorkshopInstrument from '../components/WorkshopInstrument.vue'
import { add, dot, mul, sub, type Point } from '../content/plane-construction'
import {
  angleTargets, angularDistance, axisDistance, bearing, briefing, contactLine, coupling, draftingTrianglesOverlap, evaluateBoard, healthDebris,
  healthGuides, healthOutline, hitMark, insideSlot, lineMark, linkTemplate, measure, measureTemplate,
  normalizeAngle, paper, paperToPose, poseToPaper, projectOn, radial, svgMark, turnGap,
  type Challenge, type CompassArc, type Hardness, type Mark, type Pose, type Segment, type Tool,
} from '../domain/drafting-board'

const instrumentList: {id:Tool; label:string; key:string; icon:string}[] = [
  {id:'escuadra',label:'Escuadra',key:'E',icon:'◿'},{id:'cartabon',label:'Cartabón',key:'T',icon:'◺'},
  {id:'compas',label:'Compás',key:'C',icon:'⌖'},{id:'regla',label:'Regla',key:'R',icon:'▱'},
  {id:'escalimetro',label:'Escalímetro',key:'S',icon:'△'},{id:'transportador',label:'Transportador',key:'G',icon:'◠'},
  {id:'lapiz',label:'Lápiz',key:'L',icon:'✎'},{id:'goma',label:'Goma',key:'B',icon:'▰'},
  {id:'plantilla',label:'Plantilla',key:'M',icon:'▤'},{id:'cepillo',label:'Cepillo',key:'P',icon:'☷'},
  {id:'puente',label:'Puente de papel',key:'H',icon:'▧'},
]
const basePoses:Record<Tool,Pose> = {
  escuadra:{at:[83,157],angle:0},cartabon:{at:[136,129],angle:45},
  compas:{at:[108,122],angle:20},regla:{at:[63,84],angle:0},escalimetro:{at:[68,80],angle:0},
  transportador:{at:[170,125],angle:0},lapiz:{at:[22,16],angle:0},goma:{at:[30,178],angle:15},
  plantilla:{at:[49,143],angle:0},cepillo:{at:[44,168],angle:-12},puente:{at:[236,51],angle:0},
}
const active=ref<Tool>('escuadra')
const challenge=ref<Challenge>('libre')
const poses=reactive(structuredClone(basePoses))
const anchored=ref(false)
const coupled=ref(false)
const quarter=ref(false)
const slide=ref(42)
const edge=ref<'base'|'lateral'>('base')
const combination=ref<75|105>()
const radius=ref(24)
const previewOnly=ref(false)
const readScale=ref(50)
const bridge=ref(false)
const shielding=ref(false)
const grid=ref(false)
const snapping=ref(true)
const pans=ref(false)
const openPanel=ref(true)
const hardness=ref<Hardness>('HB')
const board=ref<SVGSVGElement>()
const near=ref<Point>()
const ghost=ref<Mark>()
const previewArc=ref<CompassArc>()
const hint=ref('Arrastra el instrumento por el cuerpo o empieza un trazo en el papel.')
const zoom=ref(1)
const offset=ref<Point>([0,0])
const marks=ref<Mark[]>([])
const debris=ref<Point[]>([])
const smudges=ref<Point[]>([])
const protectedErase=ref(0)
const usedProtractor=ref(false)
const measuredAngle=ref(false)
const scaleRead=ref(false)
const distance=ref<number|null>(null)
const angleAnswer=ref<number|null>(null)
const attempted=ref(false)
const cleaning=ref(false)
const history: {marks:Mark[];debris:Point[];smudges:Point[];protectedErase:number}[] = []
const historyLength=ref(0)

type Gesture =
  | {kind:'pan';id:number;x:number;y:number;offset:Point}
  | {kind:'move'|'rotate'|'radius';id:number;tool:Tool;start:Point;pose:Pose;slide:number;radius:number}
  | {kind:'line';id:number;start:Point;edge?:[Point,Point]}
  | {kind:'arc';id:number;c:Point;start:number;previous:number;sweep:number;radius:number;lead:Hardness}
  | {kind:'wipe';id:number;last:Point}
let gesture:Gesture|undefined

const lens=computed(()=>[-18+offset.value[0]+166.5*(1-1/zoom.value),
  -15+offset.value[1]+120*(1-1/zoom.value),333/zoom.value,240/zoom.value])
const lensText=computed(()=>lens.value.join(' '))
const activePose=computed(()=>active.value==='escuadra'&&anchored.value&&coupled.value
  ? coupling(poses.cartabon,slide.value,quarter.value) : poses[active.value])
const displayedTools=computed(()=>{
  const tools:Tool[]=[]
  if(anchored.value||active.value==='cartabon') tools.push('cartabon')
  if(shielding.value||active.value==='plantilla') tools.push('plantilla')
  if(bridge.value||active.value==='puente') tools.push('puente')
  if(active.value!=='lapiz'&&!tools.includes(active.value)) tools.push(active.value)
  return tools
})
const clean=computed(()=>Math.max(0,100-3*debris.value.length-5*smudges.value.length))
const checks=computed(()=>evaluateBoard(challenge.value,{marks:marks.value,debris:debris.value,smudges:smudges.value,
  protectedErase:protectedErase.value,usedProtractor:usedProtractor.value,measuredAngle:measuredAngle.value,
  scaleRead:scaleRead.value,distance:distance.value,angle:angleAnswer.value}))
const status=computed(()=>checks.value.length&&checks.value.every(check=>check.pass))
const guides=computed<Segment[]>(()=>{
  if(challenge.value==='angulos') return angleTargets.map(item=>lineMark(item.point,add(item.point,[49,0]),'2H'))
  if(challenge.value==='enlace') return [lineMark(...linkTemplate.line)]
  if(challenge.value==='medidas') return [lineMark(...measureTemplate.segment),
    lineMark(measureTemplate.origin,add(measureTemplate.origin,[measureTemplate.arm,0])),
    lineMark(measureTemplate.origin,radial(measureTemplate.origin,measureTemplate.arm,measureTemplate.angle))]
  return []
})
const namedPoints=computed<{at:Point; label:string}[]>(()=>{
  if(challenge.value==='angulos') return angleTargets.map(({point},i)=>({at:point,label:['A','B'][i]}))
  if(challenge.value==='enlace') return [{at:linkTemplate.c,label:'O'}]
  if(challenge.value==='medidas') return [{at:measureTemplate.segment[0],label:'A'},{at:measureTemplate.segment[1],label:'B'},
    {at:measureTemplate.origin,label:'O'}]
  return []
})
const protractorReading=computed(()=>{
  if(active.value!=='transportador'||!near.value||measure(activePose.value.at,near.value)<4) return undefined
  const angle=normalizeAngle(bearing(activePose.value.at,near.value)-activePose.value.angle)
  return angle<=180 ? angle : undefined
})
const compassHeading=computed(()=>ghost.value?.type==='arc'?ghost.value.start+ghost.value.sweep:
  previewArc.value?previewArc.value.start+previewArc.value.sweep:poses.compas.angle)

const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,value))
const rounded=(value:number)=>Math.round(value*10)/10
const inPaper=([x,y]:Point)=>x>=0&&y>=0&&x<=paper.width&&y<=paper.height
const paperPoint=([x,y]:Point):Point=>[clamp(x,0,paper.width),clamp(y,0,paper.height)]

function choose(tool:Tool) {
  active.value=tool
  ghost.value=undefined
  if(tool==='transportador') usedProtractor.value=true
  if(tool==='plantilla') shielding.value=true
  if(tool==='puente') bridge.value=true
}

function restart(mode=challenge.value) {
  challenge.value=mode
  Object.assign(poses,structuredClone(basePoses))
  marks.value=mode==='limpieza'?[...healthOutline,...healthGuides]:[]
  debris.value=mode==='limpieza'?[...healthDebris]:[]
  smudges.value=[]; protectedErase.value=0; usedProtractor.value=false; measuredAngle.value=false; scaleRead.value=false
  distance.value=null; angleAnswer.value=null; attempted.value=false
  anchored.value=false; coupled.value=false; quarter.value=false; slide.value=42; edge.value='base'
  combination.value=undefined; previewOnly.value=false; previewArc.value=undefined; radius.value=24; hardness.value='HB'
  shielding.value=false; bridge.value=false; readScale.value=50; pans.value=false
  ghost.value=undefined; gesture=undefined; cleaning.value=false; history.length=0; historyLength.value=0
  choose(({libre:'escuadra',paralelas:'cartabon',angulos:'escuadra',enlace:'lapiz',medidas:'escalimetro',limpieza:'plantilla'} as const)[mode])
  hint.value=mode==='limpieza'?'Desliza la plantilla sobre una auxiliar. Borra por la ranura o pulsa «Borrar por las ranuras».':'Arrastra para colocar el instrumento. El papel está graduado en milímetros.'
}

function remember() {
  history.push({marks:[...marks.value],debris:[...debris.value],smudges:[...smudges.value],protectedErase:protectedErase.value})
  if(history.length>60) history.shift()
  historyLength.value=history.length
}

function undo() {
  const last=history.pop()
  if(!last) return
  marks.value=last.marks; debris.value=last.debris; smudges.value=last.smudges
  protectedErase.value=last.protectedErase; historyLength.value=history.length
  hint.value='Última operación deshecha.'
}

function coordinates(event:PointerEvent|WheelEvent):Point {
  const matrix=board.value?.getScreenCTM()
  if(!matrix) return [0,0]
  const local=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse())
  return [local.x,local.y]
}

function closestSnap(p:Point) {
  if(!snapping.value) return p
  const points=[...namedPoints.value.map(item=>item.at),...guides.value.flatMap(s=>[s.a,s.b]),
    ...marks.value.flatMap(s=>s.type==='line'?[s.a,s.b]:s.type==='arc'?[s.c,radial(s.c,s.radius,s.start),radial(s.c,s.radius,s.start+s.sweep)]:[s.a])]
  for(const s of [...guides.value,...marks.value.filter((s):s is Segment=>s.type==='line')]) points.push(projectOn(p,s.a,s.b,true))
  let closest=p, distance=3.2
  for(const candidate of points){
    const gap=measure(candidate,p)
    if(gap<distance) {closest=candidate;distance=gap}
  }
  return closest
}

function anchor() {
  anchored.value=!anchored.value
  if(!anchored.value) { poses.escuadra=coupled.value?coupling(poses.cartabon,slide.value,quarter.value):poses.escuadra; coupled.value=false }
  hint.value=anchored.value?'Cartabón fijo. Activa Ancla y Patín para deslizar la escuadra.':'Cartabón liberado.'
}
function attach() {
  if(!anchored.value) anchor()
  coupled.value=!coupled.value
  if(!coupled.value) poses.escuadra=coupling(poses.cartabon,slide.value,quarter.value)
  combination.value=undefined
  choose('escuadra')
  hint.value=coupled.value?'Patín acoplado. Desliza la escuadra y elige qué cateto usas para trazar.':'Patín desacoplado.'
}
function turnSquare() {
  if(coupled.value) { quarter.value=!quarter.value; return }
  poses.escuadra.angle=normalizeAngle(poses.escuadra.angle+90)
}
function combine(value:75|105) {
  if(coupled.value) attach()
  const target=angleTargets.find(item=>item.angle===value)!
  choose('escuadra')
  combination.value=value; edge.value='base'; anchored.value=true
  poses.cartabon={at:add(target.point,[13,0]),angle:value-45}
  poses.escuadra={at:challenge.value==='angulos'?target.point:poses.escuadra.at,angle:value}
  hint.value=`Escuadra 45° + cartabón ${value-45}°. Traza por el cateto realzado.`
}

function hold(event:PointerEvent) {
  board.value?.setPointerCapture(event.pointerId)
}
function beginPan(event:PointerEvent) {
  gesture={kind:'pan',id:event.pointerId,x:event.clientX,y:event.clientY,offset:[...offset.value]}
  hold(event)
}
function toolDrag(tool:Tool,event:PointerEvent,action:'move'|'rotate'|'radius') {
  if(gesture) return
  if(pans.value||event.button===1||event.altKey) { beginPan(event);return }
  if(event.button!==0) return
  if(tool==='cartabon'&&anchored.value) {hint.value='El cartabón está anclado.';return}
  choose(tool)
  gesture={kind:action,id:event.pointerId,tool,start:coordinates(event),pose:{...activePose.value},slide:slide.value,radius:radius.value}
  hold(event)
}

function traceEdge():[Point,Point]|undefined {
  if(active.value==='escuadra') return contactLine(activePose.value,edge.value)
  if(active.value==='cartabon') return [poses.cartabon.at,poseToPaper(poses.cartabon,edge.value==='base'?[90,0]:[0,-90/Math.sqrt(3)])]
  if(active.value==='regla'||active.value==='escalimetro') return [activePose.value.at,poseToPaper(activePose.value,[150,0])]
  return undefined
}
const currentEdge=computed(traceEdge)
const edgeAngle=computed(()=>{
  const current=currentEdge.value
  if(current) return normalizeAngle(bearing(...current))%180
  return undefined
})

function moveMark(p:Point) {
  if(active.value==='cepillo') {
    debris.value=debris.value.filter(at=>measure(p,at)>15)
    smudges.value=smudges.value.filter(at=>measure(p,at)>15)
    return
  }
  const masked=shielding.value&&(active.value==='plantilla'||active.value==='goma')
  if(masked&&!insideSlot(poses.plantilla,p)) return
  if(active.value!=='goma'&&!masked) return
  const removed:Mark[]=[]
  marks.value=marks.value.filter(s=>{
    const entire=!masked||(s.type==='line'&&insideSlot(poses.plantilla,s.a)&&insideSlot(poses.plantilla,s.b)
      &&insideSlot(poses.plantilla,mul(add(s.a,s.b),.5)))
    if(entire&&hitMark(s,p,masked?3:6)) {removed.push(s);return false}
    return true
  })
  if(removed.length) {
    if(masked) protectedErase.value+=removed.filter(s=>s.lead==='2H').length
    debris.value.push(...[[-1,1],[1,.5],[1.5,-1],[-2,-.8]].map(delta=>add(p,delta as Point)).filter(inPaper))
  }
}

function clearSlots() {
  remember()
  const template=poses.plantilla
  for(const y of [-8,0,8]) {
    for(let x=-9;x<=9;x+=3) moveMark(poseToPaper(template,[x,y]))
  }
  hint.value='Se han borrado los trazos accesibles por las ranuras.'
}

function begin(event:PointerEvent) {
  if(gesture) return
  if(pans.value||event.button===1||event.altKey) {beginPan(event);return}
  if(event.button!==0) return
  const p=coordinates(event)
  if(!inPaper(p)) return
  const id=event.pointerId
  if(active.value==='compas') {
    const c=poses.compas.at
    const start=bearing(c,p)
    previewArc.value=undefined
    gesture={kind:'arc',id,c,start,previous:start,sweep:0,radius:radius.value,lead:hardness.value}
  } else if(active.value==='goma'||active.value==='plantilla'||active.value==='cepillo') {
    remember();moveMark(p);cleaning.value=true
    gesture={kind:'wipe',id,last:p}
  } else if(active.value!=='transportador'&&active.value!=='puente') {
    const edgeLine=traceEdge()
    if(edgeLine&&measure(p,projectOn(p,...edgeLine,true))>11) {hint.value='Acerca el lápiz al canto realzado del instrumento.';return}
    const start=edgeLine?projectOn(closestSnap(p),...edgeLine,true):closestSnap(p)
    gesture={kind:'line',id,start,edge:edgeLine}
  } else return
  hold(event)
}

function move(event:PointerEvent) {
  const p=coordinates(event);near.value=p
  if(gesture?.id!==event.pointerId) return
  const g=gesture
  if(g.kind==='pan') {
    const factor=lens.value[2]/Math.max(1,board.value?.getBoundingClientRect().width??1)
    offset.value=add(g.offset,[(g.x-event.clientX)*factor,(g.y-event.clientY)*factor])
  }
  if(g.kind==='move') {
    if(g.tool==='escuadra'&&coupled.value&&anchored.value) {
      const direction=radial([0,0],1,poses.cartabon.angle-30)
      slide.value=clamp(g.slide+dot(sub(p,g.start),direction),-18,104)
    } else {
      const at=paperPoint(closestSnap(add(g.pose.at,sub(p,g.start))))
      if(g.tool==='escuadra'&&anchored.value) {
        const base=poseToPaper(poses.cartabon,[0,-90/Math.sqrt(3)])
        const direction=radial([0,0],1,poses.cartabon.angle-30)
        const tip=poseToPaper({at,angle:g.pose.angle},[68,0])
        const along=clamp(dot(sub(tip,base),direction),0,103.9)
        if(snapping.value&&measure(tip,add(base,mul(direction,along)))<5) {
          slide.value=along;g.slide=along;g.start=p;coupled.value=true;quarter.value=false;combination.value=undefined
          hint.value='La escuadra se ha acoplado al cartabón.'
        } else if(draftingTrianglesOverlap(poses.cartabon,{at,angle:g.pose.angle})) {
          hint.value='Los instrumentos están en contacto. Desliza la escuadra por el borde.'
        } else poses[g.tool].at=at
      } else poses[g.tool].at=at
    }
  }
  if(g.kind==='rotate') {
    if(g.tool==='escuadra'&&coupled.value) return
    const next=g.pose.angle+turnGap(bearing(g.pose.at,g.start),bearing(g.pose.at,p))
    const angle=normalizeAngle(snapping.value?Math.round(next):next)
    if(g.tool==='escuadra'&&anchored.value&&draftingTrianglesOverlap(poses.cartabon,{at:g.pose.at,angle})) return
    poses[g.tool].angle=angle
    if(g.tool==='escuadra') combination.value=undefined
  }
  if(g.kind==='radius') radius.value=clamp(rounded(g.radius+measure(poses.compas.at,p)-measure(poses.compas.at,g.start)),3,125)
  if(g.kind==='line') {
    const b=g.edge?projectOn(closestSnap(paperPoint(p)),...g.edge,true):closestSnap(paperPoint(p))
    ghost.value={type:'line',a:g.start,b,lead:hardness.value,tool:active.value,
      coupled:active.value==='escuadra'&&anchored.value&&coupled.value,combination:combination.value}
  }
  if(g.kind==='arc') {
    const current=bearing(g.c,p)
    g.sweep=clamp(g.sweep+turnGap(g.previous,current),-360,360);g.previous=current
    ghost.value={type:'arc',c:g.c,radius:g.radius,start:g.start,sweep:g.sweep,lead:g.lead}
  }
  if(g.kind==='wipe'&&measure(g.last,p)>1) {
    const count=Math.ceil(measure(g.last,p)/3)
    for(let i=1;i<=count;i++) moveMark(add(g.last,mul(sub(p,g.last),i/count)))
    g.last=p
  }
}

function stain(mark:Mark) {
  if(!debris.value.length) return
  const dirty=debris.value.filter(p=>{
    if(bridge.value) {const [x,y]=paperToPose(poses.puente,p);if(Math.abs(x)<45&&Math.abs(y)<25) return false}
    return hitMark(mark,p,3)
  })
  if(dirty.length) { smudges.value.push(...dirty);hint.value='El lápiz ha arrastrado virutas. Pasa el cepillo antes de seguir.' }
}
function finish(event:PointerEvent,cancelled=false) {
  if(gesture?.id!==event.pointerId) return
  const g=gesture, mark=ghost.value
  gesture=undefined;ghost.value=undefined;cleaning.value=false
  if(cancelled) return
  if(g.kind==='line') {
    if(active.value==='regla'||active.value==='escalimetro') {
      remember()
      if(mark?.type==='line'&&measure(mark.a,mark.b)>5) {
        smudges.value.push(g.start);hint.value='¡Error de oficio! La regla mide, la escuadra y el cartabón trazan.'
      } else {
        marks.value.push({type:'tick',a:g.start,lead:'2H',angle:activePose.value.angle})
        hint.value='Micro-muesca de medición marcada.'
      }
    } else if(mark?.type==='line'&&measure(mark.a,mark.b)>.8) {
      remember();stain(mark);marks.value.push(mark)
    }
  }
  if(g.kind==='arc') {
    if(mark?.type==='arc'&&Math.abs(mark.sweep)>.8) {
      if(previewOnly.value) {previewArc.value=mark;hint.value='Giro fantasma listo. Apoya la mina para repetirlo o calcarlo.'}
      else {remember();stain(mark);marks.value.push(mark)}
    } else {
      const p=paperPoint(closestSnap(coordinates(event)))
      poses.compas.at=p
      if(!previewOnly.value) {remember();marks.value.push({type:'pin',a:p,lead:'2H'})}
      hint.value='Aguja colocada. Arrastra alrededor del centro para girar el compás.'
    }
  }
}

function commitPreview() {
  if(!previewArc.value) return
  remember();stain(previewArc.value);marks.value.push({...previewArc.value,lead:hardness.value})
  previewArc.value=undefined;previewOnly.value=false
}

function rotate(delta:number) {
  if(active.value==='cartabon'&&anchored.value) return
  if(active.value==='escuadra'&&coupled.value) {turnSquare();return}
  poses[active.value].angle=normalizeAngle(poses[active.value].angle+delta)
  if(active.value==='escuadra') combination.value=undefined
}
function wheel(event:WheelEvent) {
  if((event.target as HTMLElement).closest('[data-radius-wheel]')) {
    radius.value=clamp(rounded(radius.value+(event.deltaY>0?-.5:.5)),3,125);return
  }
  if(!event.ctrlKey&&(event.target as HTMLElement).closest('.drafting-instrument')) {
    rotate(event.deltaY>0?-1:1);return
  }
  const at=coordinates(event), previous=zoom.value
  zoom.value=clamp(previous*Math.exp(-event.deltaY*.0015),.72,4.5)
  const center=add([148.5,105],offset.value)
  offset.value=add(offset.value,mul(sub(at,center),1-previous/zoom.value))
}
function resetView() {zoom.value=1;offset.value=[0,0]}
function readInstrument() {
  if(active.value==='escalimetro'){
    const [a,b]=measureTemplate.segment
    const [x,y]=paperToPose(poses.escalimetro,b)
    scaleRead.value=readScale.value===50&&measure(poses.escalimetro.at,a)<=1&&axisDistance(poses.escalimetro.angle,0)<=1&&Math.abs(y)<=1&&x>0
    hint.value=scaleRead.value?'Lee la graduación bajo B y registra el valor en metros.':'Alinea el cero con A, el canto con AB y selecciona 1:50.'
  }
  if(active.value==='transportador'){
    measuredAngle.value=measure(poses.transportador.at,measureTemplate.origin)<=1&&angularDistance(poses.transportador.angle,0)<=1
    hint.value=measuredAngle.value?'El goniómetro está alineado. Elige la escala que parte de 0° en el rayo horizontal.':'Centra la cruz en O y alinea el 0° con el rayo horizontal.'
  }
}
function keys(event:KeyboardEvent) {
  if((event.target as HTMLElement)?.closest('input,select,textarea,[contenteditable]')||event.ctrlKey||event.metaKey||event.altKey) return
  const key=event.key.toUpperCase()
  const tool=instrumentList.find(item=>item.key===key)
  if(tool) choose(tool.id)
  else if(key==='A') anchor()
  else if(key==='Q') turnSquare()
  else if(key==='Z') undo()
  else if(key.startsWith('ARROW')) {
    const delta:Record<string,Point>={ARROWLEFT:[-1,0],ARROWRIGHT:[1,0],ARROWUP:[0,-1],ARROWDOWN:[0,1]}
    if(active.value==='cartabon'&&anchored.value) return
    if(active.value==='escuadra'&&coupled.value) slide.value=clamp(slide.value+(key==='ARROWLEFT'||key==='ARROWUP'?-1:1),-18,104)
    else poses[active.value].at=paperPoint(add(poses[active.value].at,mul(delta[key],event.shiftKey ? .1 : 1)))
  } else return
  event.preventDefault()
}

onMounted(()=>window.addEventListener('keydown',keys))
onUnmounted(()=>window.removeEventListener('keydown',keys))
const label=(p:Point)=>`${rounded(p[0])}; ${rounded(p[1])}`
const measureAngleFormat=(value:number)=>`${rounded(value)}°`
const compassPose=(id:Tool) => id==='compas'?{at:poses.compas.at,angle:compassHeading.value}
  :id==='escuadra'&&anchored.value&&coupled.value?coupling(poses.cartabon,slide.value,quarter.value):poses[id]
</script>

<template>
  <main class="home-shell drafting-lab">
    <header class="drafting-header">
      <div><RouterLink to="/ayuda">← Ayuda</RouterLink><h1>Taller de dibujo técnico</h1></div>
      <button class="site-button" type="button" :aria-expanded="openPanel" @click="openPanel=!openPanel">{{ openPanel?'Plegar retos':'Abrir retos' }}</button>
    </header>
    <div class="drafting-layout" :class="{ 'drafting-layout-wide': !openPanel }">
      <section class="drafting-workspace" aria-label="Mesa de dibujo">
        <div class="drafting-rack" role="group" aria-label="Instrumental">
          <button v-for="tool in instrumentList" :key="tool.id" type="button" :title="`${tool.label} · ${tool.key}`"
            :aria-pressed="active===tool.id" @click="choose(tool.id)"><span aria-hidden="true">{{ tool.icon }}</span>{{ tool.label }}</button>
        </div>
        <div class="drafting-bar" role="group" aria-label="Papel y trazado">
          <button type="button" :aria-pressed="hardness==='2H'" @click="hardness='2H'">2H · 0,2 mm</button>
          <button type="button" :aria-pressed="hardness==='HB'" @click="hardness='HB'">HB · 0,5 mm</button>
          <button type="button" :aria-pressed="grid" @click="grid=!grid">Cuadrícula</button>
          <button type="button" :aria-pressed="snapping" @click="snapping=!snapping">Imán</button>
          <button type="button" :aria-pressed="pans" @click="pans=!pans">Paneo</button>
          <button type="button" @click="zoom=clamp(zoom/1.2,.72,4.5)" aria-label="Alejar">−</button>
          <button type="button" @click="zoom=clamp(zoom*1.2,.72,4.5)" aria-label="Acercar">+</button>
          <button type="button" @click="resetView">Ajustar hoja</button>
          <button type="button" :disabled="!historyLength" @click="undo">Deshacer</button>
        </div>
        <div class="drafting-options">
          <template v-if="active==='cartabon'||active==='escuadra'">
            <button type="button" :aria-pressed="anchored" @click="anchor">Anclar cartabón</button>
            <button type="button" :aria-pressed="coupled" @click="attach">Ancla y Patín</button>
            <button type="button" @click="turnSquare">Girar escuadra 90°</button>
            <label>Canto <select v-model="edge"><option value="base">Cateto base</option><option value="lateral">Cateto lateral</option></select></label>
            <button type="button" :aria-pressed="combination===75" @click="combine(75)">30° + 45°</button>
            <button type="button" :aria-pressed="combination===105" @click="combine(105)">60° + 45°</button>
          </template>
          <template v-if="active==='compas'">
            <label>Radio <input v-model.number="radius" type="number" min="3" max="125" step=".1" @change="radius=clamp(radius||3,3,125)"> mm</label>
            <button type="button" :aria-pressed="previewOnly" @click="previewOnly=!previewOnly">{{ previewOnly?'Giro fantasma activo':'Giro fantasma' }}</button>
            <button type="button" :disabled="!previewArc" @click="commitPreview">Apoyar mina</button>
          </template>
          <label v-else-if="active!=='lapiz'&&active!=='goma'&&active!=='cepillo'">Giro
            <input :value="rounded(normalizeAngle(activePose.angle))" type="number" min="0" max="360"
              :disabled="(active==='cartabon'&&anchored)||(active==='escuadra'&&coupled)"
              @change="rotate(Number(($event.target as HTMLInputElement).value)-normalizeAngle(activePose.angle))"> °
          </label>
          <label v-if="active==='escalimetro'">Escala <select v-model.number="readScale"><option v-for="scale in [100,200,50,20]" :key="scale" :value="scale">1:{{ scale }}</option></select></label>
          <button v-if="active==='escalimetro'||active==='transportador'" type="button" @click="readInstrument">Comprobar colocación</button>
          <button v-if="active==='plantilla'" type="button" @click="clearSlots">Borrar por las ranuras</button>
          <button v-if="bridge" type="button" @click="bridge=false;choose('lapiz')">Retirar puente de papel</button>
          <button v-if="shielding" type="button" @click="shielding=false;choose('lapiz')">Retirar plantilla</button>
        </div>
        <div class="drafting-surface" :class="{ 'drafting-pans': pans }">
          <svg ref="board" :viewBox="lensText" aria-label="Tablero interactivo con hoja A4" role="img"
            @pointerdown="begin" @pointermove="move" @pointerup="finish($event)" @pointercancel="finish($event,true)"
            @lostpointercapture="finish($event,true)" @wheel.prevent="wheel" @contextmenu.prevent>
            <defs>
              <pattern id="draft-grid-mm" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#99b8ba" stroke-width=".08" /></pattern>
              <pattern id="draft-grid-cm" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#72959b" stroke-width=".17" /></pattern>
              <linearGradient id="draft-paper" x2="1" y2="1"><stop stop-color="#fffefa"/><stop offset="1" stop-color="#f6f2e7"/></linearGradient>
              <clipPath id="draft-sheet-clip"><rect width="297" height="210"/></clipPath>
              <filter id="draft-paper-shadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="1" dy="2" stdDeviation="3" flood-opacity=".28"/></filter>
            </defs>
            <rect x="-4" y="-4" width="305" height="218" rx="1" fill="#8f9b9d" opacity=".6" />
            <rect width="297" height="210" rx=".2" fill="url(#draft-paper)" filter="url(#draft-paper-shadow)" />
            <g clip-path="url(#draft-sheet-clip)">
              <g v-if="grid" opacity=".75"><rect width="297" height="210" fill="url(#draft-grid-mm)"/><rect width="297" height="210" fill="url(#draft-grid-cm)"/></g>
              <g pointer-events="none">
                <path d="M10 8H289V202H10Z M184 202V180H289 M184 192H289 M257 192V202 M273 192V202" fill="none" stroke="#385058" stroke-width=".28"/>
                <text x="188" y="185" fill="#36525a" font-size="2.3" letter-spacing=".31">GEODIETRIX · TALLER DE DIBUJO</text>
                <text x="188" y="190" fill="#223941" font-size="3.3" font-weight="700">{{ briefing[challenge].title }}</text>
                <text x="188" y="198" fill="#37565e" font-size="2.5">Nombre / grupo</text>
                <text x="260" y="198" fill="#37565e" font-size="2.5">DIN A4</text>
                <text x="275" y="198" fill="#37565e" font-size="2.5">1 / 1</text>
                <path v-for="(mark,i) in guides" :key="`g${i}`" :d="svgMark(mark)" stroke="#517b7d" stroke-width=".32" fill="none"/>
                <circle v-if="challenge==='enlace'" :cx="linkTemplate.c[0]" :cy="linkTemplate.c[1]" :r="linkTemplate.outer" fill="none" stroke="#517b7d" stroke-width=".32"/>
                <g v-for="point in namedPoints" :key="point.label" :transform="`translate(${point.at.join(' ')})`"><path d="M-1.6 0H1.6M0 -1.6V1.6" stroke="#3b747a" stroke-width=".26"/><text x="2" y="4.25" fill="#3b6369" font-size="3">{{ point.label }}</text></g>
                <path v-for="(point,i) in smudges" :key="`s${i}`" :d="`M${point.join(' ')}l4 -1m-4 2l6 -1m-6 2l3 -1`" stroke="#777875" stroke-width="1.25" opacity=".23" stroke-linecap="round"/>
                <path v-for="(mark,i) in marks" :key="i" :d="svgMark(mark)" :stroke="mark.lead==='HB'?'#22282a':'#777675'"
                  :stroke-width="mark.lead==='HB'?.5:mark.type==='pin'?.65:.2" stroke-linecap="round" fill="none"/>
                <path v-for="(point,i) in debris" :key="`d${i}`" :d="`M${point.join(' ')}l.78 -.38.49 .88-1.03 .34Z`" fill="#807b6b" opacity=".7"/>
                <path v-if="previewArc" :d="svgMark(previewArc)" stroke="#29928f" stroke-width=".3" stroke-dasharray="1 .85" fill="none"/>
                <path v-if="ghost" :d="svgMark(ghost)" :stroke="previewOnly&&ghost.type==='arc'?'#29928f':'#282f33'" :stroke-width="ghost.lead==='HB'?.46:.2"
                  :stroke-dasharray="previewOnly&&ghost.type==='arc'?'1 .85':undefined" fill="none"/>
              </g>
            </g>
            <WorkshopInstrument v-for="id in displayedTools" :key="id" :id="id" :pose="compassPose(id)" :active="active===id" :radius="radius" :scale="readScale"
              :pinned="id==='cartabon'&&anchored" :tilt="id==='compas'&&ghost?.type==='arc'?Math.sign(ghost.sweep)*4:0"
              @drag="(event,action)=>toolDrag(id,event,action)" @pin="id==='cartabon'&&anchor()" />
            <circle v-if="cleaning&&near" :cx="near[0]" :cy="near[1]" :r="active==='cepillo'?15:active==='plantilla'?3:6"
              fill="#fffdf3" fill-opacity=".12" stroke="#286e71" stroke-width=".28" stroke-dasharray="1 .8" pointer-events="none"/>
            <path v-if="currentEdge" :d="svgMark(lineMark(...currentEdge))" stroke="#227f83" stroke-width=".42" opacity=".85" stroke-dasharray="1.2 1" pointer-events="none"/>
            <path v-if="active==='transportador'&&protractorReading!==undefined" :d="svgMark(lineMark(activePose.at,radial(activePose.at,55,activePose.angle+protractorReading)))"
              :stroke="protractorReading>90?'#b46e25':'#21816e'" stroke-width=".4" pointer-events="none"/>
          </svg>
        </div>
        <div class="drafting-readouts">
          <output>Ángulo {{ measureAngleFormat(normalizeAngle(activePose.angle)) }}</output><output>Radio {{ radius.toLocaleString('es') }} mm</output>
          <output v-if="edgeAngle!==undefined">Canto {{ measureAngleFormat(edgeAngle) }}</output>
          <output>Limpieza {{ clean }} %</output><output v-if="near">Puntero {{ label(near) }} mm</output>
          <output v-if="protractorReading!==undefined">{{ measureAngleFormat(protractorReading) }} · {{ Math.abs(protractorReading-90)<.5?'Recto':protractorReading>90?'Obtuso':'Agudo' }}</output>
        </div>
        <p class="drafting-feedback" aria-live="polite">{{ hint }}</p>
        <details class="drafting-keys"><summary>Controles de la mesa</summary>
          <p>Arrastra el cuerpo para mover. Usa el tirador o la rueda sobre el instrumento para girar. Con rueda sobre el papel haces zoom y con Alt + arrastre haces paneo. A ancla el cartabón, Q gira la escuadra y Z deshace. Las flechas desplazan el instrumento 1 mm y con Mayús lo ajustan 0,1 mm.</p>
        </details>
      </section>
      <aside v-if="openPanel" class="drafting-sidebar" aria-label="Retos prácticos">
        <h2>Retos prácticos</h2>
        <div role="group" aria-label="Elegir reto" class="drafting-challenges">
          <button v-for="(item,id) in briefing" :key="id" type="button" :aria-pressed="challenge===id" @click="restart(id)">{{ item.title }}</button>
        </div>
        <section>
          <h3>{{ briefing[challenge].title }}</h3>
          <p>{{ briefing[challenge].task }}</p>
          <div v-if="challenge==='medidas'" class="drafting-inputs">
            <label>Longitud real (m)<input v-model.number="distance" type="number" step=".01" min="0"></label>
            <label>Ángulo (°)<input v-model.number="angleAnswer" type="number" step=".1" min="0" max="180"></label>
          </div>
          <ul v-if="checks.length" aria-label="Criterios del reto">
            <li v-for="check in checks" :key="check.label" :class="{ complete:check.pass }"><span aria-hidden="true">{{ check.pass?'✓':'○' }}</span> {{ check.label }}</li>
          </ul>
          <div class="drafting-actions">
            <button v-if="checks.length" type="button" class="site-button primary" @click="attempted=true">Comprobar reto</button>
            <button type="button" class="site-button" @click="restart()">Reiniciar</button>
          </div>
          <p v-if="attempted&&checks.length" role="status">{{ status?'Reto superado.':'Revisa los criterios pendientes y vuelve a comprobar.' }}</p>
        </section>
      </aside>
    </div>
  </main>
</template>

<style scoped>
.drafting-lab { max-width: 1540px; }
.drafting-header { display:flex; align-items:center; justify-content:space-between; gap:1rem; margin-block-end:1.25rem; }
.drafting-header h1 { margin:.3rem 0 0; font-size:clamp(1.7rem,3vw,2.8rem); }
.drafting-header a { color:var(--accent); }
.drafting-layout { display:grid; grid-template-columns:minmax(0, 1fr) minmax(235px,290px); align-items:start; gap:1rem; }
.drafting-layout-wide { grid-template-columns:minmax(0,1fr); }
.drafting-workspace,.drafting-sidebar { border:1px solid var(--divider); background:var(--surface); border-radius:12px; min-width:0; }
.drafting-rack,.drafting-bar,.drafting-options,.drafting-readouts,.drafting-actions { display:flex; flex-wrap:wrap; gap:.45rem; align-items:center; }
.drafting-rack,.drafting-bar,.drafting-options,.drafting-readouts { padding:.65rem .75rem; }
.drafting-rack,.drafting-bar { border-bottom:1px solid var(--divider); }
.drafting-rack button,.drafting-bar button,.drafting-options button,.drafting-challenges button {
  padding:.42rem .58rem; background:var(--page); color:var(--ink); border:1px solid var(--divider); border-radius:6px; cursor:pointer;
}
.drafting-rack span { color:var(--accent); margin-right:.35rem; font-size:1.1em; }
button[aria-pressed="true"] { border-color:var(--accent); background:var(--surface-alt); }
.drafting-options label { white-space:nowrap; }
.drafting-options select,.drafting-options input,.drafting-inputs input { background:var(--surface); color:var(--ink); border:1px solid var(--divider); border-radius:5px; padding:.32rem; }
.drafting-options input { width:5rem; }
.drafting-surface {
  background: repeating-linear-gradient(5deg,#00000008 0 1px,transparent 1px 5px),
    radial-gradient(ellipse at 42% 25%,#afbdba,#718383 82%);
  box-shadow:inset 0 0 26px #1d383651;
}
.drafting-surface svg { width:100%; height:clamp(315px,68vh,650px); display:block; touch-action:none; cursor:crosshair; user-select:none; }
.drafting-pans svg { cursor:move; }
.drafting-readouts { font:600 .82rem ui-monospace,monospace; color:var(--text-soft); }
.drafting-readouts output { border:1px solid var(--divider); border-radius:6px; padding:.35rem .5rem; }
.drafting-feedback,.drafting-keys { margin:.4rem .8rem .85rem; color:var(--text-soft); }
.drafting-keys summary { cursor:pointer; }
.drafting-sidebar { padding:1rem; overflow-wrap:anywhere; }
.drafting-sidebar h2 { margin:0 0 .7rem; font-size:1.2rem; }
.drafting-sidebar h3 { margin:.9rem 0 .4rem; }
.drafting-sidebar p { margin:.35rem 0 .65rem; line-height:1.45; color:var(--text-soft); }
.drafting-challenges { display:grid; gap:.34rem; }
.drafting-challenges button { text-align:left; }
.drafting-inputs { display:grid; gap:.4rem; }
.drafting-inputs label { display:grid; gap:.2rem; }
.drafting-sidebar ul { padding:0; list-style:none; margin:.8rem 0; }
.drafting-sidebar li { padding:.25rem 0; color:var(--text-soft); }
.drafting-sidebar .complete { color:var(--accent); }
@media (max-width: 880px) {
  .drafting-layout { display:flex; flex-direction:column; }
  .drafting-workspace,.drafting-sidebar { width:100%; }
  .drafting-sidebar { order:-1; }
  .drafting-challenges { grid-template-columns:repeat(auto-fit,minmax(135px,1fr)); }
}
</style>
