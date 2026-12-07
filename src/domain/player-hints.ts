import type { ExerciseStep, LocalizedText } from './exercise'
import { toolSpec } from './technical-tools'

const clues: Partial<Record<ExerciseStep['operations'][number]['type'], string>> = {
  'create-point': 'Busca en el enunciado la posición del punto o la referencia desde la que se mide.',
  'd-point': 'Separa abscisa, alejamiento y cota. Las dos proyecciones principales comparten abscisa.',
  'd-plane': 'Identifica tres puntos no alineados del plano y comprueba sus dos proyecciones.',
  circle: 'Identifica el centro y la distancia hasta la circunferencia. Conserva esa abertura del compás.',
  arc: 'Identifica el centro, la abertura del compás y el tramo de circunferencia que necesitas.',
  segment: 'Localiza los dos extremos. Comprueba qué puntos ya están disponibles antes de unirlos.',
  line: 'Busca dos puntos de la recta o un punto y su dirección. Después prolonga el trazado.',
  ray: 'Distingue el origen y el sentido. Solo una de las direcciones se prolonga.',
  intersect: 'Localiza los trazados que se cortan. Si hay varias intersecciones, decide cuál corresponde al enunciado.',
  midpoint: 'Busca el punto que queda a la misma distancia de ambos extremos.',
  'parallel-segment': 'Conserva la inclinación del trazado de referencia al desplazar la regla.',
  'perpendicular-segment': 'Usa la dirección de referencia para formar un ángulo de 90°.',
  'parallel-line': 'Mantén la misma dirección del trazado de referencia y pasa por el punto indicado.',
  'perpendicular-line': 'Traza la recta por el punto indicado formando 90° con la referencia.',
  polygon: 'Ordena los vértices antes de unirlos y comprueba dónde se cierra el contorno.',
  conic: 'Localiza el centro o el vértice, los ejes y los datos que determinan la forma.',
}

export function stepHints(step: ExerciseStep): LocalizedText[] {
  if (step.hints.length > 1) return step.hints
  const first = step.operations[0]
  const support = first.type === 'technical' ? toolSpec(first.params.mode).refs.join(', ') : ''
  const starter = step.hints[0] ?? { es: clues[first.type] ??
    (support ? `Localiza las referencias geométricas de este paso: ${support}.`
      : 'Revisa qué datos y líneas auxiliares están disponibles antes de dar el siguiente paso.') }
  const detailed = step.explanation ?? step.instruction
  if (Object.values(detailed).every(text => Object.values(starter).includes(text))) return [starter]
  return [starter, detailed]
}
