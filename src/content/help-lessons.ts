import { add, polar, type Point } from './plane-construction'

type Trace = { d: string; tone?: 'guide' | 'tool' | 'heavy' | 'hidden' | 'axis' }
type Caption = { at: Point; text: string }
type MovingTool = { at: Point; d: string; shift?: Point; turn?: number }
type DemoStep = { text: string; traces: Trace[]; captions: Caption[]; tool?: MovingTool }
type DemoLesson = { id: string; title: string; goal: string; demo: DemoStep[] }
type ExerciseLesson = { id: string; title: string; goal: string; exercise: string; notes?: string[] }
export type HelpLesson = DemoLesson | ExerciseLesson

const trace = (d: string, tone?: Trace['tone']): Trace => ({ d, tone })
const line = (a: Point, b: Point, tone?: Trace['tone']) => trace(`M${a.join(' ')}L${b.join(' ')}`, tone)
const arc = (cx: number, cy: number, radius: number, start: number, end: number, tone?: Trace['tone']) => {
  const [x, y] = add([cx, cy], polar(radius, start))
  const [u, v] = add([cx, cy], polar(radius, end))
  return trace(`M${x} ${y}A${radius} ${radius} 0 ${Number(Math.abs(end - start) > 180)} ${Number(end > start)} ${u} ${v}`, tone)
}
const message = (text: string, x: number, y: number): Caption => ({ text, at: [x, y] })
const step = (text: string, traces: Trace[], captions: Caption[] = [], tool?: MovingTool): DemoStep =>
  ({ text, traces, captions, tool })
const demo = (id: string, title: string, goal: string, steps: DemoStep[]): DemoLesson => ({ id, title, goal, demo: steps })
const guided = (exercise: string, title: string, goal: string, notes: string[] = []): ExerciseLesson =>
  ({ id: exercise, title, goal, exercise, notes })

const ruler = demo('regla', 'Regla y escalímetro', 'Mide, transporta y verifica una longitud con la graduación alineada.', [
  step('Apoya la regla sobre la recta. Alinea el cero con el punto A y mira perpendicularmente al papel para evitar el paralaje.',
    [line([80, 146], [340, 146], 'guide'), trace('M100 149H300V188H100Z', 'tool'),
      ...Array.from({ length: 41 }, (_, i) => line([100 + 5 * i, 149], [100 + 5 * i, i % 10 === 0 ? 168 : i % 5 === 0 ? 161 : 155], 'tool'))],
    [message('A', 95, 140), ...[0, 10, 20, 30, 40].map(n => message(String(n), 97 + n * 5, 182))]),
  step('Marca B en la graduación de 30 mm y desliza el lápiz suavemente a lo largo del borde para unir A y B.',
    [line([100, 146], [250, 146], 'heavy'), line([250, 141], [250, 150])], [message('B', 246, 139)],
    { at: [100, 146], shift: [150, 0], d: 'M0 0L1 -8L22 -37L28 -33L7 -4Z M1 -8L7 -4' }),
  step('Para representar 30 mm reales a escala 1:2 con una regla ordinaria, mide 15 mm. Con un escalímetro, lee 30 directamente en la cara 1:2.',
    [line([100, 84], [175, 84], 'heavy'), line([100, 78], [100, 90]), line([175, 78], [175, 90])], [message('15 mm en papel · 30 mm reales', 100, 68)]),
])

const compass = demo('compas', 'Compás: ajustar, transportar y trazar', 'Mantén la abertura y gira el instrumento desde la empuñadura.', [
  step('Mide el radio desde el cero hasta la punta del lápiz. Sujeta el compás por la parte alta y ajusta la abertura sin forzar las patas.',
    [trace('M105 203H209M105 196V210M209 196V210', 'guide'), trace('M105 203L157 95L209 203M157 79V102', 'tool')], [message('Radio', 139, 227)]),
  step('Apoya la aguja en O y lleva el lápiz a A. Mantén ambas puntas a la misma altura.',
    [trace('M212 135H307M212 130V140M307 130V140', 'guide')], [message('O', 207, 126), message('A', 305, 126)]),
  step('Gira con presión ligera y con la aguja fija. El arco dibujado permanece a una distancia constante del centro.',
    [arc(212, 135, 95, 0, 120, 'heavy')], [],
    { at: [212, 135], turn: 120, d: 'M0 0L48 -48L95 0M48 -57V-45' }),
  step('Continúa el giro hasta cerrar la circunferencia. El lápiz debe volver al punto inicial sin reajustar la abertura.',
    [arc(212, 135, 95, 120, 360, 'heavy')], [],
    { at: [212, 135], turn: 240, d: 'M0 0L18 65L-47.5 82.27M18 65l3 9' }),
])

const setSquares = demo('escuadra-cartabon', 'Escuadra y cartabón', 'Combina los dos instrumentos para obtener paralelas, perpendiculares y cinco ángulos útiles.', [
  step('Distingue la escuadra, con ángulos de 45°, 45° y 90°, del cartabón, con 30°, 60° y 90°. Usa una pieza como apoyo fijo.',
    [trace('M45 178H120V103Z M140 178H249V115Z', 'tool'), line([33, 180], [268, 180], 'guide')],
    [message('Escuadra', 50, 201), message('Cartabón', 166, 201)]),
  step('Sujeta el apoyo con una mano y desliza la otra pieza sin girarla. Traza por el mismo canto para obtener dos paralelas.',
    [line([284, 147], [398, 147], 'heavy'), line([284, 173], [398, 173], 'heavy'),
      trace('M284 131V195L263 195Z', 'tool')], [],
    { at: [284, 147], shift: [0, 26], d: 'M0 0H63L0 -43Z M12 -7H39L12 -25Z' }),
  step('Para obtener la perpendicular, cambia al otro cateto de la escuadra y ajusta la posición hasta pasar por el punto dado.',
    [line([348, 120], [348, 213], 'heavy'), trace('M348 162h11v11', 'guide')]),
  step('Con el lado horizontal de referencia, traza 30° y 60° con el cartabón, y 45° con la escuadra.',
    [30, 45, 60].map(angle => line([45, 80], add([45, 80], polar(58, -angle)))),
    [message('30°, 45° y 60°', 89, 39)]),
  step('Combina ambos instrumentos desde la misma referencia. La diferencia 45° − 30° da 15° y su suma da 75°.',
    [15, 75].map(angle => line([45, 80], add([45, 80], polar(73, -angle)), 'heavy')),
    [message('15°', 119, 68), message('75°', 51, 15)]),
])

const protractor = demo('transportador', 'Transportador: leer y trazar 65°', 'Elige la escala que empieza en el lado de referencia del ángulo.', [
  step('Coloca la marca central del transportador sobre O. Su base horizontal debe coincidir con el primer lado del ángulo.',
    [line([68, 193], [370, 193], 'guide'), arc(215, 193, 122, 180, 360, 'tool'), arc(215, 193, 105, 180, 360, 'tool')],
    [message('O', 211, 210)]),
  step('Sigue la escala que tiene el cero en el lado derecho. Las graduaciones de la otra escala crecen en sentido contrario.',
    Array.from({ length: 37 }, (_, i) => line(add([215, 193], polar(122, -5 * i)), add([215, 193], polar(i % 6 === 0 ? 104 : 114, -5 * i)), 'tool')),
    [message('0°', 337, 185), message('90°', 202, 92), message('180°', 65, 185)]),
  step('Marca 65° contando a partir de ese cero. Desde el cero izquierdo, esa misma marca indica 115°.',
    [line(add([215, 193], polar(100, -65)), add([215, 193], polar(127, -65)), 'heavy')],
    [message('65°', 274, 81)]),
  step('Retira el transportador y une O con la marca. Comprueba que el resultado es un ángulo agudo.',
    [line([215, 193], add([215, 193], polar(131, -65)), 'heavy'), arc(215, 193, 36, 0, -65)],
    [message('65°', 253, 174)]),
])

const sheets = demo('formatos-cajetin', 'Formatos, márgenes y cajetín', 'Interpreta los formatos de UNE-EN ISO 5457 y reserva el espacio para identificar el plano.', [
  step('Identifica A2 (420 × 594 mm), A3 (297 × 420 mm) y A4 (210 × 297 mm). Al partir por la mitad el lado largo se obtiene el formato siguiente.',
    [trace('M25 25H212V157H25Z M118.5 25V157 M118.5 91H212', 'tool')],
    [message('A2', 54, 95), message('A3', 151, 54), message('A4', 151, 126)]),
  step('Dibuja el marco de la zona útil. En este ejemplo A4 se deja 20 mm para archivo a la izquierda y 10 mm en los otros bordes.',
    [trace('M261 19H405V224H261Z', 'guide'), trace('M275 26H398V217H275Z')],
    [message('A4 vertical', 298, 239)]),
  step('Coloca el cajetín abajo a la derecha. Incluye título, identificación, autor, escala y número de hoja.',
    [trace('M295 178H398V217H295Z M295 196H398 M351 196V217')],
    [message('Pieza / plano', 302, 191), message('Escala', 301, 210), message('Hoja', 359, 210)]),
  step('Antes de plegar un plano grande, comprueba el procedimiento de archivo. Deja el cajetín visible en la cara exterior y evita pasarlo por un pliegue.',
    [trace('M25 91H118.5 M72 25V157', 'hidden'), trace('M75 132H114V151H75Z')], [message('Cajetín', 76, 146)]),
])

const lettering = demo('rotulacion', 'Rotulación técnica vertical e inclinada', 'Aplica los principios de legibilidad y uniformidad de ISO 3098 con guías de altura e inclinación.', [
  step('Traza la línea base y una paralela a la altura de las mayúsculas. Usa un trazo muy ligero o una guía en otra capa.',
    [line([46, 73], [389, 73], 'guide'), line([46, 133], [389, 133], 'guide')], [message('Altura h', 54, 56)]),
  step('Dibuja primero letras verticales. Mantén la misma altura de mayúsculas y cifras, y deja suficiente espacio entre caracteres.',
    [trace('M87 133L105 73L123 133M94 111H116 M152 133V73H176Q194 73 194 89Q194 103 176 103H152M171 103L196 133', 'heavy')]),
  step('Para la variante cursiva, inclina las guías a 75° respecto de la horizontal. Conserva la altura medida verticalmente.',
    [line([237, 133], [253, 73], 'guide'), line([281, 133], [297, 73], 'guide'), line([326, 133], [342, 73], 'guide')],
    [message('75°', 253, 151)]),
  step('Repite el rótulo con trazos limpios y comprueba la legibilidad al tamaño final del plano.',
    [trace('M235 133L268 73L282 133M247 111H277 M302 133L318 73H339Q355 73 351 88Q347 102 332 102H310M328 102L344 133', 'heavy')]),
])

const conic = demo('perspectiva-conica', 'Perspectiva cónica de uno y dos puntos de fuga', 'Distingue la línea de horizonte y las direcciones que convergen a uno o dos puntos de fuga.', [
  step('Traza el horizonte a la altura de los ojos. Marca el punto de fuga frontal F y, en una segunda zona, los puntos laterales F₁ y F₂.',
    [line([20, 75], [410, 75], 'axis')], [message('F', 138, 64), message('F₁', 223, 64), message('F₂', 374, 64)]),
  step('En la cónica frontal, dibuja el rectángulo frontal y lleva sus vértices hacia F. Traza la cara posterior a menor tamaño.',
    [trace('M46 109H111V170H46Z M76 98H121 M121 98V140', 'heavy'), trace('M46 109L140 75L46 170M111 109L140 75L111 170', 'guide')]),
  step('En la cónica oblicua, arranca de una arista vertical. Cada familia de horizontales fuga al punto de su lado.',
    [line([307, 116], [307, 179], 'heavy'), trace('M227 75L307 116L380 75L307 179Z', 'guide')]),
  step('Levanta las aristas laterales en vertical y cierra las caras con sus fugas. Las verticales permanecen paralelas con el plano de cuadro vertical.',
    [trace('M260 92V118L307 179L349 119V92L307 116Z M260 92L307 116', 'heavy')]),
])

const axonometry = demo('axonometria-ejes', 'Axonometría: isométrica, dimétrica, trimétrica y militar', 'Compara la dirección y las escalas de los ejes antes de representar una pieza.', [
  step('En isométrica, los tres ejes se separan 120° y comparten coeficiente. Si trabajas con dibujo isométrico a escala sin reducción, usa 1 en los tres.',
    [trace('M74 98L29 124 M74 98L119 124 M74 98V46', 'heavy')], [message('Isométrica', 41, 141)]),
  step('En dimétrica, dos coeficientes son iguales. En trimétrica, los tres son distintos. Obtén ángulos y reducciones de la proyección elegida.',
    [trace('M210 98L168 121 M210 98L244 108 M210 98V42 M349 98L309 115 M349 98L382 124 M349 98V56')],
    [message('Dimétrica', 182, 141), message('Trimétrica', 319, 141)]),
  step('En la caballera se conserva el plano frontal. En la militar se conserva la planta. Las direcciones a 45°/135° y las reducciones dependen de la convención adoptada.',
    [trace('M98 206H145 M98 206V158 M98 206L131 173 M287 206V155 M287 206L324 169 M287 206L250 169', 'tool')],
    [message('Caballera', 85, 229), message('Militar', 265, 229)]),
  step('Una circunferencia en uno de los planos coordenados isométricos se proyecta como una elipse. Traza el rombo circunscrito y usa puntos de tangencia en los puntos medios.',
    [trace('M74 62L116 86L74 110L32 86Z', 'guide'), trace('M38 86a36 19 0 1 1 72 0a36 19 0 1 1 -72 0')],
    []),
])

const sketch = demo('croquizacion', 'Croquización de una pieza escalonada', 'Dibuja a mano alzada conservando proporciones, alineaciones y detalles esenciales.', [
  step('Observa la pieza y elige una vista principal que muestre el escalón. Estima la relación entre anchura, altura y profundidad.',
    [trace('M107 67H251V181H107Z', 'guide')]),
  step('Encaja el contorno suavemente. Sitúa el escalón antes de dibujar los detalles pequeños.',
    [trace('M107 181H251V139H185V67H107Z', 'guide')]),
  step('Alinea los vértices y repasa las aristas visibles con un trazo seguro. Si la pieza lo pide, añade otra vista o un corte.',
    [trace('M107 181H251V139H185V67H107Z', 'heavy')]),
  step('Toma medidas sobre la pieza y anota las cotas reales. Una verificación entre medidas parciales y totales ayuda a detectar errores.',
    [trace('M107 189V210M251 189V210M108 204H250M108 204l7 -3v6ZM250 204l-7 -3v6Z')],
    [message('72', 171, 199)]),
])

const cuts = demo('tipos-corte', 'Cortes, secciones y roturas', 'Elige el recurso que hace visible la información interior que necesita el lector.', [
  step('En un corte total, imagina que retiras todo el material situado por delante del plano cortante. Raya las zonas macizas que este plano atraviesa y deja libres los huecos.',
    [trace('M35 64H128V136H35Z M70 64V136 M94 64V136', 'heavy'),
      trace('M35 90l26 -26m-26 42l35 -35m-35 51l35 -35m-33 49l33 -33m-16 33l16 -16m24 -37l19 -19m-19 35l34 -34m-34 50l34 -34m-34 50l34 -34m-23 39l23 -23', 'guide')],
    [message('Corte total', 51, 159)]),
  step('Para una pieza simétrica, usa semicorte si interesa mostrar a la vez el exterior y el interior. Separa las dos mitades con el eje.',
    [trace('M171 64H264V136H171Z M227 64V136', 'heavy'), line([217, 55], [217, 145], 'axis'),
      trace('M227 85l21 -21m-21 38l37 -37m-37 54l37 -37m-37 54l37 -37m-20 37l20 -20', 'guide')],
    [message('Semicorte', 187, 159)]),
  step('Si varios detalles están a diferentes profundidades, usa un corte por planos paralelos. Indica en la vista el cambio de plano y la dirección de observación.',
    [trace('M310 65H405V136H310Z', 'heavy'), trace('M301 113H350V88H414', 'axis'),
      trace('M302 113l5 -9h-10ZM412 88l5 -9h-10Z')], [message('Planos paralelos', 306, 159)]),
  step('Una sección muestra solo lo intersectado por el plano. Una rotura suprime una zona repetitiva o descubre un interior local y lleva una línea de límite.',
    [trace('M45 186H392V212H45Z M197 186l-5 7 11 5 -10 6 6 8', 'heavy')],
    [message('Límite de rotura', 220, 199)]),
])

const dimensions = demo('sistemas-acotacion', 'Sistemas de acotación y símbolos', 'Elige un origen coherente y aplica los principios de presentación de ISO 129-1.', [
  step('Identifica las líneas auxiliares, la línea de cota, las flechas y la cifra. La cifra expresa la dimensión real en milímetros aunque cambie la escala.',
    [trace('M39 59H154V108H39Z', 'heavy'), trace('M39 49V28M154 49V28M39 35H154M39 35l7 -3v6ZM154 35l-7 -3v6Z')],
    [message('60', 91, 29)]),
  step('En serie, cada medida toma como origen el final de la anterior. En paralelo, todas parten de la misma referencia y se colocan en líneas escalonadas.',
    [trace('M39 116V158M93 116V134M154 116V158M39 126H154M39 151H154M222 61H373V108H222Z M222 115V158M279 115V133M373 115V158M222 126H279M222 150H373')],
    [message('Serie', 88, 173), message('Paralelo', 276, 173)]),
  step('Combina los sistemas según la función. Para varios taladros, puedes usar coordenadas X/Y desde un origen común y presentar una tabla.',
    [trace('M240 94V75H367 M270 90h8m-4 -4v8 M311 82h8m-4 -4v8 M348 94h8m-4 -4v8', 'axis')],
    [message('Origen común para X/Y', 245, 215)]),
  step('Distingue Ø para diámetro, R para radio, □ para sección cuadrada y SØ o SR para elementos esféricos. La pendiente se da por desnivel dividido por longitud horizontal y la conicidad por diferencia de diámetros dividida por longitud axial.',
    [trace('M65 199H208 M67 224H208', 'guide')], [message('Ø12   R6   □15   SØ20', 65, 194), message('Pendiente 1:10 · Conicidad 1:5', 65, 219)]),
])

export const helpGroups: { title: string; lessons: HelpLesson[] }[] = [
  { title: 'Instrumental, formatos y normalización básica', lessons: [
    ruler, compass, setSquares, protractor, sheets, lettering,
    guided('normalizacion-lineas', 'Tipos, grosores y color de línea', 'Comunica qué se ve, qué queda oculto y dónde están los ejes.', [
      'En el ejemplo basado en ISO 128 se emplean 0,50 mm para aristas vistas y 0,25 mm para cotas, ejes y auxiliares.',
      'En el editor, abre Estilos de línea y elige Auxiliar. Ajusta Grosor a 0,25 mm, selecciona el trazo continuo para las guías de construcción y usa Color para distinguirlas mientras trabajas.',
      'En la entrega técnica conserva el contraste y distingue significados con el tipo y el grosor de línea.',
    ]),
    guided('normalizacion-escala', 'Escalas naturales, de ampliación y de reducción', 'Relaciona la longitud dibujada con la real y construye una escala gráfica.', [
      'Multiplica la medida real por el cociente de escala. Así, 20 mm reales ocupan 20 mm a 1:1, 40 mm a 2:1 y 0,4 mm a 1:50.',
    ]),
  ] },
  { title: 'Geometría plana', lessons: [
    guided('construcciones-mediatriz-01', 'Segmentos y mediatriz', 'Localiza el punto medio con compás y perpendicular.', ['Suma segmentos trasladándolos consecutivamente sobre una semirrecta. Para restar, lleva ambos desde el mismo origen y mide la diferencia.']),
    guided('bisectriz-angulo-oblicuo', 'Ángulos y bisectriz', 'Divide un ángulo y reutiliza el arco de compás para transportarlo.', ['Para sumar ángulos, lleva el segundo desde el lado final del primero. Para restar, llévalos desde un lado inicial común y toma el ángulo que queda entre los lados finales.']),
    guided('division-tercios-tales', 'División de un segmento por Tales', 'Construye partes iguales mediante una semirrecta graduada y paralelas.'),
    guided('triangulo-medianas', 'Triángulos y puntos notables', 'Distingue qué rectas determinan cada centro de un triángulo.', ['Medianas → baricentro. Alturas → ortocentro. Bisectrices → incentro. Mediatrices → circuncentro.']),
    guided('rombo-diagonal', 'Cuadriláteros a partir de sus diagonales', 'Usa perpendicularidad y punto medio para cerrar un rombo.'),
    guided('hexagono-inscrito', 'Polígonos regulares inscritos y dado el lado', 'Construye un hexágono transportando R con el compás.', ['En el hexágono regular, radio y lado son iguales. Si el enunciado da el lado, ábrelo con el compás y localiza el centro a esa misma distancia de los dos primeros vértices.']),
    guided('cuarta-proporcional-cuatro-longitudes', 'Proporcionalidad y semejanza', 'Traslada una razón mediante paralelas y triángulos semejantes.', ['Tercera proporcional de a y b: x = b²/a. Cuarta de a, b y c: x = bc/a. Media proporcional: x = √ab. En la sección áurea, el todo es a la parte mayor como la mayor a la menor.']),
    guided('simetria-axial-compas', 'Traslación, giro y simetría', 'Identifica las transformaciones que mantienen forma y tamaño.', ['La traslación conserva un vector común. El giro mantiene las distancias al centro. La simetría central equivale a un giro de 180° y la axial usa mediatrices perpendiculares al eje.']),
    guided('enlace-arco-angulo-recto', 'Tangencias y enlaces circulares', 'Localiza centros y puntos de contacto para enlazar sin quiebros.', ['Radio y tangente son perpendiculares. En dos circunferencias tangentes, centros y contacto están alineados. Para trazar un enlace de radio R, usa paralelas y circunferencias auxiliares como lugares de centros.']),
    guided('curvas-ovoide-desde-eje-menor', 'Óvalos y ovoides', 'Compón una curva técnica con arcos de distinto radio unidos en tangencia.', ['El óvalo habitual tiene dos ejes de simetría. El ovoide conserva uno y tiene un extremo más estrecho.']),
    guided('curvas-espiral-arquimedes-dos-vueltas', 'Espirales y crecimiento radial', 'Relaciona el incremento del radio con el ángulo de giro.'),
    guided('elipse-suma-focal', 'Elipse, parábola e hipérbola', 'Compara las cónicas por sus propiedades focales.', ['En la elipse es constante la suma de distancias a los focos. En la hipérbola es constante el valor absoluto de su diferencia. En la parábola es igual la distancia al foco y a la directriz.']),
  ] },
  { title: 'Sistemas de representación', lessons: [
    guided('normalizacion-primer-diedro', 'Alzado, planta y perfil europeo y americano', 'Alinea las vistas y distingue las posiciones del primer y tercer diedro.', ['Primer diedro: planta debajo y vista izquierda a la derecha. Tercer diedro: planta encima y vista izquierda a la izquierda.']),
    guided('diedrico-cuadrantes-01', 'Puntos y cuadrantes', 'Lee cota, alejamiento y línea de tierra.', ['En el orden de cuadrantes I, II, III y IV, los signos (cota, alejamiento) son (+,+), (+,−), (−,−) y (−,+). Dos puntos determinan una recta y tres no alineados un plano.']),
    guided('diedrico-recta-interseccion-planos-oblicuos', 'Planos, intersecciones y perpendicularidad', 'Obtén la intersección como recta común a los dos planos.', ['Usa trazas o planos auxiliares para obtener dos puntos comunes. Comprueba los paralelismos en las proyecciones correspondientes. Una perpendicular a un plano tiene proyecciones perpendiculares a sus trazas homónimas.']),
    guided('diedrico-verdadera-magnitud-segmento-horizontal', 'Verdadera magnitud', 'Elige la vista paralela al segmento o utiliza un abatimiento para recuperar su longitud.'),
    axonometry,
    guided('caballera-elipse', 'Construcción de una elipse en caballera', 'Trabaja con la reducción de profundidad y los diámetros conjugados.'),
    conic,
  ] },
  { title: 'Interpretación y representación de piezas', lessons: [
    sketch, cuts,
    guided('normalizacion-seccion', 'Corte axial y rayado a 45°', 'Dibuja un casquillo seccionado, conservando el hueco y el sentido de rayado.'),
    guided('normalizacion-placa-taladros', 'Acotación profesional de una placa', 'Fija medidas totales, posiciones y diámetros con las mínimas cotas necesarias.'),
    dimensions,
  ] },
]
