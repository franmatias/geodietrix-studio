import { add, polar, sub, type Point } from './plane-construction'
import { angleOf, arc, at, chain, circle, line, polygon, stage, type ArtworkStroke } from './planar-artwork'
import { caption, leaders, O, smallArc, towards } from './applied-profiles'
import { box, fine, hatch, hline, rect, sequence, technicalSheet, trace, vline } from './workshop-sheets'

const series='Arquitectura y construcción'

function arches() {
  const y=-13, side=12, crown=26.6, depth=4
  const A:Point=[-55-11,y], B:Point=[-55,y+17-crown], C:Point=[-55+11,y]
  const t1=towards(B,crown,A), t2=towards(B,crown,C)
  const u1=angleOf(sub(t1,B)), u2=angleOf(sub(t2,B))
  const bands=(c:Point,r:number,a:number,b:number,n:number) => [
    arc(c,r,a,b),arc(c,r+depth,a,b),...sequence(n+1).map(i=>{
      const degrees=a+(b-a)*i/n
      return line(at(c,r,degrees),at(c,r+depth,degrees))
    }),
  ]
  const D:Point=[-17,y],E:Point=[17,y]
  const H:Point=[58,y+10]
  return technicalSheet('arquitectura-arcos-clasicos','Arcos carpanel, ojival y de herradura',series,'avanzado',[
    'Cartela de tres arcos. En carpanel: luz 46, flecha 17, radios laterales 12, centros sobre la imposta.',
    'Ojival equilátero: luz 34, centros en los arranques. Herradura: R17, centro 10 sobre la imposta.',
    'Espesor radial de rosca 4. Divide cada lateral carpanel en 2; tramo central en 5; ojiva en 4 por lado.',
    'Para herradura, distribuye 9 dovelas sobre el arco mayor. Identifica la clave o la junta de vértice.',
  ],'Dibuja los tres arcos en alzado, con centros, acuerdos y junta radial de dovelas. Comprueba el espesor de rosca.',[
    trace('Traza la imposta común y marca las luces y ejes de simetría.',[hline(-85,y,171),...[-55,0,58].map(x=>vline(x,-31,75))]),
    stage('Obtén el centro bajo B del arco carpanel al imponer R−12 = distancia al centro lateral. Traza el intradós con tres arcos tangentes.',[
      arc(A,side,u1,180),arc(B,crown,u2,u1),arc(C,side,0,u2),
    ]),
    stage('Traza la ojiva con dos arcos iguales centrados en los arranques. Su vértice queda en la intersección superior.',[
      arc(D,34,0,60),arc(E,34,120,180),
    ]),
    stage('Dibuja el arco mayor de herradura. Sus extremos están sobre la imposta inferior al centro.',[
      arc(H,17,-Math.asin(10/17)*180/Math.PI,180+Math.asin(10/17)*180/Math.PI),
    ]),
    fine('Une los centros del carpanel con sus tangencias y dibuja los ejes de despiece de los tres arcos.',[
      line(B,t1),line(B,t2),line(D,at(D,34,60)),line(E,at(E,34,120)),line(H,at(H,17,90)),
    ]),
    stage('Construye el extradós y divide radialmente las dovelas. En la herradura y el carpanel centra una dovela en el eje.',[
      ...bands(A,side,u1,180,2),...bands(B,crown,u2,u1,5),...bands(C,side,0,u2,2),
      ...bands(D,34,0,60,4),...bands(E,34,120,180,4),
      ...bands(H,17,-Math.asin(10/17)*180/Math.PI,180+Math.asin(10/17)*180/Math.PI,9),
    ]),
  ],[caption([-77,-35],'CARPANEL · L46'),caption([-18,-35],'OJIVAL · L34'),caption([41,-35],'HERRADURA · R17'),
    leaders(t1,[-79,24],'Tangencia'),leaders(B,[-80,-25],'Centro R26,6'),leaders(at(H,21,90),[68,32],'Clave')],
    {given:{'O₁':A,'O₂':B,'O₃':C,'P₁':D,'P₂':E,H}})
}

function stair() {
  const c:Point=[-47,27], outer=28, walking=18,p=3.6
  const developed=2*Math.PI*walking/2
  const uprightX=43, baseY=-10, rail=18
  const heli=sequence(61).map(i=>{
    const theta=450*i/60
    return [uprightX+outer*polar(1,theta)[0],baseY+15*p*i/60+rail] as Point
  })
  return technicalSheet('arquitectura-escalera-caracol','Escalera de caracol y desarrollo',series,'avanzado',[
    'Planta y alzado a 1:50; desarrollo a 1:100. Diámetro 2,80 m, núcleo Ø0,30 m.',
    'Doce peldaños por vuelta y quince en total. Contrahuella 0,18 m, línea de paso a R0,90 m.',
    'Pasamanos 0,90 m sobre la línea de peldaños. Espesor de peldaño 0,12 m.',
    'Altura libre: 12 × 0,18 − 0,12 = 2,04 m. Calcula la pendiente en el desarrollo.',
  ],'Dibuja planta, alzado helicoidal y desarrollo de la línea de paso. Acota la altura libre bajo la vuelta siguiente.',[
    trace('Traza los ejes, las circunferencias guía y los niveles de planta y alzado.',[
      circle(c,walking),hline(-79,27,64),vline(-47,-5,63),hline(12,baseY,62),vline(uprightX,baseY-4,78)]),
    stage('Divide la planta en doce partes de 30° y dibuja los radios de las contrahuellas.',[
      circle(c,outer),circle(c,3),...sequence(12).map(i=>line(at(c,3,i*30),at(c,outer,i*30)))]),
    stage('Proyecta los peldaños a incrementos verticales de 3,6 mm. Dibuja el núcleo vertical.',[
      ...box(uprightX-3,baseY,6,15*p),...sequence(15).map(i=>{
        const x=uprightX+outer*polar(1,i*30)[0]
        return line([uprightX,baseY+(i+1)*p],[x,baseY+(i+1)*p])
      }).filter(s=>Math.abs(s.a[0]-s.b[0])>1e-6)]),
    stage('Interpola la hélice del pasamanos, conservando el radio y el incremento por vuelta. Une las proyecciones en el orden de ascenso.',chain(heli)),
    stage('Desarrolla la línea de paso a 1:100. La longitud de una vuelta es 2π × 0,90 m; lleva las quince alturas sobre huellas iguales.',[
      ...chain(sequence(15).flatMap(i=>[[-63+developed*i/12,-66+p*i/2],[-63+developed*(i+1)/12,-66+p*i/2]] as Point[])),
      hline(-63,-66,developed*15/12),line([-63,-66],[-63+developed*15/12,-39]),
    ]),
    fine('Marca en alzado una vuelta completa a partir de la primera cota y descontando el peldaño superior para acotar la altura libre.',[
      vline(72,baseY,12*p-2.4),hline(66,baseY,9),hline(66,baseY+12*p-2.4,9)]),
  ],[caption([-70,-8],'PLANTA 1:50'),caption([11,-19],'ALZADO 1:50'),caption([-68,-73],'DESARROLLO 1:100'),
    leaders([72,28],[76,54],'2,04 m'),caption([-9,-52],'Pendiente 38,2 %')],{scale:'Indicadas'})
}

function roof() {
  const exterior=44, courtyard=15
  const outerLevel=3, innerLevel=3.6, slope=.5
  const ridge=(exterior+courtyard-(innerLevel-outerLevel)*10/slope)/2
  const square=(r:number)=>box(-r,-r,r*2,r*2)
  const corner=(r:number,i:number):Point=>[r*(i%2?1:-1),r*(i<2?1:-1)]
  return technicalSheet('arquitectura-cubierta-patio','Cubierta a cuatro aguas con patio interior',series,'avanzado',[
    'Escala 1:100. Planta exterior cuadrada de 8,80 m, patio cuadrado centrado de 3,00 m.',
    'Alero exterior +3,00 m y alero del patio +3,60 m. Pendiente común 50 %.',
    'Equidistancia 0,25 m; intervalo en el papel 5 mm. Toda vertiente desagua al alero que le corresponde.',
    'Usa una sección de comprobación por la mediana de la planta.',
  ],'Resuelve los ocho faldones por planos acotados. Construye líneas de máxima pendiente, las limatesas, limahoyas y cumbreras, y calcula su cota.',[
    stage('Dibuja el perímetro exterior y el patio concéntrico. Identifica qué alero pertenece a cada familia.',[
      ...square(exterior),...square(courtyard),
    ]),
    trace('Traza las líneas de máxima pendiente perpendiculares a cada alero. Marca intervalos de 5 mm por cada 0,25 m.',[
      ...sequence(4).map(i=>line(polar(courtyard,90*i),polar(exterior,90*i))),
      ...[39,34,29,24,20].flatMap(square),
    ]),
    stage('Encuentra la intersección de las dos pendientes enfrentadas. En planta está a 2,35 m del centro y a nivel +4,025 m.',square(ridge)),
    stage('Une las esquinas exteriores con las de cumbrera para obtener cuatro limatesas.',sequence(4).map(i=>line(corner(exterior,i),corner(ridge,i)))),
    stage('Une las esquinas del patio con las de cumbrera. Esas cuatro limahoyas conducen agua al patio.',sequence(4).map(i=>line(corner(courtyard,i),corner(ridge,i)))),
    stage('Comprueba en sección por una mediana. En el patio interrumpe el dibujo de la cubierta.',[
      ...chain([[-44,-61],[-ridge,-50.75],[-15,-55]]),...chain([[15,-55],[ridge,-50.75],[44,-61]]),
      hline(-44,-66,88),vline(-44,-66,5),vline(44,-66,5),
    ]),
  ],[caption([-86,54],'PLANTA · PLANOS ACOTADOS'),leaders([-44,15],[-85,26],'+3,00 m'),
    leaders([0,15],[-39,3],'+3,60 m'),leaders([ridge,ridge],[42,37],'+4,025 m'),caption([-42,-75],'SECCIÓN POR MEDIANA')],{scale:'1:100'})
}

function column() {
  const lower: ArtworkStroke[]=[
    line([18,-51],[18,-46]),arc([14,-46],4,0,90),line([14,-42],[12,-42]),
    arc([12,-39],3,270,90),line([12,-36],[14,-36]),arc([14,-33],3,270,450),line([14,-30],[13,-30]),
  ]
  const reflect = (s:ArtworkStroke) => s.type==='line'?line([-s.a[0],s.a[1]],[-s.b[0],s.b[1]])
    :s.type==='arc'?arc([-s.center[0],s.center[1]],s.radius,180-s.start,180-s.end):s
  const voluteOrigin:Point=[50,34]
  let end:Point=add(voluteOrigin,[2,0])
  const centers:Point[]=[]
  const volute=sequence(10).map(i=>{
    const r=2+i, angle=90*i, center=add(end,polar(r,angle+180))
    centers.push(center)
    end=at(center,r,angle+90)
    return arc(center,r,angle,angle+90)
  })
  const c:Point=[52,-29]
  const flutes=sequence(12).map(i=>smallArc(at(c,18,i*30+15),at(c,13,i*30),at(c,13,(i+1)*30)))
  return technicalSheet('arquitectura-columna-jonica','Columna clásica con capitel jónico',series,'avanzado',[
    'Alzado a 1:20. Fuste de Ø0,52 m al arranque y Ø0,44 m al remate; altura útil 1,20 m.',
    'Basa: toros R0,08 y R0,06 m, escocia R0,06 m. Plinto 0,72 × 0,10 m.',
    'Sección abatida: 12 acanaladuras, círculo de aristas R0,26 m; centros de arcos a R0,36 m.',
    'Detalle de voluta 1:10: diez cuartos con radios de 0,02 a 0,11 m, creciendo de 0,01 en 0,01 m.',
  ],'Delinea la basa, el fuste estriado y el capitel. Construye la voluta por centros sucesivos y abate una sección acanalada.',[
    trace('Construye el eje de la columna y los niveles de plinto, basa, arranque y capitel.',[vline(0,-62,123),...[-51,-30,30,38,44].map(y=>hline(-31,y,62))]),
    stage('Forma el plinto y las molduras: repasa toro, escocia y toro superior por cuartos o medias circunferencias.',[
      ...box(-18,-56,36,5),...lower,...lower.map(reflect)]),
    stage('Perfila el fuste y el ábaco en alzado. Proyecta las líneas de estría entre los dos diámetros.',[
      ...chain([[-13,-30],[-11,30],[-23,38],[23,38],[11,30],[13,-30]]),
      ...box(-25,38,50,6),...[-.6,-.3,0,.3,.6].map(k=>line([13*k,-30],[11*k,30])),
    ]),
    stage('Dibuja la voluta ampliada. Usa el extremo del arco anterior como nueva tangencia y sitúa el nuevo centro sobre la normal común.',volute),
    fine('Marca los centros consecutivos de la voluta y la circunferencia de referencia de las estrías.',[
      ...chain(centers),circle(c,13),circle(c,18)]),
    stage('Divide la sección en doce intervalos y enlaza las aristas con arcos cóncavos idénticos.',flutes),
  ],[caption([-21,55],'ALZADO 1:20'),caption([34,57],'VOLUTA 1:10'),caption([31,-54],'SECCIÓN 1:20'),
    leaders([12,-39],[-36,-39],'Escocia R0,06 m')],{scale:'Indicadas'})
}

function pavilion() {
  const plinth:Point=[-75,10]
  const planW=80, planD=50, wall=3
  const floor=12, top=floor+30
  const foot: Point=[-23,-45]
  function p(x:number,y:number,z=0):Point {
    const dx=polar(x,24), dy=polar(y,114)
    return add(foot,add(add(dx,dy),[0,z*.65]))
  }
  const P=[p(0,0),p(80,0),p(80,50),p(0,50)]
  const T=[p(0,0,30),p(80,0,30),p(80,50,30),p(0,50,30)]
  return technicalSheet('arquitectura-pabellon-minimalista','Pabellón minimalista con planta y sección',series,'avanzado',[
    'Escala 1:100. Planta exterior 8,00 × 5,00 m; muros 0,30 m, cubierta 0,25 m.',
    'Fachada sur: paso 1,00 m a x = 1,20 m y ventana 2,40 m a x = 3,40 m desde el extremo oeste.',
    'Cotas de nivel: pavimento +0,00 m, coronación +3,00 m y terreno −0,15 m.',
    'Perspectiva militar: planta girada 24° en verdadera forma y altura con coeficiente 0,65.',
  ],'Dibuja planta acotada, una sección transversal por el ventanal y la vista militar. Añade norte, cotas de nivel y escala gráfica.',[
    stage('Traza los cuatro lados de la planta y las caras interiores de los muros portantes.',[
      ...chain([[-63,10],[-75,10],[-75,60],[5,60],[5,10],[-17,10]]),hline(-53,10,12),
      ...chain([[-63,13],[-72,13],[-72,57],[2,57],[2,13],[-17,13]]),hline(-53,13,12),
      ...[-63,-53,-41,-17].map(x=>vline(x,10,3)),
    ]),
    fine('Representa puerta y ventana. Coloca el corte A–A a través del ventanal y dibuja el norte.',[
      line([-63,13],[-63,23]),arc([-63,13],10,0,90),hline(-41,11,24),hline(-41,12,24),
      vline(-29,4,62), vline(-80,44,15),...chain([[-82,55],[-80,59],[-78,55]]),
    ]),
    stage('Construye la sección transversal con hueco sur, muro norte, forjado y cubierta.',[
      ...box(26,floor,50,3),...box(26,top-2.5,50,2.5),...box(73,floor+3,3,24.5),
      ...box(26,floor+3,3,7),...box(26,top-6,3,3.5),vline(27.5,floor+10,14),hline(21,floor-1.5,62),
    ]),
    fine('Raya muros y forjados seccionados y sitúa las referencias de nivel.',[
      ...hatch(rect(26,floor,50,3)),...hatch(rect(73,floor+3,3,24.5)),
      ...hatch(rect(26,top-2.5,50,2.5)),...hatch(rect(26,floor+3,3,7)),...hatch(rect(26,top-6,3,3.5)),
      ...[floor,top,floor-1.5].map(y=>line([76,y],[83,y])),
    ]),
    stage('Gira la planta 24° y eleva las aristas visibles con el coeficiente 0,65. Cierra la cubierta.',[
      ...chain([P[3],P[0],P[1]]),...polygon(T),...P.slice(0,2).map((point,i)=>line(point,T[i])),line(P[3],T[3]),
    ]),
    fine('Proyecta los huecos en la fachada sur de la militar y termina la escala gráfica de la planta.',[
      ...polygon([p(12,0),p(22,0),p(22,0,21),p(12,0,21)]),...polygon([p(34,0,9),p(58,0,9),p(58,0,24),p(34,0,24)]),
      hline(plinth[0],-51,40),...[0,10,20,30,40].map(x=>vline(plinth[0]+x,-52,3)),
    ]),
  ],[caption([-67,68],'PLANTA · 8,00 × 5,00 m'),caption([-82,62],'N'),caption([29,45],'SECCIÓN A–A'),
    caption([-74,-58],'0    1    2    3    4 m'),caption([33,-57],'PERSPECTIVA MILITAR'),
    leaders([72,42],[48,55],'+3,00 m'),leaders([72,12],[48,4],'+0,00 m'),leaders([78,10.5],[43,-4],'−0,15 m')],{scale:'1:100'})
}

export const architectureSheets=[arches(),stair(),roof(),column(),pavilion()]
