import { add, foot, mul, norm, plane, polar, sub, type Point } from './plane-construction'

type Transform = (point: Point) => Point
type Transformation = {
  id: string
  title: string
  task: string
  guide: string
  method: string
  check: string
  map: Transform
  intermediate?: Transform
  reference: [Point, Point]
  difficulty: 'basico' | 'intermedio' | 'avanzado'
}
const move = (vector: Point): Transform => point => add(point, vector)
const homothety = (center: Point, k: number): Transform => point => add(center, mul(sub(point, center), k))
const mirror = (a: Point, b: Point): Transform => point => sub(mul(foot(point, a, b), 2), point)
const turn = (center: Point, angle: number): Transform => point => {
  const [cos, sin] = polar(1, angle)
  const [x, y] = sub(point, center)
  return add(center, [cos * x - sin * y, sin * x + cos * y])
}
const horizontal: [Point, Point] = [[-45, 0], [45, 0]]
const vertical: [Point, Point] = [[0, -40], [0, 40]]
const oblique: [Point, Point] = [[0, 0], [30, 20]]
const firstMirror = mirror(...horizontal)
const pMirror = mirror([-40, -15], [40, -15])
const diagonalMirror = mirror(...oblique)
const source: Point[] = [[-24, 11], [-8, 8], [-7, 24], [-19, 30]]
const letters = ['A', 'B', 'C', 'D']
const compose = (first: Transform, second: Transform): Transform => point => second(first(point))
const transformations: Transformation[] = [
  { id: 'traslacion-vector-oblicuo', title: 'Traslación de un cuadrilátero por un vector',
    task: 'Traslada ABCD por el vector MN.',
    guide: 'Dibuja el vector dirigido de M a N.', method: 'Copia el vector MN, con el mismo sentido, desde cada vértice.',
    check: 'Compara la longitud y la dirección de los segmentos entre cada vértice y su imagen.', map: move([27, -16]),
    reference: [[-36, -4], [-9, -20]], difficulty: 'basico' },
  { id: 'suma-traslaciones', title: 'Composición gráfica de dos traslaciones',
    task: 'Traslada ABCD primero 24 mm a la derecha y 8 mm hacia arriba. Después trasládalo 7 mm a la izquierda y 28 mm hacia abajo.',
    guide: 'Representa el vector resultante de 17 mm hacia la derecha y 20 mm hacia abajo.',
    method: 'Transporta la suma de ambos desplazamientos a cada vértice.',
    check: 'Comprueba que el resultado coincide con aplicar las dos traslaciones consecutivamente.',
    map: move([17, -20]), intermediate: move([24, 8]), reference: [[-32, -8], [-15, -28]], difficulty: 'intermedio' },
  { id: 'simetria-central-cuadrilatero', title: 'Simetría central con comprobación por diagonales',
    task: 'Construye el simétrico central de ABCD respecto a M. Usa la propiedad del punto medio.',
    guide: 'Marca una referencia horizontal por M.', method: 'Prolonga cada recta vértice–M la misma distancia al otro lado.',
    check: 'M es el punto medio de cada segmento que une un vértice y su imagen.',
    map: homothety([0, 0], -1), reference: [[0, 0], [22, 0]], difficulty: 'basico' },
  { id: 'doble-simetria-paralelas', title: 'Dos simetrías axiales respecto de rectas paralelas',
    task: 'Refleja ABCD primero respecto a MN y luego respecto a la paralela situada 15 mm por debajo de MN.',
    guide: 'Traza MN y su segunda paralela a 15 mm por debajo.', method: 'Refleja en orden respecto a cada eje; la segunda imagen queda 30 mm por debajo de la original.',
    check: 'Los segmentos que unen los vértices con la segunda imagen son perpendiculares a ambos ejes.',
    map: compose(firstMirror, pMirror), intermediate: firstMirror, reference: horizontal, difficulty: 'intermedio' },
  { id: 'doble-simetria-perpendiculares', title: 'Dos simetrías axiales con ejes perpendiculares',
    task: 'Refleja ABCD sobre MN y luego sobre la perpendicular a MN que pasa por su punto medio.',
    guide: 'Traza el primer eje y su perpendicular por el punto medio.',
    method: 'Refleja primero sobre el eje horizontal y después sobre el vertical.',
    check: 'La composición produce un giro de 180° alrededor de la intersección.',
    map: compose(firstMirror, mirror(...vertical)), intermediate: firstMirror, reference: horizontal, difficulty: 'intermedio' },
  { id: 'doble-simetria-angulos', title: 'Giro equivalente a dos reflexiones oblicuas',
    task: 'Refleja ABCD primero sobre la horizontal por M. Refleja la primera imagen después sobre MN. Halla el giro equivalente.',
    guide: 'Traza la horizontal por M y la recta oblicua MN.', method: 'Para cada vértice, prolonga dos perpendiculares con distancias iguales a los ejes sucesivos.',
    check: 'El giro equivalente tiene centro M y amplitud igual al doble del ángulo dirigido entre los ejes.',
    map: compose(firstMirror, diagonalMirror), intermediate: firstMirror, reference: oblique, difficulty: 'avanzado' },
  { id: 'simetria-deslizante', title: 'Simetría deslizante de un motivo poligonal',
    task: 'Refleja ABCD en el eje MN. Desplaza luego su imagen 22 mm a la derecha en la dirección del eje.',
    guide: 'Traza MN como eje y dirección del deslizamiento.', method: 'Refleja cada vértice y desplaza la imagen intermedia 22 mm en paralelo a MN.',
    check: 'La orientación del polígono final queda invertida.',
    map: compose(firstMirror, move([22, 0])), intermediate: firstMirror, reference: horizontal, difficulty: 'avanzado' },
  { id: 'giro-dos-centros', title: 'Composición de giros de centros distintos',
    task: 'Aplica un giro de 90° antihorario alrededor de M, seguido de un giro de 90° horario alrededor de N.',
    guide: 'Une los centros M y N para identificar sus posiciones relativas.', method: 'Localiza la primera imagen mediante el giro de centro M. Gira a continuación respecto a N.',
    check: 'Los giros contrarios se cancelan en dirección y el resultado es una traslación.',
    map: compose(turn([0, 0], 90), turn([12, 0], -90)), intermediate: turn([0, 0], 90),
    reference: [[0, 0], [12, 0]], difficulty: 'avanzado' },
  { id: 'homotecia-positiva-reduccion', title: 'Reducción homotética con centro exterior',
    task: 'Reduce ABCD a 2/3 mediante una homotecia de centro M. Marca M como centro de las rectas que unen puntos homólogos.',
    guide: 'Fija el centro M y su referencia horizontal.', method: 'Sobre cada semirrecta desde M lleva dos tercios de la distancia al vértice.',
    check: 'Los lados correspondientes son paralelos y sus longitudes están en razón 2:3.',
    map: homothety([13, -9], 2 / 3), reference: [[13, -9], [32, -9]], difficulty: 'intermedio' },
  { id: 'componer-homotecias', title: 'Homotecias sucesivas con dos centros',
    task: 'Aplica una homotecia de razón 1/2 y centro M, seguida de otra de razón 3/2 y centro N. Compara los lados con la figura inicial.',
    guide: 'Representa la recta de los dos centros.', method: 'Reduce a la mitad desde M y amplía una vez y media desde N.',
    check: 'La razón de la composición es 3/4. Los lados homólogos permanecen paralelos.',
    map: compose(homothety([0, 0], .5), homothety([22, -9], 1.5)), intermediate: homothety([0, 0], .5),
    reference: [[0, 0], [22, -9]], difficulty: 'avanzado' },
  { id: 'afinidad-ortogonal', title: 'Afinidad ortogonal de razón 3/2',
    task: 'Aplica a ABCD una afinidad ortogonal de eje MN y razón 3/2. Los pies sobre MN quedan fijos.',
    guide: 'Traza el eje MN.', method: 'Por cada vértice traza una perpendicular al eje e incrementa su distancia al eje en la proporción 3:2.',
    check: 'Cada pareja de vértices tiene el mismo pie sobre el eje.',
    map: ([x, y]) => [x, 1.5 * y], reference: horizontal, difficulty: 'avanzado' },
  { id: 'afinidad-oblicua', title: 'Afinidad oblicua con cambio de distancia al eje',
    task: 'Transforma ABCD con eje MN. Las rectas homólogas siguen la dirección (2,1) y las alturas sobre el eje pasan a valer una vez y media.',
    guide: 'Traza la recta de puntos dobles MN.', method: 'Por cada punto traza una recta en la dirección (2,1). Sitúa su imagen a una altura 3/2 de la original.',
    check: 'Los lados y sus homólogos se cortan en puntos del eje cuando no son paralelos a él.',
    map: ([x, y]) => [x + y, y * 1.5], reference: horizontal, difficulty: 'avanzado' },
  { id: 'cizalladura', title: 'Cizalladura horizontal de área constante',
    task: 'Desplaza cada vértice de ABCD en horizontal la mitad de su altura sobre MN y verifica que el área se mantiene.',
    guide: 'Traza MN como eje de puntos fijos.', method: 'Mide la altura de cada vértice y desplázalo hacia la derecha la mitad de esa distancia.',
    check: 'La base y la altura de cada triángulo de la descomposición respecto al eje se conservan.',
    map: ([x, y]) => [x + y / 2, y], reference: horizontal, difficulty: 'avanzado' },
  { id: 'homologia-eje-vertical', title: 'Homología de un cuadrilátero con eje vertical',
    task: 'Construye la figura homóloga de ABCD respecto al eje vertical MN con centro K(36; 0). A′ es (−4; 22/3).',
    guide: 'Traza el eje MN y sitúa el centro K a 36 mm a su derecha.',
    method: 'Para cada lado, localiza su corte fijo con el eje. Usa ese punto y el rayo que une K con el vértice para hallar su imagen.',
    check: 'K y cada pareja de puntos homólogos quedan alineados.',
    map: ([x, y]) => [.25 * x / (1 - x / 48), y / (1 - x / 48)], reference: vertical, difficulty: 'avanzado' },
  { id: 'inversion-puntos', title: 'Inversión de cuatro puntos respecto a una circunferencia',
    task: 'Construye, con centro M y potencia 576 mm², los inversos de A, B, C y D.',
    guide: 'Traza la circunferencia de inversión de radio 24 mm por N.',
    method: 'Busca el punto de la semirrecta que cumple que el producto de las distancias al centro es 576 mm².',
    check: 'Los puntos situados dentro de la circunferencia pasan al exterior, y los exteriores pasan al interior.',
    map: point => mul(point, 576 / norm(point) ** 2), reference: [[0, 0], [24, 0]], difficulty: 'avanzado' },
]

export const planeTransformations = transformations.map(spec => plane(spec.id, spec.title, 'transformaciones', spec.difficulty,
  spec.task, { ...Object.fromEntries(source.map((point, i) => [letters[i], point])), M: spec.reference[0], N: spec.reference[1] }, d => {
    d.step('Representa el cuadrilátero inicial para seguir el orden de los vértices.', () => d.outline(letters, 'aux'))
    d.step(spec.guide, () => {
      if (spec.id === 'inversion-puntos') d.circle('M', 'N')
      else if (['afinidad-ortogonal', 'afinidad-oblicua', 'cizalladura', 'homologia-eje-vertical', 'simetria-deslizante', 'doble-simetria-paralelas', 'doble-simetria-perpendiculares', 'doble-simetria-angulos'].includes(spec.id)) {
        d.line('M', 'N')
        if (spec.id === 'doble-simetria-paralelas') { d.marks([['U', [-35, -15]], ['V', [35, -15]]]); d.line('U', 'V') }
        if (spec.id === 'doble-simetria-perpendiculares') { d.marks([['U', vertical[0]], ['V', vertical[1]]]); d.line('U', 'V') }
        if (spec.id === 'doble-simetria-angulos') { d.mark('U', [37, 0]); d.line('M', 'U') }
        if (spec.id === 'homologia-eje-vertical') d.mark('K', [36, 0])
      } else d.segment('M', 'N')
    })
    for (const [k, l] of [[0, 1], [2, 3]]) d.step(`${spec.method} Aplica el procedimiento a ${letters[k]} y ${letters[l]}.`, () => {
      for (const i of [k, l]) {
        const from = letters[i], to = `${from}′`
        if (spec.intermediate) {
          d.mark(`${from}₁`, spec.intermediate(source[i])); d.segment(from, `${from}₁`)
        }
        d.mark(to, spec.map(source[i]), 'result')
        d.segment(spec.intermediate ? `${from}₁` : from, to)
      }
    })
    d.step(spec.check, () => {
      if (spec.id === 'inversion-puntos') {
        d.segment('M', 'A′', 'result'); d.segment('M', 'C′', 'result')
      } else d.outline(letters.map(letter => `${letter}′`))
    })
  }))
