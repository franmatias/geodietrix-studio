import { add, lerp, mul, norm, polar, sub, type Point } from './plane-construction'
import { polygon } from './polygon-construction'

const O: Point = [0, 0]
const phi = (1 + Math.sqrt(5)) / 2
const deg = Math.PI / 180
type Regular = {
  id: string; title: string; task: string; n: number; radius: number; angle?: number; initial?: number;
  paired?: boolean; method: string; verification?: string; side?: number; apothem?: number
}
const hept = 2 * Math.asin(Math.sqrt(3) / 4) / deg
const enne = 2 * Math.asin(.342) / deg
const diameterPoint: Point = [0, 40 - 160 / 11]
const apex: Point = [40 * Math.sqrt(3), 0]
const direction = sub(diameterPoint, apex)
const aq = direction[0] ** 2 + direction[1] ** 2
const bq = 2 * (apex[0] * direction[0] + apex[1] * direction[1])
const t = (-bq + Math.sqrt(bq ** 2 - 4 * aq * (norm(apex) ** 2 - 40 ** 2))) / (2 * aq)
const bion = add(apex, mul(direction, t))
const bionAngle = Math.atan2(-bion[0], bion[1]) / deg
const bySide = (n: number, s: number, angle = 360 / n) => s / (2 * Math.sin(angle * deg / 2))
const circumscribedEight = 30 / Math.cos(Math.PI / 8)

const regulars: Regular[] = [
  { id: 'equilatero-y-hexagono-inscritos', title: 'Triángulo equilátero y hexágono inscritos en la misma circunferencia',
    task: 'Inscribe un hexágono regular en la circunferencia de radio 32 mm y une sus vértices alternos para inscribir un triángulo equilátero.',
    n: 6, radius: 32, paired: true, method: 'El lado del hexágono coincide con el radio. Divide la circunferencia en seis cuerdas iguales.' },
  { id: 'cuadrado-y-octogono-inscritos', title: 'Cuadrado y octógono inscritos por bisección',
    task: 'Inscribe un cuadrado y un octógono regular en la misma circunferencia de radio 36 mm.',
    n: 8, radius: 36, paired: true, method: 'Dos diámetros perpendiculares dan el cuadrado. Las bisectrices de los cuatro ángulos centrales dan los vértices adicionales del octógono.' },
  { id: 'pentagono-y-decagono-inscritos', title: 'Pentágono y decágono inscritos por sección áurea',
    task: 'Inscribe un decágono y un pentágono en una circunferencia de radio 38 mm, usando la razón áurea.',
    n: 10, radius: 38, paired: true, method: 'El lado del decágono es la parte mayor de la división áurea del radio, 38/φ. Marca diez cuerdas de esa longitud.' },
  { id: 'heptagono-inscrito-aproximado', title: 'Heptágono inscrito con cuerda aproximada',
    task: 'Inscribe un heptágono aproximado en un círculo de radio 42 mm. Usa como cuerda la mitad del lado del equilátero inscrito.',
    n: 7, radius: 42, angle: hept, method: 'Construye un equilátero auxiliar y toma la mitad de su lado, R√3/2. Al transportar la cuerda, reserva el último lado para cerrar.',
    verification: 'Mide la diferencia entre el último lado y los otros seis: el método es aproximado.' },
  { id: 'eneagono-inscrito-aproximado', title: 'Eneágono inscrito con cuerda aproximada de 0,684 R',
    task: 'Sobre una circunferencia de radio 42 mm, dibuja un eneágono aproximado usando una cuerda de longitud 0,684 veces el radio.',
    n: 9, radius: 42, angle: enne, method: 'Transporta la cuerda de 0,684 R, que subtiende un ángulo casi igual a 40°.',
    verification: 'Cierra por el último punto y compara la pequeña diferencia de la cuerda de cierre.' },
  { id: 'pentadecagono-inscrito', title: 'Pentadecágono inscrito como diferencia de dos giros',
    task: 'Inscribe un polígono regular de 15 lados en una circunferencia de radio 43 mm. Obtén su ángulo central por diferencia de dos ángulos constructibles.',
    n: 15, radius: 43, method: 'Marca desde el mismo radio direcciones de 60° y 36°. Su diferencia es 24°, el ángulo central de cada lado.' },
  { id: 'division-circunferencia-tales', title: 'División aproximada en once partes mediante Tales',
    task: 'Divide aproximadamente una circunferencia de radio 40 mm en once partes con el método general basado en dividir su diámetro.',
    n: 11, radius: 40, angle: bionAngle, method: 'Divide por Tales el diámetro vertical en once partes. Desde el vértice derecho del equilátero sobre ese diámetro, traza la recta por la segunda división contada desde arriba. Usa el corte del lado opuesto como extremo de la primera cuerda.',
    verification: 'Compara el último tramo con los otros diez. El método general es aproximado.' },
  { id: 'octogono-inscrito-apotema', title: 'Octógono inscrito a partir del apotema',
    task: 'Construye un octógono de apotema 30 mm y su circunferencia circunscrita.',
    n: 8, radius: circumscribedEight, apothem: 30, method: 'Desde el centro forma 22,5° con la normal al primer lado. Corta con la perpendicular al extremo del apotema para hallar el radio.' },
  { id: 'cuadrado-lado', title: 'Cuadrado a partir de un lado dado',
    task: 'Construye un cuadrado de lado 36 mm a partir de AB. Comprueba la igualdad de las diagonales.', n: 4, side: 36,
    radius: bySide(4, 36), method: 'Levanta perpendiculares en A y B y lleva el lado sobre las dos. Comprueba que el centro está en el punto medio de las diagonales.' },
  { id: 'pentagono-lado-aureo', title: 'Pentágono de lado dado mediante diagonal áurea',
    task: 'Construye un pentágono regular de lado 26 mm. Obtén una diagonal de longitud φ veces el lado y úsala para deducir el centro.',
    n: 5, side: 26, radius: bySide(5, 26), method: `La diagonal vale 26·φ ≈ ${(26 * phi).toFixed(2).replace('.', ',')} mm. En el triángulo de tres vértices consecutivos, corta un arco de radio 26 mm y otro de radio igual a la diagonal para fijar el tercer vértice.` },
  { id: 'hexagono-lado', title: 'Hexágono regular a partir de un lado dado',
    task: 'Dibuja un hexágono regular con lado AB = 27 mm.', n: 6, side: 27, radius: 27,
    method: 'Cruza los círculos de radio 27 mm centrados en A y B. El encuentro superior será el centro del hexágono.' },
  { id: 'heptagono-lado-aproximado', title: 'Heptágono aproximado dado el lado',
    task: 'Dibuja un heptágono aproximado a partir de una cuerda AB de 25 mm.',
    n: 7, side: 25, radius: bySide(7, 25, hept), angle: hept,
    method: 'Invierte la construcción de la cuerda inscrita. El radio es 2·AB/√3. Toma el centro sobre la mediatriz.',
    verification: 'Al cerrar, compara el último lado con AB para cuantificar el error.' },
  { id: 'octogono-lado', title: 'Octógono regular a partir de un lado dado',
    task: 'Dibuja un octógono regular de lado 24 mm a partir de AB.',
    n: 8, side: 24, radius: bySide(8, 24), method: 'El centro forma con A y B un isósceles de ángulo central 45° y ángulos de base 67,5°. Sitúalo por cruce de direcciones.' },
  { id: 'eneagono-lado-aproximado', title: 'Eneágono aproximado dado el lado',
    task: 'Construye un eneágono aproximado de lado AB = 22 mm a partir de un valor de cuerda igual a 0,684 R.',
    n: 9, side: 22, radius: bySide(9, 22, enne), angle: enne,
    method: 'Divide AB por 0,684 para aproximar R. Corta por arcos de ese radio desde los dos extremos del lado.',
    verification: 'Comprueba qué diferencia hay entre el lado de cierre y el lado inicial.' },
  { id: 'dodecagono-lado', title: 'Dodecágono regular a partir de un lado dado',
    task: 'Construye un dodecágono de lado AB = 18 mm.',
    n: 12, side: 18, radius: bySide(12, 18), method: 'Los 12 lados subtienden 30° cada uno. Forma dos ángulos de base de 75° con AB para hallar el centro.' },
  { id: 'poligono-lado-homotecia', title: 'Método general por homotecia a partir de un polígono inscrito',
    task: 'Construye un endecágono de lado 20 mm. Parte de un endecágono inscrito en una circunferencia auxiliar de radio 24 mm y aplica homotecia.',
    n: 11, side: 20, radius: bySide(11, 20), method: 'Divide con transportador los 360° en once partes. La razón de ampliación es 20 dividida por la cuerda del auxiliar de radio 24 mm.' },
  { id: 'pentagono-diagonal', title: 'Pentágono regular conocida su diagonal',
    task: 'Dibuja un pentágono regular de diagonal mayor 54 mm mediante semejanza con un pentágono auxiliar.',
    n: 5, side: 54 / phi, radius: bySide(5, 54 / phi), method: 'La razón entre diagonal y lado es φ. Reduce la diagonal en esa razón para obtener el lado y determina el radio.' },
]
function construction(spec: Regular) {
  const { n, radius, side, apothem } = spec
  const angle = spec.angle ?? 360 / n
  const rotation = side ? 270 - angle / 2 : 90
  const points = Array.from({ length: n }, (_, i) => polar(radius, rotation + i * angle))
  const ids = points.map((_, i) => side && i < 2 ? ['A', 'B'][i] : `V${i + 1}`)
  return polygon(spec.id, spec.title, spec.task, 'polígonos regulares', n >= 7 || spec.paired ? 'avanzado' : 'intermedio',
    side ? { [ids[0]]: points[0], [ids[1]]: points[1] } : { O }, d => {
    d.step(side ? 'Dibuja AB, el lado que fija la escala del polígono.' : 'Traza la circunferencia de referencia y marca el primer vértice.', () => {
      if (side) d.segment(ids[0], ids[1], 'result')
      else { d.mark(ids[0], points[0]); d.circle('O', ids[0]) }
    })
    d.step(spec.method, () => {
      if (side) { d.mark('O', O); d.circle('O', ids[0]); d.chain([ids[0], 'O', ids[1]]) }
      else { d.mark(ids[1], points[1]); d.chain([ids[0], 'O', ids[1]]) }
      if (apothem) { d.mark('K', polar(apothem, 90 + angle / 2)); d.segment('O', 'K', 'result') }
      if (spec.id === 'division-circunferencia-tales') {
        d.marks([['H', [0, -40]], ['P', apex], ['D', diameterPoint]])
        d.segment(ids[0], 'H'); d.chain([ids[0], 'P', 'H'])
        for (let i = 1; i <= n; i++) {
          d.mark(`R${i}`, [-4 * i, 40 - 4 * i], 'aux', '')
          if (i < n) {
            const division = i === 2 ? 'D' : `D${i}`
            if (i !== 2) d.mark(division, [0, 40 - 80 * i / n], 'aux', '')
            d.segment(`R${i}`, division)
          }
        }
        d.chain([ids[0], `R${n}`, 'H']); d.line('P', 'D')
      }
      if (spec.id === 'poligono-lado-homotecia') {
        const auxiliary = points.map((point, i) => {
          const id = `R${i}`
          d.mark(id, mul(point, 24 / radius), 'aux', '')
          return id
        })
        d.circle('O', auxiliary[0])
        d.outline(auxiliary, 'aux')
      }
    })
    d.step('Transporta la cuerda de referencia o repite el ángulo central para marcar los demás vértices.', () => {
      points.slice(2).forEach((point, i) => d.mark(ids[i + 2], point, 'aux', String(i + 3)))
      d.segment(ids[1], ids[2], 'result')
    })
    d.step('Enlaza los vértices restantes por orden alrededor de la circunferencia.', () => {
      if (!side) d.segment(ids[0], ids[1], 'result')
      d.chain(ids.slice(2), 'result')
    })
    d.step(spec.paired ? 'Une los vértices alternos para inscribir el segundo polígono.' : spec.verification ??
      'Cierra el polígono y verifica que el último lado coincide con el lado inicial.', () => {
      d.segment(ids[n - 1], ids[0], 'result')
      if (spec.paired) d.outline(ids.filter((_, i) => i % 2 === 0))
    })
  })
}

export const polygonRegular = [
  ...regulars.map(construction),
  polygon('poligono-dentro-de-poligono', 'Triángulo equilátero inscrito en un hexágono por puntos medios',
    'Dibuja un hexágono regular de lado 34 mm e inscribe un triángulo equilátero uniendo los puntos medios de tres lados alternos.',
    'polígonos regulares', 'intermedio', { O }, d => {
      const points = Array.from({ length: 6 }, (_, i) => polar(34, 60 * i))
      const ids = points.map((_, i) => `V${i + 1}`)
      d.step('Marca los seis vértices en una circunferencia auxiliar de radio 34 mm.', () => { d.marks(points.map((p, i) => [ids[i], p])); d.circle('O', ids[0]) })
      d.step('Dibuja los seis lados del hexágono.', () => d.outline(ids, 'aux'))
      d.step('Marca los puntos medios de tres lados alternos.', () => {
        for (const i of [0, 2, 4]) d.mark(`M${i}`, lerp(points[i], points[i + 1], .5))
      })
      d.step('Une los dos primeros puntos medios.', () => d.segment('M0', 'M2', 'result'))
      d.step('Cierra el triángulo y comprueba la igualdad de los tres lados.', () => d.chain(['M2', 'M4', 'M0'], 'result'))
    }),
  polygon('dos-circulos-del-hexagono', 'Circunferencias inscrita y circunscrita a un hexágono dado',
    'Dibuja las dos circunferencias del hexágono de lado 30 mm. Señala en qué puntos lo corta o toca cada una.',
    'polígonos regulares', 'intermedio', Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`V${i + 1}`, polar(30, 60 * i)])), d => {
      d.step('Dibuja los seis lados del hexágono.', () => d.outline(Array.from({ length: 6 }, (_, i) => `V${i + 1}`), 'aux'))
      d.step('Cruza dos diagonales mayores para situar O.', () => { d.mark('O', O); d.segment('V1', 'V4'); d.segment('V2', 'V5') })
      d.step('Traza la circunferencia de centro O por un vértice.', () => d.circle('O', 'V1', 'result'))
      d.step('Biseca un lado y dibuja su apotema OT.', () => { d.mark('T', lerp(d.at('V1'), d.at('V2'), .5)); d.segment('O', 'T') })
      d.step('Traza la circunferencia de radio OT, tangente a los seis lados.', () => d.circle('O', 'T', 'result'))
    }),
]
