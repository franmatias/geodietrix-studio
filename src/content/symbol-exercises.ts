import { add, circleCross, cross, dot, mul, norm, polar, sub, unit, type Point } from './plane-construction'
import { angleOf, arc, artworkExercise, at, circle, ends, line, polygon, stage, type ArtworkStroke, type PlanarArtwork } from './planar-artwork'
export { artworkPath } from './planar-artwork'

type Line = ReturnType<typeof line>
type SymbolDrawing = PlanarArtwork & {
  data: string[]
  fills?: { strokes: ArtworkStroke[]; paper?: boolean }[]
}

const O: Point = [0, 0]
const xAxis = (r: number) => line([-r, 0], [r, 0])
const yAxis = (r: number) => line([0, -r], [0, r])

const euroOuter = arc(O, 31, 42, 318), euroInner = arc(O, 25, 318, 42)
const euroBody = [euroOuter, line(ends(euroOuter)[1], ends(euroInner)[0]),
  euroInner, line(ends(euroInner)[1], ends(euroOuter)[0])]
const euroBars = [polygon([[-33, 3], [14, 3], [17, 7], [-33, 7]]), polygon([[-33, -7], [10, -7], [13, -3], [-33, -3]])]
const euro: SymbolDrawing = {
  id: 'simbolo-euro-compas', title: 'Símbolo del euro (€) · lámina técnica PRO', difficulty: 'intermedio',
  tags: ['euro', 'tangencias', 'rotulación', 'lámina PRO'],
  brief: 'Delinea un euro geométrico vectorial. Construye el cuerpo como banda circular de 6 mm abierta a 84°, añade dos barras biseladas de 4 mm y presenta el trazado y su acabado en la lámina A4.',
  data: ['Cuerpo R31 / R25 · abertura 84° orientada hacia +X', 'Barras y = ±5 mm · grosor 4 mm · inicio x = −33 mm',
    'Extremo superior x = 14/17 mm · inferior x = 10/13 mm', 'Auxiliares 0,25 mm · contorno 0,50 mm'],
  stages: [
    stage('Traza los ejes horizontal y vertical por el centro O.', [xAxis(37), yAxis(37)], true),
    stage('Con el compás, prepara las circunferencias de radios 25 y 31 mm.', [circle(O, 25), circle(O, 31)], true),
    stage('Marca los límites de la abertura con dos radios a ±42° desde la horizontal positiva.', [line(O, at(O, 33, 42)), line(O, at(O, 33, -42))], true),
    stage('Repasa el arco exterior y el interior por el lado izquierdo. Cierra los extremos sobre los radios.', euroBody),
    stage('Construye la barra superior entre las cotas y = 3 e y = 7 mm.', euroBars[0]),
    stage('Dibuja la segunda barra entre y = −7 e y = −3 mm. En el acabado, une las dos barras con el cuerpo.', euroBars[1]),
  ],
  fills: [euroBody, ...euroBars].map(strokes => ({ strokes })),
}

const upper: Point = [0, 16], lower: Point = [0, -16]
const dollarBody = [arc(upper, 19, 90, 270), arc(lower, 13, 90, -90), arc([0, -32], 3, 90, 270),
  arc(lower, 19, -90, 90), arc(upper, 13, 270, 90), arc([0, 32], 3, 270, 450)]
const dollarStem = polygon([[-1.2, -39], [1.2, -39], [1.2, 39], [-1.2, 39]])
const dollar: SymbolDrawing = {
  id: 'simbolo-dolar-arcos', title: 'Símbolo del dólar ($) · lámina técnica PRO', difficulty: 'avanzado',
  tags: ['dólar', 'acuerdos', 'rotulación', 'lámina PRO'],
  brief: 'Construye un dólar a partir de dos lóbulos tangentes. Delinea una banda de 6 mm a partir de radios concéntricos, resuelve los remates redondos y añade un asta centrada de 2,4 × 78 mm.',
  data: ['Centros O₁ (0; 16) y O₂ (0; −16) · radios 13, 16 y 19 mm', 'Remates R3 · centros en (0; ±32) mm',
    'Asta x = ±1,2 mm · y = ±39 mm', 'Auxiliares 0,25 mm · contorno 0,50 mm'],
  stages: [
    stage('Traza el eje del asta y la horizontal de referencia.', [yAxis(42), xAxis(23)], true),
    stage('Marca los centros a ±16 mm. Traza las semicircunferencias de radio 16 que se tocan en O.', [arc(upper, 16, 90, 270), arc(lower, 16, 90, -90)], true),
    stage('Dibuja el lado exterior del lóbulo superior y su continuación interior en el inferior. La unión queda en (0; −3).', dollarBody.slice(0, 2)),
    stage('Traza los arcos complementarios. Comprueba que se enlazan en (0; 3) con tangente horizontal.', dollarBody.slice(3, 5)),
    stage('Cierra ambos extremos con semicircunferencias R3.', [dollarBody[2], dollarBody[5]]),
    stage('Dibuja el contorno del asta simétrica y comprueba la altura total de 78 mm.', dollarStem),
  ], fills: [{ strokes: dollarBody }, { strokes: dollarStem }],
}

const atSymbol: SymbolDrawing = {
  id: 'simbolo-arroba', title: 'Símbolo de la arroba (@) por enlaces tangentes', difficulty: 'intermedio',
  tags: ['arroba', '@', 'enlaces', 'rotulación'],
  brief: 'Traza en milímetros una arroba monolineal mediante una vuelta abierta de R25, una panza R10 y un retorno R7 unidos por tramos verticales.',
  data: ['Vuelta R25 en (−4; 0) · panza R10 en (−3; 0)', 'Retorno R7 en (14; −5) · asta en x = 7',
    'Abertura exterior entre 305° y 360°'],
  stages: [
    stage('Traza los ejes de referencia y marca la horizontal del retorno a y = −5 mm.', [xAxis(31), yAxis(28), line([7, -5], [21, -5])], true),
    stage('Dibuja la panza circular de radio 10 con centro en (−3; 0).', [circle([-3, 0], 10)]),
    stage('Traza el asta vertical en x = 7. Debe tocar la circunferencia de la panza en el extremo de su diámetro horizontal.', [line([7, 10], [7, -5])]),
    stage('Une ambas verticales mediante la semicircunferencia inferior de radio 7.', [arc([14, -5], 7, 180, 360), line([21, -5], [21, 0])]),
    stage('Con centro en (−4; 0), traza la vuelta exterior desde 0° hasta 305° en sentido antihorario.', [arc([-4, 0], 25, 0, 305)]),
  ],
}

const yinS = [arc([0, -17.5], 17.5, 270, 450), arc([0, 17.5], 17.5, 270, 90)]
const yin: SymbolDrawing = {
  id: 'simbolo-taijitu', title: 'Taijitu (yin-yang) con semicircunferencias tangentes', difficulty: 'basico',
  tags: ['yin-yang', 'taijitu', 'tangencias'],
  brief: 'Dibuja el Taijitu dentro de una circunferencia R35. Divide el diámetro vertical en cuatro tramos iguales y usa dos semicircunferencias R17,5 y dos discos R5,8.',
  data: ['Borde R35 · semicírculos R17,5 · discos R5,8', 'Centros internos en (0; ±17,5) mm'],
  stages: [
    stage('Traza dos diámetros perpendiculares.', [xAxis(38), yAxis(38)], true),
    stage('Dibuja el borde exterior con radio 35 mm.', [circle(O, 35)]),
    stage('Divide el diámetro vertical en cuatro tramos de 17,5 mm. Usa los puntos medios de los radios verticales como centros.', [line([-4, 17.5], [4, 17.5]), line([-4, -17.5], [4, -17.5])], true),
    stage('Dibuja las dos semicircunferencias de curvatura opuesta. Ambas comparten tangente horizontal en el centro.', yinS),
    stage('Dibuja los discos pequeños y aplica el acabado alterno. En la lámina se ve la inversión de color.', [circle([0, 17.5], 5.8), circle([0, -17.5], 5.8)]),
  ], fills: [{ strokes: [arc(O, 35, 90, 270), ...yinS] }, { strokes: [circle([0, -17.5], 5.8)] },
    { strokes: [circle([0, 17.5], 5.8)], paper: true }],
}

const triquetraCenters = [30, 150, 270].map(deg => at(O, 20, deg))
const ribbonRadius = 20 * Math.sqrt(3)
const triquetraStarts = [120, 240, 360]
const triquetraBorders = triquetraCenters.flatMap((c, i) => [ribbonRadius - 1.5, ribbonRadius + 1.5].map(r => {
  const start = triquetraStarts[i]
  const tipAngle = (neighbor: number, guess: number) => {
    const target = at(c, ribbonRadius, guess)
    const candidates = circleCross(c, r, triquetraCenters[neighbor], r)
    const tip = norm(sub(candidates[0], target)) < norm(sub(candidates[1], target)) ? candidates[0] : candidates[1]
    return guess + ((angleOf(sub(tip, c)) - guess + 900) % 360 - 180)
  }
  return {
    start: arc(c, r, tipAngle((i + 1) % 3, start), start + 54),
    middle: arc(c, r, start + 66, start + 145),
    end: arc(c, r, start + 145, tipAngle((i + 2) % 3, start + 180)),
  }
}))
const triquetra: SymbolDrawing = {
  id: 'simbolo-triqueta-celta', title: 'Triqueta celta de cinta entrelazada', difficulty: 'avanzado',
  tags: ['triqueta', 'celta', 'arcos', 'entrelazado'],
  brief: 'Divide una circunferencia R20 en seis partes. Usa tres vértices alternos como centros de arcos de radio igual al lado de su triángulo. Da 3 mm de anchura a la cinta y alterna los cruces.',
  data: ['Centros en la división a 30°, 150° y 270° de R20', 'Radio guía = 20√3 mm · bordes a ±1,5 mm',
    'Reserva 6° a cada lado del primer cruce de cada arco'],
  stages: [
    stage('Divide la circunferencia como para inscribir un hexágono y selecciona tres vértices alternos como centros de compás.', [circle(O, 20), ...polygon(triquetraCenters)], true),
    stage('Abre el compás a la distancia entre dos centros. Traza la primera semicircunferencia de la guía.', [arc(triquetraCenters[0], ribbonRadius, 120, 300)], true),
    stage('Repite el arco girando el trazado 120° y 240° para completar las tres guías.', triquetraCenters.slice(1).map((p, i) => arc(p, ribbonRadius, triquetraStarts[i + 1], triquetraStarts[i + 1] + 180)), true),
    stage('Traza los bordes concéntricos. Abre un hueco alrededor del primer cruce de cada arco para dejar pasar la cinta superior.',
      triquetraBorders.flatMap(border => [border.start, border.middle])),
    stage('Prolonga los bordes hasta sus intersecciones respectivas. Las intersecciones de los radios menores forman las puntas interiores y las de los mayores forman las exteriores.',
      triquetraBorders.map(border => border.end)),
  ],
}

const phi = (1 + Math.sqrt(5)) / 2
const birdVertices: Point[] = [[-39, -19], [-20, -14], [-31, -3], [-34, 15], [-7, 5], [5, 7],
  [7, 19], [21, 25], [32, 17], [44, 21], [36, 11], [44, 12], [33, 3], [23, -15], [-5, -26], [-28, -25]]
const birdRadii = birdVertices.map((_, i) => [0, 4, 8, 12].includes(i) ? 1.4 : [3, 6, 9, 10, 11].includes(i) ? 0 : (i % 3 === 1 ? 1.4 * phi : 1.4 * phi ** 2))
const birdFillets = birdVertices.map((corner, i) => {
  const radius = birdRadii[i]
  if (!radius) return { a: corner, b: corner }
  const u = unit(sub(birdVertices.at(i - 1)!, corner))
  const v = unit(sub(birdVertices[(i + 1) % birdVertices.length], corner))
  const half = Math.acos(dot(u, v)) / 2
  const a = add(corner, mul(u, radius / Math.tan(half))), b = add(corner, mul(v, radius / Math.tan(half)))
  const center = add(corner, mul(unit(add(u, v)), radius / Math.sin(half)))
  const start = angleOf(sub(a, center)), next = angleOf(sub(b, center))
  const end = cross(u, v) < 0 ? start + ((next - start + 360) % 360) : start - ((start - next + 360) % 360)
  return { a, b, curve: arc(center, radius, start, end) }
})
const birdOutline = birdFillets.flatMap((corner, i) => [
  line(birdFillets.at(i - 1)!.b, corner.a), ...(corner.curve ? [corner.curve] : []),
])
const bird: SymbolDrawing = {
  id: 'simbolo-ave-aurea', title: 'Ave geométrica inspirada en el Twitter clásico', difficulty: 'avanzado',
  tags: ['Twitter', 'logotipo', 'proporción áurea', 'ingeniería inversa'],
  brief: 'Delinea una reinterpretación didáctica del ave del Twitter clásico a partir de una silueta poligonal propia. Sustituye los vértices redondeados por acuerdos circulares de tres radios en progresión áurea.',
  data: ['Radios de acuerdo: 1,4 mm, 1,4φ mm y 1,4φ² mm', 'Mantén las puntas del pico y las plumas donde R = 0',
    'Vértices (x; y) en mm y radio de acuerdo en orden de contorno',
    ...birdVertices.map(([x, y], i) => `V${i + 1} (${x}; ${y}) · R${birdRadii[i].toLocaleString('es', { maximumFractionDigits: 3 })}`)],
  stages: [
    stage('Dibuja el esqueleto poligonal con los vértices de la tabla.', polygon(birdVertices), true),
    stage('Construye la razón áurea y prepara los tres radios de acuerdo. Cada centro está en la bisectriz del vértice, a distancia R de los dos lados.', birdFillets.flatMap(({ curve }) => curve ? [circle(curve.center, curve.radius)] : []), true),
    stage('Localiza las tangencias proyectando cada centro perpendicularmente sobre sus lados.', birdFillets.flatMap(({ a, b, curve }) => curve ? [line(curve.center, a), line(curve.center, b)] : []), true),
    stage('Recorta las circunferencias a los arcos entre tangencias.', birdOutline.filter(stroke => stroke.type === 'arc')),
    stage('Completa los enlaces rectos, cierra el pico y las plumas, y revisa el acabado en la lámina.', birdOutline.filter(stroke => stroke.type === 'line')),
  ], fills: [{ strokes: birdOutline }],
}

const sectors = [30, 150, 270].map(angle => [
  line(at(O, 10.5, angle - 30), at(O, 35, angle - 30)), arc(O, 35, angle - 30, angle + 30),
  line(at(O, 35, angle + 30), at(O, 10.5, angle + 30)), arc(O, 10.5, angle + 30, angle - 30),
])
const radiation: SymbolDrawing = {
  id: 'simbolo-trebol-radiactividad', title: 'Trébol de radiactividad por sectores circulares', difficulty: 'intermedio',
  tags: ['radiactividad', 'señalización', 'sectores', 'división regular'],
  brief: 'Construye el trébol de referencia con tres sectores de 60° espaciados a 120°. Toma un módulo X de 7 mm para obtener los radios X, 1,5X y 5X.',
  data: ['Disco central R7 · borde interior R10,5 · borde exterior R35', 'Tres sectores de 60° con bisectrices a 30°, 150° y 270°'],
  stages: [
    stage('Traza las tres circunferencias concéntricas de referencia.', [circle(O, 10.5), circle(O, 35), xAxis(37)], true),
    stage('Dibuja el disco central de radio X.', [circle(O, 7)]),
    stage('Divide el giro completo en seis ángulos de 60° y toma tres sectores alternos.', [0, 60, 120, 180, 240, 300].map(deg => line(O, at(O, 37, deg))), true),
    stage('Traza el primer sector entre los radios de 0° y 60° y las dos circunferencias mayores.', sectors[0]),
    stage('Repite el sector con giros de 120° y 240°. Comprueba que todos mantienen la misma abertura.', [...sectors[1], ...sectors[2]]),
  ], fills: [{ strokes: [circle(O, 7)] }, ...sectors.map(strokes => ({ strokes }))],
}

const flowerRadius = 14
const flowerRings: Point[][] = [[], [], []]
for (let q = -2; q <= 2; q++) {
  for (let r = -2; r <= 2; r++) {
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))
    if (ring <= 2) flowerRings[ring].push([flowerRadius * (q + r / 2), flowerRadius * Math.sqrt(3) * r / 2])
  }
}
const flower: SymbolDrawing = {
  id: 'simbolo-flor-de-la-vida', title: 'Flor de la Vida de 19 circunferencias', difficulty: 'intermedio',
  tags: ['flor de la vida', 'malla hexagonal', 'circunferencias secantes'],
  brief: 'Construye una malla hexagonal de 19 circunferencias de R14 sobre un centro y dos coronas de centros. Mantén la abertura del compás.',
  data: ['R = 14 mm en las 19 circunferencias', 'Centros por coronas: 1 + 6 + 12', 'La envolvente auxiliar tiene radio 42 mm'],
  stages: [
    stage('Traza los tres diámetros directores separados por 60°.', [0, 60, 120].map(deg => line(at(O, 44, deg), at(O, 44, deg + 180))), true),
    stage('Dibuja la circunferencia central.', [circle(O, flowerRadius)]),
    stage('Lleva el radio seis veces sobre la circunferencia inicial y dibuja la primera corona.', flowerRings[1].map(p => circle(p, flowerRadius))),
    stage('Obtén seis centros exteriores sobre los diámetros y otros seis entre ellos, en las intersecciones exteriores de círculos vecinos.', flowerRings[2].map(p => line(add(p, [-1, 0]), add(p, [1, 0]))), true),
    stage('Dibuja la segunda corona con la misma abertura y comprueba el total de 19 círculos.', flowerRings[2].map(p => circle(p, flowerRadius))),
    stage('Comprueba la simetría con una envolvente de radio 3R.', [circle(O, 42)], true),
  ],
}

type XYZ = [number, number, number]
const signs = [-1, 1]
const cube: XYZ[] = signs.flatMap(x => signs.flatMap(y => signs.map(z => [x, y, z] as XYZ)))
const cyclic = (a: XYZ): XYZ[] => [a, [a[2], a[0], a[1]], [a[1], a[2], a[0]]]
const vertexSets: XYZ[][] = [
  cube.filter(([x, y, z]) => x * y * z > 0),
  cube,
  signs.flatMap(sign => cyclic([sign, 0, 0])),
  [...cube, ...signs.flatMap(s => signs.flatMap(t => cyclic([0, s / phi, t * phi])))],
  signs.flatMap(s => signs.flatMap(t => cyclic([0, s, t * phi]))),
]
function platonic(vertices: XYZ[], origin: Point): Line[] {
  const axis = [[Math.sqrt(3) / 2, -.5], [-Math.sqrt(3) / 2, -.5], [0, 1]] as Point[]
  const project = (v: XYZ) => add(origin, mul(v.reduce<Point>((p, n, index) => add(p, mul(axis[index], n)), O), 3.2))
  const pairs = vertices.flatMap((a, i) => vertices.slice(i + 1).map(b => ({ a, b, distance: Math.hypot(...a.map((n, k) => n - b[k])) })))
  const edgeLength = Math.min(...pairs.map(({ distance }) => distance))
  return pairs.filter(({ distance }) => Math.abs(distance - edgeLength) < 1e-8).map(({ a, b }) => line(project(a), project(b)))
}
const metatronCenters = [O, ...[12, 24].flatMap(r => Array.from({ length: 6 }, (_, i) => at(O, r, 30 + 60 * i)))]
const metatron: SymbolDrawing = {
  id: 'simbolo-cubo-metatron', title: 'Cubo de Metatrón y cinco sólidos platónicos', difficulty: 'avanzado',
  tags: ['Metatrón', 'sólidos platónicos', 'malla hexagonal', 'isométrica'],
  brief: 'Dibuja una matriz de 13 círculos y su red completa de segmentos. Al pie, construye por coordenadas las proyecciones isométricas de los cinco sólidos. Usa la trama como referencia visual para distinguirlos.',
  data: ['13 centros: origen y dos coronas alineadas de radios 12 y 24 mm', '13 círculos R12 · 78 segmentos entre pares de centros',
    'Sólidos de izquierda a derecha · unidad de coordenadas 3,2 mm',
    'Tetraedro: (±1; ±1; ±1) con producto positivo.',
    'Cubo: (±1; ±1; ±1) con todos los signos.',
    'Octaedro: (±1; 0; 0) y sus permutaciones.',
    'Dodecaedro: vértices del cubo y permutaciones cíclicas de (0; ±1/φ; ±φ).',
    'Icosaedro: permutaciones cíclicas de (0; ±1; ±φ).',
    'Une los pares a la menor distancia dentro de cada sólido.'],
  stages: [
    stage('Marca las seis direcciones radiales a partir de 30°.', [30, 90, 150].map(deg => line(at(O, 38, deg), at(O, 38, deg + 180))), true),
    stage('Dibuja el círculo central y los seis círculos con centros a distancia 12 mm.', metatronCenters.slice(0, 7).map(p => circle(p, 12))),
    stage('Prolonga las seis direcciones hasta 24 mm del origen y dibuja los seis círculos exteriores.', metatronCenters.slice(7).map(p => circle(p, 12))),
    stage('Une el centro a las dos coronas y cada centro de la primera corona con el resto, sin repasar segmentos.', metatronCenters.slice(0, 7).flatMap((a, i) => metatronCenters.slice(i + 1).map(b => line(a, b)))),
    stage('Une entre sí los seis centros exteriores para completar los 78 segmentos.', metatronCenters.slice(7).flatMap((a, i) => metatronCenters.slice(i + 8).map(b => line(a, b)))),
    stage('Proyecta los cinco sólidos mediante tres ejes a 120°. Une los vértices adyacentes de cada sólido en la banda inferior.', vertexSets.flatMap((vertices, i) => platonic(vertices, [-32 + 16 * i, -51]))),
  ],
}

export const yantraCoordinates = [
  [1, -.24953, .96836527696], [.73838246981, -.48036182288, .69964144487],
  [.47133332055, -.09864, .35640888971], [.27301454471, -.73857, .52727758260],
  [-1, .27301454471, .96201408356], [-.73857, .47133332055, .67385542033],
  [-.48036182288, .16652, .32828763756], [-.24953, .05757914508, .25872380509],
  [-.09864, .73838246981, .60166818674],
]
const yantraTriangles = yantraCoordinates.map(([apex, base, halfWidth]) =>
  polygon([[0, 36 * apex], [36 * halfWidth, 36 * base], [-36 * halfWidth, 36 * base]]))
const sri: SymbolDrawing = {
  id: 'simbolo-sri-yantra', title: 'Sri Yantra de nueve triángulos concurrentes', difficulty: 'avanzado',
  tags: ['Sri Yantra', 'concurrencia', 'simetría', 'coordenadas'],
  brief: 'Construye una versión simétrica de nueve triángulos isósceles con cuatro vértices hacia arriba y cinco hacia abajo. Usa las coordenadas normalizadas de la ficha y el módulo R = 36 mm. Las concurrencias se reproducen con precisión numérica.',
  data: ['Orden de cada fila: ordenada del vértice, ordenada de la base y semianchura', 'Multiplica cada dato por R = 36 mm',
    ...yantraCoordinates.map((row, i) => `T${i + 1} · ${row.map(value => String(value).replace('.', ',')).join(' / ')}`)],
  stages: [
    stage('Traza los ejes y la circunferencia guía de radio 36 mm. Todas las puntas de los triángulos están sobre el eje vertical.', [xAxis(39), yAxis(39), circle(O, 36)], true),
    stage('Dibuja los dos triángulos exteriores con vértices en los extremos del diámetro vertical.', [...yantraTriangles[0], ...yantraTriangles[4]]),
    stage('Añade los otros tres triángulos ascendentes, respetando la ordenada y semianchura de cada base.', yantraTriangles.slice(1, 4).flat()),
    stage('Añade los cuatro triángulos descendentes interiores.', yantraTriangles.slice(5).flat()),
    stage('Comprueba las concurrencias. Por ejemplo, la base de T₅ pasa por el vértice de T₄, donde ya se encuentran los dos lados de este triángulo.', [line([-39, 36 * yantraCoordinates[4][1]], [39, 36 * yantraCoordinates[4][1]]), circle([0, 36 * yantraCoordinates[7][1]], .7)], true),
  ],
}

const rosetteRadius = Math.hypot(17, 24)
const localAngle = angleOf([17, 24])
const rotate = ([x, y]: Point, deg: number): Point => add(polar(x, deg), polar(y, deg + 90))
const petal = (deg: number) => [
  arc(rotate([25, -24], deg), rosetteRadius, deg + 180 - localAngle, deg + localAngle),
  arc(rotate([25, 24], deg), rosetteRadius, deg - localAngle, deg - 180 + localAngle),
]
const rosette: SymbolDrawing = {
  id: 'simbolo-roseton-gotico', title: 'Rosetón gótico de ocho lóbulos ojivales', difficulty: 'avanzado',
  tags: ['rosetón', 'arquitectura', 'ojivas', 'Apolonio'],
  brief: 'Construye ocho lóbulos con puntas en las circunferencias concéntricas de radios 8 y 42 mm. Usa pares de arcos iguales y resuelve por tangencia la circunferencia inscrita de cada lóbulo.',
  data: ['División regular en ocho direcciones · radios 8 y 42 mm', 'Centros locales de cada ojiva (25; ±24) mm',
    'Radio de arco √865 mm · radio inscrito √865 − 24 mm'],
  stages: [
    stage('Divide la circunferencia exterior en ocho direcciones a 45°. Marca los dos extremos de cada lóbulo.', [circle(O, 8), circle(O, 42), ...[0, 45, 90, 135].map(deg => line(at(O, 44, deg), at(O, 44, deg + 180)))], true),
    stage('En la primera dirección, traza la perpendicular por el punto medio de los extremos y marca los centros a 24 mm a ambos lados.', [line([25, -24], [25, 24])], true),
    stage('Con cada centro, traza el arco menor entre las dos puntas. Los dos arcos delimitan la primera ojiva.', petal(0)),
    stage('Gira la construcción siete veces en incrementos de 45°.', Array.from({ length: 7 }, (_, i) => petal(45 * (i + 1))).flat()),
    stage('Inscribe en cada ojiva un círculo centrado sobre el eje del pétalo y tangente interiormente a ambos arcos.', Array.from({ length: 8 }, (_, i) => circle(polar(25, 45 * i), rosetteRadius - 24))),
    stage('Repasa los círculos de cierre interior y exterior.', [circle(O, 8), circle(O, 42)]),
  ],
}

export const symbolDrawings = [euro, dollar, atSymbol, yin, triquetra, bird, radiation, flower, metatron, sri, rosette]

export const symbolExercises = symbolDrawings.map(drawing => artworkExercise(drawing, 'simbolos'))
