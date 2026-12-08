import { normalizeExerciseSearch } from '../domain/exercise'

export const glossary = [
  { id: 'mediatriz', name: 'Mediatriz', definition: 'Recta perpendicular a un segmento que pasa por su punto medio. Sus puntos equidistan de los extremos.',
    explanation: 'La igualdad de distancias funciona en los dos sentidos. Cualquier punto de la mediatriz está a la misma distancia de A y B, y cualquier punto del plano que cumpla esa condición pertenece a la recta. Por eso las mediatrices de un triángulo localizan el centro de su circunferencia circunscrita.',
    example: 'A y B distan 40 mm. Desplaza P sobre la mediatriz y compara PA con PB. Al separar P de la mediatriz, las dos medidas dejan de coincidir.',
    control: { label: 'Altura de P (mm)', min: -19, max: 19, start: 5, end: 17 } },
  { id: 'bisectriz', name: 'Bisectriz', definition: 'Semirrecta que parte del vértice de un ángulo y lo divide en dos ángulos iguales.',
    explanation: 'La bisectriz interior equilibra las dos direcciones. Además, cualquier punto de ella tiene la misma distancia perpendicular a los dos lados. Con compás puede trazarse marcando dos puntos equidistantes del vértice y cruzando arcos de igual abertura desde ellos.',
    example: 'Cambia la apertura del ángulo y lee las dos mitades. Sitúa después la semirrecta de prueba fuera de la bisectriz y observa cómo se reparte la apertura.',
    control: { label: 'Apertura total (°)', min: 20, max: 130, start: 40, end: 120 } },
  { id: 'tangencia', name: 'Tangencia', definition: 'Contacto entre trazados que comparten dirección en el punto de contacto. En una circunferencia, el radio es perpendicular a la tangente.',
    explanation: 'Al enlazar dos trazados, sus direcciones deben coincidir en el contacto para que la unión sea suave. El radio hacia el punto de contacto forma 90° con la tangente, cualquiera que sea la posición del punto.',
    example: 'Gira el punto T alrededor de O. La recta se mantiene tangente. Prueba a desplazarla hacia dentro para que corte la circunferencia.',
    control: { label: 'Posición angular de T (°)', min: 0, max: 360, start: 30, end: 330 } },
  { id: 'proyeccion', name: 'Proyección', definition: 'Representación de un punto sobre un plano. En una proyección ortogonal, las proyectantes son perpendiculares al plano.',
    explanation: 'En diédrico, la planta conserva la abscisa y el alejamiento, mientras que el alzado conserva la abscisa y la cota. Una proyección por sí sola pierde una coordenada y las dos juntas determinan un punto.',
    example: 'Mueve A en altura manteniendo 15 mm de alejamiento. Observa qué proyección cambia y cuál permanece en su sitio.',
    control: { label: 'Cota de A (mm)', min: 0, max: 30, start: 7, end: 27 } },
  { id: 'abatimiento', name: 'Abatimiento', definition: 'Giro de un plano alrededor de una charnela hasta hacerlo coincidir con un plano de proyección para ver su verdadera forma.',
    explanation: 'Los puntos de la charnela permanecen fijos. Cada uno de los demás describe una circunferencia en un plano perpendicular a la charnela. El giro conserva distancias y ángulos de la figura.',
    example: 'Abate un triángulo de altura real 24 mm sobre la charnela AB. Al llegar a 0°, su altura proyectada coincide con la verdadera.',
    control: { label: 'Inclinación del plano (°)', min: 0, max: 90, start: 75, end: 0 } },
  { id: 'seccion', name: 'Sección', definition: 'Figura que resulta de intersectar una pieza con un plano. Se puede proyectar sobre un plano paralelo al corte para verla en verdadera forma.',
    explanation: 'La sección representa el material que toca el plano de corte. En una esfera, cada plano secante produce un círculo. Al alejar el plano del centro, la sección se reduce hasta convertirse en un punto en la posición tangente.',
    example: 'Corta una esfera de radio 20 mm. Mueve el plano y compara el alzado con la verdadera forma circular de la sección.',
    control: { label: 'Distancia del plano al centro (mm)', min: 0, max: 20, start: 0, end: 20 } },
  { id: 'traza', name: 'Traza', definition: 'Intersección de una recta o un plano con un plano de proyección.',
    explanation: 'La traza horizontal de una recta es el punto donde su cota se hace cero. En alzado se localiza prolongando la recta hasta la línea de tierra. La proyectante por ese punto permite llevar la traza a la planta.',
    example: 'Cambia la inclinación de una recta que pasa por A, a 12 mm de cota. Sigue la posición del punto H sobre la línea de tierra.',
    control: { label: 'Inclinación de la recta (°)', min: 20, max: 65, start: 25, end: 60 } },
  { id: 'verdadera-magnitud', name: 'Verdadera magnitud', definition: 'Longitud o ángulo real que se ve cuando el elemento queda en un plano paralelo al plano de proyección.',
    explanation: 'Un segmento inclinado respecto al plano de proyección aparece acortado. Al girarlo hasta hacerlo paralelo al plano, su proyección recupera su longitud real. También se puede elegir un plano auxiliar paralelo al segmento.',
    example: 'Inclina un segmento de 40 mm respecto al plano horizontal. Lee su proyección y comprueba cuándo coincide con la longitud real.',
    control: { label: 'Inclinación sobre el plano (°)', min: 0, max: 85, start: 65, end: 0 } },
] as const

export function stepTerms(text: string) {
  const search = ` ${normalizeExerciseSearch(text).replace(/[^a-z]+/g,' ').trim()} `
  return glossary.filter(term => {
    const phrase = term.id.replaceAll('-',' ')
    return ['', 's', 'es'].some(ending=>search.includes(` ${phrase}${ending} `))
  })
}
