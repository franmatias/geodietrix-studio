import { add, polar, type Point } from './plane-construction'
import { arc, at, chain, circle, line, polygon, stage } from './planar-artwork'
import { camShape, caption, leaders, O } from './applied-profiles'
import { box, fine, hatch, hline, rect, sequence, technicalSheet, trace, transform, vline } from './workshop-sheets'

const series='Piezas de motor de combustión'

function piston() {
  const left:Point[]=[[-30,33],[-30,25],[-26,25],[-26,22],[-30,22],[-30,17],[-26,17],[-26,14],[-30,14],[-30,8],[-26,8],[-26,4],[-30,4],[-30,-33],[-25,-33],[-25,27],[0,27],[0,33]]
  const right=left.map(([x,y]):Point=>[-x,y])
  const centers:Point[]=[[-10,-9],[10,-9]]
  return technicalSheet('motor-piston','Pistón con segmentos y bulón',series,'avanzado',[
    'Diámetro Ø60 y altura 66. Corona de 6 mm, faldón de 5 mm de espesor.',
    'Dos ranuras de compresión de 3 mm y una de engrase de 4 mm; profundidad radial 4.',
    'Centros de ranura a 9,5; 17,5 y 27 mm bajo la corona. Bulón Ø14 a 42 mm bajo la corona.',
    'Añade la vista lateral para mostrar el círculo Ø14 y el alojamiento Ø22 alrededor del bulón.',
  ],'Dibuja el corte axial del pistón y una vista lateral del alojamiento del bulón. Deja libre el hueco interior al rayar.',[
    trace('Traza los ejes del pistón y del bulón y sitúa los niveles de las tres ranuras.',[
      vline(0,-39,78),hline(-35,-9,70),hline(-35,23.5,70),hline(-35,15.5,70),hline(-35,6,70)]),
    stage('Dibuja la mitad izquierda de la corona, las tres ranuras y el faldón.',polygon(left)),
    stage('Refleja el perfil en la otra mitad. Une la corona y conserva la abertura inferior.',[
      ...chain(right),hline(-30,33,60),hline(-25,27,50)]),
    stage('Proyecta el bulón en el corte longitudinal y dibuja su vista lateral con ambos diámetros.',[
      ...centers.flatMap(p=>[vline(p[0]-3,-16,14),vline(p[0]+3,-16,14)]),...box(44,-33,34,66),circle([61,-9],7),circle([61,-9],11)]),
    fine('Raya el material seccionado. El fondo del pistón y el paso del bulón quedan visibles.',[
      ...hatch(left),...hatch(right)]),
  ],[caption([-32,47],'CORTE AXIAL'),caption([43,47],'VISTA LATERAL'),leaders([61,-16],[44,-47],'Ø14 bulón'),
    leaders([-29,15],[-76,19],'Ranuras 3 / 3 / 4'),leaders([0,31],[-74,34],'Corona 6')])
}

function crankshaft() {
  const views:Point[]=[[-45,-34],[43,-34]]
  const radius=23,pinRadius=9,arm=13
  const stations=[{x:-43,y:arm},{x:13,y:-arm}]
  return technicalSheet('motor-ciguenal','Cigüeñal bicilíndrico a 180°',series,'avanzado',[
    'Bancadas Ø16, muñequillas Ø18 y radio de manivela 13. Dos estaciones, separadas 56.',
    'Giro relativo 180°. Cada contrapeso tiene radio exterior 23 y remates R5.',
    'Aceitado didáctico: conductos Ø3 de la bancada a la muñequilla, visibles por corte parcial.',
  ],'Representa el alzado y dos secciones transversales. Dibuja el desfase entre muñequillas y abre un corte parcial para el conducto de engrase.',[
    trace('Sitúa el eje principal, las dos estaciones y los centros excéntricos a ±13.',[
      hline(-82,28,162),...stations.flatMap(({x,y})=>[vline(x,7,43),line([x,28],[x,28+y])])]),
    stage('Dibuja las bancadas y las muñequillas desplazadas entre las mejillas del cigüeñal.',[
      ...box(-77,20,19,16),...box(-29,20,28,16),...box(27,20,40,16),...box(-58,32,29,18),...box(-1,6,28,18)]),
    stage('Abate las secciones y coloca los centros de ambas muñequillas separados 180°.',views.flatMap((p,i)=>[
      circle(p,8),circle(add(p,[0,i?-arm:arm]),pinRadius),vline(p[0],p[1]-27,54)])),
    stage('Representa el contrapeso por el lado opuesto a la muñequilla. Haz tangente el arco R5 a la envolvente y a la recta radial desplazada.',views.flatMap((p,i)=>{
      const direction=i?1:-1
      const x=12, y=Math.sqrt((radius-5)**2-(x-5)**2)
      const f:Point=[p[0]+x-5,p[1]+direction*y], g:Point=[p[0]-x+5,p[1]+direction*y]
      const deg=Math.atan2(direction*y,x-5)*180/Math.PI
      const opposite=180-deg
      return [
        line([p[0]+x,p[1]],[p[0]+x,f[1]]),arc(f,5,0,deg),
        arc(p,radius,deg,opposite),arc(g,5,opposite,180),line([p[0]-x,g[1]],[p[0]-x,p[1]]),
        hline(p[0]-x,p[1],x*2),
      ]
    })),
    fine('Abre un corte parcial en la primera mejilla, indica el conducto de engrase y raya el material local.',[
      ...chain([[-59,22],[-53,24],[-55,28],[-49,34],[-43,38],[-36,39]]),line([-59,27],[-40,42]),line([-59,30],[-40,45]),
      ...hatch([[-59,22],[-52,24],[-48,31],[-59,27]],2),
    ]),
  ],[caption([-81,57],'ALZADO'),caption([-68,-64],'SECCIÓN 1'),caption([21,-64],'SECCIÓN 2'),
    leaders([-46,-20],[-78,-5],'Ø18 · e = 13'),leaders([-51,35],[-13,53],'Conducto Ø3')])
}

function camshaft() {
  const c1:Point=[-49,-24],c2:Point=[43,-24]
  const cams=[camShape(O,[34,0]),camShape(O,[34,0],120)]
  const origin=[c1,c2]
  return technicalSheet('motor-arbol-levas','Árbol de dos levas desfasadas 120°',series,'avanzado',[
    'Alzado: árbol Ø14, longitud 132. Levas de 12 mm de anchura; distancia entre planos medios 68.',
    'Perfil de referencia de cada leva: base R23, cresta R10 a 34 mm del eje y flancos R46.',
    'Las secciones se dibujan a 1:2. Desfase de la leva B: 120° antihorarios respecto de A.',
  ],'Dibuja el árbol y abate los perfiles de las dos levas. Demuestra el desfase a partir de las alineaciones de los centros.',[
    trace('Traza el eje del árbol y marca los planos medios de las dos levas.',[hline(-72,38,144),vline(-34,16,43),vline(34,16,43)]),
    stage('Dibuja en alzado el eje cilíndrico y sitúa las dos bandas de leva de 12 mm.',[
      ...box(-66,31,132,14),...box(-40,17,12,65/2),...box(28,16,12,40)]),
    stage('En la sección A, marca el círculo base y la cresta unidos por sus centros, a mitad de tamaño.',transform([
      circle(O,23),circle([34,0],10),hline(0,0,34)],c1,.5)),
    stage('Construye los dos centros de flanco por suma y diferencia de radios. Dibuja la envolvente de la sección A.',transform(cams[0].profile,c1,.5)),
    stage('Abate la sección B con desfase de 120°. Añade los dos círculos de árbol a escala 1:2.',[
      ...transform(cams[1].profile,c2,.5),circle(c1,3.5),circle(c2,3.5),
      line(c2,at(c2,22,120)),arc(c2,15,0,120),hline(c2[0],c2[1],19)]),
  ],[caption([-69,63],'ALZADO · 1:1'),caption([-67,-53],'SECCIÓN A · 1:2'),caption([21,-53],'SECCIÓN B · 1:2'),
    leaders([34,39],[49,59],'Leva 12'),leaders(at(c2,15,70),[55,-5],'120°')],{scale:'Indicadas'})
}

function valve() {
  const head:Point[]=[[-21,-42],[21,-42],[21,-37],[13,-29],[4,-27],[4,47],[-4,47],[-4,-27],[-13,-29],[-21,-37]]
  const pitch=9,r=14
  const spring=(x:number)=>sequence(6).flatMap(i=>{
    const y=-18+i*pitch
    return chain([[x-r,y],[x,y+pitch/2],[x+r,y+pitch]])
  })
  return technicalSheet('motor-valvula-muelle','Válvula de motor con muelle de compresión',series,'avanzado',[
    'Vástago Ø8; longitud total de válvula 89; cabeza Ø42 con asiento a 45°.',
    'Ranura de chavetas: ancho 3 con caras a 45°, a 9 mm del extremo superior.',
    'Muelle Ø28 medio, alambre Ø3, paso 9, seis espiras activas; altura útil 54.',
  ],'Representa la válvula en alzado, la proyección de la hélice y el corte axial del muelle. Identifica los círculos de alambre cortado.',[
    trace('Traza los ejes de válvula, vista del muelle y corte axial. Marca los incrementos de paso desde el apoyo inferior.',[
      vline(0,-48,102),vline(-50,-24,67),vline(55,-24,67),...sequence(7).map(i=>hline(-67,-18+i*pitch,34))]),
    stage('Dibuja el vástago, la cabeza y los dos flancos del asiento a 45°.',polygon(head)),
    stage('Indica la ranura de las chavetas en la zona superior del vástago.',[
      ...chain([[-4,40],[-2,38],[-2,35],[-4,33]]),...chain([[4,40],[2,38],[2,35],[4,33]]),hline(-2,35,4)]),
    stage('Proyecta la hélice cilíndrica: usa x = R cos θ y sube 9 mm por vuelta. Repasa el tramo anterior de cada espira.',[
      ...sequence(6).flatMap(i=>chain(sequence(17).map(j=>[-50+14*Math.cos(Math.PI*j/16),-18+i*9+4.5*j/16] as Point))),
      hline(-65,-18,30),hline(-65,36,30),
    ]),
    fine('Diferencia el tramo posterior y localiza las secciones del alambre a media vuelta de separación.',spring(-50)),
    stage('En el corte axial, dibuja secciones circulares Ø3 en las intersecciones de la hélice con el plano de corte.',[
      ...sequence(7).map(i=>circle([69,-18+i*9],1.5)),...sequence(6).map(i=>circle([41,-13.5+i*9],1.5)),
    ]),
  ],[caption([-77,49],'MUELLE · VISTA'),caption([28,49],'MUELLE · CORTE'),leaders([17,-33],[22,-40],'45°'),
    leaders([4,38],[15,53],'Ranura 3'),leaders([69,0],[73,27],'Ø3')])
}

function cylinderHead() {
  const chambers:Point[]=[[-43,-31],[32,-31]]
  return technicalSheet('motor-culata-escalonada','Culata de dos cámaras y cortes escalonados',series,'avanzado',[
    'Planta 138 × 48. Centros de cámaras a 75 mm entre sí. Cámara semiesférica SR18.',
    'Taladros de bujía M10 y cuatro taladros de espárrago M8. Aletas de 4 mm y paso 6.',
    'Traza A–A por ambas bujías y B–B por una cámara y por dos espárragos con cambio de plano.',
    'Para dibujar ambos cortes en la lámina, se reduce el corte B–B a 1:2.',
  ],'Representa la planta de la culata, el corte axial A–A y el corte escalonado B–B. Raya el macizo y deja libres cámaras y taladros.',[
    stage('Dibuja la planta y sitúa las cámaras, las dos bujías y los cuatro espárragos.',[
      ...box(-73,15,138,48),circle([-43,39],18),circle([32,39],18),circle([-43,39],5),circle([32,39],5),
      ...[-63,55].flatMap(x=>[circle([x,24],4),circle([x,54],4)]),
    ]),
    trace('Indica A–A por las bujías y el recorrido escalonado B–B por el centro de una cámara y los espárragos.',[
      hline(-79,39,150),...chain([[-78,24],[-57,24],[-57,39],[4,39],[4,54],[70,54]])]),
    stage('Traza en el corte A–A los techos semiesféricos en alzado y los pasos de bujía.',[
      ...chambers.flatMap(p=>[arc(p,18,0,180),vline(p[0]-4,-13,15),vline(p[0]+4,-13,15)]),
      ...chain([[-73,-31],[-73,3],[65,3],[65,-31]]),hline(-73,-31,12),hline(-25,-31,39),hline(50,-31,15),
    ]),
    fine('Añade las aletas de 4 mm y paso 6 y la indicación fina de los diámetros menores.',[
      ...sequence(5).flatMap(i=>[hline(-78,-28+6*i,5),hline(65,-28+6*i,5),hline(-78,-24+6*i,5),hline(65,-24+6*i,5)]),
      ...chambers.flatMap(p=>[vline(p[0]-5,-12,14),vline(p[0]+5,-12,14)]),
    ]),
    fine('Raya las superficies macizas que quedan entre las cámaras y los taladros.',[
      ...hatch(rect(-24,-30,37,32)),...hatch(rect(-72,-30,10,32)),...hatch(rect(51,-30,13,32))]),
    stage('En B–B desplaza el plano para incluir los espárragos y dibuja la cámara y los dos taladros resultantes.',transform([
      ...chain([[-73,-31],[-73,3],[65,3],[65,-31]]),arc([-8,-31],18,0,180),hline(-73,-31,47),hline(10,-31,55),
      ...box(-64,-31,8,34),...box(49,-31,8,34)],[-1,-49],.5)),
  ],[caption([-74,70],'PLANTA'),caption([-77,7],'A—A'),caption([-78,-56],'B—B · 1:2'),leaders([-43,-13],[-15,-37],'SR18'),
    leaders([55,54],[67,66],'M8')],{scale:'Indicadas'})
}

export const engineSheets=[piston(),crankshaft(),camshaft(),valve(),cylinderHead()]
