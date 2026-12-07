import { plane, type Point } from './plane-construction'

const O: Point = [0, 0]
const conic = (id: string, title: string, statement: string, given: Parameters<typeof plane>[5], draw: Parameters<typeof plane>[6]) =>
  plane(id, title, 'cónicas', 'avanzado', statement, given, draw)
type CurveCase = [id: string, title: string, task: string, r: number, turns: number, draw: (r: number, t: number) => Point, guide: string]
const cases: CurveCase[] = [
  ['evolvente', 'Evolvente de una circunferencia por desenrollado', 'Dibuja media vuelta de la evolvente generada al desenrollar un hilo tenso de una circunferencia de radio 13 mm.', 13, Math.PI,
    (r, t) => [r * (Math.cos(t) + t * Math.sin(t)), r * (Math.sin(t) - t * Math.cos(t))],
    'Desde cada punto de la circunferencia lleva sobre la tangente, en sentido opuesto al giro, la longitud de arco desenrollada R·θ.'],
  ['cicloide', 'Cicloide de una rueda en una vuelta', 'Traza la curva que recorre un punto de la llanta de radio 12 mm cuando la rueda avanza hacia la derecha y gira una vuelta completa sin deslizar.', 12, 2 * Math.PI,
    (r, t) => [r * (t - Math.sin(t)), r * (1 - Math.cos(t))],
    'Para cada ángulo θ, desplaza el centro R·θ y gira el radio inicial hacia atrás ese mismo ángulo.'],
  ['epicicloide', 'Epicicloide de tres lóbulos', 'Haz rodar por el exterior de una circunferencia de radio 36 mm una rueda de radio 12 mm. Traza la curva de tres lóbulos descrita por el punto inicial exterior de contacto.', 12, 2 * Math.PI,
    (r, t) => [r * (4 * Math.cos(t) - Math.cos(4 * t)), r * (4 * Math.sin(t) - Math.sin(4 * t))],
    'El centro de la rueda recorre la circunferencia de radio 48 mm. Su radio de trazado gira cuatro veces el ángulo recorrido por el centro.'],
  ['hipocicloide', 'Hipocicloide de cuatro puntas por rodadura interior', 'Traza el recorrido de un punto de una rueda de radio 11 mm que rueda por dentro de una circunferencia de radio 44 mm.', 11, 2 * Math.PI,
    (r, t) => [r * (3 * Math.cos(t) + Math.cos(3 * t)), r * (3 * Math.sin(t) - Math.sin(3 * t))],
    'El centro de la rueda gira sobre radio 33 mm. Lleva desde él el radio de trazado en sentido contrario, con un giro triple.'],
  ['sinusoide', 'Sinusoide por proyección de un movimiento circular', 'Construye un periodo de longitud 72 mm y amplitud 17 mm proyectando las ordenadas de una circunferencia auxiliar.',
    17, 2 * Math.PI, (r, t) => [72 * t / (2 * Math.PI), r * Math.sin(t)],
    'Divide el periodo en doce partes. Cada paso corresponde a 30° en el círculo auxiliar. Traslada la ordenada del punto correspondiente.'],
]

function technicalCurve([id, title, task, r, angle, sample, method]: CurveCase) {
  const sideways = id === 'cicloide' || id === 'sinusoide'
  const radius = id === 'epicicloide' ? 3 * r : id === 'hipocicloide' ? 4 * r : r
  const intervals = 48
  return plane(id, title, 'curvas técnicas', 'avanzado', task, { O }, d => {
    d.step('Representa el círculo o la línea de referencia de la construcción.', () => {
      if (sideways) {
        d.mark('R', sample(r, angle)); d.segment('O', 'R')
        d.marks([['K', id === 'sinusoide' ? [-24, 0] : [0, r]], ['W', id === 'sinusoide' ? [-24, r] : [0, 2 * r]]]); d.circle('K', 'W')
      } else {
        d.mark('R', [radius, 0]); d.circle('O', 'R')
      }
    })
    for (let quarter = 0; quarter < 4; quarter++) d.step(`${method} Dibuja el tramo ${quarter + 1} con los puntos consecutivos de este intervalo.`, () => {
      const start = quarter * intervals / 4
      const end = (quarter + 1) * intervals / 4
      for (let i = quarter ? start + 1 : start; i <= end; i++) {
        const label = i % (intervals / 4) === 0 ? String(i / (intervals / 4)) : ''
        d.mark(`P${i}`, sample(r, angle * i / intervals), 'aux', label)
      }
      d.chain(Array.from({ length: end - start + 1 }, (_, i) => `P${start + i}`), 'result')
    })
  })
}

export const planeCurves = [
  ...cases.map(technicalCurve),
  conic('elipse-circunferencia-directora', 'Circunferencia directora de una elipse',
    'Construye la elipse de semiejes 40 y 24 mm. Dibuja la circunferencia directora del foco izquierdo y úsala para comprobar un punto de la curva.',
    { O, A: [40, 0], B: [0, 24] }, d => {
      d.step('Traza los ejes mayor y menor.', () => { d.line('O', 'A'); d.line('O', 'B') })
      d.step('Calcula c = 32 mm y sitúa los dos focos.', () => { d.marks([['F', [-32, 0]], ['G', [32, 0]]]); d.chain(['F', 'B', 'G']) })
      d.step('Construye la directora centrada en F con radio 2a = 80 mm.', () => { d.mark('R', [48, 0]); d.circle('F', 'R', 'result') })
      d.step('Prolonga FB hasta Q sobre la directora. Comprueba BQ = BG = 40 mm.', () => { d.mark('Q', [32, 48]); d.chain(['F', 'B', 'Q'], 'result') })
      d.step('Dibuja la elipse que cumple la propiedad focal.', () => d.conic({ kind: 'ellipse', origin: O, a: 40, b: 24 }))
    }),
  conic('directrices-elipse', 'Directrices y excentricidad de una elipse dada por sus ejes',
    'Dibuja una elipse de semiejes 36 y 27 mm. Halla la excentricidad y construye sus dos rectas directrices.',
    { O, A: [36, 0], B: [0, 27] }, d => {
      const c = Math.sqrt(36 ** 2 - 27 ** 2), x = 36 ** 2 / c
      d.step('Traza los dos ejes por O.', () => { d.line('O', 'A'); d.line('O', 'B') })
      d.step('Sitúa los focos a c = √(36² − 27²) mm de O.', () => { d.marks([['F', [-c, 0]], ['G', [c, 0]]]); d.segment('F', 'G') })
      d.step('Calcula e = c/36. Marca sobre el eje mayor los pies de las directrices a distancia 36/e mm.', () => { d.marks([['D', [x, 0]], ['E', [-x, 0]]]); d.segment('D', 'E') })
      d.step('Levanta las perpendiculares por D y E.', () => { d.marks([['J', [x, 22]], ['K', [-x, 22]]]); d.line('D', 'J', 'result'); d.line('E', 'K', 'result') })
      d.step('Traza la elipse y contrasta en A el cociente entre su distancia focal y la distancia a la directriz derecha.', () => d.conic({ kind: 'ellipse', origin: O, a: 36, b: 27 }))
    }),
  conic('parabola-cuerda', 'Parábola a partir del vértice y una cuerda perpendicular al eje',
    'Reconstruye la parábola de vértice O y eje horizontal cuya cuerda a 24 mm del vértice mide 48 mm.',
    { O, A: [24, 24], B: [24, -24] }, d => {
      d.step('Dibuja la cuerda y marca su punto medio M.', () => { d.mark('M', [24, 0]); d.segment('A', 'B') })
      d.step('Prolonga OM para representar el eje de la curva.', () => d.line('O', 'M'))
      d.step('En y² = 4px usa x = 24 e y = 24. Lleva p = 6 mm desde O para localizar F.', () => { d.mark('F', [6, 0], 'result'); d.segment('O', 'F') })
      d.step('Traza la directriz perpendicular al eje, 6 mm detrás del vértice.', () => { d.marks([['J', [-6, -24]], ['K', [-6, 24]]]); d.line('J', 'K', 'result') })
      d.step('Traza la parábola y comprueba que pasa por A y B.', () => d.conic({ kind: 'parabola', origin: O, p: 6, extent: 32 }))
    }),
  conic('parabola-dos-tangentes', 'Dos tangentes a una parábola desde un punto exterior',
    'Dibuja las dos tangentes desde P(−20; 0) a la parábola de vértice O, eje horizontal y foco F(10; 0).',
    { O, F: [10, 0], P: [-20, 0] }, d => {
      const y = Math.sqrt(800)
      d.step('Traza el eje horizontal y la directriz x = −10.', () => { d.marks([['J', [-10, -32]], ['K', [-10, 32]]]); d.line('O', 'F'); d.line('J', 'K') })
      d.step('Dibuja la parábola de distancia focal 10 mm.', () => d.conic({ kind: 'parabola', origin: O, p: 10, extent: 38 }))
      d.step('Refleja P respecto a O y levanta allí una perpendicular al eje. Corta la curva en T y S.', () => {
        d.marks([['M', [20, 0]], ['T', [20, y]], ['S', [20, -y]]]); d.segment('T', 'S')
      })
      d.step('Traza PT y comprueba en T que la pendiente es 20/y.', () => d.line('P', 'T', 'result'))
      d.step('Traza PS por simetría respecto al eje.', () => d.line('P', 'S', 'result'))
    }),
  conic('hiperbola-conjugada', 'Hipérbola y su conjugada con asíntotas comunes',
    'Dibuja la hipérbola horizontal de semiejes 24 y 16 mm y su conjugada vertical. Construye las asíntotas comunes.',
    { O, A: [24, 0], B: [0, 16] }, d => {
      d.step('Marca los cuatro extremos de los semiejes.', () => { d.marks([['C', [-24, 0]], ['D', [0, -16]]]); d.segment('A', 'C'); d.segment('B', 'D') })
      d.step('Completa el rectángulo de referencia 48 × 32 mm.', () => { d.marks([['J', [24, 16]], ['K', [-24, 16]], ['L', [-24, -16]], ['M', [24, -16]]]); d.outline(['J', 'K', 'L', 'M'], 'aux') })
      d.step('Traza las diagonales prolongadas como asíntotas.', () => { d.line('J', 'L', 'result'); d.line('K', 'M', 'result') })
      d.step('Dibuja la hipérbola horizontal con vértices A y C.', () => d.conic({ kind: 'hyperbola', origin: O, a: 24, b: 16, extent: 1.45 }))
      d.step('Intercambia los semiejes y gira 90° para trazar la conjugada con vértices B y D.', () => d.conic({ kind: 'hyperbola', origin: O, a: 16, b: 24, angle: Math.PI / 2, extent: 1.45 }))
    }),
]
