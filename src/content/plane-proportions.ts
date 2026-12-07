import { add, mul, plane, polar, type Point } from './plane-construction'

const O: Point = [0, 0]
type AreaCase = { id: string; title: string; task: string; shape: Point[]; parts: string; wide: number; height: number; answer: 'rectangulo' | 'cuadrado' | 'triangulo' }
const areaCases: AreaCase[] = [
  { id: 'cuadrar-rectangulo', title: 'Cuadrado equivalente a un rectángulo', task: 'Transforma el rectángulo de 48 × 27 mm en un cuadrado de igual área.',
    shape: [[-48, 0], [0, 0], [0, 27], [-48, 27]], parts: 'Usa como factores la base de 48 mm y la altura de 27 mm.', wide: 48, height: 27, answer: 'cuadrado' },
  { id: 'cuadrar-triangulo', title: 'Cuadrado equivalente a un triángulo oblicuo', task: 'Construye un cuadrado con la misma área que el triángulo dado de base 54 mm y altura 24 mm.',
    shape: [[-54, 0], [0, 0], [-16, 24]], parts: 'Un triángulo tiene la mitad del área del rectángulo de igual base y altura. Usa 54 mm y 12 mm.',
    wide: 54, height: 12, answer: 'cuadrado' },
  { id: 'rectangulo-trapecio', title: 'Rectángulo equivalente a un trapecio rectángulo', task: 'Convierte el trapecio de bases 52 y 28 mm y altura 25 mm en un rectángulo de igual altura y área.',
    shape: [[-52, 0], [0, 0], [-24, 25], [-52, 25]], parts: 'La media de las bases, 40 mm, es la anchura del rectángulo equivalente.', wide: 40, height: 25, answer: 'rectangulo' },
  { id: 'cuadrar-rombo', title: 'Cuadrado equivalente a un rombo por sus diagonales', task: 'Construye un cuadrado de área igual al rombo de diagonales 56 y 28 mm.',
    shape: [[-56, 14], [-28, 0], [0, 14], [-28, 28]], parts: 'Las diagonales forman cuatro triángulos. El área equivale al producto de 56 mm por 14 mm.', wide: 56, height: 14, answer: 'cuadrado' },
  { id: 'triangulo-paralelogramo', title: 'Triángulo equivalente a un paralelogramo oblicuo', task: 'Dibuja un triángulo que conserve los 18 mm de altura y el área del paralelogramo de base 36 mm.',
    shape: [[-48, 0], [-12, 0], [0, 18], [-36, 18]], parts: 'El triángulo necesita el doble de base. Usa 72 mm.', wide: 72, height: 18, answer: 'triangulo' },
  { id: 'rectangulo-pieza-en-ele', title: 'Rectángulo equivalente a una planta en L', task: 'Convierte en un rectángulo de altura 30 mm la planta en L con envolvente 48 × 30 mm y recorte superior derecho de 18 × 15 mm.',
    shape: [[-48, 0], [0, 0], [0, 15], [-18, 15], [-18, 30], [-48, 30]], parts: 'Resta al rectángulo exterior el recorte de 270 mm². La anchura equivalente es 1 170 / 30 = 39 mm.',
    wide: 39, height: 30, answer: 'rectangulo' },
  { id: 'cuadrar-cruz', title: 'Cuadrado equivalente a una cruz modular', task: 'Transforma en un cuadrado la cruz de cinco módulos cuadrados de 12 mm de lado.',
    shape: [[-24, 0], [-12, 0], [-12, 12], [0, 12], [0, 24], [-12, 24], [-12, 36], [-24, 36], [-24, 24], [-36, 24], [-36, 12], [-24, 12]],
    parts: 'Dispón los cinco módulos en una sola fila. La cruz equivale a un rectángulo de 60 × 12 mm.', wide: 60, height: 12, answer: 'cuadrado' },
  { id: 'rectangulo-poligono-en-u', title: 'Rectángulo de igual área que una planta en U', task: 'Dibuja un rectángulo de altura 32 mm con la misma área que la planta dada, de envolvente 56 × 32 mm y vaciado central 24 × 16 mm.',
    shape: [[-56, 0], [0, 0], [0, 32], [-16, 32], [-16, 16], [-40, 16], [-40, 32], [-56, 32]],
    parts: 'Calcula 56 × 32 − 24 × 16. Al dividir el área por 32 mm, resulta una anchura de 44 mm.', wide: 44, height: 32, answer: 'rectangulo' },
]

function equivalence(spec: AreaCase) {
  const ids = spec.shape.map((_, i) => `P${i + 1}`)
  return plane(spec.id, spec.title, 'equivalencia y áreas', spec.answer === 'cuadrado' ? 'avanzado' : 'intermedio',
    spec.task, Object.fromEntries(spec.shape.map((point, i) => [ids[i], point])), d => {
    d.step('Cierra el contorno de la figura dada.', () => d.outline(ids, 'aux'))
    const a: Point = [16, 0]
    d.step(spec.parts, () => { d.mark('A', a); d.mark('B', add(a, [spec.wide, 0])); d.segment('A', 'B') })
    if (spec.answer === 'cuadrado') {
      const { wide: b, height: h } = spec
      const length = Math.sqrt(b * h)
      d.step('Prolonga AB un tramo BC igual al segundo factor. Marca el punto medio K de AC.', () => {
        d.marks([['C', add(a, [b + h, 0])], ['K', add(a, [(b + h) / 2, 0])]]); d.segment('B', 'C')
      })
      d.step('Dibuja la semicircunferencia superior de diámetro AC y levanta la perpendicular por B hasta T.', () => {
        d.mark('T', add(a, [b, length])); d.arc('K', 'C', 'A', true, 'aux'); d.segment('B', 'T', 'result')
      })
      d.step('Construye el cuadrado de lado BT. Es la media geométrica de AB y BC.', () => {
        d.marks([['J', add(a, [b - length, length])], ['L', add(a, [b - length, 0])]]); d.outline(['B', 'T', 'J', 'L'])
      })
    } else {
      d.step('Levanta en A la perpendicular que fija la altura prescrita.', () => { d.mark('H', add(a, [0, spec.height])); d.segment('A', 'H') })
      d.step('Traza la paralela a AB a la altura marcada.', () => { d.mark('J', add(a, [spec.wide, spec.height])); d.line('H', 'J') })
      d.step('Completa la figura equivalente y comprueba su área.', () => {
        if (spec.answer === 'triangulo') { d.mark('V', add(a, [spec.wide / 2, spec.height])); d.outline(['A', 'B', 'V']) }
        else d.outline(['A', 'B', 'J', 'H'])
      })
    }
  })
}

type ScaleCase = { id: string; title: string; task: string; actual: number; length: number; subdivisions: number; measure: number; context: string }
const scales: ScaleCase[] = [
  { id: 'escala-longitud-plano', title: 'Escala gráfica de una planta a 1:50', task: 'Construye una escala gráfica 1:50 con módulos de 1 m y una contraescala de decímetros. Representa 3,4 m.', actual: 1000, length: 20, subdivisions: 10, measure: 3400, context: 'planta' },
  { id: 'escala-tramo-topografico', title: 'Escala gráfica para leer décimas de hectómetro', task: 'A escala 1:5 000, construye una regla gráfica con módulos de 100 m y divisiones de 10 m. Marca 260 m.', actual: 100000, length: 20, subdivisions: 10, measure: 260000, context: 'mapa' },
  { id: 'escala-ampliacion-taller', title: 'Regla gráfica ampliada de un componente', task: 'Construye una escala 3:1 con módulos de 10 mm y contraescala milimétrica. Representa una longitud real de 17 mm.', actual: 10, length: 30, subdivisions: 10, measure: 17, context: 'pieza' },
  { id: 'escala-por-medicion', title: 'Deducir la escala a partir de una cota real', task: 'En el plano, 24 mm representan 1 200 mm reales. Deduce la fracción de escala y prepara una escala gráfica con contraescala para medir 1 500 mm.', actual: 1200, length: 24, subdivisions: 4, measure: 1500, context: 'levantamiento' },
]
function graphicScale(spec: ScaleCase) {
  return plane(spec.id, spec.title, 'escalas gráficas', 'intermedio', spec.task, { O }, d => {
    const { actual, length, subdivisions, measure } = spec
    const whole = Math.floor(measure / actual), left = -(measure - whole * actual) * length / actual
    d.step(`Usa O como cero de la regla del ${spec.context} y transporta el primer módulo de ${length} mm dibujados.`, () => {
      d.mark('A', [length, 0]); d.segment('O', 'A')
    })
    d.step('Lleva a la derecha los módulos restantes para cubrir la medida solicitada.', () => {
      const count = Math.max(2, whole)
      d.mark('B', [count * length, 0]); d.segment('A', 'B')
      for (let i = 1; i <= count; i++) {
        d.mark(`J${i}`, [i * length, 4], 'aux', '')
        if (i !== 1 && i !== count) d.mark(`M${i}`, [i * length, 0], 'aux', '')
        d.segment(i === 1 ? 'A' : i === count ? 'B' : `M${i}`, `J${i}`)
      }
    })
    d.step('Prolonga un módulo hacia la izquierda para alojar la contraescala.', () => { d.mark('C', [-length, 0]); d.segment('C', 'O') })
    d.step(`Divide ese tramo en ${subdivisions} partes iguales.`, () => {
      for (let i = 1; i <= subdivisions; i++) {
        const x = -length * i / subdivisions
        d.mark(`m${i}`, [x, 0], 'aux', ''); d.mark(`t${i}`, [x, 3], 'aux', ''); d.segment(`m${i}`, `t${i}`)
      }
    })
    d.step('Sitúa la medida entera a la derecha y el resto hacia la izquierda. Une esas dos lecturas para comprobar la distancia.', () => {
      d.marks([['U', [left, -6]], ['V', [whole * length, -6]], ['P', [left, 0]], ['Q', [whole * length, 0]]])
      d.segment('P', 'U'); d.segment('Q', 'V'); d.segment('U', 'V', 'result')
    })
  })
}

const proportionCases = [
  ['tercera-proporcional', 'Tercera proporcional de dos longitudes', 'Toma OA = 18 mm, OB = 30 mm y OC = 30 mm. Determina OD para que OA:OB = OB:OD.', 18, 30, 30],
  ['inversa-rectangulo', 'Construcción gráfica de una longitud inversamente proporcional', 'Un rectángulo de 24 × 36 mm conserva su área al pasar a una base de 48 mm. Construye su nueva altura.', 48, 24, 36],
  ['conversion-altura-semejanza', 'Altura inaccesible por dos sombras semejantes', 'Una vara de 18 mm proyecta 24 mm de sombra. Con el mismo ángulo solar, la sombra de la torre mide 64 mm. Construye la altura de la torre.', 24, 64, 18],
] as const

export const planeProportions = [
  ...areaCases.map(equivalence), ...scales.map(graphicScale),
  ...proportionCases.map(([id, title, task, a, b, c]) => plane(id, title, 'proporcionalidad', 'intermedio', task,
    { O, A: [a, 0] }, d => {
      const direction = polar(1, 50)
      d.step('Traza el primer lado de la construcción desde O por A.', () => d.stroke('ray', 'O', 'A'))
      d.step(`Coloca B sobre la misma dirección a ${b} mm de O.`, () => { d.mark('B', [b, 0]); d.segment('O', 'B') })
      d.step(`Traza la segunda dirección y sitúa C a ${c} mm de O.`, () => { d.mark('C', mul(direction, c)); d.stroke('ray', 'O', 'C') })
      d.step('Une AC y por B traza su paralela hasta cortar la segunda dirección en D.', () => {
        d.segment('A', 'C'); d.mark('D', mul(direction, c * b / a), 'result'); d.line('B', 'D')
      })
      d.step('Repasa OD. Los triángulos OAC y OBD son semejantes.', () => d.segment('O', 'D', 'result'))
    })),
]
