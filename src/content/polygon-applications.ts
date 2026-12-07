import { add, lerp, polar, type Point } from './plane-construction'
import { polygon } from './polygon-construction'

const O: Point = [0, 0]
const ring = (count: number, radius: number, center: Point = O) =>
  Array.from({ length: count }, (_, i) => add(center, polar(radius, 90 + 360 * i / count)))
const tags = 'estrellas y redes'
type Star = [id: string, title: string, n: number, jump: number]
const stars: Star[] = [
  ['pentagrama', 'Pentágono estrellado de paso 2', 5, 2],
  ['heptagrama-paso-3', 'Heptágono estrellado de paso 3', 7, 3],
  ['octagrama-paso-3', 'Octógono estrellado de paso 3', 8, 3],
  ['eneagrama-paso-3', 'Eneágono de paso 3: tres triángulos superpuestos', 9, 3],
  ['hexagrama', 'Hexagrama por superposición de dos triángulos', 6, 2],
  ['dos-cuadrados', 'Estrella de ocho puntas formada por dos cuadrados', 8, 2],
]

function cycles(count: number, jump: number): number[][] {
  const pending = new Set(Array.from({ length: count }, (_, i) => i))
  const result: number[][] = []
  for (const start of pending) {
    const cycle = []
    let i = start
    do { cycle.push(i); pending.delete(i); i = (i + jump) % count } while (i !== start)
    result.push(cycle)
  }
  return result
}

function star([id, title, n, jump]: Star) {
  const paths = cycles(n, jump), points = ring(n, 37)
  return polygon(id, title, `Divide una circunferencia de radio 37 mm en ${n} partes. Une cada vértice con el situado ${jump} lugares más adelante y dibuja todos los ciclos resultantes.`,
    tags, paths.length > 1 ? 'intermedio' : 'avanzado', { O }, d => {
    d.step('Traza la circunferencia de referencia.', () => { d.mark('R', points[0]); d.circle('O', 'R') })
    d.step('Marca y numera los vértices en orden antihorario.', () => {
      points.forEach((point, i) => d.mark(`V${i + 1}`, point, 'aux', String(i + 1)))
    })
    const first = paths[0].map(i => `V${i + 1}`)
    d.step(`Inicia el recorrido con el salto ${jump} y sigue hasta la mitad del primer ciclo.`, () => d.chain(first.slice(0, Math.ceil(first.length / 2) + 1), 'result'))
    d.step('Completa el primer ciclo hasta regresar al vértice de partida.', () => {
      d.chain([...first.slice(Math.ceil(first.length / 2)), first[0]], 'result')
    })
    d.step(paths.length > 1 ? `Empieza en cada vértice libre hasta completar los ${paths.length} ciclos. El paso y el número de vértices no son coprimos.` :
      'Comprueba que el recorrido único visita todos los vértices y que las cuerdas del mismo salto miden igual.', () => {
      if (paths.length > 1) paths.slice(1).forEach(path => d.outline(path.map(i => `V${i + 1}`)))
      else d.segment('O', first.at(-1)!)
    })
  })
}

const irregular: Point[] = [[-22, 0], [8, -7], [25, 13], [14, 33], [-3, 25], [-19, 35]]
const letters = ['A', 'B', 'C', 'D', 'E', 'F']
const given = Object.fromEntries(letters.map((letter, i) => [letter, irregular[i]]))

const networks = [
  { id: 'malla-triangular', title: 'Teselación triangular por traslación de un módulo', count: 3, size: 12,
    centers: [[0, 0], [0, -12], [Math.sqrt(3) * 6, 6], [-Math.sqrt(3) * 6, 6], [Math.sqrt(3) * 6, -18]] as Point[],
    directions: [90, 270, 270, 270, 90] },
  { id: 'malla-cuadrada', title: 'Teselación cuadrada con módulo girado a 45°', count: 4, size: 14,
    centers: [[0, 0], [14, 14], [-14, 14], [0, 28], [28, 0]] as Point[], directions: [90, 90, 90, 90, 90] },
  { id: 'malla-hexagonal', title: 'Teselación hexagonal por apotemas', count: 6, size: 13,
    centers: [O, polar(13 * Math.sqrt(3), 0), polar(13 * Math.sqrt(3), 60), polar(13 * Math.sqrt(3), 120), polar(13 * Math.sqrt(3), 180)],
    directions: [90, 90, 90, 90, 90] },
]
function mosaic(spec: typeof networks[number]) {
  return polygon(spec.id, spec.title, `Dibuja cinco módulos regulares de ${spec.count} lados que compartan lados completos y formen un fragmento de teselación. El radio del primer módulo es ${spec.size} mm.`,
    tags, 'intermedio', { O }, d => {
    const edges = new Set<string>()
    spec.centers.forEach((center, i) => d.step(i === 0 ? 'Dibuja el módulo regular inicial.' :
      `Copia el módulo ${i + 1} al otro lado de una arista compartida. Conserva la longitud de los lados.`, () => {
      const points = Array.from({ length: spec.count }, (_, j) => add(center, polar(spec.size, spec.directions[i] + 360 * j / spec.count)))
      const ids = points.map((point, j) => {
        const id = `P${i + 1}-${j + 1}`
        d.mark(id, point, 'aux', '')
        return id
      })
      points.forEach((p, j) => {
        const next = (j + 1) % points.length
        const key = [p, points[next]].map(pair => pair.map(value => Math.round(value * 1e6)).join(',')).sort().join('|')
        if (!edges.has(key)) { edges.add(key); d.segment(ids[j], ids[next], 'result') }
      })
    }))
  })
}

export const polygonApplications = [
  ...stars.map(star),
  polygon('saltos-estrella-doce', 'Saltos posibles en una estrella de doce vértices',
    'Para n = 12 estudia los saltos 2, 3, 4 y 5. Representa sus ciclos y determina cuál produce una estrella regular de un solo recorrido.',
    tags, 'avanzado', { O }, d => {
      d.step('Divide una circunferencia de radio 34 mm en doce partes.', () => {
        ring(12, 34).forEach((p, i) => d.mark(`V${i + 1}`, p, 'aux', String(i + 1))); d.circle('O', 'V1')
      })
      for (const k of [2, 3, 4, 5]) {
        const paths = cycles(12, k)
        d.step(`Salto ${k}. El máximo común divisor de 12 y ${k} es ${paths.length}; dibuja un ciclo y comprueba cuántos vértices recorre.`, () =>
          d.outline(paths[0].map(i => `V${i + 1}`), k === 5 ? 'result' : 'aux'))
      }
    }),
  polygon('irregular-coordenadas', 'Polígono irregular definido por coordenadas',
    'Representa y triangula el contorno A(−22,0), B(8,−7), C(25,13), D(14,33), E(−3,25) y F(−19,35).',
    'polígonos irregulares', 'basico', { O, X: [29, 0], Y: [0, 39] }, d => {
      d.step('Traza dos ejes ortogonales por O.', () => { d.line('O', 'X'); d.line('O', 'Y') })
      d.step('Representa A, B y C por sus abscisas y ordenadas.', () => { d.marks(letters.slice(0, 3).map((id, i) => [id, irregular[i]])); d.chain(['A', 'B', 'C'], 'result') })
      d.step('Representa D, E y F.', () => d.marks(letters.slice(3).map((id, i) => [id, irregular[i + 3]])))
      d.step('Cierra el contorno enlazando C, D, E, F y A.', () => d.chain(['C', 'D', 'E', 'F', 'A'], 'result'))
      d.step('Traza las diagonales AC, AD y AE para dividir el polígono en triángulos.', () => ['C', 'D', 'E'].forEach(id => d.segment('A', id)))
    }),
  polygon('copia-por-triangulacion', 'Copia de un polígono por triangulación sobre una nueva base',
    'Copia el polígono irregular sobre el segmento PQ. Conserva las longitudes y el orden de los triángulos que nacen en A.',
    'polígonos irregulares', 'intermedio', { ...given, P: [22, -10], Q: [52, -17] }, d => {
      const copied = irregular.map(point => add(point, [44, -10]))
      d.step('Traza el contorno inicial y dibuja la nueva base PQ.', () => { d.outline(letters, 'aux'); d.segment('P', 'Q', 'result') })
      d.step('Separa el original en cuatro triángulos mediante AC, AD y AE.', () => ['C', 'D', 'E'].forEach(id => d.segment('A', id)))
      d.step('Transporta el triángulo ABC mediante dos distancias de compás.', () => { d.mark('C′', copied[2]); d.chain(['P', 'C′', 'Q']) })
      d.step('Añade las copias de ACD y ADE usando la diagonal compartida como base.', () => {
        d.marks([['D′', copied[3]], ['E′', copied[4]]]); d.chain(['C′', 'D′', 'E′'], 'result'); d.segment('P', 'D′'); d.segment('P', 'E′')
      })
      d.step('Copia AEF y cierra el contorno.', () => { d.mark('F′', copied[5]); d.segment('Q', 'C′', 'result'); d.chain(['E′', 'F′', 'P'], 'result') })
    }),
  polygon('poligono-semejante-radiacion', 'Polígono irregular semejante por radiación desde A',
    'Crea un polígono semejante a ABCDEF con razón 4:3 tomando A como centro fijo.',
    'polígonos irregulares', 'intermedio', given, d => {
      d.step('Dibuja el contorno inicial.', () => d.outline(letters, 'aux'))
      d.step('Traza desde A las direcciones de radiación por B, C, D, E y F.', () => letters.slice(1).forEach(id => d.stroke('ray', 'A', id)))
      d.step('Lleva 4/3 de los radios AB, AC y AD para obtener los primeros vértices.', () => {
        letters.slice(1, 4).forEach((id, i) => d.mark(`${id}′`, lerp(irregular[0], irregular[i + 1], 4 / 3)))
      })
      d.step('Lleva 4/3 de AE y AF sobre sus direcciones.', () => {
        letters.slice(4).forEach((id, i) => d.mark(`${id}′`, lerp(irregular[0], irregular[i + 4], 4 / 3)))
      })
      d.step('Enlaza los vértices resultantes. El área pasa a ser 16/9 de la original.', () => d.outline(['A', ...letters.slice(1).map(id => `${id}′`)]))
    }),
  polygon('reducir-vertice-paralelismo', 'Reducción de un pentágono a un cuadrilátero equivalente',
    'Reduce ABCDE a un cuadrilátero de la misma área mediante un traslado triangular por paralelas.',
    'equivalencia y áreas', 'avanzado', { A: [-24, 0], B: [24, 0], C: [24, 22], D: [8, 36], E: [-24, 22] }, d => {
      d.step('Dibuja el pentágono dado.', () => d.outline(['A', 'B', 'C', 'D', 'E'], 'aux'))
      d.step('Traza la diagonal CE para separar el triángulo CDE.', () => d.segment('C', 'E'))
      d.step('Traza por D la paralela a CE y prolonga BC hasta su cruce P.', () => { d.mark('P', [24, 36]); d.line('D', 'P'); d.line('B', 'C') })
      d.step('Une P con E. CEP y CED tienen la misma base y altura.', () => d.segment('P', 'E', 'result'))
      d.step('Cierra ABPE y comprueba la equivalencia de áreas.', () => d.chain(['E', 'A', 'B', 'P'], 'result'))
    }),
  ...networks.map(mosaic),
  polygon('laceria-octogonal', 'Rosetón de lacería de base octogonal',
    'Construye un rosetón partiendo de dos octógonos concéntricos, de radios 40 y 25 mm, y enlaza cada vértice exterior con dos interiores alternos.',
    tags, 'avanzado', { O }, d => {
      d.step('Traza los círculos de referencia y sus ocho direcciones radiales.', () => {
        const outer = ring(8, 40), inner = ring(8, 25)
        for (let i = 0; i < 8; i++) { d.mark(`P${i}`, outer[i]); d.mark(`Q${i}`, inner[i]); d.segment('O', `P${i}`) }
        d.circle('O', 'P0'); d.circle('O', 'Q0')
      })
      d.step('Traza el octógono exterior.', () => d.outline(Array.from({ length: 8 }, (_, i) => `P${i}`)))
      d.step('Traza el octógono interior como límite del motivo.', () => d.outline(Array.from({ length: 8 }, (_, i) => `Q${i}`)))
      d.step('Desde los cuatro vértices pares enlaza los interiores situados un paso a cada lado.', () => {
        for (const i of [0, 2, 4, 6]) d.chain([`Q${(i + 7) % 8}`, `P${i}`, `Q${(i + 1) % 8}`], 'result')
      })
      d.step('Repite el motivo en los vértices impares para cerrar el rosetón.', () => {
        for (const i of [1, 3, 5, 7]) d.chain([`Q${(i + 7) % 8}`, `P${i}`, `Q${(i + 1) % 8}`], 'result')
      })
    }),
  polygon('tornillo-tuerca-m12', 'Cabeza y tuerca hexagonales M12 en vista frontal',
    'Representa de forma simplificada la vista de la cabeza de un tornillo ISO 4017 y una tuerca ISO 4032, ambos M12, con 18 mm entre caras. Para la tuerca, marca el diámetro nominal de 12 mm.',
    'aplicaciones de taller', 'intermedio', { A: [-18, 0], B: [18, 0] }, d => {
      d.step('Traza la línea de centros y dos círculos auxiliares de radio 9 mm, que fijan la distancia entre caras.', () => {
        d.marks([['P', [-9, 0]], ['Q', [27, 0]]]); d.segment('A', 'B'); d.circle('A', 'P'); d.circle('B', 'Q')
      })
      d.step('Divide cada circunferencia en seis contactos. Los radios de las tangencias difieren en 60°.', () => {
        for (const id of ['A', 'B']) ring(6, 9, d.at(id)).forEach((p, i) => d.mark(`T${id}${i}`, p, 'aux', ''))
      })
      d.step('Cruza tangentes consecutivas y dibuja el hexágono de la cabeza.', () => {
        for (let i = 0; i < 6; i++) d.mark(`H${i}`, add(d.at('A'), polar(18 / Math.sqrt(3), 120 + 60 * i)), 'aux', '')
        d.outline(Array.from({ length: 6 }, (_, i) => `H${i}`))
      })
      d.step('Repite el contorno en la posición de la tuerca.', () => {
        for (let i = 0; i < 6; i++) d.mark(`N${i}`, add(d.at('B'), polar(18 / Math.sqrt(3), 120 + 60 * i)), 'aux', '')
        d.outline(Array.from({ length: 6 }, (_, i) => `N${i}`))
      })
      d.step('Marca en la tuerca la circunferencia de diámetro nominal 12 mm.', () => { d.mark('R', [24, 0]); d.circle('B', 'R', 'result') })
    }),
]
