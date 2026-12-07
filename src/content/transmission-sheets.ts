import { add, dot, mul, polar, sub, unit, type Point } from './plane-construction'
import { arc, at, chain, circle, line, polygon, stage } from './planar-artwork'
import { caption, leaders, O, smallArc } from './applied-profiles'
import { box, fine, hatch, hline, mirrorX, sequence, technicalSheet, trace, transform, vline } from './workshop-sheets'

const series='Engranajes y sistemas de transmisión'

function spurGear() {
  const c:Point=[-49,1]
  const upper:Point[]=[[4,7],[32,7],[32,12],[23,12],[23,18],[19,18],[19,28],[46,28],[46,18],[42,18],[42,12],[58,12],[58,7]]
  const lower:Point[]=[[4,-12],[19,-12],[19,-28],[46,-28],[46,-12],[58,-12],[58,-7],[4,-7]]
  return technicalSheet('transmision-rueda-recta','Rueda dentada recta en semicorte',series,'intermedio',[
    'Módulo 2, Z = 26; dentado didáctico de altura normal: cabeza m y pie 1,25m.',
    'Circunferencias primitivas, de cabeza y de pie: Ø52 / Ø56 / Ø47; taladro Ø14.',
    'Ancho de dentado 27; cubo de Ø24; anchura total 54. Vista axial y semicorte longitudinal.',
  ],'Calcula los diámetros y representa la rueda mediante la convención de ISO 2203. Diferencia la superficie primitiva y el material en semicorte.',[
    trace('Marca los ejes de ambas vistas y la primitiva Ø52 en trazo y punto fino.',[hline(-82,1,145),vline(-49,-32,66),circle(c,26),hline(19,26,27),hline(19,-26,27)]),
    stage('Calcula cabeza y pie. En la vista axial, repasa la circunferencia de cabeza y el agujero.',[circle(c,28),circle(c,7)]),
    fine('Indica la circunferencia de pie Ø47 mediante línea fina en la vista axial.',[circle(c,23.5)]),
    stage('Dibuja el perfil por encima del eje como corte axial con cubo, llanta y hueco central.',polygon(upper)),
    stage('Completa bajo el eje la mitad en vista exterior. Mantén el contorno convencional de la rueda.',chain(lower)),
    fine('Raya solo el material cortado y conserva el eje que separa vista y corte.',hatch(upper)),
  ],[caption([-78,40],'VISTA AXIAL'),caption([1,40],'SEMICORTE LONGITUDINAL'),leaders(at(c,28,150),[-83,34],'Ø56'),
    leaders(at(c,26,225),[-82,-43],'Ø52 prim.'),leaders(at(c,23.5,310),[-42,-45],'Ø47 pie'),
    leaders([17,7],[4,-43],'Ø14'),caption([26,-40],'Longitud 54')])
}

function rackPinion() {
  const z=18, r=18, pressure=20*Math.PI/180, base=r*Math.cos(pressure), pitch=2*Math.PI
  const tPitch=Math.tan(pressure), tEnd=Math.sqrt((20/base)**2-1)
  const angle0=90+90/z-(tPitch-Math.atan(tPitch))*180/Math.PI
  const center:Point=[0,24]
  const involute=(t:number)=>at(center,base*Math.sqrt(1+t*t),angle0+(t-Math.atan(t))*180/Math.PI)
  const t=tPitch, mid=involute(t), normal=polar(1,angle0+t*180/Math.PI+90)
  function fittedArc(endpoint: Point) {
    const delta=sub(endpoint,mid)
    const origin=add(mid,mul(normal,dot(delta,delta)/(2*dot(delta,normal))))
    return smallArc(origin,mid,endpoint)
  }
  const root=involute(0), tip=involute(tEnd), flank=[fittedArc(root),fittedArc(tip)]
  const mirror=([x,y]: Point): Point=>[-x,y]
  const opposite=flank.map(s=>arc(mirror(s.center),s.radius,180-s.start,180-s.end))
  const rackY=center[1]-r
  const rack = sequence(13).flatMap(i=>{
    const x=(i-6)*pitch
    const h=2, d=2.5, flankRun=Math.tan(pressure), p=pitch/4
    return chain([[x-p-d*flankRun,rackY-d],[x-p+h*flankRun,rackY+h],
      [x+p-h*flankRun,rackY+h],[x+p+d*flankRun,rackY-d],[x+pitch-p-d*flankRun,rackY-d]])
  })
  return technicalSheet('transmision-pinon-cremallera','Piñón y cremallera con perfil de evolvente',series,'avanzado',[
    'Piñón m = 2, Z = 18, ángulo de presión 20°. Primitiva Ø36, cabeza Ø40, base Ø(36 cos 20°).',
    'Paso p = πm = 6,283 mm. La primitiva de la cremallera es tangente a la del piñón.',
    'Flancos rectos de cremallera a 20° de la normal. Alturas de cabeza y pie de 2 y 2,5 mm.',
    'Amplía un diente en el mismo alzado. Dos arcos aproximan cada evolvente y comparten tangente en la primitiva.',
  ],'Representa el engrane en alzado y estudia el trazado de un flanco por dos arcos acordados. Distingue el paso del espesor del diente.',[
    trace('Traza la primitiva del piñón y la recta primitiva de la cremallera tangente en el punto de contacto.',[circle(center,r),hline(-49,rackY,98),vline(0,-13,70)]),
    stage('Dibuja cabeza, eje y circunferencia base del piñón.',[circle(center,20),circle(center,5)]),
    fine('Traza la circunferencia base y marca el radio al punto de paso del flanco.',[circle(center,base),line(center,mid)]),
    stage('Traza el perfil trapezoidal de la cremallera y verifica el paso entre dientes homólogos.',[...rack,
      ...chain([[-6*pitch-pitch/4-2.5*Math.tan(pressure),rackY-2.5],[-6*pitch-pitch/4-2.5*Math.tan(pressure),-10],
        [7*pitch-pitch/4-2.5*Math.tan(pressure),-10],[7*pitch-pitch/4-2.5*Math.tan(pressure),rackY-2.5]])]),
    stage('Ajusta los dos arcos del flanco sobre la base y la cabeza con centros en la normal común en la primitiva. Refleja el flanco y amplía el detalle cuatro veces.',[
      ...flank,...opposite,line(tip,mirror(tip)),...transform([...flank,...opposite,line(tip,mirror(tip))],[47,-146],4)]),
  ],[caption([-51,47],'ALZADO DEL ENGRANE'),leaders([0,5],[16,21],'Contacto en primitiva'),
    leaders([pitch,8],[32,-23],'p = 6,283'),leaders(mid,[29,57],'Flanco en evolvente'),caption([35,13],'DETALLE 4:1')],{scale:'Indicadas'})
}

function helical() {
  const c:Point=[-48,5], radius=25, left=12, breadth=48, beta=25
  const run=breadth*Math.tan(beta*Math.PI/180)
  return technicalSheet('transmision-rueda-helicoidal','Rueda helicoidal con chavetero',series,'intermedio',[
    'Vista axial Ø50 exterior y Ø46 primitiva. Alzado de anchura 48.',
    'Hélice derecha β = 25° con respecto al eje. Representa tres líneas finas paralelas.',
    'Cubo Ø24. Taladro Ø14; chavetero 5 mm de ancho, con techo a 9,5 mm del centro.',
  ],'Dibuja la vista exterior y la axial. Define la mano de la hélice y representa el alojamiento de la chaveta.',[
    trace('Traza los ejes y la circunferencia primitiva Ø46.',[hline(-77,5,148),vline(-48,-24,58),circle(c,23),hline(left,28,breadth),hline(left,-18,breadth)]),
    stage('Dibuja la vista axial exterior y la banda lateral de la rueda.',[circle(c,radius),...box(left,-20,breadth,50)]),
    stage('Marca el cubo en ambas vistas y el extremo del árbol.',[circle(c,12),...box(60,-7,7,24),...box(5,-7,7,24)]),
    stage('Abre el chavetero de 5 en el taladro Ø14.',(()=>{
      const y=Math.sqrt(49-6.25)
      const a:Point=[c[0]-2.5,c[1]+y], b:Point=[c[0]+2.5,c[1]+y]
      const ang=Math.asin(2.5/7)*180/Math.PI
      return [arc(c,7,90+ang,450-ang),...chain([b,[b[0],14.5],[a[0],14.5],a])]
    })()),
    fine('Añade las tres generatrices convencionales, paralelas entre sí y a 25° del eje.',[-18,-9,0].map(y=>line([left,y],[left+breadth,y+run]))),
  ],[caption([-72,43],'VISTA AXIAL'),caption([18,43],'VISTA EXTERIOR'),leaders([-48,14.5],[-25,27],'Chavetero 5'),
    leaders([36,2],[43,-41],'β = 25°'),leaders([67,-7],[50,-30],'Ø24 cubo')])
}

function bevel() {
  const v:Point=[-11,-12], delta=Math.atan(2/3)*180/Math.PI, cone=59
  const r1=delta,r2=90-delta
  const fan=(angles:number[])=>angles.map(a=>line(v,at(v,cone+6,a)))
  const sector=(a:number,b:number)=>[at(v,32,a),at(v,cone,a),at(v,cone,b),at(v,32,b)]
  const gear1=sector(r1-5,r1), gear2=sector(r1,r1+5)
  const first=sector(-r1,-r1+5)
  const webH:Point[]=[[14,-17],[60,-17],[60,-7],[32,-7],[32,0],[22,0]]
  const webV:Point[]=[[-16,9],[-6,9],[-6,46],[-1,46],[-1,57],[-16,57]]
  return technicalSheet('transmision-engranajes-conicos','Engranajes cónicos a 90°',series,'avanzado',[
    'Ejes ortogonales con vértice común V. Z₁ = 20 y Z₂ = 30. δ₁ = arctan(20/30) y δ₂ = 90° − δ₁.',
    'Distancia de cono 59. Dentado útil entre estaciones 32 y 59 medidas desde el vértice.',
    'Para el estudio gráfico toma cabeza +4° y pie −5° respecto de cada generatriz primitiva.',
  ],'Encuentra las generatrices de contacto y representa el corte total del grupo. Acota los ángulos primitivos y distingue cabeza y pie.',[
    trace('Traza los dos ejes perpendiculares y la generatriz primitiva compartida. Refleja la generatriz en los dos ejes.',[
      hline(-37,-12,113),vline(-11,-37,104),...fan([r1,-r1,180-r1])]),
    fine('Obtén las generatrices de cabeza y pie en ambos conos. Marca las estaciones de cono 32 y 59.',[
      ...fan([r1-5,r1+4,r1-4,r1+5,-r1-4,-r1+5,180-r1-5,180-r1+4]),arc(v,32,12,120),arc(v,cone,12,120)]),
    stage('Delimita las coronas de trabajo a ambos lados de la primitiva de contacto y su sección reflejada.',[
      ...polygon(gear1),...polygon(gear2),...polygon(first),...mirrorX(polygon(gear2),v[0])]),
    stage('Dibuja los dos cubos en corte y deja el centro de los ejes como referencia.',[...polygon(webH),...polygon(webV)]),
    fine('Raya las superficies de cubos con inclinaciones opuestas para distinguir los componentes.',[
      ...hatch(webH,3,1),...hatch(webV,3,-1)]),
  ],[caption([-58,59],'CORTE AXIAL · EJES A 90°'),leaders(at(v,44,r1),[47,43],'δ₁ 33,69°'),
    leaders(at(v,29,180-r1),[-66,29],'δ₂ 56,31°'),caption([20,-41],'Cabeza +4° / pie −5°')])
}

function wormDrive() {
  const wormY=27, c:Point=[32,wormY]
  const lipY=20, dx=Math.sqrt(13**2-(lipY-wormY)**2)
  const x1=c[0]-dx,x2=c[0]+dx
  const angle=Math.asin((wormY-lipY)/13)*180/Math.PI
  const left:Point[]=[[8,-35],[26,-35],[26,1],[x1,1],[x1,20],[8,20]]
  const right:Point[]=[[38,-35],[56,-35],[56,20],[x2,20],[x2,1],[38,1]]
  return technicalSheet('transmision-sinfin-corona','Tornillo sinfín y corona de garganta cóncava',series,'avanzado',[
    'Corte del conjunto esquemático con ejes cruzados a 90°; tornillo exterior Ø22, núcleo Ø16, paso 8.',
    'Garganta de la corona R13 centrada en el eje del sinfín en el plano transversal de trabajo.',
    'Ancho de la corona en el corte 48; agujero del cubo Ø12.',
  ],'Representa el tornillo en dirección longitudinal y la garganta en el corte transversal de la corona. Raya la corona y conserva limpio el interior del tornillo macizo.',[
    trace('Traza los ejes ortogonales y la estación transversal de la garganta.',[hline(-75,wormY,144),vline(32,-46,87),circle(c,13)]),
    stage('Dibuja la envolvente longitudinal del tornillo Ø22 y los extremos de sus apoyos.',[...box(-55,16,104,22),...box(-69,19,14,16),...box(49,19,16,16)]),
    fine('Indica el núcleo Ø16 y los pasos de la hélice. Conserva el tornillo sin rayado.',[
      hline(-55,19,104),hline(-55,35,104),...sequence(11).map(i=>line([-53+i*8,16],[-47+i*8,38]))]),
    stage('Construye el radio de garganta y une el arco cóncavo a las paredes laterales de la corona.',[
      arc(c,13,180+angle,360-angle),...chain([[x1,20],[8,20],[8,-35],[26,-35],[26,1],[38,1],[38,-35],[56,-35],[56,20],[x2,20]])]),
    fine('Raya la corona a ambos lados del agujero, dejando libres el alojamiento y la garganta.',[...hatch(left),...hatch(right)]),
  ],[caption([-68,48],'SIN FIN · LONGITUDINAL'),caption([7,-49],'CORONA · CORTE TRANSVERSAL'),
    leaders([32,14],[62,0],'R13'),leaders([-36,37],[-60,56],'Ø22 / Ø16 · P8')])
}

export const transmissionSheets=[spurGear(),rackPinion(),helical(),bevel(),wormDrive()]
