import { add, circleCross, plane, polar, type Point } from './plane-construction'

type Quad = [Point, Point, Point, Point]
const O: Point = [0, 0]
type Case = [id: string, title: string, statement: string, vertices: Quad, method: string, check: string]
const diagonalAngle = polar(50, 35)
const oblique = polar(30, 55)
const rhombus = polar(36, 68)
const quads: Case[] = [
  ['paralelogramo-diagonales', 'Paralelogramo dadas sus dos diagonales', 'Dibuja un paralelogramo cuyas diagonales midan 60 y 44 mm y formen 55°.',
    [[-30, 0], polar(22, 55), [30, 0], polar(22, 235)],
    'Traza la segunda dirección a 55° por el punto medio de AC y lleva 22 mm a ambos lados.', 'Comprueba que las diagonales se bisecan.'],
  ['paralelogramo-dos-lados', 'Paralelogramo por lados y ángulo comprendido', 'Construye un paralelogramo con AB = 50 mm, AD = 30 mm y ángulo A de 55°.',
    [O, [50, 0], add([50, 0], oblique), oblique],
    'Desde A mide AD en la dirección de 55°. Completa C por las dos paralelas a los lados conocidos.', 'Los lados opuestos tienen la misma longitud.'],
  ['rombo-dos-diagonales', 'Rombo por dos diagonales desiguales', 'Construye un rombo con diagonales de 62 y 32 mm.',
    [[-31, 0], [0, 16], [31, 0], [0, -16]],
    'Levanta la perpendicular por el centro de AC y lleva 16 mm a cada lado.', 'Las diagonales se cortan en ángulo recto y por sus mitades.'],
  ['rombo-lado-angulo', 'Rombo a partir de un lado y un ángulo de 68°', 'Dibuja un rombo de lado 36 mm con un ángulo interior de 68° en A.',
    [O, [36, 0], add([36, 0], rhombus), rhombus],
    'Desde A forma 68° con AB. Traslada el lado AD y usa una paralela a AB para localizar C.', 'Comprueba que sus cuatro lados miden 36 mm.'],
  ['rectangulo-diagonal-angulo', 'Rectángulo dado el ángulo de la diagonal con la base', 'Construye un rectángulo de diagonal 50 mm que forme 35° con el lado horizontal.',
    [O, [diagonalAngle[0], 0], diagonalAngle, [0, diagonalAngle[1]]],
    'Traza AC a 35° y proyecta C sobre los ejes ortogonales por A.', 'Sus cuatro ángulos son rectos y las diagonales tienen la misma longitud.'],
  ['rectangulo-perimetro', 'Rectángulo con perímetro y razón de lados', 'Dibuja un rectángulo de perímetro 130 mm cuyos lados estén en razón 3:2.',
    [O, [39, 0], [39, 26], [0, 26]], 'Divide el semiperímetro en cinco partes de 13 mm. Lleva tres a la base y dos a la altura.',
    'Comprueba que 2(39 + 26) = 130 mm.'],
  ['deltoide-eje-y-lados', 'Deltoide a partir de su eje y dos lados', 'Construye un deltoide convexo de eje AC = 48 mm. Sus lados junto a A miden 25 mm y los que llegan a C, 33 mm.',
    [O, circleCross(O, 25, [48, 0], 33)[0], [48, 0], circleCross(O, 25, [48, 0], 33)[1]],
    'Con centros A y C dibuja arcos de radios 25 y 33 mm. Los cruces son B y D.', 'Los pares de lados adyacentes son iguales.'],
  ['trapecio-cuatro-lados', 'Trapecio escaleno a partir de sus cuatro lados', 'Dibuja un trapecio con bases de 60 y 30 mm y lados oblicuos de 25 y √325 mm.',
    [O, [60, 0], [50, 15], [20, 15]],
    'Resta las dos bases y construye el triángulo de lados 30, 25 y √325 mm. Traslada su vértice para situar la base menor.', 'Verifica el paralelismo de las dos bases.'],
  ['trapecio-rectangulo-diagonal', 'Trapecio rectángulo por bases y diagonal', 'Construye un trapecio rectángulo de bases 48 y 30 mm con diagonal AC de 50 mm. A y D están alineados en vertical.',
    [O, [48, 0], [30, 40], [0, 40]], 'Sitúa C en la perpendicular a 30 mm de A, a distancia 50 mm de A. La altura es 40 mm.',
    'Las bases son paralelas y AD es perpendicular a ambas.'],
]

function quadrilateral([id, title, statement, points, method, check]: Case) {
  const [a, b, c, e] = points
  const byDiagonal = id.includes('diagonales') || id.includes('deltoide') || id === 'rectangulo-diagonal-angulo'
  return plane(id, title, 'cuadriláteros', id.startsWith('trapecio') ? 'avanzado' : 'intermedio', statement, { A: a }, d => {
    d.step(byDiagonal ? 'Fija C y dibuja la diagonal de referencia AC.' : 'Fija B y representa la base AB.', () => {
      d.mark(byDiagonal ? 'C' : 'B', byDiagonal ? c : b)
      d.segment('A', byDiagonal ? 'C' : 'B')
    })
    d.step(method, () => {
      d.mark('D', e)
      if (byDiagonal) d.mark('B', b)
      else d.mark('C', c)
      d.segment('A', 'D', 'result')
    })
    d.step('Une los tramos AB y BC para marcar el otro lado del contorno.', () => d.chain(['A', 'B', 'C'], 'result'))
    d.step('Completa el contorno con CD.', () => d.segment('C', 'D', 'result'))
    d.step(check, () => {
      if (id.startsWith('trapecio')) {
        const h: Point = [e[0], a[1]]
        d.mark('H', h); d.segment('D', 'H')
      } else d.segment(byDiagonal ? 'B' : 'A', byDiagonal ? 'D' : 'C')
    })
  })
}

type Regular = [id: string, title: string, task: string, count: number, radius: number, mode: 'inscrito' | 'tangente' | 'lado' | 'estrella', rule: string]
const regular: Regular[] = [
  ['pentagono-inscrito', 'Pentágono regular inscrito por construcción áurea', 'Inscribe un pentágono en una circunferencia de radio 35 mm. Obtén el lado mediante la sección áurea.',
    5, 35, 'inscrito', 'Cada lado subtiende 72°. Conecta cinco puntos consecutivos de la circunferencia.'],
  ['pentagono-circunscrito', 'Pentágono regular circunscrito a una circunferencia', 'Circunscribe un pentágono regular a una circunferencia de radio 24 mm.',
    5, 24, 'tangente', 'Las normales a los lados están separadas 72°. El apotema coincide con el radio dado.'],
  ['hexagono-circunscrito', 'Hexágono regular a partir del apotema', 'Construye un hexágono regular cuyo apotema mida 28 mm y dibuja la circunferencia inscrita.',
    6, 28, 'tangente', 'Un lado del hexágono vale dos veces el apotema por la tangente de 30°.'],
  ['decagono-lado', 'Decágono regular a partir de la longitud del lado', 'Construye un decágono regular cuyo lado mida 20 mm. Obtén primero el radio, igual al lado multiplicado por la razón áurea.',
    10, 20, 'lado', 'El ángulo central es 36°. Usa la cuerda inicial de 20 mm para transportar los vértices.'],
  ['heptagrama-salto-2', 'Heptagrama regular de salto dos', 'Sobre una circunferencia de radio 36 mm, divide mediante ángulos centrales iguales y construye el heptagrama que salta un vértice cada vez.',
    7, 36, 'estrella', 'Numera los vértices del 1 al 7. El recorrido es 1, 3, 5, 7, 2, 4 y 6.'],
  ['dodecagono-apotema', 'Dodecágono regular a partir de un círculo inscrito', 'Construye un dodecágono alrededor de una circunferencia de radio 33 mm. Halla sus vértices como cruces de tangentes.',
    12, 33, 'tangente', 'Biseca los seis intervalos de 60° para obtener las doce normales separadas 30°.'],
]
function regularPolygon([id, title, task, count, value, mode, rule]: Regular) {
  const delta = 360 / count
  const radius = mode === 'lado' ? value / (2 * Math.sin(Math.PI / count)) : value
  const points = Array.from({ length: count }, (_, i) => polar(radius, 90 + delta * i))
  const vertices = mode === 'tangente' ? points.map((_, i) => polar(radius / Math.cos(Math.PI / count), 90 + delta * (i + .5))) : points
  const route = mode === 'estrella' ? points.map((_, i) => i * 2 % count) : points.map((_, i) => i)
  return plane(id, title, 'polígonos regulares', mode === 'estrella' || count >= 10 ? 'avanzado' : 'intermedio', task, { O }, d => {
    d.step('Fija el radio de referencia y dibuja la circunferencia.', () => { d.mark('R', points[0]); d.circle('O', 'R', mode === 'tangente' ? 'result' : 'aux') })
    d.step(rule, () => { d.mark('Q', points[1]); d.chain(['R', 'O', 'Q']) })
    d.step('Distribuye los puntos de referencia con el mismo ángulo central.', () => {
      points.forEach((point, i) => d.mark(`T${i + 1}`, point, 'aux', mode === 'estrella' ? String(i + 1) : ''))
      if (mode === 'tangente') d.segment('O', 'T3')
      else d.segment('T2', 'T3')
    })
    d.step(mode === 'tangente' ? 'Levanta las tangentes por los puntos de contacto para obtener los primeros vértices.' :
      'Dibuja la primera mitad del recorrido indicado por los vértices.', () => {
      if (mode === 'tangente') {
        vertices.forEach((point, i) => d.mark(`V${i + 1}`, point, 'aux', ''))
        d.chain(vertices.slice(0, Math.ceil(count / 2) + 1).map((_, i) => `V${i + 1}`), 'result')
      } else d.chain(route.slice(0, Math.ceil(count / 2) + 1).map(i => `T${i + 1}`), 'result')
    })
    d.step('Cierra la figura y comprueba su regularidad.', () => {
      const ids = route.map(i => `${mode === 'tangente' ? 'V' : 'T'}${i + 1}`)
      d.chain([...ids.slice(Math.ceil(count / 2)), ids[0]], 'result')
    })
  })
}

export const planePolygons = [...quads.map(quadrilateral), ...regular.map(regularPolygon)]
