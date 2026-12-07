import { add, circleCross, lerp, sub, type Point } from './plane-construction'
import { polygon } from './polygon-construction'

const O: Point = [0, 0]
type QuadCase = {
  id: string; title: string; task: string; b: Point; c: Point; d: Point;
  method: string; verification: [string, string]
}
const trapezV = (60 ** 2 - 34 ** 2 + 56 ** 2 - 48 ** 2) / (2 * (60 + 34))
const trapezHeight = Math.sqrt(56 ** 2 - (trapezV + 34) ** 2)
const rhombusSide: Point = [Math.sqrt(40 ** 2 - 22 ** 2), 22]
const cases: QuadCase[] = [
  { id: 'cuadrado-suma-diagonal', title: 'Cuadrado conocida la suma de su lado y su diagonal',
    task: 'Construye un cuadrado cuya suma de lado y diagonal mida 72 mm.', b: [72 / (1 + Math.SQRT2), 0],
    c: [72 / (1 + Math.SQRT2), 72 / (1 + Math.SQRT2)], d: [0, 72 / (1 + Math.SQRT2)],
    method: 'El cociente lado:suma es 1:(1 + √2). Traslada 72 mm usando esta semejanza para obtener el lado.', verification: ['A', 'C'] },
  { id: 'cuadrado-diferencia-diagonal', title: 'Cuadrado conocida la diferencia entre diagonal y lado',
    task: 'Construye un cuadrado cuya diagonal mida 16 mm más que su lado.', b: [16 / (Math.SQRT2 - 1), 0],
    c: [16 / (Math.SQRT2 - 1), 16 / (Math.SQRT2 - 1)], d: [0, 16 / (Math.SQRT2 - 1)],
    method: 'El lado y la diferencia están en razón 1:(√2 − 1). Aplica la razón al tramo de 16 mm.', verification: ['A', 'C'] },
  { id: 'rectangulo-diagonal-lado', title: 'Rectángulo conocida su diagonal y un lado',
    task: 'Dibuja un rectángulo de diagonal 65 mm y base 56 mm.', b: [56, 0], c: [56, 33], d: [0, 33],
    method: 'Levanta la perpendicular por B. El arco de centro A y radio 65 mm la corta en C.', verification: ['A', 'C'] },
  { id: 'rectangulo-suma-diagonal', title: 'Rectángulo con suma de lados y diagonal dadas',
    task: 'Construye un rectángulo cuyos lados suman 70 mm y cuya diagonal mide 50 mm. Toma el lado mayor como base.',
    b: [40, 0], c: [40, 30], d: [0, 30],
    method: 'Como a²+b²=2 500 y a+b=70, resulta ab=1 200. Las dimensiones son 40 y 30 mm.', verification: ['A', 'C'] },
  { id: 'rombo-lado-inradio', title: 'Rombo dado un lado y el radio inscrito',
    task: 'Construye un rombo de lado 40 mm y radio inscrito 11 mm. Toma la solución con D a la derecha de A.',
    b: [40, 0], c: add([40, 0], rhombusSide), d: rhombusSide,
    method: 'La altura entre los lados paralelos mide 22 mm. Cruza esa paralela con el círculo de radio 40 mm centrado en A para obtener D.',
    verification: ['B', 'D'] },
  { id: 'romboide-lados-y-diagonal', title: 'Romboide por sus lados y una diagonal',
    task: 'Construye un romboide con AB = 48 mm, BC = 30 mm y AC = 60 mm. Sitúa C por encima de AB.',
    b: [48, 0], c: circleCross(O, 60, [48, 0], 30)[0], d: sub(circleCross(O, 60, [48, 0], 30)[0], [48, 0]),
    method: 'Cruza los círculos de centros A y B y radios 60 y 30 mm. Traslada la dirección BC por A y la dirección AB por C.',
    verification: ['A', 'C'] },
  { id: 'trapecio-bases-diagonales', title: 'Trapecio escaleno por bases y diagonales',
    task: 'Dibuja un trapecio de bases AB = 60 mm y DC = 34 mm y diagonales AC = 56 mm y BD = 48 mm.',
    b: [60, 0], c: [trapezV + 34, trapezHeight], d: [trapezV, trapezHeight],
    method: 'Traslada B 34 mm a la derecha. Cruza su circunferencia de radio 48 mm con la de centro A y radio 56 mm para hallar C.',
    verification: ['B', 'D'] },
  { id: 'trapecio-rectangulo-altura-diagonal', title: 'Trapecio rectángulo por base mayor, altura y diagonal',
    task: 'Construye un trapecio rectángulo de base mayor AB = 55 mm, altura AD = 24 mm y diagonal AC = 40 mm.',
    b: [55, 0], c: [32, 24], d: [0, 24],
    method: 'Levanta AD y traza por D una paralela a AB. El círculo de centro A y radio 40 mm determina C sobre esa paralela.',
    verification: ['A', 'C'] },
  { id: 'trapezoide-diagonal-cuatro-lados', title: 'Trapezoide por sus cuatro lados y una diagonal',
    task: 'Construye un trapezoide con AB = 31 mm, BC = 29 mm, CD = 35 mm, DA = 22 mm y AC = 46 mm. B y D quedan a lados opuestos de AC.',
    b: circleCross(O, 31, [46, 0], 29)[1], c: [46, 0], d: circleCross(O, 22, [46, 0], 35)[0],
    method: 'Construye los dos triángulos por sus lados a ambos lados de AC, mediante arcos de centros A y C.',
    verification: ['B', 'D'] },
]

export const polygonQuadrilaterals = cases.map(spec => polygon(spec.id, spec.title, spec.task, 'cuadriláteros', 'avanzado',
  { A: O }, d => {
    const diagonalFirst = spec.id === 'trapezoide-diagonal-cuatro-lados'
    d.step(diagonalFirst ? 'Marca C y traza la diagonal de referencia AC.' : 'Sitúa la base AB y traslada las medidas a partir de A.', () => {
      d.mark(diagonalFirst ? 'C' : 'B', diagonalFirst ? spec.c : spec.b)
      d.segment('A', diagonalFirst ? 'C' : 'B')
    })
    d.step(spec.method, () => {
      d.mark(diagonalFirst ? 'B' : 'C', diagonalFirst ? spec.b : spec.c)
      d.mark('D', spec.d)
    })
    d.step('Representa el primer par de lados consecutivos.', () => d.chain(['A', 'B', 'C'], 'result'))
    d.step('Cierra el contorno mediante CD y DA.', () => d.chain(['C', 'D', 'A'], 'result'))
    d.step('Traza la diagonal auxiliar y contrasta las medidas del enunciado.', () => {
      d.segment(...spec.verification)
      if (spec.id === 'rombo-lado-inradio') {
        const k = lerp(O, spec.c, .5)
        d.mark('K', k); d.mark('T', [k[0], 0]); d.circle('K', 'T', 'result')
      }
    })
  }))
