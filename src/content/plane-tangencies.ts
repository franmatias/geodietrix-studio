import { add, circleCross, foot, mul, plane, polar, sub, unit, type Point } from './plane-construction'

const O: Point = [0, 0]
const tangency = (id: string, title: string, statement: string, given: Parameters<typeof plane>[5], draw: Parameters<typeof plane>[6]) =>
  plane(id, title, 'tangencias', 'avanzado', statement, given, draw)
type CirclePair = [id: string, title: string, text: string, centers: [Point, Point], radii: [number, number], r: number, internal: [boolean, boolean]]
const pairs: CirclePair[] = [
  ['tangente-dos-radios-distintos', 'Dos soluciones exteriores de radio dado para circunferencias desiguales',
    'Traza las dos circunferencias de radio 13 mm tangentes exteriormente a las de centros A y B y radios 17 y 11 mm.',
    [[-21, 0], [21, 0]], [17, 11], 13, [false, false]],
  ['tangente-dos-interiores', 'Circunferencias de radio dado con dos tangencias interiores',
    'Halla los dos círculos de radio 9 mm interiores y tangentes a los círculos de centros A y B y radios 30 y 24 mm.',
    [[-14, 0], [14, 0]], [30, 24], 9, [true, true]],
  ['tangente-mixta-radio-fijo', 'Circunferencias con una tangencia interior y otra exterior',
    'Halla los círculos de radio 10 mm tangentes por dentro a la circunferencia de centro A y radio 31 mm y por fuera a la de centro B y radio 8 mm.',
    [[-15, 0], [16, 0]], [31, 8], 10, [true, false]],
]

function twoCircleTask([id, title, task, [a, b], [rA, rB], radius, [inA, inB]]: CirclePair) {
  const [offsetA, offsetB] = [rA + (inA ? -radius : radius), rB + (inB ? -radius : radius)]
  const solutions = circleCross(a, offsetA, b, offsetB)
  return plane(id, title, 'tangencias', 'avanzado', task, { A: a, B: b }, d => {
    d.step('Representa las circunferencias iniciales con los radios del enunciado.', () => {
      d.marks([['R', add(a, [0, rA])], ['S', add(b, [0, rB])]])
      d.circle('A', 'R'); d.circle('B', 'S')
    })
    d.step(`Traza el primer lugar de centros. Su radio es ${offsetA} mm.`, () => {
      d.mark('U', add(a, [offsetA, 0])); d.circle('A', 'U')
    })
    d.step(`Traza el segundo lugar de centros, de radio ${offsetB} mm.`, () => {
      d.mark('V', add(b, [offsetB, 0])); d.circle('B', 'V')
    })
    solutions.forEach((point, i) => d.step(`Usa el cruce ${i + 1} como centro. Alinea los contactos con los centros de las circunferencias iniciales.`, () => {
      const center = `K${i + 1}`, left = `T${i + 1}`, right = `P${i + 1}`
      d.mark(center, point)
      d.mark(left, add(a, mul(unit(sub(point, a)), rA)), 'result')
      d.mark(right, add(b, mul(unit(sub(point, b)), rB)), 'result')
      d.segment('A', left); d.segment('B', right); d.circle(center, left, 'result')
    }))
  })
}

type LineCircle = [id: string, title: string, task: string, circleY: number, r: number, target: number, internal: boolean]
const lineCases: LineCircle[] = [
  ['recta-y-circulo-exterior', 'Radio dado con tangencia a una recta y a un círculo exterior',
    'Dibuja los dos círculos de radio 11 mm tangentes a la recta horizontal AB y exteriormente a la circunferencia de centro C(0; 24) y radio 9 mm. Busca los centros por encima de AB.',
    24, 9, 11, false],
  ['recta-y-circulo-interior', 'Enlace de radio dado con tangencia interior a un círculo',
    'Construye dos círculos de radio 8 mm tangentes a AB por arriba e interiores y tangentes al círculo de centro C(0; 18) y radio 26 mm.',
    18, 26, 8, true],
]

function lineAndCircle([id, title, task, y, r, target, inside]: LineCircle) {
  const offset = r + (inside ? -target : target), x = Math.sqrt(offset ** 2 - (target - y) ** 2)
  return plane(id, title, 'tangencias', 'avanzado', task, { A: [-35, 0], B: [35, 0], C: [0, y] }, d => {
    d.step('Representa la recta y la circunferencia de partida.', () => { d.line('A', 'B'); d.mark('R', [0, y + r]); d.circle('C', 'R') })
    d.step(`Traza la paralela superior a AB a ${target} mm.`, () => { d.marks([['U', [-35, target]], ['V', [35, target]]]); d.line('U', 'V') })
    d.step(`Traza el lugar circular de radio ${offset} mm. Sus dos cruces con la paralela son los centros buscados.`, () => {
      d.mark('M', [offset, y]); d.circle('C', 'M')
    })
    for (const [i, sign] of [[1, -1], [2, 1]]) d.step(`Resuelve el enlace ${i}. Proyecta el centro sobre AB y alinea el otro contacto con C.`, () => {
      const k: Point = [sign * x, target]
      d.mark(`K${i}`, k); d.mark(`T${i}`, [k[0], 0], 'result')
      d.mark(`P${i}`, add([0, y], mul(unit(sub(k, [0, y])), r)), 'result')
      d.segment(`K${i}`, `T${i}`); d.segment('C', `P${i}`); d.circle(`K${i}`, `T${i}`, 'result')
    })
  })
}

export const planeTangencies = [
  ...pairs.map(twoCircleTask), ...lineCases.map(lineAndCircle),
  tangency('tangente-punto-dado-recta', 'Circunferencia tangente a una recta en un punto dado y que pasa por otro punto',
    'Construye una circunferencia tangente a AB en T y que pase por P.', { A: [-26, 0], B: [26, 0], T: O, P: [16, 24] }, d => {
      d.step('Traza la recta AB y la cuerda TP.', () => { d.line('A', 'B'); d.segment('T', 'P') })
      d.step('Levanta la normal en T: es el primer lugar del centro.', () => { d.mark('D', [0, 35]); d.line('T', 'D') })
      d.step('Marca el punto medio M de TP y traza su mediatriz.', () => { d.marks([['M', [8, 12]], ['J', [-4, 20]]]); d.line('M', 'J') })
      d.step('Marca K donde se cruzan los dos lugares y traza el radio KT.', () => { d.mark('K', [0, 52 / 3]); d.segment('K', 'T') })
      d.step('Traza la circunferencia de centro K por T. Comprueba que pasa por P.', () => d.circle('K', 'T', 'result'))
    }),
  tangency('tangentes-interiores-desiguales', 'Tangentes comunes interiores a círculos desiguales',
    'Construye las dos tangentes comunes que pasan entre las circunferencias de centros A y B, de radios 17 y 11 mm y centros distantes 60 mm.',
    { A: [-30, 0], B: [30, 0] }, d => {
      const r = 28, t = r / 60
      d.step('Dibuja los dos círculos dados.', () => { d.marks([['U', [-30, 17]], ['V', [30, 11]]]); d.circle('A', 'U'); d.circle('B', 'V') })
      d.step('Dibuja la auxiliar centrada en A y de radio 17 + 11 mm.', () => { d.mark('W', [-30, r]); d.circle('A', 'W') })
      d.step('Traza la circunferencia de diámetro AB para hallar las dos tangentes desde B a la auxiliar.', () => { d.mark('M', O); d.circle('M', 'A') })
      for (const [i, sign] of [[1, 1], [2, -1]]) d.step(`Traslada la dirección de la tangente auxiliar ${i} a los dos puntos de contacto reales.`, () => {
        const n: Point = [t, sign * Math.sqrt(1 - t * t)]
        const a = add(d.at('A'), mul(n, 17)), b = add(d.at('B'), mul(n, -11))
        d.marks([[`P${i}`, a], [`Q${i}`, b]]); d.segment('A', `P${i}`); d.segment('B', `Q${i}`)
        d.line(`P${i}`, `Q${i}`, 'result')
      })
    }),
  tangency('apotema-esquina-oblicua', 'Enlace R12 entre los lados de un ángulo de 60°',
    'Enlaza los dos lados de un ángulo de 60° con un arco R12 interior. Dibuja los contactos y las direcciones de las tangentes.',
    { O, A: [52, 0], B: polar(52, 60) }, d => {
      const k = polar(24, 30)
      d.step('Traza los dos lados del ángulo.', () => d.chain(['A', 'O', 'B']))
      d.step('Construye su bisectriz a 30°.', () => { d.mark('D', polar(40, 30)); d.line('O', 'D') })
      d.step('Traza la paralela a OA a 12 mm. Corta la bisectriz en K.', () => { d.marks([['U', [0, 12]], ['V', [48, 12]], ['K', k]]); d.line('U', 'V') })
      d.step('Baja las perpendiculares de K a los lados y señala los contactos.', () => {
        d.marks([['T', foot(k, O, d.at('A'))], ['S', foot(k, O, d.at('B'))]]); d.chain(['T', 'K', 'S'])
      })
      d.step('Dibuja el arco interior menor centrado en K, de S a T en sentido antihorario.', () => d.arc('K', 'S', 'T'))
    }),
  tangency('engarce-tres-circulos', 'Circunferencia intersticial tangente a tres iguales',
    'En el hueco entre tres circunferencias iguales de radio 18 mm tangentes entre sí, construye la circunferencia tangente a las tres.',
    { A: [-18, 0], B: [18, 0], C: [0, 18 * Math.sqrt(3)] }, d => {
      const k: Point = [0, 6 * Math.sqrt(3)]
      d.step('Dibuja el triángulo de centros y los tres círculos de radio 18 mm.', () => {
        d.outline(['A', 'B', 'C'], 'aux')
        for (const id of ['A', 'B', 'C']) { d.mark(`R${id}`, add(d.at(id), [18, 0]), 'aux', ''); d.circle(id, `R${id}`) }
      })
      d.step('Traza la primera mediatriz por el punto medio de AB.', () => { d.mark('M', O); d.line('M', 'C') })
      d.step('Cruza con la mediatriz de BC para localizar K en el hueco.', () => { d.mark('N', mul(add(d.at('B'), d.at('C')), .5)); d.mark('K', k); d.line('N', 'A') })
      d.step('Sobre las rectas de centros señala los tres contactos a 18 mm de los centros exteriores.', () => {
        for (const id of ['A', 'B', 'C']) {
          d.mark(`T${id}`, add(d.at(id), mul(unit(sub(k, d.at(id))), 18)), 'result'); d.segment('K', `T${id}`)
        }
      })
      d.step('Dibuja la circunferencia interior y comprueba los otros contactos.', () => d.circle('K', 'TA', 'result'))
    }),
  tangency('enlace-s-dos-paralelas', 'Enlace en S entre dos rectas paralelas',
    'Une A(−20; −14) y B(20; 14) con dos arcos de igual radio, tangentes entre sí y a las horizontales por A y B. El contacto común es el punto medio de AB.',
    { A: [-20, -14], B: [20, 14] }, d => {
      const radius = (20 ** 2 + 14 ** 2) / 28
      d.step('Dibuja las dos direcciones horizontales y el segmento AB.', () => { d.marks([['U', [-36, -14]], ['V', [36, 14]]]); d.line('U', 'A'); d.line('B', 'V'); d.segment('A', 'B') })
      d.step('Marca el punto medio T y traza las normales por A y B.', () => { d.marks([['T', O], ['J', [-20, 9]], ['K', [20, -9]]]); d.line('A', 'J'); d.line('B', 'K') })
      d.step('Los centros O₁ y O₂ se obtienen mediante las mediatrices de AT y TB.', () => {
        d.marks([['O1', [-20, -14 + radius]], ['O2', [20, 14 - radius]], ['M', [-10, -7]], ['N', [10, 7]]]); d.line('O1', 'M'); d.line('O2', 'N')
      })
      d.step('Dibuja el primer arco desde A hasta T en sentido antihorario.', () => d.arc('O1', 'A', 'T'))
      d.step('Continúa de T a B con el segundo arco en sentido horario.', () => d.arc('O2', 'T', 'B', false))
    }),
]
