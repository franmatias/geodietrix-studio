import { add, mul, plane, polar, type Construction, type Point } from './plane-construction'

type Difficulty = Parameters<typeof plane>[3]
const categoryNames = { caballera: 'Perspectiva caballera', normalizacion: 'Normalización' }
type Category = keyof typeof categoryNames

function technical(category: Category, key: string, title: string, difficulty: Difficulty, topic: string,
  statement: string, draw: (d: Construction) => void, given: Record<string, Point> = {}) {
  const exercise = plane(key, title, topic, difficulty, statement, given, draw)
  return { ...exercise, id: `${category}-${key}`, meta: {
    ...exercise.meta, category, tags: [categoryNames[category], topic], createdAt: '2026-12-07', updatedAt: '2026-12-07',
  } }
}

const thin = { widthMm: .25, dash: 'solid' } as const
const axis = { widthMm: .25, dash: 'dash-dot' } as const
const hidden = { widthMm: .25, dash: 'dashed' } as const
const outline = { widthMm: .5, dash: 'solid' } as const

function stroke(d: Construction, prefix: string, a: Point, b: Point, style = thin as typeof thin | typeof axis | typeof hidden | typeof outline,
  arrows = false) {
  d.mark(`${prefix}a`, a, 'aux', '')
  d.mark(`${prefix}b`, b, 'aux', '')
  d.stroke('segment', `${prefix}a`, `${prefix}b`, 'result', {
    style, marks: arrows ? { from: 'arrow', to: 'arrow' } : undefined,
  })
}

function shape(d: Construction, prefix: string, vertices: Point[]) {
  const ids = vertices.map((point, i) => {
    const id = `${prefix}${i + 1}`
    d.mark(id, point, 'aux', '')
    return id
  })
  d.outline(ids)
}

function circle(d: Construction, prefix: string, center: Point, radius: number) {
  d.mark(prefix, center)
  d.mark(`${prefix}r`, add(center, [radius, 0]), 'aux', '')
  d.circle(prefix, `${prefix}r`, 'result')
}

function dimension(d: Construction, prefix: string, a: Point, b: Point, offset: Point, value: string) {
  const start = add(a, offset), end = add(b, offset)
  stroke(d, `${prefix}1`, a, add(start, mul(offset, .2)))
  stroke(d, `${prefix}2`, b, add(end, mul(offset, .2)))
  stroke(d, `${prefix}3`, start, end, thin, true)
  d.label(value, add(mul(add(start, end), .5), [1, 2]))
}

function extrusion(key: string, title: string, difficulty: Difficulty, profile: Point[],
  exposed: number[], depth: number, angle: number, factor: number, brief: string) {
  const ratio = factor === 2 / 3 ? '2/3' : '1/2'
  return technical('caballera', key, title, difficulty, 'cara frontal y profundidad',
    `${brief} El fondo real mide ${depth} mm. Usa un eje de profundidad a ${angle}° desde la horizontal positiva y un coeficiente ${ratio}. Conserva las medidas del plano frontal y representa las aristas vistas.`, d => {
    const offset = polar(depth * factor, angle)
    const back = profile.map(p => add(p, offset))
    d.step('Traza los ejes frontal horizontal y vertical. Añade el eje de profundidad con el ángulo indicado.', () => {
      for (const [i, direction] of [0, 90, angle].entries()) stroke(d, `e${i}`, [-9, -8], add([-9, -8], polar(12, direction)), axis)
    })
    d.step('Construye el contorno frontal en verdadera magnitud.', () => shape(d, 'F', profile))
    d.step(`Reduce la profundidad a ${(depth * factor).toLocaleString('es')} mm y transporta esa medida paralelamente al eje de profundidad.`, () => {
      exposed.forEach((i) => d.mark(`P${i + 1}`, back[i], 'aux', ''))
      exposed.forEach((i) => d.segment(`F${i + 1}`, `P${i + 1}`))
    })
    d.step('Cierra las caras vistas trasladando al fondo los lados del perfil frontal.', () => {
      d.chain(exposed.map(i => `P${i + 1}`), 'result')
    })
    d.step('Repasa las aristas de profundidad y comprueba su paralelismo y su longitud.', () => {
      exposed.forEach((i) => d.segment(`F${i + 1}`, `P${i + 1}`, 'result'))
    })
  })
}

export const caballeraExercises = [
  extrusion('prisma', 'Prisma rectangular en perspectiva caballera', 'basico',
    [[0, 0], [52, 0], [52, 30], [0, 30]], [1, 2, 3], 40, 45, .5,
    'Dibuja un prisma cuya cara frontal mide 52 × 30 mm.'),
  extrusion('escalon', 'Bloque escalonado en perspectiva caballera', 'intermedio',
    [[0, 0], [60, 0], [60, 18], [36, 18], [36, 38], [0, 38]], [1, 2, 3, 4, 5], 36, 45, .5,
    'Dibuja un bloque frontal de 60 × 38 mm con un rebaje superior derecho de 24 mm de anchura y 20 mm de altura.'),
  extrusion('rampa', 'Rampa prismática en perspectiva caballera', 'intermedio',
    [[0, 0], [62, 0], [62, 15], [20, 38], [0, 38]], [2, 3, 4, 0], 36, 135, 2 / 3,
    'Construye el perfil frontal con los vértices (0, 0), (62, 0), (62, 15), (20, 38) y (0, 38), en milímetros.'),
  technical('caballera', 'brida', 'Brida circular frontal en perspectiva caballera', 'intermedio', 'cilindro frontal',
    'Representa una brida de Ø44 mm, con un taladro central pasante Ø16 mm y 24 mm de espesor. La cara circular es frontal. Usa un eje de profundidad a 45° y reducción 1/2. Omite las aristas ocultas.', d => {
      const end = polar(12, 45)
      d.step('Traza el eje de revolución a 45° y marca el centro posterior a 12 mm.', () => stroke(d, 'e', [0, 0], end, axis))
      d.step('Dibuja la boca del taladro y la cara frontal en verdadera magnitud con el compás.', () => {
        circle(d, 'O', [0, 0], 22)
        circle(d, 'I', [0, 0], 8)
      })
      d.step('Obtén los puntos de tangencia en los extremos del diámetro perpendicular a la profundidad.', () => {
        const points = [polar(22, 135), polar(22, 315)]
        points.forEach((p, i) => { d.mark(`T${i}`, p); d.mark(`P${i}`, add(p, end)) })
        d.mark('O′', end)
      })
      d.step('Dibuja las dos generatrices exteriores desde los puntos de tangencia.', () => {
        d.segment('T0', 'P0', 'result'); d.segment('T1', 'P1', 'result')
      })
      d.step('Traza el semicírculo posterior visible hacia el lado de la profundidad.', () => d.arc('O′', 'P1', 'P0'))
    }),
  technical('caballera', 'elipse', 'Circunferencia horizontal convertida en elipse caballera', 'avanzado', 'elipse en planta',
    'Proyecta una circunferencia de Ø40 mm situada en el plano horizontal. Usa eje de profundidad a 45° y reducción 1/2. Dibuja el paralelogramo circunscrito, los diámetros conjugados y la elipse.', d => {
      const u: Point = [20, 0], v = polar(10, 45)
      const corners = [add(u, v), add(u, mul(v, -1)), mul(add(u, v), -1), add(mul(u, -1), v)]
      const xx = u[0] ** 2 + v[0] ** 2, yy = v[1] ** 2, xy = v[0] * v[1]
      const discriminant = Math.hypot(xx - yy, 2 * xy)
      d.step('Dibuja el eje X y el de profundidad con un ángulo de 45°.', () => {
        stroke(d, 'x', [-27, 0], [27, 0], axis); stroke(d, 'y', polar(15, 225), polar(15, 45), axis)
      })
      d.step('Transporta 20 mm sobre X y 10 mm sobre profundidad en ambos sentidos.', () =>
        d.marks([['X', u], ['X′', mul(u, -1)], ['Y', v], ['Y′', mul(v, -1)]]))
      d.step('Cierra el paralelogramo auxiliar. Sus puntos medios serán puntos de tangencia.', () => {
        corners.forEach((p, i) => stroke(d, `p${i}`, p, corners[(i + 1) % 4]))
      })
      d.step('Proyecta cuatro puntos de la circunferencia situados a 45° con respecto a sus diámetros.', () => {
        corners.forEach((p, i) => d.mark(`Q${i + 1}`, mul(p, Math.SQRT1_2)))
      })
      d.step('Une los ocho puntos con la elipse tangente al paralelogramo en los puntos medios.', () =>
        d.conic({ kind: 'ellipse', origin: [0, 0], a: Math.sqrt((xx + yy + discriminant) / 2),
          b: Math.sqrt((xx + yy - discriminant) / 2), angle: Math.atan2(2 * xy, xx - yy) / 2 }))
    }),
]

export const normalizationExercises = [
  technical('normalizacion', 'placa-taladros', 'Acotación de una placa con dos taladros', 'basico', 'acotación en paralelo e indicación de diámetro',
    'Dibuja una placa de 70 × 30 mm. Los centros de los taladros Ø8 están en (15, 15) y (55, 15), desde la esquina inferior izquierda. Acota forma, tamaño y posición sin duplicar cotas.', d => {
      d.step('Dibuja el contorno exterior en línea continua gruesa.', () => shape(d, 'p', [[0, 0], [70, 0], [70, 30], [0, 30]]))
      d.step('Dibuja ambos taladros y su eje común de trazo y punto.', () => {
        circle(d, 'O1', [15, 15], 4); circle(d, 'O2', [55, 15], 4)
        stroke(d, 'e', [-3, 15], [73, 15], axis)
      })
      d.step('Acota la anchura y altura totales por fuera del contorno.', () => {
        dimension(d, 'L', [0, 30], [70, 30], [0, 10], '70')
        dimension(d, 'H', [0, 0], [0, 30], [-12, 0], '30')
      })
      d.step('Indica las dos abscisas desde un origen común y la altura del eje.', () => {
        stroke(d, 'x1centro', [15, 10], [15, 0]); stroke(d, 'x2centro', [55, 10], [55, 0])
        dimension(d, 'x1', [0, 0], [15, 0], [0, -6], '15')
        dimension(d, 'x2', [0, 0], [55, 0], [0, -13], '55')
        dimension(d, 'y', [70, 0], [70, 15], [10, 0], '15')
      })
      d.step('Usa una indicación común de diámetro para los dos taladros iguales.', () => {
        stroke(d, 'D', add([55, 15], polar(4, 55)), [64, 25])
        d.label('2 × Ø8', [64, 25])
      })
    }),
  technical('normalizacion', 'escala', 'Escala 1:2 y escala gráfica en una placa achaflanada', 'basico', 'escalas',
    'Una placa rectangular de 120 × 68 mm tiene un chaflán a 45° de 20 mm en la esquina superior derecha. Dibújala a escala 1:2, conserva las cotas reales y añade una escala gráfica de 0 a 100 mm reales.', d => {
      d.step('Convierte las dimensiones a 60 × 34 mm sobre el papel y marca sus esquinas.', () =>
        d.marks([['A', [0, 0]], ['B', [60, 0]], ['C', [60, 34]], ['D', [0, 34]]]))
      d.step('Lleva el chaflán a 10 mm sobre cada lado de la esquina superior derecha.', () => d.marks([['E', [60, 24]], ['F', [50, 34]]]))
      d.step('Repasa el contorno y deja fuera la esquina cortada.', () => d.outline(['A', 'B', 'E', 'F', 'D']))
      d.step('Acota en medidas reales y añade la indicación del chaflán.', () => {
        dimension(d, 'L', [0, 0], [60, 0], [0, -8], '120')
        dimension(d, 'H', [0, 0], [0, 34], [-10, 0], '68')
        stroke(d, 'Cota', [55, 29], [70, 37]); d.label('20 × 45°', [70, 37])
      })
      d.step('Construye una escala gráfica con cinco tramos de 10 mm de dibujo y rotula de 0 a 100 mm reales.', () => {
        stroke(d, 'base', [0, -19], [50, -19], outline)
        for (let i = 0; i <= 5; i++) {
          stroke(d, `tick${i}`, [10 * i, -19], [10 * i, -16])
          d.label(String(20 * i), [10 * i - 1, -24])
        }
        d.label('E 1:2', [58, -19])
      })
    }),
  technical('normalizacion', 'lineas', 'Aristas vistas, ocultas y ejes en una pieza perforada', 'basico', 'familias de líneas',
    'Dibuja alzado y planta de un bloque de 56 × 28 × 24 mm (anchura, fondo y altura) con taladro vertical pasante Ø12 mm centrado en planta. Coloca la planta debajo del alzado.', d => {
      d.step('Traza el alzado con la anchura común de 56 mm y altura 24 mm.', () => shape(d, 'a', [[0, 0], [56, 0], [56, 24], [0, 24]]))
      d.step('Alinea bajo el alzado la planta de 56 × 28 mm.', () => shape(d, 'p', [[0, -44], [56, -44], [56, -16], [0, -16]]))
      d.step('Dibuja el taladro en planta en línea continua gruesa.', () => circle(d, 'O', [28, -30], 6))
      d.step('Proyecta las generatrices del taladro en línea discontinua fina en el alzado.', () => {
        stroke(d, 'i1', [22, 0], [22, 24], hidden); stroke(d, 'i2', [34, 0], [34, 24], hidden)
      })
      d.step('Añade los dos ejes en planta y el eje vertical correspondiente en alzado.', () => {
        stroke(d, 'e1', [15, -30], [41, -30], axis); stroke(d, 'e2', [28, -42], [28, -18], axis)
        stroke(d, 'e3', [28, -3], [28, 27], axis)
      })
    }),
  technical('normalizacion', 'seccion', 'Corte axial y rayado de un casquillo escalonado', 'intermedio', 'cortes y rayado',
    'Representa el corte axial completo de un casquillo de 34 mm de altura, Ø40 exterior, agujero pasante Ø16 y avellanado cilíndrico Ø28 de 10 mm de profundidad desde la cara superior. Raya el material a 45°.', d => {
      d.step('Traza el eje y marca las alturas de la base, el escalón interior y la cara superior.', () => {
        stroke(d, 'e', [0, -4], [0, 38], axis)
        d.marks([['base', [0, 0]], ['escalón', [0, 24]], ['cara', [0, 34]]])
      })
      d.step('Dibuja el perfil cortado de la mitad derecha, con radios 20, 14 y 8 mm.', () =>
        shape(d, 'd', [[8, 0], [20, 0], [20, 34], [14, 34], [14, 24], [8, 24]]))
      d.step('Refleja el perfil hacia el lado izquierdo y conserva el hueco central.', () =>
        shape(d, 'i', [[-8, 0], [-20, 0], [-20, 34], [-14, 34], [-14, 24], [-8, 24]]))
      d.step('Raya a 45° solo el material. Usa un mismo paso a ambos lados.', () => {
        const blocks = [[8, 20, 0, 24], [14, 20, 24, 34], [-20, -8, 0, 24], [-20, -14, 24, 34]]
        for (const [i, [x0, x1, y0, y1]] of blocks.entries()) {
          for (let k = -24; k < 60; k += 4) {
            const from = Math.max(x0, y0 - k), to = Math.min(x1, y1 - k)
            if (to > from) stroke(d, `r${i}-${k}`, [from, from + k], [to, to + k])
          }
        }
      })
      d.step('Acota el contorno, el agujero y la profundidad del rebaje.', () => {
        dimension(d, 'h', [20, 0], [20, 34], [9, 0], '34')
        dimension(d, 'x', [-20, 0], [20, 0], [0, -8], 'Ø40')
        dimension(d, 'a', [-14, 34], [14, 34], [0, 6], 'Ø28')
        dimension(d, 'b', [-8, 0], [8, 0], [0, -3], 'Ø16')
        dimension(d, 'pr', [20, 24], [20, 34], [4, 0], '10')
      })
    }),
  technical('normalizacion', 'primer-diedro', 'Alzado, planta y perfil de una pieza escalonada en primer diedro', 'avanzado', 'disposición de vistas',
    'Una pieza tiene anchura 44 mm, fondo 28 mm y altura 26 mm. La altura baja a 12 mm en toda la anchura de la mitad anterior del fondo. Dibuja el alzado desde la cara baja, la planta y la vista desde la izquierda según el sistema europeo.', d => {
      d.step('Elige como alzado la dirección desde la cara baja. Define su rectángulo de 44 × 26 mm.', () =>
        shape(d, 'a', [[0, 0], [44, 0], [44, 26], [0, 26]]))
      d.step('Representa el escalón visto a 12 mm sobre la base del alzado.', () => stroke(d, 'ea', [0, 12], [44, 12], outline))
      d.step('Proyecta la anchura para llevar la planta debajo del alzado.', () => {
        stroke(d, 'p1', [0, 0], [0, -12]); stroke(d, 'p2', [44, 0], [44, -12])
        shape(d, 'p', [[0, -40], [44, -40], [44, -12], [0, -12]])
      })
      d.step('Sitúa el escalón a mitad del fondo en planta.', () => stroke(d, 'ep', [0, -26], [44, -26], outline))
      d.step('Traslada el fondo a la vista izquierda, colocada a la derecha del alzado.', () => {
        shape(d, 'l', [[58, 0], [86, 0], [86, 12], [72, 12], [72, 26], [58, 26]])
        d.label('Alzado', [11, 33]); d.label('Planta', [12, -46]); d.label('Vista izquierda', [59, 33])
      })
    }),
]

export const technicalExercises = [...caballeraExercises, ...normalizationExercises]
