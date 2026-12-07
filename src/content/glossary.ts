import { normalizeExerciseSearch } from '../domain/exercise'

export const glossary = [
  { id: 'mediatriz', name: 'Mediatriz', definition: 'Recta perpendicular a un segmento que pasa por su punto medio. Sus puntos equidistan de los extremos.',
    base: 'M12 36H108', highlight: 'M60 7V64 M65 36V41H60' },
  { id: 'bisectriz', name: 'Bisectriz', definition: 'Semirrecta que parte del vértice de un ángulo y lo divide en dos ángulos iguales.',
    base: 'M98 14L21 36 98 58', highlight: 'M21 36H106' },
  { id: 'tangencia', name: 'Tangencia', definition: 'Contacto entre trazados que comparten dirección en el punto de contacto. En una circunferencia, el radio es perpendicular a la tangente.',
    base: 'M34 32a22 22 0 1 0 44 0a22 22 0 1 0-44 0 M56 32v22', highlight: 'M9 54H111' },
  { id: 'proyeccion', name: 'Proyección', definition: 'Representación de un punto sobre un plano. En una proyección ortogonal, las proyectantes son perpendiculares al plano.',
    base: 'M21 59h76l17-18H38Z M58 14h2', highlight: 'M59 14v34 M58 48h2' },
  { id: 'abatimiento', name: 'Abatimiento', definition: 'Giro de un plano alrededor de una charnela hasta hacerlo coincidir con un plano de proyección para ver su verdadera forma.',
    base: 'M16 57L72 24h34L50 57Z M16 57L38 8h34L50 57Z', highlight: 'M16 57H50 M72 10Q103 10 103 24' },
  { id: 'seccion', name: 'Sección', definition: 'Figura que resulta de intersectar una pieza con un plano. Se puede proyectar sobre un plano paralelo al corte para verla en verdadera forma.',
    base: 'M30 22h48v44H30Z M30 22L49 6h48v44L78 66 M78 22L97 6', highlight: 'M30 43H78L97 27H49Z' },
] as const

export function stepTerms(text: string) {
  const words = new Set(normalizeExerciseSearch(text).split(/[^a-z]+/))
  return glossary.filter(term => words.has(term.id) || words.has(`${term.id}es`) || words.has(`${term.id}s`))
}
