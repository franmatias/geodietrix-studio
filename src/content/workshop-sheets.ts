import { add, circleCross, mul, polar, sub, type Point } from './plane-construction'
import { arc, at, chain, circle, line, polygon, stage, type ArtworkStage, type ArtworkStroke } from './planar-artwork'
import { caption, leaders, O, smallArc, towards, type AppliedSheet, type SheetNote } from './applied-profiles'

export const rect = (x: number,y: number,w: number,h: number): Point[] => [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
export const box = (x: number,y: number,w: number,h: number) => polygon(rect(x,y,w,h))
export const hline = (x: number,y: number,w: number) => line([x,y],[x+w,y])
export const vline = (x: number,y: number,h: number) => line([x,y],[x,y+h])
export const trace = (text: string, lines: ArtworkStroke[]) => stage(text,lines,true,'axis')
export const fine = (text: string, lines: ArtworkStroke[]) => stage(text,lines,false,'fine')
export const sequence = (n: number) => Array.from({length:n},(_,i)=>i)
export const transform = (lines: ArtworkStroke[], origin: Point, k = 1): ArtworkStroke[] => lines.map(s => {
  const p = (v: Point) => add(origin,mul(v,k))
  if(s.type==='line') return line(p(s.a),p(s.b))
  if(s.type==='circle') return circle(p(s.center),s.radius*k)
  return arc(p(s.center),s.radius*k,s.start,s.end)
})
export const mirrorX = (lines: ArtworkStroke[], axis = 0): ArtworkStroke[] => {
  const mirror = ([x,y]: Point): Point => [2*axis-x,y]
  return lines.map(s=>{
    if(s.type==='line') return line(mirror(s.a),mirror(s.b))
    if(s.type==='circle') return circle(mirror(s.center),s.radius)
    return arc(mirror(s.center),s.radius,180-s.start,180-s.end)
  })
}

export function hatch(vertices: Point[], step=3, slope=1) {
  const field = ([x,y]: Point) => y-slope*x
  const levels=vertices.map(field)
  const result: ArtworkStroke[]=[]
  const edges=vertices.map((p,i)=>[p,vertices[(i+1)%vertices.length]] as [Point,Point])
  for(let k=Math.floor(Math.min(...levels)/step)*step+step/3;k<Math.max(...levels);k+=step) {
    const crossings=edges.flatMap(([p,q])=>{
      const a=field(p),b=field(q)
      return (a<=k&&k<b)||(b<=k&&k<a)?[add(p,mul(sub(q,p),(k-a)/(b-a)))]:[]
    }).sort((a,b)=>a[0]-b[0])
    for(let i=0;i+1<crossings.length;i+=2) result.push(line(crossings[i],crossings[i+1]))
  }
  return result
}

export const ellipse = (center: Point,a: number,b: number) =>
  polygon(sequence(40).map(i=>add(center,[a*Math.cos(i*Math.PI/20),b*Math.sin(i*Math.PI/20)])))

export function technicalSheet(id: string,title: string,series: string, difficulty: AppliedSheet['difficulty'],data: string[],
  task: string, stages: ArtworkStage[], notes: SheetNote[], options: {scale?:string;center?:Point;given?:Record<string,Point>} = {}): AppliedSheet {
  return {id,title,series,difficulty,data,task,stages,notes,...options,
    tags:[series,'lámina A4',...title.toLowerCase().split(' ').filter(word=>word.length>4)],
    brief:`${task} ${data.map(row=>row.replace(/\.?$/,'.')).join(' ')} Presenta el dibujo con cotas y las auxiliares necesarias. Usa la versión de práctica de la lámina para preparar la entrega.`,
  }
}

const series='Herramientas de taller y mecánica'

function adjustableWrench() {
  const body: ArtworkStroke[]=[
    ...chain([[-72,-8],[-12,-8],[-12,-17],[21,-17],[21,-8],[6,-8],[6,8],[21,8],[21,18],[-13,18],[-19,8],[-72,8]]),
    arc([-72,0],8,90,270),
  ]
  const moving: ArtworkStroke[]=[
    ...chain([[39,8],[68,8],[68,18],[52,18],[52,27],[39,27],[39,8]]),
    ...chain([[39,8],[41,11],[43,8],[45,11],[47,8],[49,11],[51,8],[53,11],[55,8],[57,11],[59,8]]),
  ]
  return technicalSheet('taller-llave-inglesa','Llave inglesa ajustable','Herramientas de taller y mecánica','avanzado',[
    'Conjunto en alzado. Mango ancho 16; remate semicircular R8. Cabeza fija dentro de un marco de 40 × 35.',
    'Mordaza móvil: lengüeta 29 × 10; diente de altura 3 y paso 4; resalte de 13 × 9.',
    'Sinfín del modelo: Ø12, núcleo Ø8, longitud 18 y paso esquemático 3.',
    'Abertura dibujada 17; representa el despiece en alzado y sitúa los componentes bajo el conjunto.',
  ],'Delinea el conjunto y un despiece funcional de la llave. Alinea sinfín y cremallera y distingue el perfil de la rosca de su representación convencional.',[
    trace('Traza el eje del mango y las guías de la cabeza fija y la abertura de 17 mm.',[hline(-82,0,124),vline(21,-10,35),vline(38,-10,35)]),
    stage('Dibuja el cuerpo fijo y el enlace semicircular del extremo del mango.',body),
    stage('Coloca la mordaza móvil en el conjunto y encaja el sinfín con la cremallera.',[...box(21,-8,17,5),...chain([[38,-8],[38,16],[49,16],[49,25],[27,25]]),...box(-10,-13,18,8)]),
    stage('Dibuja por separado la mordaza móvil y su cremallera de paso 4 y altura 3.',transform(moving,[0,-60])),
    stage('Coloca debajo el sinfín con su contorno mayor y su eje. Representa el diámetro del núcleo con línea fina.',[...box(-31,-49,18,12),...box(-34,-46,3,6),...box(-13,-46,3,6)]),
    fine('Añade las líneas de núcleo y, en un detalle aparte, el paso esquemático de la hélice.',[hline(-31,-47,18),hline(-31,-39,18),...sequence(6).map(i=>line([-30+3*i,-49],[-26+3*i,-37]))]),
  ],[caption([-80,35],'CONJUNTO · ALZADO'),caption([-80,-28],'DESPIECE · ALZADO'),leaders([-72,8],[-80,20],'R8'),
    leaders([30,-5],[53,-10],'17'),leaders([-20,-43],[-67,-53],'Ø12 / Ø8'),leaders([43,-50],[40,-65],'Paso 4')])
}

function pliers() {
  const a: Point=[-18,0], b: Point=[18,0]
  const handle = (side: number) => {
    const sx=(x:number)=>side*x
    const C: Point=[sx(17),-23], F: Point=[sx(27),-23]
    return [...chain([[sx(4),4],[sx(9),-11],[sx(8),-23]]),
      smallArc(C,[sx(8),-23],[sx(17),-32]),line([sx(17),-32],[sx(27),-32]),
      smallArc(F,[sx(27),-32],[sx(36),-23]),...chain([[sx(36),-23],[sx(28),-11],[sx(14),4]])]
  }
  const jaw=(side:number)=>chain([[side*4,4],[side*4,31],[side*8,38],[side*13,38],[side*14,4]])
  return technicalSheet('taller-alicates','Alicates universales articulados',series,'intermedio',[
    'Eje común O; pasador Ø10. Boca de 8 mm en alzado simétrico. Mandíbulas de 38 mm sobre O.',
    'Cada mango termina en dos cuartos R9 con centros (±17; −23) y (±27; −23). Une por tangentes.',
    'Ocho estrías de paso 3 en cada mordaza. Separa las piezas en el despiece con los centros en x = ±18.',
  ],'Representa los alicates abiertos, su eje de giro y la simetría bilateral. Añade el detalle de las mordazas estriadas.',[
    trace('Marca O, el eje de simetría y las posiciones del despiece.',[vline(0,-37,80),hline(-44,0,88),hline(-29,-54,58)]),
    stage('Dibuja el casquillo común y los límites de las dos mandíbulas reflejadas.',[circle(O,5),...jaw(-1),...jaw(1)]),
    stage('Trata el perfil inferior de cada mango con cuartos R9 y un tramo tangente horizontal.',[...handle(-1),...handle(1)]),
    fine('Dibuja ocho estrías por lado, con paso 3 desde y = 8 mm.',sequence(8).flatMap(i=>[hline(-7,8+i*3,3),hline(4,8+i*3,3)])),
    stage('Traza el despiece esquemático del eje con el pasador y la arandela.',[circle(add(a,[0,-54]),5),circle(add(b,[0,-54]),7),circle(add(b,[0,-54]),5)]),
  ],[caption([-61,49],'ALZADO SIMÉTRICO'),leaders([3,3],[20,12],'Ø10'),leaders([4,28],[22,36],'Paso 3'),leaders([27,-32],[50,-22],'R9'),caption([-37,-67],'PASADOR Y ARANDELA')],{given:{O}})
}

function clamp() {
  const frame: Point[]=[[-65,-47],[-23,-47],[-23,-59],[-77,-59],[-77,56],[8,56],[8,44],[-65,44]]
  return technicalSheet('taller-sargento','Sargento de carpintero de husillo',series,'intermedio',[
    'Marco exterior entre x = −77 y 8; caras límite y = −59 y 56. Llanta de sección 12 × 18.',
    'Zapata fija y = −47. Husillo Tr16×4 en x = −29. Zapata móvil Ø24.',
    'Abertura entre las zapatas: 20 mm mínima y 69 mm máxima. Dibuja la máxima en continua.',
  ],'Dibuja el alzado del sargento, abate la sección de la llanta y acota el recorrido del husillo.',[
    trace('Traza el eje del husillo y los planos que limitan la apertura mínima y máxima.',[vline(-29,-55,125),hline(-59,-27,46),hline(-59,22,46)]),
    stage('Cierra el contorno acodado de la llanta y dibuja su zapata fija.',polygon(frame)),
    stage('Dibuja el husillo en su abertura máxima, la zapata móvil y la barra de maniobra.',[...box(-37,25,16,42),...box(-41,22,24,3),...box(-49,64,40,4)]),
    fine('Representa el fondo de rosca y la posición mínima de la zapata con una línea fina de referencia.',[vline(-35,25,39),vline(-23,25,39),hline(-41,-27,24)]),
    stage('Abate la sección transversal de la llanta sobre su plano y delimita el rectángulo de 12 × 18.',box(22,-12,12,18)),
    fine('Raya la sección y acota en el alzado las dos aberturas de trabajo.',hatch(rect(22,-12,12,18))),
  ],[leaders([-44,22],[38,30],'69 máx.'),leaders([-41,-27],[34,-25],'20 mín.'),leaders([-25,57],[12,64],'Tr16×4'),
    caption([18,-20],'SECCIÓN 12 × 18')])
}

function puller() {
  const pivot: Point=[49,-19], grip: Point=[67,-44], focus: Point=[37,-44]
  const a=towards(focus,26,pivot), b=towards(focus,26,grip)
  const claw=[smallArc(focus,a,b),smallArc(focus,towards(focus,22,a),towards(focus,22,b)),
    ...chain([b,[57,-50],[54,-46],towards(focus,22,b)]),line([52,22],a)]
  return technicalSheet('taller-extractor','Extractor de rodamientos de tres garras',series,'avanzado',[
    'Planta: tres pivotes Ø6 a R22, separados 120°. Cubo Ø24 y tornillo Ø12.',
    'Alzado: puente 54 × 8, abertura de garras 60, tornillo de 64 con punta cónica de 60°.',
    'Cada brazo lleva un arco de guía R26 y un segundo arco concéntrico R22, con punta vuelta.',
  ],'Construye la planta radial y el alzado del extractor. Define la repetición de tres garras con el mismo perfil.',[
    trace('En planta, divide el círculo de centros en tres direcciones a 120°.',[circle([-49,24],22),...sequence(3).map(i=>line([-49,24],at([-49,24],31,90+120*i)))]),
    stage('Dibuja el cubo, el tornillo en planta y tres taladros de fijación iguales.',[circle([-49,24],12),circle([-49,24],6),...sequence(3).flatMap(i=>[circle(at([-49,24],22,90+120*i),3),line(at([-49,24],12,90+120*i),at([-49,24],31,90+120*i))])]),
    stage('Proyecta el alzado del puente e indica el centro del tornillo principal.',[...box(7,22,54,8),...box(28,-34,12,64),...polygon([[28,-34],[40,-34],[34,-34-6*Math.sqrt(3)]])]),
    fine('Dibuja las líneas de núcleo de la rosca y el eje del tornillo.',[vline(30,-34,55),vline(38,-34,55),vline(34,-53,90)]),
    stage('Traza los dos arcos de la garra derecha y reprodúcelos simétricamente respecto al eje del tornillo en x = 34.',[
      ...claw,...mirrorX(claw,34)]),
  ],[caption([-66,-15],'PLANTA'),caption([18,44],'ALZADO'),leaders(at([-49,24],22,-30),[-78,-25],'3 × Ø6 · 120°'),
    leaders([34,-44],[12,-60],'60°'),leaders([62,-37],[73,-17],'R26')])
}

function hammer() {
  const head:Point[]=[[-62,29],[-52,29],[-46,23],[-15,23],[-8,29],[3,29],[3,1],[-8,1],[-15,7],[-46,7],[-52,1],[-62,1]]
  return technicalSheet('taller-martillo-bola','Martillo de bola con mango ovalado',series,'intermedio',[
    'Cabeza: cara de golpeo de 28 mm y fuste de 16 mm de alto. Bola R14 en la vista longitudinal.',
    'Ojo elíptico 18 × 12 en sección abatida. Su centro coincide con el eje medio del mango.',
    'Mango con eje vertical, longitud visible 61 y extremo R10. Sección de empuñadura 20 × 14.',
  ],'Construye el alzado del martillo y las secciones del ojo y de la empuñadura. Usa SR en la cota del remate esférico.',[
    trace('Traza el eje horizontal de la cabeza y el eje vertical del mango.',[hline(-70,15,99),vline(-31,-60,96)]),
    stage('Dibuja el contorno metálico y cierra la bola con una semicircunferencia R14.',[...chain(head),...chain([[-62,1],[-62,29]]),arc([3,15],14,-90,90)]),
    stage('Construye el mango simétrico con tramos rectos y remates curvos. Empieza por el ancho del cuello.',[
      ...chain([[-37,7],[-37,-25],[-41,-45]]),arc([-31,-45],10,180,360),...chain([[-21,-45],[-25,-25],[-25,7]])]),
    stage('Abate la sección del ojo y dibuja la elipse de 18 × 12 en la vista auxiliar.',ellipse([52,16],9,6)),
    stage('Representa la sección ovalada de la empuñadura y alinea sus ejes con la sección del ojo.',ellipse([52,-34],10,7)),
  ],[leaders([17,15],[23,31],'SR14'),caption([38,29],'OJO 18 × 12'), caption([33,-49],'MANGO 20 × 14'),
    leaders([-31,-55],[-65,-56],'R10')])
}

export const workshopSheets=[adjustableWrench(),pliers(),clamp(),puller(),hammer()]
