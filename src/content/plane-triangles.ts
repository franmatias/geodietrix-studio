import { add, foot, lerp, meet, mul, norm, perpendicular, plane, polar, sub, type Point } from './plane-construction'

type Triangle = [Point, Point, Point]
const vertices = ['A', 'B', 'C'] as const
const origin: Point = [0, 0]
type Conditions = { id: string; title: string; task: string; sides: Triangle; guides: [Point, Point]; method: string; check: string }

const right: Triangle = [[0, 0], [48, 0], [0, 28]]
const bisectorTriangle: Triangle = [[0, 0], [44, 0], polar(32, 54)]
const medianTriangle: Triangle = [[0, 0], [40, 0], [10, 30]]
const baseHeight: Triangle = [[0, 0], [56, 0], [18, 30]]
const sumSides: Triangle = [[0, 0], [48, 0], [18, 24]]
const byAltitudeAngle = add([56, 0], polar(35, 115))
const lineY = (y: number): [Point, Point] => [[-16, y], [66, y]]
const examples: Conditions[] = [
  { id: 'triangulo-cateto-e-hipotenusa', title: 'Triángulo rectángulo a partir de cateto e hipotenusa',
    task: 'Construye un triángulo rectángulo en C sobre la hipotenusa AB de 50 mm, con AC = 30 mm y C sobre la base.',
    sides: [origin, [50, 0], [18, 24]], guides: [[25, 0], [18, 0]],
    method: 'El punto C es el corte superior del arco capaz de 90° sobre AB con el arco de radio 30 mm centrado en A.',
    check: 'Proyecta C sobre AB y comprueba que la proyección sobre el tramo desde A mide 18 mm.' },
  { id: 'triangulo-dos-rectos', title: 'Triángulo rectángulo dados sus dos catetos',
    task: 'Dibuja un triángulo con catetos AB = 48 mm y AC = 28 mm. Localiza C por encima de AB.',
    sides: right, guides: [[0, 15], [12, 0]],
    method: 'Levanta la perpendicular a AB por A y mide AC sobre ella.', check: 'La proyección ortogonal de C sobre AB coincide con A.' },
  { id: 'triangulo-base-angulos', title: 'Triángulo por el lado y los dos ángulos adyacentes',
    task: 'Sobre una base AB de 50 mm, construye un triángulo con ángulo A de 38° y ángulo B de 66°, con C en la parte superior.',
    sides: [origin, [50, 0], meet(origin, polar(25, 38), [50, 0], add([50, 0], polar(26, 114)))],
    guides: [polar(18, 38), add([50, 0], polar(18, 114))], method: 'C es la intersección de las dos semirrectas angulares.',
    check: 'Mide el ángulo C. Debe ser 180° − 38° − 66° = 76°.' },
  { id: 'triangulo-lal-obtuso', title: 'Triángulo obtusángulo por dos lados y su ángulo',
    task: 'Construye el triángulo con AB = 42 mm, AC = 34 mm y ángulo A de 118°. Sitúa C por encima de AB.',
    sides: [origin, [42, 0], polar(34, 118)], guides: [polar(16, 118), [-15, 0]],
    method: 'Desde A mide AC sobre una semirrecta que forma 118° con AB.', check: 'El pie de la altura cae fuera de AB, en su prolongación por A.' },
  { id: 'triangulo-oblicuo-altura', title: 'Triángulo con base y altura cuyo pie está dado',
    task: 'Traza AB = 56 mm, toma el pie H a 18 mm de A y construye el triángulo con altura CH = 30 mm por encima de AB.',
    sides: baseHeight, guides: [[18, 0], [18, 14]], method: 'Levanta la perpendicular por H y traslada los 30 mm sobre ella.',
    check: 'Comprueba que la perpendicular corta AB en H y que el área es 840 mm².' },
  { id: 'triangulo-altura-angulo-b', title: 'Triángulo con base, ángulo junto a la base y altura',
    task: 'Dibuja AB = 56 mm, ángulo B = 65° y altura a AB de 35 sen 65° mm. Sitúa C por encima de AB.',
    sides: [origin, [56, 0], byAltitudeAngle], guides: [add([56, 0], polar(20, 115)), [-10, byAltitudeAngle[1]]],
    method: 'C está donde se cruzan la semirrecta desde B y la paralela a AB a la altura dada.', check: 'Mide BC. Debe ser 35 mm.' },
  { id: 'triangulo-mediana-desde-c', title: 'Triángulo dados base, mediana y lado',
    task: 'Sobre AB = 40 mm, construye C con AC = 10√10 mm y mediana CM = 10√10 mm, siendo M el punto medio de AB. Escoge el vértice superior.',
    sides: medianTriangle, guides: [[20, 0], [10, 0]],
    method: 'C es el cruce superior de dos círculos de radio 10√10 mm centrados en A y M.',
    check: 'Comprueba que AC y CM son iguales.' },
  { id: 'triangulo-altura-y-lado', title: 'Triángulo dado un lado y la altura relativa a la base',
    task: 'Dibuja AB = 48 mm, AC = 30 mm y altura a AB de 24 mm. Elige el vértice con pie entre A y B y por encima de AB.',
    sides: sumSides, guides: lineY(24), method: 'Cruza la paralela a AB a 24 mm con la circunferencia de centro A y radio 30 mm.',
    check: 'El pie de la perpendicular queda a 18 mm de A.' },
  { id: 'triangulo-bisectriz-semidireccion', title: 'Triángulo a partir de la bisectriz y dos lados',
    task: 'Construye AB = 44 mm y AC = 32 mm sabiendo que la bisectriz de A forma 27° por encima de la semirrecta AB.',
    sides: bisectorTriangle, guides: [polar(21, 27), polar(21, 54)], method: 'Refleja la dirección AB respecto a la bisectriz, de modo que AC forme 54° con AB.',
    check: 'Comprueba los dos ángulos de 27° a ambos lados de la bisectriz.' },
  { id: 'triangulo-isosceles-altura-vertice', title: 'Triángulo isósceles con lado igual y altura al eje',
    task: 'Construye un isósceles con altura de 40 mm desde C a la base AB y lados AC = BC = 50 mm. Toma A y B como extremos de una base horizontal.',
    sides: [[0, 0], [60, 0], [30, 40]], guides: [[30, 0], [30, 20]],
    method: 'En el triángulo rectángulo de la mitad, la semibase mide √(50² − 40²) = 30 mm. Sitúa C sobre la mediatriz.',
    check: 'Comprueba que la base entera mide 60 mm.' },
]

function measuredTriangle(spec: Conditions) {
  const [a, b, c] = spec.sides
  const h = foot(c, a, b)
  return plane(spec.id, spec.title, 'triángulos', 'intermedio', spec.task, { A: a }, d => {
    d.step('Sitúa B con la longitud de referencia y dibuja AB.', () => { d.mark('B', b); d.segment('A', 'B', 'result') })
    d.step(spec.method, () => {
      d.marks([['U', spec.guides[0]], ['V', spec.guides[1]]])
      d.segment('U', 'V')
      d.mark('C', c, 'result')
    })
    d.step('Dibuja el lado AC.', () => d.segment('A', 'C', 'result'))
    d.step('Cierra el contorno mediante BC.', () => d.segment('B', 'C', 'result'))
    d.step(spec.check, () => { if (norm(sub(h, a)) < 1e-8) d.segment('C', 'A'); else { d.mark('H', h); d.segment('C', 'H') } })
  })
}

const triangle: Triangle = [[-26, 0], [27, 0], [-4, 33]]
const given = Object.fromEntries(triangle.map((point, index) => [vertices[index], point]))
const [a, b, c] = triangle
const midA = lerp(b, c, .5), midB = lerp(a, c, .5), midC = lerp(a, b, .5)
const ha = foot(a, b, c), hb = foot(b, c, a), hc = foot(c, a, b)
const circum = meet(midC, add(midC, perpendicular(sub(b, a))), midA, add(midA, perpendicular(sub(c, b))))
const ortho = meet(a, ha, b, hb)
const centroid = mul(add(add(a, b), c), 1 / 3)
const notable = (id: string, title: string, task: string, draw: Parameters<typeof plane>[6]) =>
  plane(id, title, 'triángulos', 'avanzado', task, given, draw)

export const planeTriangles = [
  ...examples.map(measuredTriangle),
  notable('recta-euler', 'Recta de Euler y razón entre sus centros', 'Localiza el circuncentro O, el baricentro G y el ortocentro H. Verifica que H, G y O están alineados.', d => {
    d.step('Dibuja el triángulo y marca dos puntos medios.', () => { d.outline([...vertices], 'aux'); d.marks([['M', midA], ['N', midC]]) })
    d.step('Cruza dos mediatrices para hallar el circuncentro.', () => { d.mark('O', circum); d.line('M', 'O'); d.line('N', 'O') })
    d.step('Cruza las medianas para hallar G.', () => { d.mark('G', centroid, 'result'); d.segment('A', 'M'); d.segment('C', 'N') })
    d.step('Traza dos alturas y localiza H.', () => { d.marks([['U', ha], ['V', hb]]); d.mark('H', ortho, 'result'); d.line('A', 'U'); d.line('B', 'V') })
    d.step('Traza OH y comprueba que HG mide el doble de GO.', () => d.line('O', 'H', 'result'))
  }),
  notable('triangulo-pedal', 'Triángulo pedal de un punto interior', 'Desde P, situado en el baricentro de ABC, proyecta los tres pies ortogonales y construye su triángulo pedal.', d => {
    d.step('Dibuja ABC y marca P en el cruce de dos medianas.', () => { d.outline([...vertices], 'aux'); d.mark('P', centroid) })
    for (let i = 0; i < 3; i++) d.step(`Proyecta P sobre ${vertices[i]}${vertices[(i + 1) % 3]}.`, () => {
      const name = `T${i + 1}`
      d.mark(name, foot(centroid, triangle[i], triangle[(i + 1) % 3])); d.segment('P', name)
    })
    d.step('Cierra el triángulo pedal uniendo los pies T₁, T₂ y T₃.', () => d.outline(['T1', 'T2', 'T3']))
  }),
  notable('circunferencia-nueve-puntos', 'Circunferencia de los nueve puntos', 'Construye la circunferencia que pasa por los puntos medios de los lados y por los pies de las alturas. Señala también los puntos medios entre los vértices y el ortocentro.', d => {
    d.step('Dibuja ABC y localiza los puntos medios de sus lados.', () => { d.outline([...vertices], 'aux'); d.marks([['M', midA], ['N', midB], ['P', midC]]) })
    d.step('Aplica las mediatrices de MNP para localizar su centro K.', () => {
      const k = lerp(circum, ortho, .5)
      d.marks([['U', lerp(midA, midB, .5)], ['V', lerp(midA, midC, .5)], ['K', k]])
      d.line('K', 'U'); d.line('K', 'V')
    })
    d.step('Traza la circunferencia de centro K por M.', () => d.circle('K', 'M', 'result'))
    d.step('Dibuja las alturas, marca sus pies y localiza H.', () => {
      d.marks([['D', ha], ['E', hb], ['F', hc], ['H', ortho]]); d.chain(['A', 'D']); d.chain(['B', 'E']); d.chain(['C', 'F'])
    })
    d.step('Marca y verifica los tres puntos medios de AH, BH y CH sobre la circunferencia.', () => {
      for (let i = 0; i < 3; i++) d.mark(`J${i + 1}`, lerp(ortho, triangle[i], .5), 'result')
    })
  }),
  notable('ceviana-razones', 'Cevianas concurrentes por el teorema de Ceva', 'Marca D en BC con BD:DC = 2:1, E en CA con CE:EA = 1:3. Construye el punto F de AB para que AD, BE y CF concurran.', d => {
    d.step('Dibuja el triángulo ABC.', () => d.outline([...vertices], 'aux'))
    d.step('Divide BC en razón 2:1 y traza AD.', () => { d.mark('D', lerp(b, c, 2 / 3)); d.segment('A', 'D') })
    d.step('Divide CA en razón 1:3 y traza BE.', () => { d.mark('E', lerp(c, a, .25)); d.segment('B', 'E') })
    const p = meet(a, lerp(b, c, 2 / 3), b, lerp(c, a, .25))
    d.step('Marca el cruce interior P.', () => d.mark('P', p, 'result'))
    d.step('Prolonga CP hasta AB. La razón AF:FB vale 3:2.', () => { d.mark('F', meet(c, p, a, b), 'result'); d.segment('C', 'F', 'result') })
  }),
  notable('simson', 'Recta de Simson de un punto de la circunferencia', 'Toma P en el extremo inferior de la circunferencia circunscrita de ABC. Proyecta P sobre las tres rectas de los lados y comprueba que los pies se alinean.', d => {
    const p = add(circum, [0, -norm(sub(a, circum))])
    d.step('Traza los lados y la circunferencia circunscrita.', () => { d.outline([...vertices], 'aux'); d.mark('O', circum); d.circle('O', 'A') })
    d.step('Ubica el punto P en el extremo inferior de la circunferencia.', () => d.mark('P', p))
    for (let i = 0; i < 3; i++) d.step(`Proyecta P sobre la recta ${vertices[i]}${vertices[(i + 1) % 3]}.`, () => {
      const id = `H${i + 1}`
      d.mark(id, foot(p, triangle[i], triangle[(i + 1) % 3])); d.segment('P', id)
    })
    d.step('Traza la recta de Simson por dos pies y verifica que contiene el tercero.', () => d.line('H1', 'H2', 'result'))
  }),
]
