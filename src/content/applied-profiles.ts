import { add, circleCross, mul, norm, polar, sub, unit, type Point } from './plane-construction'
import { angleOf, arc, artworkExercise, at, chain, circle, line, polygon, stage, type PlanarArtwork } from './planar-artwork'

export type SheetNote = { text: string; at: Point; target?: Point }
export type AppliedSheet = PlanarArtwork & {
  series: string
  data: string[]
  task: string
  center?: Point
  scale?: string
  notes: SheetNote[]
}

export const O: Point = [0, 0]
export const leaders = (from: Point, at: Point, text: string): SheetNote => ({ target: from, at, text })
export const caption = (at: Point, text: string): SheetNote => ({ at, text })
export const directed = (center: Point, a: Point, b: Point, ccw: boolean) => {
  const start = angleOf(sub(a, center)), end = angleOf(sub(b, center))
  const sweep = ccw ? (end - start + 360) % 360 : -((start - end + 360) % 360)
  return arc(center, norm(sub(a, center)), start, start + sweep)
}
export const smallArc = (center: Point, a: Point, b: Point) => {
  const delta = angleOf(sub(b, center)) - angleOf(sub(a, center))
  return directed(center, a, b, (delta + 360) % 360 < 180)
}
export const towards = (center: Point, radius: number, p: Point) => add(center, mul(unit(sub(p, center)), radius))
const reflect = ([x, y]: Point): Point => [x, -y]

// The fillet centre is at the intersection of y = h + r and the offset circle R + r.
function handle(A: Point, B: Point, R: number, S: number, h: number, r: number) {
  const offset = (headRadius: number) => Math.sqrt((headRadius + r) ** 2 - (h + r) ** 2)
  const F: Point = [A[0] + offset(R), h + r], G: Point = [B[0] - offset(S), h + r]
  const U: Point = [F[0], h], V: Point = [G[0], h]
  const T = towards(A, R, F), W = towards(B, S, G)
  return {
    marks: { F, G, T, W, U, V, 'F′': reflect(F), 'G′': reflect(G) },
    offsets: [circle(A, R + r), circle(B, S + r), line([A[0], h+r], [B[0], h+r])],
    guides: [line(A,F), line(B,G), line(F,U), line(G,V), line(reflect(F),reflect(U)), line(reflect(G),reflect(V))],
    rounds: [smallArc(F,T,U),smallArc(G,V,W),smallArc(reflect(F),reflect(U),reflect(T)),smallArc(reflect(G),reflect(W),reflect(V))],
    body: [line(U,V),line(reflect(V),reflect(U))],
    heads: [directed(A, reflect(T), T, false),directed(B,W,reflect(W),false)],
  }
}

function keyhole(center: Point, radius: number, width: number, top: number) {
  const x = width / 2, y = Math.sqrt(radius ** 2 - x ** 2)
  const a = add(center, [-x,y]), b = add(center,[x,y])
  return [directed(center,a,b,true), ...chain([b,add(center,[x,top]),add(center,[-x,top]),a])]
}

function hook(): AppliedSheet {
  const I = polar(5,-20)
  const F = circleCross(O,29.5,I,27.5)[0]
  const G = circleCross(O,27,I,30)[0]
  const A = towards(O,34,F), B = towards(I,23,F), C = towards(O,34,G), D = towards(I,23,G)
  return {
    id:'perfil-gancho-grua', title:'Gancho de grúa industrial', series:'Perfiles planos', difficulty:'avanzado',
    tags:['gancho','tangencias','radios interiores y exteriores','piezas 2D'], given:{O,I}, landmarks:{F,G,A,B,C,D},
    brief:'Delinea un perfil didáctico de gancho. El exterior R34 tiene centro O. El interior R23 tiene centro I, a 5 mm de O sobre un eje inclinado −20° respecto a +X. En el semiplano antihorario respecto de OI, enlaza ambos contornos mediante un remate R4,5 y una raíz R7. Dibuja un taladro Ø6 centrado en la raíz y deja abierta la garganta entre los dos extremos.',
    data:['Exterior R34 en O · interior R23 en I','OI = 5 mm · dirección OI −20° desde +X','Remate R4,5 en F · raíz R7 en G · ojo Ø6 en G'],
    task:'Obtén los centros por suma y resta de radios. Marca cuatro tangencias y acota el perfil de espesor variable.',
    notes:[leaders(at(O,34,205),[-62,-23],'R34'),leaders(at(I,23,-90),[5,-49],'R23'),leaders(F,[47,30],'R4,5'),leaders(G,[-38,49],'R7 / Ø6')],
    stages:[
      stage('Traza el eje inclinado OI y prepara las circunferencias base de radios 34 y 23.',[line(O,I),circle(O,34),circle(I,23)],true),
      stage('Desde O usa el radio 34−4,5 y desde I el radio 23+4,5. Su intersección superior respecto a OI es F.',[circle(O,29.5),circle(I,27.5),line(O,F),line(I,F)],true),
      stage('Repite para la raíz R7 usando 34−7 y 23+7. Elige la intersección G en el mismo semiplano que F.',[circle(O,27),circle(I,30),line(O,G),line(I,G)],true),
      stage('Prolonga las alineaciones de centros para obtener A, B, C y D. Repasa el arco exterior largo.',[line(F,A),line(F,B),line(G,C),line(G,D)],true),
      stage('Traza el arco exterior C–A y el interior B–D por el lado macizo, dejando abierta la garganta.',[directed(O,C,A,true),directed(I,B,D,false)]),
      stage('Cierra los dos acuerdos tangentes y dibuja el ojo Ø6 en G.',[directed(F,A,B,true),directed(G,D,C,true),circle(G,3)]),
    ],
  }
}

function wrenchOrRod(wrench: boolean): AppliedSheet {
  const A: Point = [0,0], B: Point = [wrench ? 73 : 83,0]
  const R = wrench ? 17 : 22, S = wrench ? 21 : 16, h = wrench ? 6 : 8, r = wrench ? 8 : 10
  const outline = handle(A,B,R,S,h,r)
  const bore = (p: Point, acrossFlats: number) => polygon(Array.from({length:6},(_,i) => at(p,acrossFlats/Math.sqrt(3),15+60*i)))
  const inside = wrench ? [...bore(A,16),...bore(B,22)] : [...keyhole(A,11,6,16),...keyhole(B,8,4,12)]
  const title = wrench ? 'Llave de estrella de dos cabezas' : 'Biela de motor con chaveteros'
  return {
    id: wrench?'perfil-llave-estrella':'perfil-biela-motor', title, series:'Perfiles planos', difficulty: wrench?'intermedio':'avanzado',
    tags: wrench?['llave de estrella','hexágono','tangencias','piezas 2D']:['biela','chavetero','simetría','tangencias','piezas 2D'],
    given:{A,B}, landmarks:outline.marks, center:[B[0]/2,0],
    brief:`Construye el perfil simétrico respecto de AB. Distancia entre centros ${B[0]} mm, radios exteriores ${R} mm en A y ${S} mm en B, anchura del cuerpo ${2*h} mm y acuerdos cóncavos R${r}. ${wrench?'Dibuja bocas hexagonales cerradas de 16 y 22 mm entre caras. Orienta el radio que va a un vértice a 15° de +X en ambas bocas.':'Dibuja taladros Ø22 y Ø16. Abre chaveteros hacia +Y, de 6 y 4 mm de ancho, con sus techos a 16 y 12 mm sobre los centros correspondientes.'}`,
    data:[`AB = ${B[0]} mm · cabezas R${R} y R${S}`,`Cuerpo de ${2*h} mm · cuatro acuerdos R${r}`,
      wrench?'Bocas hexagonales 16 y 22 entre caras · vértice inicial a 15°':'Taladros Ø22 y Ø16 · chaveteros 6/4 mm · techos a 16/12 mm'],
    task:wrench?'Obtén el hexágono desde su apotema y acota entre caras opuestas.':'Acota entre centros y representa cada chavetero como abertura del taladro.',
    notes:[leaders(at(A,R,170),[-35,39],`R${R}`),leaders(at(B,S,16),[B[0]-8,32],`R${S}`),
      leaders(outline.marks.U,[26,43],`R${r}`),leaders(A,[-32,-32],wrench?'16 entre caras':'Ø22 · chaveta 6'),
      leaders(B,[B[0]-14,-35],wrench?'22 entre caras':'Ø16 · chaveta 4'),caption([B[0]/2-19,-48],`AB = ${B[0]} · cuerpo ${2*h}`)],
    stages:[
      stage('Traza el eje común y las circunferencias exteriores de las dos cabezas.',[line([-R-4,0],[B[0]+S+4,0]),circle(A,R),circle(B,S)],true),
      stage('Dibuja las dos líneas límite del cuerpo a una semianchura del eje.',[line([0,h],[B[0],h]),line([0,-h],[B[0],-h])],true),
      stage('Halla F y G con las circunferencias de radios R+r y la paralela superior a h+r. Escoge las intersecciones entre las cabezas.',outline.offsets,true),
      stage('Localiza las tangencias por alineación de centros y por perpendicular a las rectas. Refleja los centros de acuerdo.',outline.guides,true),
      stage('Repasa las cabezas por el exterior, los cuatro acuerdos y las dos rectas del cuerpo.',[...outline.heads,...outline.rounds,...outline.body]),
      stage(wrench?'Inscribe los hexágonos con radios circunscritos 16/√3 y 22/√3, desde la dirección de 15°.':'Abre los chaveteros en la semicircunferencia superior y conserva el resto del arco de cada taladro.',inside),
    ],
  }
}

function flange(): AppliedSheet {
  const centers = Array.from({length:6},(_,i)=>polar(29,60*i))
  const connections = centers.map((a,i) => {
    const b = centers[(i+1)%6]
    const f = circleCross(a,24,b,24).reduce((u,v)=>norm(u)>norm(v)?u:v)
    return {f,a:towards(a,11,f),b:towards(b,11,f)}
  })
  return {
    id:'perfil-brida-estanqueidad', title:'Brida plana de seis taladros',series:'Perfiles planos', difficulty:'intermedio',
    given:{O},landmarks:Object.fromEntries(centers.map((p,i)=>[`P${i+1}`,p])),
    tags:['brida','junta','división regular','centros','piezas 2D'],
    brief:'Construye una brida con paso central Ø34 y seis taladros Ø8 sobre la circunferencia de centros Ø58, empezando en +X. Alrededor de cada taladro, usa un resalte R11 concéntrico. Enlaza cada par de resaltes contiguos con un arco cóncavo R13 cuyo centro quede fuera de la circunferencia de centros.',
    data:['Paso central Ø34 · círculo de centros Ø58','6 × Ø8 cada 60° · primer centro sobre +X','Resaltes R11 · acuerdos cóncavos R13'],
    task:'Acota el círculo de centros y la repetición angular. Comprueba que cada arco cóncavo es tangente a dos resaltes.',
    notes:[leaders([17,0],[-13,63],'Ø34'),leaders(centers[0],[45,7],'6 × Ø8'),leaders(polar(29,115),[-66,44],'Ø58 centros'),
      leaders(connections[1].a,[18,56],'R13'),leaders(at(centers[3],11,180),[-69,-12],'R11')],
    stages:[
      stage('Traza dos ejes y la circunferencia de centros R29.',[line([-43,0],[43,0]),line([0,-43],[0,43]),circle(O,29)],true),
      stage('Divide la circunferencia en seis partes con el compás abierto a 29 mm.',polygon(centers),true),
      stage('Dibuja el paso central Ø34 y los seis taladros Ø8.',[circle(O,17),...centers.map(p=>circle(p,4))]),
      stage('Traza resaltes R11 concéntricos a los taladros. Con R24 halla las intersecciones exteriores para los acuerdos.',[...centers.map(p=>circle(p,11)),...centers.map(p=>circle(p,24))],true),
      stage('Marca las tangencias alineando cada par de centros y su centro de acuerdo exterior.',connections.flatMap(({a,b,f})=>[line(f,a),line(f,b)]),true),
      stage('Repasa los seis resaltes exteriores y los seis acuerdos cóncavos alternados.',centers.flatMap((p,i)=>{
        const {a,b,f}=connections[i]
        return [directed(p,connections[(i+5)%6].b,a,true),directed(f,a,b,false)]
      })),
    ],
  }
}

export function camShape(base: Point, tip: Point, rotation=0) {
  const turn = (p: Point): Point => {
    const [c,s] = polar(1,rotation)
    return add(base,[c*p[0]-s*p[1],s*p[0]+c*p[1]])
  }
  const Q=turn(tip)
  const [F,G]=circleCross(base,23,Q,36)
  const A=towards(F,46,base), B=towards(F,46,Q), C=towards(G,46,base), D=towards(G,46,Q)
  return {Q,F,G,A,B,C,D, contact:[line(F,A),line(F,B),line(G,C),line(G,D)],
    profile:[smallArc(F,A,B),directed(Q,B,D,true),smallArc(G,D,C),directed(base,C,A,true)]}
}

function cam(): AppliedSheet {
  const tip: Point=[34,0], axis: Point=[-5,0]
  const shape=camShape(O,tip)
  return {
    id:'perfil-leva-excentrica',title:'Leva excéntrica de cuatro arcos',series:'Perfiles planos',difficulty:'avanzado',
    given:{O,T:tip,E:axis},landmarks:{F:shape.F,G:shape.G,A:shape.A,B:shape.B,C:shape.C,D:shape.D},center:[11,0],
    tags:['leva','excéntrica','envolvente','radios','piezas 2D'],
    brief:'Dibuja una leva con círculo base R23 en O y cresta R10 en T, a 34 mm sobre +X. Enlaza ambas circunferencias por tangencia interior con dos flancos R46. El árbol Ø14 se centra en E, a 5 mm de O sobre −X.',
    data:['Base R23 en O · cresta R10 en T · OT = 34 mm','Flancos R46 · lugares de centros R23 y R36','Eje excéntrico Ø14 en E · OE = 5 mm hacia −X'],
    task:'Justifica los dos radios de los lugares de centros y repasa solo el contorno útil.',
    notes:[leaders(at(O,23,180),[-46,23],'R23'),leaders(at(tip,10,5),[54,18],'R10'),
      leaders([17,24],[26,47],'R46'),leaders(axis,[-41,-38],'Ø14 · OE 5'),caption([13,-49],'OT = 34')],
    stages:[
      stage('Traza el eje OT, el círculo base R23 y el círculo de cresta R10.',[line([-25,0],[47,0]),circle(O,23),circle(tip,10)],true),
      stage('Obtén F y G por intersección de las circunferencias de radios 46−23 y 46−10.',[circle(O,23),circle(tip,36),line(O,shape.F),line(O,shape.G)],true),
      stage('Prolonga las líneas de centros hasta las tangencias A, B, C y D.',shape.contact,true),
      stage('Traza los dos flancos R46 por los arcos menores entre contactos.',[shape.profile[0],shape.profile[2]]),
      stage('Cierra la envolvente con los arcos exteriores de base y cresta.',[shape.profile[1],shape.profile[3]]),
      stage('Dibuja el alojamiento del árbol Ø14 en E y verifica la excentricidad.',[circle(axis,7)]),
    ],
  }
}

export const appliedProfiles = [hook(),wrenchOrRod(false),wrenchOrRod(true),flange(),cam()]
export const buildAppliedExercise = (drawing: AppliedSheet) => artworkExercise(drawing,'geometria-aplicada')
