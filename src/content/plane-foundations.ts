import { add, circleCross, foot, mul, norm, plane, polar, sub, unit, type Point } from './plane-construction'

const O: Point = [0, 0]
const basics = (id: string, title: string, task: string, given: Parameters<typeof plane>[5], build: Parameters<typeof plane>[6],
  difficulty: 'basico' | 'intermedio' | 'avanzado' = 'basico') => plane(id, title, 'trazados fundamentales', difficulty, task, given, build)

export const planeFoundations = [
  basics('perpendicular-extremo', 'Perpendicular en el extremo de una semirrecta',
    'Levanta una perpendicular a partir de A usando solo el lado derecho de la semirrecta AB para iniciar la construcción.', { A: O, B: [40, 0] }, d => {
      d.step('Traza la semirrecta de referencia.', () => d.stroke('ray', 'A', 'B'))
      d.step('Construye el equilátero superior de lado AB.', () => { d.mark('C', polar(40, 60)); d.chain(['A', 'C', 'B']) })
      d.step('Prolonga BC más allá de C.', () => d.stroke('ray', 'B', 'C'))
      d.step('Marca D sobre esa prolongación, con CD = BC.', () => { d.mark('D', add(polar(40, 60), polar(40, 120))); d.segment('C', 'D') })
      d.step('Traza AD. El ángulo DAB mide 90°.', () => d.line('A', 'D', 'result'))
    }),
  basics('proyectar-tres-puntos', 'Proyectar varios puntos sobre una misma recta oblicua',
    'Proyecta ortogonalmente A, B y C sobre la recta PQ y dibuja el tramo comprendido entre los dos pies extremos.',
    { P: [-30, -15], Q: [34, 17], A: [-18, 19], B: [4, -18], C: [30, 25] }, d => {
      d.step('Traza la recta PQ.', () => d.line('P', 'Q'))
      for (const id of ['A', 'B', 'C']) d.step(`Baja la perpendicular desde ${id} y señala su pie.`, () => {
        d.mark(`${id}′`, foot(d.at(id), d.at('P'), d.at('Q')))
        d.segment(id, `${id}′`)
      })
      d.step('Une los pies extremos A′ y C′. B′ queda entre ellos.', () => d.segment('A′', 'C′', 'result'))
    }),
  basics('equidistante-tres-rectas', 'Puntos equidistantes de tres rectas concurrentes por parejas',
    'Las rectas AB, BC y CA forman un triángulo. Marca el punto interior y el punto exterior opuesto a A equidistantes de las tres rectas.',
    { A: [0, 33], B: [-21, 0], C: [21, 0] }, d => {
      d.step('Traza las tres rectas completas.', () => { d.line('A', 'B'); d.line('B', 'C'); d.line('C', 'A') })
      d.step('Traza la bisectriz de A por el punto medio M de BC.', () => { d.mark('M', O); d.line('A', 'M') })
      const side = Math.hypot(21, 33), i: Point = [0, 33 * 42 / (42 + 2 * side)], e: Point = [0, 33 * 42 / (42 - 2 * side) * -1]
      d.step('Cruza con la bisectriz interior de B para obtener I.', () => { d.mark('I', i, 'result'); d.line('B', 'I') })
      d.step('Cruza con la bisectriz exterior de B para hallar E al otro lado de BC.', () => { d.mark('E', mul(e, -1), 'result'); d.line('B', 'E') })
      d.step('Comprueba ambos radios sobre BC mediante los segmentos desde I y E hasta M.', () => { d.segment('I', 'M', 'result'); d.segment('E', 'M', 'result') })
    }, 'avanzado'),
  basics('angulo-15', 'Ángulo de 15° por diferencia de dos ángulos',
    'Construye en A dos direcciones de 45° y 60° respecto de AB. Marca entre ambas el ángulo de 15°.',
    { A: O, B: [32, 0] }, d => {
      d.step('Dibuja AB como referencia.', () => d.segment('A', 'B'))
      d.step('Levanta la perpendicular en A.', () => { d.mark('J', [0, 32]); d.segment('A', 'J') })
      d.step('Construye el cuadrado sobre AB y usa su diagonal para obtener 45°.', () => { d.mark('D', [32, 32]); d.chain(['B', 'D', 'J']); d.segment('A', 'D', 'result') })
      d.step('Construye el vértice del equilátero de base AB y une con A para trazar 60°.', () => { d.mark('E', polar(32, 60)); d.segment('B', 'E'); d.segment('A', 'E', 'result') })
      d.step('Con centro A dibuja un arco entre ambos rayos. Su amplitud es 60° − 45°.', () => { d.marks([['R', polar(19, 45)], ['S', polar(19, 60)]]); d.arc('A', 'R', 'S') })
    }),
  basics('copiar-angulo', 'Transporte de un ángulo mediante una cuerda',
    'Copia el ángulo XOY con vértice A y lado inicial AB, conservando el sentido antihorario.',
    { O: [-41, 0], X: [-17, 0], Y: [-33, 18], A: [8, 0], B: [40, 0] }, d => {
      d.step('Traza los lados del ángulo dado.', () => d.chain(['X', 'O', 'Y']))
      d.step('Marca M y N sobre los lados de O, ambos a 16 mm.', () => { d.marks([['M', [-25, 0]], ['N', add(d.at('O'), mul(unit([8, 18]), 16))]]); d.arc('O', 'M', 'N', true, 'aux') })
      d.step('Traslada el radio de 16 mm a la semirrecta AB y marca P.', () => { d.mark('P', [24, 0]); d.segment('A', 'B'); d.circle('A', 'P') })
      d.step('Con centro P copia la abertura MN; elige el corte Q superior.', () => { const r = norm(sub(d.at('M'), d.at('N'))); d.mark('Q', circleCross(d.at('A'), 16, d.at('P'), r)[0]); d.segment('P', 'Q') })
      d.step('Une A con Q y señala el ángulo copiado con un arco.', () => { d.line('A', 'Q', 'result'); d.arc('A', 'P', 'Q') })
    }),
  basics('angulo-complementario', 'Ángulo complementario de una abertura dada',
    'Dibuja el complemento del ángulo agudo AOB. Usa OA como el primer lado de un ángulo recto.',
    { O, A: [30, 0], B: [24, 18] }, d => {
      d.step('Une el vértice con A y B.', () => d.chain(['A', 'O', 'B']))
      d.step('Marca C al lado opuesto de O, con OC igual a OA.', () => { d.mark('C', [-30, 0]); d.segment('C', 'O') })
      d.step('Desde A y C dibuja circunferencias de 50 mm y marca su cruce superior D.', () => { d.mark('D', [0, 40]); d.circle('A', 'D'); d.circle('C', 'D') })
      d.step('Traza OD, que completa un ángulo recto con OA.', () => d.line('O', 'D', 'result'))
      d.step('Marca el arco entre OB y OD como complemento.', () => { d.mark('E', [0, 30]); d.arc('O', 'B', 'E') })
    }),
  basics('triseccion-recto', 'Trisecar un ángulo recto con dos radios auxiliares',
    'Divide el ángulo recto AOB en tres ángulos iguales mediante arcos de radio OA = OB.',
    { O, A: [36, 0], B: [0, 36] }, d => {
      d.step('Traza los lados perpendiculares.', () => d.chain(['A', 'O', 'B']))
      d.step('Traza el cuadrante de centro O.', () => d.arc('O', 'A', 'B', true, 'aux'))
      d.step('Con centro A y radio AO corta el cuadrante en P, a 60° desde OA.', () => { d.mark('P', polar(36, 60)); d.arc('A', 'P', 'O', true, 'aux') })
      d.step('Con centro B y radio BO corta en Q, a 30° desde OA.', () => { d.mark('Q', polar(36, 30)); d.arc('B', 'O', 'Q', true, 'aux') })
      d.step('Traza las dos divisorias. Los intervalos son de 30°.', () => { d.segment('O', 'Q', 'result'); d.segment('O', 'P', 'result') })
    }),
  basics('triangulo-punto-equidistante', 'Lugar geométrico a distancia fija de un segmento',
    'Representa los puntos que están a 12 mm del segmento AB, incluidos los que tienen como punto más cercano uno de sus extremos.',
    { A: [-25, 0], B: [25, 0] }, d => {
      d.step('Une A con B.', () => d.segment('A', 'B'))
      d.step('Levanta las perpendiculares en los extremos y marca a 12 mm por ambos lados.', () => { d.marks([['P', [-25, 12]], ['Q', [25, 12]], ['R', [25, -12]], ['S', [-25, -12]]]); d.segment('P', 'S'); d.segment('Q', 'R') })
      d.step('Traza las paralelas exteriores PQ y RS.', () => { d.segment('P', 'Q', 'result'); d.segment('R', 'S', 'result') })
      d.step('Con centro B dibuja el semicírculo exterior derecho.', () => d.arc('B', 'R', 'Q'))
      d.step('Completa con el semicírculo izquierdo centrado en A.', () => d.arc('A', 'P', 'S'))
    }, 'intermedio'),
  basics('rectas-perpendiculares-con-concurrencia', 'Punto que cumple dos distancias orientadas',
    'Sitúa P a 18 mm por encima de AB y a 12 mm a la derecha de CD. Las dos rectas son perpendiculares.',
    { A: [-28, 0], B: [23, 0], C: [0, -25], D: [0, 33] }, d => {
      d.step('Dibuja las dos rectas de referencia.', () => { d.line('A', 'B'); d.line('C', 'D') })
      d.step('Marca dos puntos a 18 mm sobre A y B y únelos.', () => { d.marks([['E', [-28, 18]], ['F', [23, 18]]]); d.line('E', 'F') })
      d.step('Desde C y D midiendo hacia la derecha, construye la segunda paralela a 12 mm.', () => { d.marks([['G', [12, -25]], ['H', [12, 33]]]); d.line('G', 'H') })
      d.step('Marca el cruce P de las dos paralelas.', () => d.mark('P', [12, 18], 'result'))
      d.step('Dibuja los dos segmentos que comprueban las distancias perpendiculares.', () => { d.marks([['U', [12, 0]], ['V', [0, 18]]]); d.segment('P', 'U', 'result'); d.segment('P', 'V', 'result') })
    }),
  basics('division-denominador', 'Segmento dividido en razón 2:5',
    'Divide AB interiormente de modo que AP:PB = 2:5. Usa una semirrecta auxiliar y proyecta por paralelas.',
    { A: O, B: [63, 0] }, d => {
      const u = polar(7, 40)
      d.step('Dibuja AB.', () => d.segment('A', 'B'))
      d.step('Desde A traza una dirección auxiliar oblicua.', () => { d.mark('U', u); d.stroke('ray', 'A', 'U') })
      d.step('Sobre esa dirección marca M a dos módulos y N a siete módulos.', () => { d.marks([['M', mul(u, 2)], ['N', mul(u, 7)]]); d.segment('M', 'N') })
      d.step('Une el último punto N con B y copia su dirección por M.', () => { d.mark('P', [18, 0], 'result'); d.segment('N', 'B'); d.line('M', 'P') })
      d.step('Representa AP y PB y comprueba la razón 18:45.', () => d.chain(['A', 'P', 'B'], 'result'))
    }),
  basics('division-armonica', 'División armónica interior y exterior',
    'Dados A(0,0), B(36,0) y P(12,0), construye su conjugado armónico Q. Debe cumplirse AP/PB = AQ/QB en valor absoluto.', { A: O, B: [36, 0], P: [12, 0] }, d => {
      d.step('Traza la recta de los cuatro puntos y localiza el punto medio M de AB.', () => { d.mark('M', [18, 0]); d.line('A', 'B') })
      d.step('Sobre la perpendicular por M, marca U a la distancia MP = 6 mm.', () => { d.mark('U', [18, 6]); d.segment('M', 'U') })
      d.step('En la misma perpendicular, marca V a la distancia MA = 18 mm.', () => { d.mark('V', [18, 18]); d.segment('U', 'V'); d.segment('U', 'A') })
      d.step('Por V traza la paralela a UA hasta AB. Por Tales, MQ · MP = MA².', () => { d.mark('Q', [-36, 0], 'result'); d.line('V', 'Q') })
      d.step('Comprueba que AQ = 36 mm y QB = 72 mm.', () => d.segment('Q', 'A', 'result'))
    }, 'avanzado'),
  basics('comparar-distancia-oblicua', 'Distancia mínima entre dos rectas paralelas oblicuas',
    'Halla la separación entre las rectas AB y CD y comprueba que dos perpendiculares trazadas en puntos distintos tienen igual longitud.',
    { A: [-24, -18], B: [16, 2], C: [-24, 2], D: [16, 22] }, d => {
      d.step('Traza AB y CD y observa que ambas tienen la misma inclinación.', () => { d.line('A', 'B'); d.line('C', 'D') })
      d.step('Proyecta A perpendicularmente sobre CD para obtener P.', () => d.mark('P', foot(d.at('A'), d.at('C'), d.at('D'))))
      d.step('Traza la perpendicular AP.', () => d.segment('A', 'P', 'result'))
      d.step('Proyecta también B sobre CD y marca Q.', () => d.mark('Q', foot(d.at('B'), d.at('C'), d.at('D'))))
      d.step('Dibuja BQ. Su longitud coincide con AP.', () => d.segment('B', 'Q', 'result'))
    }),
  basics('arco-capaz', 'Arco capaz de 45° sobre un segmento',
    'Construye el arco superior desde el que AB, de longitud 48 mm, se ve bajo un ángulo de 45°. Verifícalo en el punto más alto P.',
    { A: [-24, 0], B: [24, 0] }, d => {
      d.step('Traza la cuerda AB.', () => d.segment('A', 'B'))
      d.step('Obtén el punto medio M y su perpendicular.', () => { d.marks([['M', O], ['J', [0, 12]]]); d.line('M', 'J') })
      d.step('Marca O a 24 mm por encima de M. El ángulo AOB mide 90°.', () => { d.mark('O', [0, 24]); d.chain(['A', 'O', 'B']) })
      d.step('Desde B recorre a contrarreloj el arco mayor hasta A.', () => d.arc('O', 'B', 'A'))
      d.step('Marca P sobre la mediatriz y traza PA y PB para comprobar el ángulo inscrito.', () => { d.mark('P', [0, 24 + Math.hypot(24, 24)]); d.chain(['A', 'P', 'B'], 'result') })
    }, 'intermedio'),
  basics('eje-radical-disjuntas', 'Eje radical de dos circunferencias disjuntas',
    'Construye el eje radical de las circunferencias de centros A y B y radios 15 y 10 mm mediante una circunferencia auxiliar.',
    { A: [-24, 0], B: [24, 0] }, d => {
      d.step('Dibuja las circunferencias de radios 15 y 10 mm.', () => { d.marks([['U', [-24, 15]], ['V', [24, 10]]]); d.circle('A', 'U'); d.circle('B', 'V') })
      d.step('Toma la auxiliar de centro K(0, 12) y radio 25 mm, secante a ambas.', () => { d.marks([['K', [0, 12]], ['W', [0, 37]]]); d.circle('K', 'W') })
      for (const [id, r, p, q] of [['A', 15, 'J', 'L'], ['B', 10, 'M', 'N']] as const) {
        d.step(`Une los dos cortes de la auxiliar con la circunferencia de centro ${id}.`, () => {
          const [first, second] = circleCross(d.at(id), r, d.at('K'), 25)
          d.marks([[p, first], [q, second]]); d.line(p, q)
        })
      }
      d.step('Por el cruce de las cuerdas comunes, traza la perpendicular a AB.', () => {
        const x = (15 ** 2 - 10 ** 2) / 96
        const y = (12 ** 2 - 25 ** 2 - 24 ** 2 + 15 ** 2 - 48 * x) / 24
        d.mark('T', [x, y]); d.mark('Z', [x, y - 25]); d.line('T', 'Z', 'result')
      })
    }, 'avanzado'),
  basics('centro-radical-tres', 'Centro radical de tres circunferencias secantes',
    'Dibuja tres circunferencias de radio 23 mm y centros A, B y C. Construye el punto común de sus tres ejes radicales.',
    { A: [-16, 0], B: [16, 0], C: [0, 24] }, d => {
      d.step('Dibuja las tres circunferencias de igual radio.', () => {
        for (const id of ['A', 'B', 'C']) { d.mark(`R${id}`, add(d.at(id), [23, 0]), 'aux', ''); d.circle(id, `R${id}`) }
      })
      for (const [a, b] of [['A', 'B'], ['B', 'C'], ['C', 'A']]) d.step(`Traza la cuerda común de las circunferencias ${a} y ${b} y prolóngala.`, () => {
        const [p, q] = circleCross(d.at(a), 23, d.at(b), 23)
        d.mark(`P${a}`, p, 'aux', ''); d.mark(`Q${a}`, q, 'aux', ''); d.line(`P${a}`, `Q${a}`)
      })
      d.step('Marca el centro radical donde concurren los tres ejes.', () => d.mark('T', [0, 20 / 3], 'result'))
    }, 'avanzado'),
]
