import { add, foot, lerp, mul, polar, type Point } from './plane-construction'
import { polygon } from './polygon-construction'

const O: Point = [0, 0]
type Case = {
  id: string; title: string; task: string; b: Point; c: Point; method: string; guide: Point; locus?: 'thales' | 'circle-a' | 'circle-b'
  alternate?: Point; basic?: true
}
const ambiguousDistance = 50 * Math.cos(Math.PI / 6)
const ambiguousOffset = Math.sqrt(30 ** 2 - 25 ** 2)
const sideAngle = polar(1, 45)
const angleBase = 126 / (1 + (Math.sin(Math.PI / 4) + Math.sin(Math.PI / 3)) / Math.sin(5 * Math.PI / 12))
const cases: Case[] = [
  { id: 'triangulo-caso-ambiguo', title: 'Triángulo por dos lados y un ángulo opuesto: caso ambiguo',
    task: 'Dibuja los dos triángulos con AB = 50 mm, BC = 30 mm y ángulo en A de 30° por encima de AB.',
    b: [50, 0], c: polar(ambiguousDistance + ambiguousOffset, 30), alternate: polar(ambiguousDistance - ambiguousOffset, 30),
    guide: polar(28, 30), locus: 'circle-b', method: 'Traza desde A la semirrecta de 30°. La circunferencia de centro B y radio 30 mm la corta en dos puntos.' },
  { id: 'rectangulo-hipotenusa-angulo', title: 'Triángulo rectángulo dada la hipotenusa y un ángulo agudo',
    task: 'Construye un triángulo de hipotenusa AB = 60 mm, ángulo A de 30° y vértice recto C por encima de AB.',
    b: [60, 0], c: polar(30 * Math.sqrt(3), 30), guide: polar(25, 30), locus: 'thales',
    method: 'Traza desde A una semirrecta de 30°. Su segundo corte con el arco capaz de 90° determina C.', basic: true },
  { id: 'rectangulo-hipotenusa-suma', title: 'Triángulo rectángulo dada la hipotenusa y la suma de catetos',
    task: 'Construye un triángulo con hipotenusa AB = 50 mm y suma de catetos de 70 mm. Elige la solución con AC menor que BC.',
    b: [50, 0], c: [18, 24], guide: [49, 49], locus: 'thales',
    method: 'Como AC² + BC² = 2 500 y (AC + BC)² = 4 900, el producto es 1 200. Las raíces de t² − 70t + 1 200 son 30 y 40 mm. Elige AC = 30 mm.' },
  { id: 'rectangulo-hipotenusa-altura', title: 'Triángulo rectángulo dada la hipotenusa y su altura',
    task: 'Sobre la hipotenusa AB de 50 mm, construye un triángulo rectángulo de altura a AB igual a 20 mm. Elige el vértice superior más próximo a A.',
    b: [50, 0], c: [10, 20], guide: [0, 20], locus: 'thales',
    method: 'Traza la paralela a AB a 20 mm y el arco capaz de 90°. El corte de la izquierda es C.' },
  { id: 'isosceles-base-altura', title: 'Triángulo isósceles dados base y altura',
    task: 'Construye un isósceles de base 60 mm y altura 38 mm, con vértice superior.', b: [60, 0], c: [30, 38], guide: [30, 14],
    method: 'Levanta la mediatriz de AB y lleva sobre ella 38 mm desde el punto medio.', basic: true },
  { id: 'isosceles-base-angulo-vertice', title: 'Triángulo isósceles dada la base y el ángulo opuesto',
    task: 'El triángulo isósceles tiene base AB = 50 mm y ángulo en el vértice superior de 48°. Constrúyelo.',
    b: [50, 0], c: [25, 25 / Math.tan(24 * Math.PI / 180)], guide: polar(22, 66),
    method: 'Los ángulos de la base miden (180° − 48°)/2 = 66°. Traza uno desde A y córtalo con la mediatriz de AB.' },
  { id: 'escaleno-base-altura-angulo-opuesto', title: 'Triángulo escaleno por base, altura y ángulo opuesto',
    task: 'Construye un triángulo sobre AB = 48 mm con altura 54 mm y ángulo opuesto de 45°. Elige el vértice superior a la derecha de la mediatriz.',
    b: [48, 0], c: [24 + Math.sqrt(2 * 24 ** 2 - 30 ** 2), 54], guide: [24, 24],
    method: 'El arco capaz de 45° tiene centro 24 mm por encima del punto medio y radio 24√2 mm. Córtalo con la paralela a la base a 54 mm.' },
  { id: 'triangulo-mediana-lado-correspondiente', title: 'Triángulo por base, lado y mediana de ese lado',
    task: 'Dibuja AB = 48 mm, AC = 39 mm y la mediana desde B al lado AC de longitud 9√97/2 mm. Elige C por encima de AB.',
    b: [48, 0], c: [15, 36], guide: [7.5, 18],
    method: 'El punto medio de AC está a 19,5 mm de A y a 9√97/2 mm de B. Crúzalas y prolonga desde A otra vez esa distancia.' },
  { id: 'triangulo-perimetro-dos-angulos', title: 'Triángulo conocido el perímetro y dos ángulos',
    task: 'Construye un triángulo de perímetro 126 mm con ángulos A = 45° y B = 60°.', b: [angleBase, 0],
    c: mul(sideAngle, angleBase * Math.sin(Math.PI / 3) / Math.sin(5 * Math.PI / 12)), guide: polar(19, 45),
    method: 'Construye primero un triángulo semejante con los dos ángulos dados y amplía su perímetro por homotecia hasta 126 mm.' },
]

function triangleFromData(spec: Case) {
  return polygon(spec.id, spec.title, spec.task, 'triángulos', spec.basic ? 'basico' : 'avanzado', { A: O }, d => {
    d.step('Representa AB como base de la construcción.', () => { d.mark('B', spec.b); d.segment('A', 'B', 'result') })
    d.step(spec.method, () => {
      d.mark('J', spec.guide)
      if (spec.locus === 'thales') { d.mark('M', mul(spec.b, .5)); d.arc('M', 'B', 'A', true, 'aux') }
      if (spec.locus === 'circle-b') { d.mark('R', add(spec.b, [0, 30])); d.circle('B', 'R') }
      switch (spec.id) {
        case 'rectangulo-hipotenusa-suma':
          d.mark('R', [0, 30]); d.circle('A', 'R')
          break
        case 'rectangulo-hipotenusa-altura':
          d.mark('U', [50, 20]); d.line('J', 'U')
          break
        case 'isosceles-base-altura':
          d.mark('M', [30, 0]); d.line('M', 'J')
          break
        case 'isosceles-base-angulo-vertice':
          d.line('A', 'J')
          d.marks([['M', [25, 0]], ['U', [25, 45]]]); d.line('M', 'U')
          break
        case 'escaleno-base-altura-angulo-opuesto':
          d.arc('J', 'B', 'A', true, 'aux')
          d.marks([['U', [0, 54]], ['V', [48, 54]]]); d.line('U', 'V')
          break
        case 'triangulo-mediana-lado-correspondiente':
          d.circle('A', 'J'); d.circle('B', 'J'); d.line('A', 'J')
          break
        case 'triangulo-perimetro-dos-angulos':
          d.marks([['P', [24, 0]], ['Q', mul(spec.c, 24 / spec.b[0])]])
          d.outline(['A', 'P', 'Q'], 'aux')
          break
        default:
          d.line('A', 'J')
      }
    })
    d.step('Sitúa el vértice C y une AC.', () => { d.mark('C', spec.c); d.segment('A', 'C', 'result') })
    d.step('Completa BC y lee la solución sobre AB.', () => d.segment('B', 'C', 'result'))
    d.step(spec.alternate ? 'Marca el segundo corte de la circunferencia y completa el segundo triángulo.' :
      'Proyecta el vértice sobre AB para comprobar su altura y posición relativa.', () => {
      if (spec.alternate) { d.mark('C′', spec.alternate); d.chain(['A', 'C′', 'B'], 'result') }
      else { d.mark('H', foot(spec.c, O, spec.b)); d.segment('C', 'H') }
    })
  })
}

export const polygonTriangles = [
  ...cases.map(triangleFromData),
  polygon('isosceles-perimetro-altura', 'Triángulo isósceles por perímetro y altura',
    'Construye un triángulo isósceles de perímetro 90 mm y altura 24 mm desde el vértice a la base.',
    'triángulos', 'avanzado', { O }, d => {
      d.step('Fija la altura de 24 mm desde O a V.', () => { d.mark('V', [0, 24]); d.segment('O', 'V') })
      d.step('Transporta el semiperímetro de 45 mm a la recta de la base para obtener P.', () => { d.mark('P', [45, 0]); d.segment('O', 'P') })
      d.step('Cruza la mediatriz de PV con OP. A queda a la misma distancia de P y V.', () => {
        d.marks([['M', [22.5, 12]], ['A', [16.1, 0]]]); d.line('M', 'A')
      })
      d.step('Refleja A respecto al eje vertical para obtener B.', () => { d.mark('B', [-16.1, 0]); d.segment('A', 'B', 'result') })
      d.step('Une los extremos a V. Cada tramo OA + AV coincide con OP.', () => d.chain(['A', 'V', 'B'], 'result'))
    }),
  polygon('triangulo-tres-medianas', 'Triángulo conocidas las tres medianas',
    'Construye un triángulo con medianas 12√10, 3√130 y 3√130 mm a partir de dos tercios de cada mediana. Se admite su imagen simétrica.',
    'triángulos', 'avanzado', { G: O }, d => {
      const a: Point = [-24, -8], b: Point = [18, -14], c: Point = [6, 22]
      d.step('Fija el primer vector GA de longitud 8√10 mm, dos tercios de la primera mediana.', () => { d.mark('A', a); d.segment('G', 'A') })
      d.step('Traslada el vector GB al extremo A. Su extremo S dista 2√130 de A y 2√130 de G.', () => {
        d.mark('S', add(a, b)); d.segment('A', 'S'); d.segment('G', 'S')
      })
      d.step('Completa el paralelogramo de los vectores para obtener B. C es el opuesto de S respecto a G.', () => {
        d.marks([['B', b], ['C', c]]); d.chain(['B', 'S', 'C'])
      })
      d.step('Cierra ABC con los tres lados.', () => d.outline(['A', 'B', 'C']))
      d.step('Marca un punto medio de lado y comprueba la división 2:1 respecto a G.', () => { d.mark('M', lerp(a, b, .5)); d.segment('C', 'M') })
    }),
  polygon('triangulo-tres-alturas', 'Triángulo conocidas sus tres alturas',
    'Construye un triángulo cuyas alturas relativas a los lados más corto, mediano y largo midan 504/13, 36 y 33,6 mm respectivamente.',
    'triángulos', 'avanzado', { O }, d => {
      d.step('El área es común a los tres productos lado × altura / 2. Usa la razón inversa de las alturas, 13:14:15.', () => { d.mark('P', [14, 0]); d.segment('O', 'P') })
      d.step('Construye el triángulo auxiliar de lados 13, 14 y 15 mm.', () => { d.mark('Q', [5, 12]); d.outline(['O', 'P', 'Q'], 'aux') })
      d.step('Su altura a OP mide 12 mm. La altura objetivo es 36 mm, de modo que la razón de ampliación es 3.', () => {
        d.mark('H', [5, 0]); d.segment('Q', 'H')
      })
      d.step('Amplía desde O y sitúa los vértices homólogos B y C.', () => { d.marks([['B', [42, 0]], ['C', [15, 36]]]); d.outline(['O', 'B', 'C']) })
      d.step('Verifica las otras alturas mediante sus proyecciones perpendiculares.', () => {
        d.marks([['J', foot([42, 0], O, [15, 36])], ['K', foot(O, [42, 0], [15, 36])]]); d.segment('B', 'J'); d.segment('O', 'K')
      })
    }),
  polygon('triangulo-ortico', 'Triángulo órtico de un triángulo acutángulo',
    'Construye el triángulo órtico de ABC. Sus vértices son los pies de las tres alturas del triángulo dado.',
    'triángulos', 'intermedio', { A: [-25, 0], B: [26, 0], C: [4, 36] }, d => {
      const ids = ['A', 'B', 'C']
      d.step('Une los vértices del triángulo dado.', () => d.outline(ids, 'aux'))
      ids.forEach((id, i) => d.step(`Traza la altura desde ${id} hasta el lado opuesto.`, () => {
        const f = `H${i + 1}`
        d.mark(f, foot(d.at(id), d.at(ids[(i + 1) % 3]), d.at(ids[(i + 2) % 3]))); d.segment(id, f)
      }))
      d.step('Une los tres pies para cerrar el triángulo órtico.', () => d.outline(['H1', 'H2', 'H3']))
    }),
]
