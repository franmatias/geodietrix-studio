# GeoDietrix Studio: especificación del editor de dibujo técnico y sistema diédrico

Versión 0.5 · Documento de requisitos, arquitectura y hoja de ruta

## 1. Visión y alcance

Aplicación web **pública, gratuita y 100 % cliente** para que alumnado y profesorado estudien y practiquen geometría plana, normalización, perspectiva y sistema diédrico. La comprobación automática es formativa y se ejecuta en el dispositivo en el Taller y el Estudio de piezas. La aplicación combina estas áreas:

- Un **editor de construcciones tipo regla y compás** que registra cada operación (como Mongge) para poder reproducirla como animación.
- Un **visor diédrico 3D sincronizado** con alzado, planta y perfil (como Diédrico Studio).
- Un **reproductor de soluciones guiado** con la solución animada paso a paso (en modo trazos o con regla, escuadra, cartabón y compás), pistas y explicaciones; no evalúa ni corrige.
- Un **banco de ejercicios** en JSON versionado, importable y exportable.
- Un **Estudio de piezas** para reconstruir sólidos por capas y practicar cortes con alzado, planta, perfil e isométrica sincronizados.
- Un área de **Ayuda** con lecciones animadas y un **Taller de dibujo técnico** con instrumentos interactivos sobre una hoja A4.
- **Láminas vectoriales** imprimibles, disponibles en cada ejercicio del banco y del Estudio de piezas.

### Principios de diseño

1. **Didáctico antes que CAD.** Cada decisión prioriza que el alumno entienda la construcción, no la precisión industrial.
2. **Local-first.** Todo funciona en el navegador; los datos del usuario no salen de su dispositivo.
3. **La construcción es el modelo.** Un dibujo no es un conjunto de formas, sino un grafo de operaciones reproducible. Esto permite animar, deshacer, arrastrar puntos y recalcular.
4. **Una sola fuente de verdad.** En diédrico, el modelo 3D es la verdad y las proyecciones 2D son derivadas.
5. **Accesible y multiidioma desde el diseño**, no como añadido posterior.

### Decisiones ya adoptadas

| Tema | Decisión |
| --- | --- |
| Nombre | GeoDietrix Studio (nombre de trabajo; dominio por decidir) |
| Propósito | Estudiar construcciones paso a paso y practicar con retroalimentación |
| Alcance inicial | Todo incluido: geometría plana, normalización, perspectiva, acotación, sólidos y diédrico |
| Modelo de negocio | Pública y gratuita |
| Licencia del código | MIT para el código; CC BY-SA 4.0 para el contenido |
| Persistencia | Solo IndexedDB y localStorage; actualizaciones por despliegue estático |
| Presentación de la solución | Como en Mongge: dos paneles, uno para dibujar y otro que reproduce la solución paso a paso (modo trazos o con instrumentos), sobre un lienzo inicial con ejes cartesianos o una recta |
| Validación formativa | Comparación de la pieza y del corte en Piezas. Comprobación de precisión en los retos del Taller. «Inténtalo tú» conserva la comparación visual |
| Formato de ejercicios | JSON propio y versionado; no se importa de Mongge |
| Niveles | Todos (ESO, Bachillerato, ciclos, universidad), con un campo de nivel en cada ejercicio |
| Sistema diédrico | Europeo; lienzo 2D unificado con la línea de tierra en el centro (cuatro cuadrantes) y vista 3D auxiliar; notación A, A′, A″ y trazas α1, α2 (sección 6.7) |
| Normalización | Didáctica, con parámetros de las normas UNE-EN ISO de la sección 6.8 |
| Colaboración y autoría | Editor individual; por ahora sin aportes externos |
| Dispositivos | Portátiles e iPad: editor y reproductor completos como objetivo. En móvil, la pantalla de ejercicio prioriza el reproductor. Ayuda y Taller tienen su propio diseño adaptable |
| Idiomas | Español, con i18n preparado |
| Privacidad y analítica | Sin cuentas, sin datos personales y sin analítica |
| Accesibilidad | Sin requisitos específicos conocidos; zoom y desplazamiento como ayudas |
| Contenido inicial | Se genera con IA (Claude), con verificación automática y revisión humana |

## 2. Evolución de la especificación

### Versión 0.4

Esta versión fija la interfaz y el modelo de datos: **dos paneles como en Mongge, un lienzo diédrico unificado y un formato JSON detallado**. Cambios principales:

- **Interfaz de dos paneles:** panel de dibujo (editor libre) y panel de solución (reproductor), con vista enlazada y disposición adaptada a cada dispositivo (4.10). El editor libre vuelve a ser parte central del producto para el alumnado.
- **Diédrico unificado:** un único lienzo 2D con la línea de tierra en el centro, que representa los cuatro cuadrantes, y una vista 3D auxiliar con los cuatro cuadrantes (RF-23 y RF-24).
- **Herramientas, ocultación y visualización definidas:** catálogo de herramientas con su id de operación (4.11) y sistemas de capas, aristas ocultas y visualización (4.12).
- **Formato JSON detallado:** entidades, operaciones, pasos, estilos por tokens, proyección unificada del diédrico, colecciones y proyectos del alumno, con un ejemplo completo (6.3).
- **Cerrado:** licencia del contenido CC BY-SA 4.0.

### Versión 0.5

- La portada y el menú dan acceso al catálogo, al Estudio, al Editor, a Piezas y a Ayuda. El buscador global admite el atajo Ctrl+K.
- El banco incorpora series de normalización, perspectiva caballera, piezas de ajedrez, símbolos y láminas de geometría aplicada. Los ejercicios isométricos incluyen una vista de referencia orbital.
- Las láminas se abren desde el enunciado. El generador A4 cubre los ejercicios que carecen de ficha específica, incluidos los guardados o importados en el banco local.
- El Taller ofrece práctica libre y cinco retos formativos. Piezas ofrece reconstrucción, secciones y comprobación local.
- La vista espacial diédrica implementada usa SVG con proyección orbital. Three.js figura en la propuesta tecnológica original. El alcance del visor actual se recoge en el RF-105.

## 3. Usuarios y casos de uso

**Alumno/a.** Abre un ejercicio, lee el enunciado y reproduce la solución paso a paso (con pausa, retroceso y avance), pide pistas, dibuja su intento en el panel de dibujo y lo compara con la solución y exporta el resultado como PNG o PDF.

**Docente.** Elige ejercicios y colecciones del banco, los proyecta en clase con el modo presentación y comparte enlaces o incrustaciones (iframe) en el aula virtual; también puede exportar hojas de práctica imprimibles.

**Mantenedor de contenidos.** Por ahora no hay aportes externos: el banco inicial se genera como ficheros JSON, se verifica automáticamente y se revisa antes de publicarse en el repositorio.

**Alumno/a de Bachillerato o Formación Profesional.** Consulta una lección de Ayuda y practica con el instrumental del Taller. Puede imprimir el enunciado y los datos de partida de un ejercicio o consultar la solución impresa. En Piezas, reconstruye el modelo a partir de sus vistas y comprueba el corte propuesto.

Casos de uso clave: ver una solución animada; practicar con pistas; intentar un ejercicio sobre el lienzo inicial y compararlo con la solución; proyectar un ejercicio en clase; imprimir una hoja de práctica; trabajar sin conexión; recuperar el trabajo tras un fallo; exportar todo el trabajo propio.

## 4. Requisitos funcionales

**Prioridad de implementación.** La pantalla de ejercicio tiene dos paneles que comparten motor, el de dibujo (4.1 a 4.3 y 4.11) y el de solución (4.4). La disposición está en 4.10 y la visualización en 4.12. Los requisitos RF-97 a RF-115 recogen las incorporaciones de la versión 0.5. RF-40 queda retirado.

### 4.1 Lienzo de dibujo técnico 2D

- **RF-01.** Lienzo vectorial con zoom, paneo, cuadrícula configurable, rejilla isométrica, ajuste a rejilla y unidades mm/cm.
- **RF-02.** Herramientas de dibujo: puntos, segmentos, rectas, semirrectas, arcos, circunferencias, polígonos, curvas y cotas.

  La herramienta Polígono plano (X) permite construir polígonos libres de lados rectos, rectángulos y polígonos regulares de 3 a 360 lados. En el modo Regular, el primer clic fija el centro, el movimiento del cursor ajusta el radio y el segundo clic fija un vértice. En el modo Rectángulo se marcan esquinas opuestas de la misma forma y el campo Giro define la orientación. En el modo Libre se marcan los vértices en orden. Los vértices se pueden arrastrar. Los polígonos regulares conservan su centro y la igualdad de lados, y los rectángulos conservan los ángulos rectos y el vértice opuesto.
- **RF-03.** Regla y compás digitales: mediatriz, bisectriz, paralelas, perpendiculares, traslación, giro, simetría, homotecia, afinidad y semejanza. El **compás** debe permitir fijar abertura y trazar arcos parciales con animación del trazo.
  En el arco de compás, el primer clic fija el centro y abre una circunferencia discontinua que cambia con el cursor. El segundo clic fija la abertura y el punto inicial. El cursor dibuja el arco provisional desde ese punto y el tercer clic lo confirma. El sentido puede seguir el cursor o fijarse en los modificadores. También se puede fijar el radio y la amplitud.
  La abertura se puede bloquear desde el radio escrito, el trazado provisional o la última abertura usada. Se comparte entre arcos y circunferencias y se recuerda hasta liberarla.
  En una circunferencia, los clics sobre espacio libre crean solo el centro como punto y guardan el radio como medida. Si el radio se toma sobre un punto existente, la circunferencia conserva esa referencia. Las herramientas de construcción mantienen sus puntos provisionales fuera del proyecto hasta confirmar. Al borrar una figura, los auxiliares que creó una herramienta se retiran cuando ninguna otra construcción los usa.
  El segmento de ángulo se construye con tres clics. El primero selecciona una recta o un segmento existente dentro de una apertura de 12 píxeles de pantalla. El segundo fija un origen independiente, que puede imantarse a un punto notable. La guía angular aparece en el nuevo origen. El cero angular sigue el sentido de la referencia y el ángulo positivo crece en sentido antihorario. Al mover el cursor se actualizan el arco, los grados y el trazo provisional. Mayús ajusta el ángulo relativo a múltiplos de 15°. El HUD admite longitud y ángulo exactos. El tercer clic o Intro confirma el segmento con el estilo de línea activo. Escape cancela el trazado. Un relleno puede ser sólido o de líneas paralelas con ángulo y separación propios. Las curvas cerradas tienen un tirador de tangente Bézier por vértice que mantiene la continuidad de dirección.
  Una flecha etiquetada con 0° indica el sentido de la referencia angular. Las guías inteligentes muestran alineaciones de centros y bordes y medidas del trazado en curso. Al mover una figura, permiten igualar los huecos entre dos vecinas o prolongar una fila o columna con el hueco que ya existe entre sus dos últimas figuras. El rastreo de referencias captura hasta dos puntos notables tras mantener el cursor sobre ellos brevemente y proyecta guías ortogonales o polares a intervalos de 15°. Si ambas guías se cruzan dentro de la apertura, el cursor se ajusta a su intersección. Las opciones del lienzo permiten activar cada ayuda y Alt omite temporalmente sus ajustes.
- **RF-04.** Construcciones: polígonos regulares, tangencias, enlaces, rectificaciones, sección áurea, cónicas (elipse, parábola, hipérbola) y curvas técnicas (óvalos, ovoides, espirales, cicloides, evolventes).

  Construcciones y cotas permite rectificar arcos, trazar óvalos de cuatro centros por sus ejes y elegir las ramas de enlaces recta–circunferencia y circunferencia–circunferencia con radio dado y contactos interiores o exteriores.
  Para dibujar una elipse en el lienzo, el primer clic fija el centro, el movimiento del cursor ajusta el tamaño conservando la proporción entre semiejes y el segundo clic confirma el contorno. Mayús permite girar la elipse durante el trazado. Los parámetros también se pueden introducir y aplicar directamente.
- **RF-05.** Selección, movimiento, copia, borrado, deshacer/rehacer ilimitado en sesión, agrupar, bloquear y ordenar.

  Capas y elementos admite desplazar, duplicar, borrar, bloquear y ordenar un grupo en una sola operación de historial. La copia incluye las salidas auxiliares de la construcción y sus referencias editables. Los datos fijos del enunciado conservan su vínculo.
- **RF-06.** **Construcción dependiente:** al mover un punto libre, todos los elementos derivados se recalculan. Los elementos pueden ser *libres*, *derivados* o *fijos*.
- **RF-07.** Restricciones geométricas opcionales: paralelismo, perpendicularidad, tangencia, coincidencia, igualdad de longitudes, ángulos fijos y simetría.
- **RF-08.** Ayudas visuales: intersecciones, puntos medios, centros, ángulos, longitudes, guías, trazos auxiliares y resaltado. Imán configurable a puntos notables.
- **RF-09.** Estilos: tipo de línea (continua, trazos, punto-raya), grosor, color, relleno, transparencia, capas y visibilidad. **Estilos predefinidos didácticos**: dato, auxiliar, solución, solución final.
- **RF-10.** Acotación básica: distancias, ángulos, radios, diámetros y cotas lineales.
- **RF-11.** **Introducción numérica:** entrada de coordenadas, longitudes y ángulos exactos por teclado, como alternativa al ratón.
- **RF-12.** Plantillas de hoja: A4/A3, orientación, márgenes, cajetín editable y escala.
- **RF-13.** Entrada por ratón, trackpad, lápiz y táctil con gestos básicos (pellizco, dos dedos); **rechazo de palma** y lupa de precisión al colocar puntos con el dedo.
- **RF-14.** Historial de operaciones visible (panel de «construcción») con nombre legible por operación.
- **RF-15.** Regla y transportador de **medición**. Consultar una medida no altera el dibujo. La regla admite longitud y dirección exactas, y el transportador admite radio, dirección del cero y ángulo. «Marcar extremo» registra un punto en geometría plana o una marca en el lienzo diédrico.
  **Cotas dinámicas** muestra las medidas disponibles de la figura bajo el cursor. El clic fija o libera la figura consultada. **Referencia a objetos** distingue con color y símbolo los extremos, puntos medios, centros, intersecciones, tangentes y pies de perpendicular. Alt permite trabajar sin ese ajuste. En Configuración se puede elegir la tipografía de las etiquetas.

**Visualización, navegación y recursos del lienzo**

- **RF-67.** **Zoom y desplazamiento:** zoom con rueda, pellizco y botones (de 25 % a 3 200 %), «ajustar a la hoja», «ajustar al elemento o al paso», desplazamiento con arrastre (herramienta mano, barra espaciadora o dos dedos) y minimapa de la hoja.
- **RF-68.** **Ayudas de visualización:** lupa circular movible, enfoque que atenúa lo que no pertenece al paso actual, grosor mínimo de trazo en pantalla con cualquier zoom y modo de alto contraste. El minimapa y la lupa actuales se pueden mover y redimensionar con el puntero o el teclado. Configuración guarda el estado inicial y permite ajustar el tamaño y restablecer la posición y el tamaño.
- **RF-76.** **Macros:** guardar una secuencia de operaciones como herramienta reutilizable en el dispositivo.
- **RF-77.** **Imagen de fondo:** importar una imagen (por ejemplo un enunciado fotografiado) para trazar sobre ella, con escala calibrable midiendo una distancia conocida.

### 4.2 Normalización, vistas, perspectiva y axonometría

Al estar todo incluido, estos bloques son requisitos de primera versión:

- **RF-16.** Vistas normalizadas: generación de alzado, planta y perfil de piezas sencillas (sistema europeo, primer diedro ISO E; el sistema americano queda fuera de alcance), con disposición y líneas ocultas.
- **RF-17.** Cortes y secciones: corte total, medio corte y sección abatida, con rayado normalizado básico.
- **RF-18.** Acotación normalizada didáctica: flechas, líneas de cota y línea de referencia, sin biblioteca de elementos industriales; los parámetros siguen las normas de la sección 6.8.
- **RF-19.** Perspectiva axonométrica: isométrica, dimétrica, trimétrica, con coeficientes de reducción y trazado de circunferencias (óvalo isométrico).
- **RF-20.** Perspectiva caballera y militar.
- **RF-21.** Perspectiva cónica: elementos (punto de vista, línea de horizonte, puntos de fuga, plano del cuadro) y método de trazado de objetos sencillos.

### 4.3 Editor diédrico (lienzo unificado) y vista 3D auxiliar

- **RF-22.** Crear y editar puntos, rectas, planos, polígonos y sólidos. La edición se hace **en el lienzo 2D unificado**, que es la forma tradicional de trabajar, o arrastrando elementos en la vista 3D auxiliar.
- **RF-23.** **Lienzo diédrico unificado:** un solo lienzo 2D con la **línea de tierra (LT) en el centro**. La proyección vertical de un punto se dibuja en (x, z) y la horizontal en (x, −y), de modo que los cuatro cuadrantes se representan sin cambiar de vista: cuadrante I (alzado arriba, planta abajo), II (ambos arriba), III (alzado abajo, planta arriba) y IV (ambos abajo).
- **RF-24.** **Vista espacial auxiliar** con los cuatro cuadrantes, los planos de proyección y la LT. Se accede desde los controles del ejercicio y la fuente de verdad es el modelo espacial (6.2). El alcance de la implementación SVG figura en RF-105.
- **RF-25.** Trazas de rectas y planos, intersecciones recta-plano y plano-plano, abatimientos, giros, cambios de plano, verdaderas magnitudes y secciones planas.
- **RF-26.** Paralelismo, perpendicularidad, distancias, ángulos, pertenencia y visibilidad con tratamiento de aristas ocultas (RF-92).
- **RF-27.** Sólidos: cubo, prisma, pirámide, cilindro, cono, esfera y poliedros regulares, con posiciones respecto a los planos de proyección.
- **RF-28.** Secciones de sólidos por un plano, **verdadera forma de la sección**, desarrollos y representación axonométrica.
- **RF-29.** Mostrar u ocultar ejes, planos de proyección, líneas de referencia, cotas, sombreado y aristas ocultas (ver 4.12).
- **RF-30.** Disposición del sistema europeo (primer diedro) sobre el lienzo unificado. El **perfil** es una vista opcional que se despliega a la derecha del alzado, en el mismo lienzo. El sistema americano queda fuera de alcance.
- **RF-31.** Selección sincronizada: al elegir una arista, cara o punto en el lienzo 2D o en la vista 3D, se resalta en la otra.
- **RF-32.** **Animación del abatimiento:** el plano horizontal gira alrededor de la LT hasta coincidir con el vertical, en la vista 3D con los cuatro cuadrantes y sincronizada con el lienzo 2D, donde los puntos «caen» a su posición abatida. Es una ayuda pedagógica de gran valor y una animación prioritaria del reproductor (RF-69).
- **RF-33.** Cámara orbital con vistas predefinidas (alzado, planta, perfil, isométrica) y opción de aislar elementos.
- **RF-34.** Degradación sin WebGL: el lienzo 2D unificado sigue funcionando por completo; la vista 3D se sustituye por un aviso.
- **RF-80.** **Edición por determinación:** al colocar una proyección, el sistema indica o infiere la otra (un punto son dos proyecciones alineadas por una línea de referencia perpendicular a la LT). Si el resultado es ambiguo, lo señala.

### 4.4 Reproductor de soluciones paso a paso (núcleo del producto)

La solución se presenta como en Mongge: enunciado, lienzo inicial y animación del procedimiento. El reproductor **no evalúa ni corrige**; sirve para entender cómo se resuelve el ejercicio.

- **RF-35.** Cada ejercicio se presenta con su enunciado, un lienzo inicial y la solución dividida en pasos numerados, con instrucción, construcción, elementos auxiliares y resultado parcial.
- **RF-36.** Controles de reproducción: reproducir, pausar, avanzar y retroceder por paso o por operación, reiniciar, saltar al final, ajustar la velocidad y arrastrar una barra de progreso con marcas por paso. Atajos de teclado para todo.
- **RF-69.** **Dos modos de animación:** *trazos* (el trazo aparece dibujándose, como en Mongge) e *instrumentos* (regla, escuadra, cartabón, compás, transportador y lápiz se mueven y trazan). Se puede cambiar de modo en cualquier momento.
- **RF-70.** **Instrumentos virtuales.** La coreografía se deriva de la operación elemental: paralela por deslizamiento de escuadra y cartabón, perpendicular con la escuadra, arcos con el compás (pincho en el centro, abertura visible y giro), medidas con regla graduada y ángulos con transportador. Cada paso puede sobrescribirla en el JSON.
- **RF-71.** **Lienzo inicial** configurable por ejercicio: ejes cartesianos con cuadrícula, una recta (línea de referencia, o línea de tierra en diédrico) o lienzo en blanco.
- **RF-72.** **Encuadre automático:** la cámara sigue la acción y encuadra la zona de trabajo de cada paso; se puede desactivar y moverse libremente (RF-67).
- **RF-37.** Modo opcional **«Inténtalo tú»:** la solución permanece oculta en el panel de solución mientras el alumno traza en el panel de dibujo con las herramientas del editor (portátil e iPad); puede desvelarla paso a paso y no se corrige.
- **RF-38.** **Pistas progresivas** por paso, de la más sutil a la más explícita; el contador es solo informativo.
- **RF-39.** **Superposición de la solución** sobre el trazo del alumno, con opacidad ajustable.
- **RF-41.** Métodos alternativos de resolución cuando existan (por ejemplo abatimiento frente a cambio de plano), seleccionables.
- **RF-73.** **Error común:** una solución errónea típica, marcada como tal, con la explicación de por qué falla.
- **RF-78.** **Glosario ilustrado** (traza, abatimiento, verdadera magnitud…) enlazado desde los pasos.

  Cada término explica el concepto y propone un ejemplo con un deslizador, medidas en directo y controles de animación. Con movimiento reducido, el ejemplo avanza entre estados sin animación continua.
- **RF-42.** **Recientes y favoritos**, y recuerdo del último paso visto en cada ejercicio; solo en el dispositivo, sin tiempos ni puntuaciones.
- **RF-43.** **Reproductor en móvil:** enunciado, controles de reproducción, zoom y desplazamiento; sin herramientas de dibujo.

### 4.5 Banco de ejercicios

- **RF-44.** El banco público combina ficheros JSON estáticos y series generadas por módulos TypeScript. Las dos fuentes se validan con el esquema de ejercicios. El índice anticipado en compilación se mantiene como objetivo para la búsqueda (RF-48).
- **RF-45.** Cada ejercicio incluye enunciado, datos iniciales, escena base, solución paso a paso, categoría, nivel, etiquetas, autoría y licencia, con textos **traducibles**.
- **RF-46.** Bloques temáticos: construcciones fundamentales, polígonos, tangencias, transformaciones, cónicas, normalización, vistas, perspectiva, diédrico, sólidos y selectividad.
- **RF-47.** Filtros por nivel educativo, tema, subtema, dificultad, tipo (problema o lección), idioma y etiquetas.
- **RF-48.** Búsqueda de texto libre **en el cliente** (índice precalculado, por ejemplo con MiniSearch o FlexSearch) sobre título, enunciado, etiquetas y solución.
- **RF-49.** Ejercicios propios del usuario guardados en IndexedDB: crear, editar, duplicar, eliminar y marcar como favorito.
- **RF-50.** **Colecciones o itinerarios** ordenados, públicas (en el banco) o locales.
- **RF-51.** Importar y exportar ejercicios y colecciones como JSON versionado. **Formato abierto y documentado** (ver 6.4).
- **RF-52.** Duplicar un ejercicio público como plantilla editable, conservando autoría y licencia.

* **RF-74.** **Plantillas y variantes:** plantillas por tipo de problema («tangencia de circunferencia a recta y punto») con variantes numéricas, y generación de variantes de un ejercicio cambiando sus datos libres y conservando la construcción gracias al grafo. Las variantes se generan en el cliente y pueden guardarse en local.

### 4.6 Autoría interna de ejercicios

Por ahora no hay aportes externos: esta herramienta la usa el mantenedor para preparar el banco. Los ejercicios iniciales también pueden escribirse directamente en JSON y validarse con el esquema.

- **RF-53.** **Grabar solución:** el autor construye la solución y el sistema registra cada operación; después agrupa operaciones en pasos y redacta instrucciones, pistas y explicaciones.
- **RF-54.** Marcar qué elementos son **datos** (fijos, del enunciado) y cuáles **resultado**.
- **RF-55.** Previsualizar como alumno antes de exportar.
- **RF-56.** Definir varias soluciones alternativas y soluciones erróneas típicas (RF-73).
- **RF-57.** Editar la traducción de cada texto por idioma, mostrando los idiomas incompletos.
- **RF-58.** Control de versiones local del ejercicio (instantáneas) con restauración.

* **RF-79.** **Verificaciones internas:** cada ejercicio puede declarar comprobaciones geométricas (equidistancia, tangencia, perpendicularidad, longitud, ángulo…) que solo ejecuta la integración continua para asegurar que la solución es correcta. Nunca se muestran al alumno ni sirven para evaluar.

### 4.7 Proyectos, exportación y compartición

- **RF-59.** **Autoguardado** continuo en IndexedDB y recuperación tras cierre inesperado.
- **RF-60.** Exportar a SVG, PNG y PDF **vectorial y a escala real** (1:1 al imprimir en A4/A3). DXF queda como opcional.
- **RF-61.** Exportar e importar proyectos editables (.json, y opcionalmente .zip con recursos).
- **RF-62.** Compartir mediante **enlace** a un ejercicio del banco (por identificador) o a un ejercicio pequeño codificado en el fragmento de la URL; mediante **código QR** generado en el cliente; y mediante **iframe** para incrustar ejercicios del banco.
- **RF-63.** **Copia de seguridad completa**: exportar y restaurar todo el contenido local, con aviso periódico configurable.
- **RF-64.** Modo **presentación** para el aula: pantalla completa, trazos más gruesos y pasos grandes, útil para proyectar en clase, con un atajo para mostrar un solo paso.

* **RF-75.** **Hoja de práctica imprimible:** exportar una colección como PDF con enunciados y espacio de trabajo a escala real.

### 4.8 Ajustes

- **RF-65.** Idioma, tema claro/oscuro, tamaño de interfaz, reducción de animaciones, unidades, atajos de teclado y preferencias del lienzo, todo en localStorage.
- **RF-66.** Tutoriales interactivos, tooltips, guía de herramientas y chuleta de atajos.

### 4.9 Contenidos iniciales

La tabla conserva la propuesta inicial de cobertura por bloque. La edición actual contiene **378 ejercicios en el catálogo principal**, con fuentes JSON y series TypeScript validadas por el mismo esquema, y **36 entradas en el Estudio de piezas**, algunas vinculadas a modelos del catálogo. La política de contenidos mantiene como requisitos la verificación automática (RF-79), el registro del origen de las adaptaciones y la revisión humana previa a la publicación.

| Bloque | Nº | Ejemplos de problema | Niveles |
| --- | --- | --- | --- |
| Construcciones fundamentales | 6 | Mediatriz, bisectriz, perpendicular por un punto, paralela, división de un segmento, ángulos notables | ESO, Bachillerato |
| Polígonos | 5 | Triángulo con tres datos, polígono regular inscrito, polígono regular dado el lado | ESO, Bachillerato |
| Tangencias y enlaces | 6 | Tangente desde un punto exterior, circunferencia tangente a recta y punto, enlace de dos rectas con un arco | Bachillerato |
| Transformaciones | 4 | Giro, simetría, homotecia, escala gráfica | ESO, Bachillerato |
| Cónicas y curvas técnicas | 6 | Elipse, parábola, óvalo, ovoide, espiral, evolvente | Bachillerato, universidad |
| Normalización y vistas | 4 | Vistas de una pieza sencilla, corte total, acotación | ESO, Bachillerato, ciclos |
| Axonometría y perspectiva | 5 | Isométrica de una pieza, caballera, cónica con un punto de fuga | Bachillerato, universidad |
| Sistema diédrico | 12 | Punto, recta, plano, pertenencia, intersecciones, paralelismo, perpendicularidad, distancias, abatimiento, cambio de plano, verdadera magnitud | Bachillerato, universidad |
| Sólidos y secciones | 5 | Sección de un prisma o una pirámide, verdadera forma, desarrollo | Bachillerato, universidad |
| Lecciones animadas | 4 | Proyecciones sobre tres planos, abatimiento, trazas de un plano | Todos |

### 4.10 Interfaz de dos paneles

La pantalla de ejercicio se parece a la de Mongge: dos paneles lado a lado, uno para dibujar y otro que muestra o reproduce la solución.

```
┌──────────────────────────────────────────────────────────────────┐
│ Título · Enunciado ▾ · Idioma · Exportar · Ajustes               │
├───────────────────────────────┬──────────────────────────────────┤
│ PANEL DE DIBUJO               │ PANEL DE SOLUCIÓN                │
│ Barra de herramientas         │ Lienzo de solo lectura           │
│ Lienzo editable               │ (mismo lienzo inicial)           │
│ Ejes, recta o línea de tierra │                                  │
│ Propiedades · Capas           │ [◀] [▶] paso 3/7  1×             │
│                               │ Instrucción · pista · glosario   │
└───────────────────────────────┴──────────────────────────────────┘
```

| Panel | Contenido | Dónde |
| --- | --- | --- |
| Enunciado | Texto, datos y figura; se despliega sobre ambos paneles | Todos |
| Dibujo | Lienzo editable con barra de herramientas | Portátil, iPad |
| Solución | Lienzo de solo lectura, controles del reproductor y pasos | Todos |
| Pasos | Lista numerada con instrucción, pista y explicación; permite saltar a un paso | Todos |
| Propiedades | Estilo, etiqueta, bloqueo y valores del elemento seleccionado | Portátil, iPad |
| Capas y construcción | Capas, visibilidad e historial de operaciones | Portátil, iPad |
| Vista 3D auxiliar | Visor Three.js con los cuatro cuadrantes | Diédrico; portátil, iPad |
| Glosario | Definiciones ilustradas enlazadas desde los pasos | Todos |
| Banco | Navegador de ejercicios y colecciones | Todos |

- **RF-81.** Los dos paneles parten del mismo lienzo inicial del ejercicio (RF-71). Lo que se dibuja en el panel de dibujo no altera la solución.
- **RF-82.** Modos de disposición: *dividido* (divisor arrastrable, 50/50 por defecto), *solo dibujo*, *solo solución* e *intercambio* de lados. La elección se recuerda en el dispositivo.
- **RF-83.** **Vista enlazada:** opción para que el zoom y el desplazamiento de un panel se copien en el otro, de modo que ambos muestren la misma zona.
- **RF-84.** **Seguir mi ritmo:** opción para que el panel de solución se coloque en el paso correspondiente a lo que el alumno ha dibujado, o para avanzar de forma independiente. Por defecto, independiente.
- **RF-85.** Disposición por dispositivo: portátil, dos columnas; iPad horizontal, dos columnas más estrechas; iPad vertical, paneles apilados o en pestañas; móvil, solo el panel de solución a pantalla completa con los pasos bajo el lienzo.
- **RF-86.** Los paneles secundarios (propiedades, capas, vista 3D, glosario) se pueden plegar o abrir como ventana flotante; no hay acoplamiento libre en la primera versión.

### 4.11 Catálogo de herramientas del editor

Las herramientas están en una barra vertical en el panel de dibujo, agrupadas por familia. **Cada herramienta produce una operación del formato JSON (6.3) con el mismo identificador** (RF-89).

| Familia | Herramientas (id) |
| --- | --- |
| Navegación | Seleccionar `select`, Mano `pan`, Zoom `zoom`, Lupa `loupe`, Medir `measure` (consulta, no crea elementos) |
| Elementos básicos | Punto `create-point`, Punto medio `midpoint`, Punto en objeto `point-on`, Intersección `intersect`, Segmento `segment`, Recta `line`, Semirrecta `ray`, Circunferencia `circle`, Arco `arc`, Polígono `polygon`, Rótulo `text` |
| Regla y compás | Compás `compass-arc`, Transportar medida `transfer-length`, Mediatriz `perpendicular-bisector`, Bisectriz `angle-bisector`, Paralela `parallel`, Perpendicular `perpendicular`, Ángulo `construct-angle` y `copy-angle`, Dividir segmento `divide-segment` |
| Polígonos | Polígono regular `regular-polygon` |
| Tangencias y enlaces | `tangent-from-point`, `tangent-circle-line-point`, `tangent-circle-two-lines`, `blend-arc` |
| Curvas y cónicas | `ellipse`, `parabola`, `hyperbola`, `oval`, `ovoid`, `spiral`, `involute`, `cycloid`, `golden-section` |
| Transformaciones | `translate`, `rotate`, `reflect-axial`, `reflect-central`, `homothety`, `affinity`, `similarity` |
| Acotación | `dim-linear`, `dim-angular`, `dim-radius`, `dim-diameter` |
| Diédrico | `d-point`, `d-line`, `d-plane`, `d-trace`, `d-intersect-line-plane`, `d-intersect-planes`, `d-parallel`, `d-perpendicular`, `d-distance`, `d-fold`, `d-rotate`, `d-change-plane`, `d-true-length`, `d-solid`, `d-section`, `d-unfold` |
| Vistas y perspectiva | `orthographic-views`, `section-cut`, `axonometric`, `cabinet`, `conic-perspective` |
| Edición | Mover, Copiar, Borrar, Agrupar, Bloquear, Orden, Estilo, Deshacer y Rehacer (comandos del editor, no operaciones del ejercicio) |
| Utilidades | Macro `macro`, Imagen de fondo, Entrada numérica |

- **RF-87.** Las familias de diédrico y de vistas y perspectiva solo se muestran en ejercicios y proyectos de ese tipo (`space`).
- **RF-88.** **Mecánica común:** imán a puntos, intersecciones, puntos medios, centros, cuadrantes de circunferencia y cuadrícula; vista previa fantasma antes de confirmar; entrada numérica con Tab; Esc cancela e Intro confirma; Mayús restringe ángulos de 15°; Alt desactiva el imán; resaltado de los objetos candidatos; una tecla de atajo por herramienta y una barra contextual que indica el siguiente paso de la herramienta.
- **RF-89.** **Una herramienta, una operación:** lo dibujado se guarda como proyecto en el mismo lenguaje de operaciones que las soluciones, así se puede reproducir, deshacer, superponer y comparar.

### 4.12 Ocultación y visualización

- **RF-90.** **Capas y estados de elemento:** cada elemento tiene visibilidad (ojo), bloqueo, capa y rol (dato, auxiliar, solución, resultado). El panel de capas agrupa por rol y por capa.
- **RF-91.** **Modos de visualización de la construcción:** *construcción completa*, *solo resultado* (oculta los auxiliares) y *solo el paso actual* (atenúa los anteriores). En el panel de solución se pueden fijar por paso.
- **RF-92.** **Aristas ocultas:** en vistas diédricas y normalizadas, la visibilidad se calcula por oclusión del sólido en la dirección de proyección de cada vista. Las aristas ocultas se dibujan con trazo fino discontinuo y se pueden ocultar globalmente (RF-29). El cálculo se rehace al mover o cortar el sólido.
- **RF-93.** **Visibilidad de rectas, planos y trazas:** una recta se dibuja continua donde es visible y discontinua donde la oculta un sólido o el plano que atraviesa. Las trazas siguen el criterio de visibilidad del glosario, y los elementos fuera del primer cuadrante pueden atenuarse (opción).
- **RF-94.** **Vista 3D auxiliar:** planos de proyección semitransparentes, cuadrantes I a IV rotulados, ejes y LT, sombreado opcional, aristas ocultas discontinuas, selección sincronizada con el lienzo 2D, cámaras predefinidas y animación del abatimiento.
- **RF-95.** **Temas y modo de impresión:** claro, oscuro, alto contraste e *impresión* (negro sobre blanco, grosores normalizados, sin cuadrícula ni ayudas).
- **RF-96.** **Etiquetas automáticas:** rotulado de puntos (A, A′, A″, (A)) con colocación que evita solapes y que se puede mover a mano; el tamaño escala con el zoom.

### 4.13 Navegación, banco y espacio de trabajo

- **RF-97. Portada y navegación.** La portada presenta el producto y una demostración de construcción reproducible. El menú da acceso al catálogo, al Estudio, al Editor, a Piezas y a Ayuda. El buscador global tiene un botón propio y el atajo Ctrl+K. El catálogo y el buscador indican el número de resultados al buscar o filtrar.
- **RF-98. Preferencias y paneles.** El tema admite claro, oscuro y sistema. La configuración se abre junto al selector de tema. El panel de capas, propiedades e historial se abre a la derecha, se puede redimensionar y se pliega mediante un control vertical. Su estado inicial se puede configurar y el valor predeterminado es plegado.
- **RF-99. Controles de los lienzos.** Las vistas dividida, solo dibujo, solo solución e intercambio de lados se eligen con botones. Cada lienzo dispone de centrado y pantalla completa. El centrado ajusta el centro de la construcción y conserva el zoom. Ajustar dibujo y Ajustar elemento se sitúan junto al centrado en la barra de zoom del dibujo. Editor y Estudio comparten la caja de herramientas, organizada en dos columnas, movible y accesible en pantalla completa. En la franja del lienzo se sitúan las opciones de cuadrícula y ejes junto a las de navegación y medición.
- **RF-100. Edición y acotación de segmentos.** Borrar, mover, rotular, trazar una paralela o perpendicular, cerrar una curva, rellenarla y construir una cónica tienen herramientas propias. Las puntas de flecha se guardan como propiedades del inicio y del final del segmento, con estilo seleccionable. Después de los estilos rápidos, la barra muestra en orden Color, Grosor, Tipo y Opacidad. Las ayudas muestran longitud y ángulo en los trazos compatibles.

  **Isocírculo.** La herramienta proyecta una circunferencia existente sobre XY, XZ o YZ. Conserva el centro y crea una elipse editable. Para un radio R, el semieje mayor mide R√(3/2) con ejes isométricos a escala unitaria y R con la reducción ortogonal. El semieje menor mide el mayor dividido por √3.

  **Curva cerrada.** Las curvas nuevas usan una NURBS cúbica cerrada con nudos derivados de la longitud de cuerda. Los vértices y sus tangentes se editan mediante tiradores, y el peso de cada vértice se cambia en Propiedades. Las curvas anteriores siguen siendo editables y se pueden convertir a NURBS desde su selección.

  **Polilínea.** Admite líneas, arcos tangentes y arcos definidos por tres puntos. Mayús aplica bloqueo ortogonal, polar o relativo al tramo anterior. Se pueden indicar la distancia entre vértices y el ángulo relativo, retroceder un vértice y terminar con el trazado abierto o cerrado. La selección permite arrastrar vértices o la flecha de un arco, dividir tramos, eliminar vértices, asignar grosores inicial y final, empalmar o achaflanar esquinas y crear una copia desfasada. En un trazado cerrado, un desfase positivo amplía el contorno. Unir agrupa una cadena conectada y Explotar crea arcos y segmentos independientes.

  Los modificadores se muestran en línea bajo el lienzo. La selección permite acceder a los parámetros del elemento, moverlo y borrarlo. Los segmentos separan el estilo de las puntas del etiquetado. Al crear elementos con etiquetas automáticas, el control Aa aparece bajo el lienzo, después del estilo de trazo y antes de las puntas y los parámetros geométricos. Al editar, aparece en las propiedades de la selección. Ofrece ninguno, mayúsculas, minúsculas o números, con mayúsculas por defecto. Al editar una circunferencia o un arco se pueden cambiar individualmente las etiquetas de sus puntos editables. Las rectas y segmentos dependientes admiten cambiar la recta y el punto de referencia. Las cónicas, los óvalos, las circunferencias, los arcos y las curvas cerradas editables ofrecen tiradores sobre el dibujo. Los parámetros se guardan en la operación y un arrastre se registra como un único cambio. En geometría plana, X e Y sirven para desplazar y Z para girar en el plano. El visor diédrico admite transformaciones sobre los tres ejes cuando las referencias son editables.
- **RF-101. Trabajo con precisión.** La retícula isométrica del editor admite ajustar el paso y alinear las direcciones de segmentos, rectas y semirrectas. Alt permite pasar temporalmente a trazado libre. En las curvas compatibles, Ctrl activa el ajuste fino y Mayús restringe la dirección.
- **RF-102. Gestión local de ejercicios.** El Editor permite iniciar un ejercicio, guardar uno nuevo o actualizar el seleccionado y eliminar un ejercicio local mediante confirmación. Exportar, importar y duplicar operan sobre el JSON del ejercicio. Al duplicar se conserva la autoría y la licencia de origen.

### 4.14 Visores, perspectiva y Estudio de piezas

- **RF-103. Referencia isométrica del catálogo.** Cada ejercicio isométrico con modelo asociado muestra una vista al pie del editor. La referencia admite rotación con el puntero, paneo, zoom, ajuste del encuadre y restablecimiento de la orientación. Los ejercicios avanzados enlazados se pueden abrir también en Piezas.
- **RF-104. Reconstrucción y secciones en Piezas.** Un modelo de bloques comparte el estado de alzado, planta, perfil e isométrica. Las vistas ortogonales muestran un deslizador para la capa del eje correspondiente e identifican aristas visibles y ocultas. La pieza se construye y edita por celdas, con deshacer y rehacer. Para seccionar se eligen el eje, la posición y el lado conservado. Las caras cortadas se rayan. La referencia, el dibujo propio y la solución se seleccionan por separado. El botón «Comprobar» compara los bloques y, cuando procede, los parámetros del plano de corte con el ejercicio.
- **RF-105. Visor diédrico implementado.** La cámara orbital SVG muestra los planos de proyección, la línea de tierra, los cuadrantes, puntos, rectas, polígonos y sólidos paramétricos. El arrastre espacial de un punto editable modifica sus proyecciones y las construcciones que dependen de él. El visor permite seleccionar caras y aristas, mostrar las ocultas con línea discontinua y seguir el abatimiento sobre la línea de tierra en paralelo con el lienzo. Los sólidos por bloques pertenecen al Estudio de piezas y tienen su propio modelo.

### 4.15 Láminas técnicas

- **RF-106. Cobertura.** La lámina se ofrece junto al enunciado de cada ejercicio del catálogo, incluidos los ejercicios locales, y en cada ejercicio de Piezas. Las fichas específicas de geometría aplicada, ajedrez y símbolos se seleccionan por identificador. Los demás ejercicios usan una ficha generada a partir de su enunciado y de su geometría.
- **RF-107. Versiones de la ficha generada.** La ficha de práctica usa el enunciado, los datos iniciales y las vistas de referencia cuando existen. La ficha de solución usa el estado final de la solución correcta, independiente del paso en el que esté el reproductor. En Piezas, la práctica ofrece alzado, planta y perfil. La solución incorpora la isométrica y el corte rayado cuando se ha definido.
- **RF-108. Formato y escala.** La ficha generada se descarga como SVG vectorial DIN A4 con cajetín y referencia de impresión de 50 mm. Los diagramas se ajustan al espacio disponible y así se indica en el cajetín. Los enunciados largos se paginan y cada página se descarga por separado. Las fichas específicas indican su propia escala, como las A3 a 2:1 de las piezas de ajedrez. La exportación vectorial de proyectos a escala real y el PDF de colecciones mantienen los requisitos RF-60 y RF-75.
- **RF-109. Series de fichas y ejercicios.** Geometría aplicada agrupa cinco perfiles planos, cinco ejercicios de taller y mecánica, cinco de transmisión, cinco de motor y cinco de arquitectura. Cada ejercicio incluye construcción guiada y ficha A4 de práctica y solución acotada. Las figuras industriales son modelos didácticos. El banco incluye también seis piezas de ajedrez con ficha técnica, once símbolos con lámina, ejercicios de perspectiva caballera y normalización, y adaptaciones de Selectividad con enunciados autocontenidos.

### 4.16 Ayuda y Taller de dibujo técnico

- **RF-110. Lecciones.** Ayuda organiza 32 lecciones de instrumental y normalización básica, geometría plana, sistemas de representación e interpretación de piezas. Cada lección admite reproducción, pausa, avance y retroceso por pasos y ajuste de velocidad. Las demostraciones pueden tener un dibujo propio o reutilizar una solución del banco. En este último caso la lección enlaza al ejercicio para practicar. El lienzo se mantiene dentro del ancho del panel de la lección en los distintos tamaños de pantalla.
- **RF-111. Mesa de dibujo.** El Taller ofrece una hoja DIN A4 apaisada con cajetín, cuadrícula milimetrada opcional, zoom y paneo. El instrumental vectorial emplea colores translúcidos, graduaciones y sombras. Se desplaza por arrastre, se gira con tiradores o rueda y muestra lecturas de ángulo, radio y limpieza. El ajuste magnético se activa o desactiva.
- **RF-112. Instrumentos.** El modo «Ancla y Patín» fija el cartabón y desliza la escuadra sobre el apoyo con detección geométrica del contacto. El patín puede girar 90° conservando el vértice de contacto. El compás permite ajustar el radio, colocar la aguja, ensayar un giro fantasma y aplicar después el trazo. La regla y el escalímetro permiten marcar muescas de medición. El escalímetro tiene escalas 1:100, 1:200, 1:50 y 1:20. Trazar una línea larga con la regla produce un aviso didáctico y una mancha. El transportador muestra una doble escala, una cruz de alineación y el tipo de ángulo indicado.
- **RF-113. Trazado y limpieza.** El estilo 2H emplea gris y 0,2 mm y HB emplea negro y 0,5 mm. La goma genera virutas. La plantilla metálica restringe el borrado a sus ranuras y el cepillo retira las virutas y las manchas simuladas. El puente de papel se puede colocar y mover para proteger una parte de la lámina del roce.
- **RF-114. Retos guiados.** El panel lateral plegable permite alternar práctica libre y cinco retos. Los criterios se actualizan a partir de los trazos, las posiciones y los instrumentos usados. Las tolerancias son ±1 mm y ±1° en la lámina. Una lectura a escala se valida con el equivalente en la longitud real.

| Reto | Criterio |
| --- | --- |
| Escuadra y cartabón | Cinco rectas distintas a 60° y cinco perpendiculares, trazadas con el patín acoplado |
| Composición angular | Rayos de 75° y 105° desde los vértices dados, con las combinaciones de escuadra y cartabón y sin usar el transportador |
| Acuerdo con compás | Auxiliares 2H y arco HB con centro, radio y contactos tangentes a la recta y a la circunferencia |
| Lectura de medidas | Longitud a escala 1:50 y ángulo correctos con el escalímetro y el goniómetro alineados |
| Higiene del plano | Eliminar las auxiliares mediante la plantilla, conservar las aristas HB y retirar manchas y virutas |

- **RF-115. Alcance de las comprobaciones.** Los retos del Taller y la comparación de piezas calculan su resultado localmente. El banco principal y su reproductor conservan el modo de estudio y la comparación visual. Las comprobaciones geométricas de autoría para integración continua se rigen por RF-79.

## 5. Requisitos no funcionales

### Rendimiento

- **RNF-01.** Latencia visual del lienzo inferior a 100 ms en un equipo escolar modesto. Referencia: portátil escolar con 4 GB de RAM y dos núcleos, e iPad con iPadOS 16.4 o superior; la animación del reproductor mantiene al menos 30 fotogramas por segundo.
- **RNF-02.** 500 elementos sin degradación perceptible; objetivo de resistencia: 2 000.
- **RNF-03.** Code splitting: el visor 3D, la autoría y el importador se cargan bajo demanda.
- **RNF-04.** Cálculos pesados (secciones, desarrollos, curvas) en web workers.
- **RNF-05.** Presupuesto de carga: menos de 300 KB comprimidos para la pantalla inicial.

### Usabilidad y accesibilidad

- **RNF-06.** Portátil e iPad: editor y reproductor completos. En la pantalla de ejercicio para móvil, el reproductor sustituye al espacio de dibujo. Ayuda y Taller se adaptan por separado (RF-110 a RF-114).
- **RNF-07.** WCAG 2.2 AA: contraste, teclado, ARIA, objetivos táctiles de al menos 24×24 px y **alternativas a arrastrar** (criterio 2.5.7).
- **RNF-08.** Alternativa textual del dibujo: la lista de operaciones sirve como descripción y es navegable con lector de pantalla.
- **RNF-09.** Colores no como único canal de información; paletas aptas para daltonismo.
- **RNF-10.** Respetar `prefers-reduced-motion` y `prefers-color-scheme`.

### Internacionalización

- **RNF-11.** Español inicial; i18n con `vue-i18n`, sin textos fijos en el código.
- **RNF-12.** Preparado para inglés, catalán, gallego y euskera: formatos de número y separador decimal por idioma, longitud de textos flexible y terminología técnica en un glosario por idioma.
- **RNF-13.** Contenido de ejercicios con textos por idioma y idioma de respaldo.

### Compatibilidad

- **RNF-14.** Últimas dos versiones de Chrome, Edge y Firefox en portátiles; Safari en iPadOS 16.4 o superior (a ajustar según los iPad reales del alumnado).
- **RNF-15.** Sin instalación; instalable como PWA.
- **RNF-16.** Funcionamiento completo sin conexión tras la primera carga.

### Datos y privacidad

- **RNF-17.** Ningún dato personal sale del dispositivo. Sin cuentas, sin cookies de seguimiento.
- **RNF-18.** **Sin recursos de terceros** en tiempo de ejecución: tipografías y librerías alojadas en el propio sitio (evita transferencias a terceros en entorno escolar y asegura el modo sin conexión).
- **RNF-19.** Sin telemetría ni analítica de ningún tipo, y ningún error se envía fuera del dispositivo; los errores se muestran al usuario con un botón para copiar el informe.
- **RNF-20.** Política de privacidad breve y clara que explique qué se guarda localmente.

### Fiabilidad de los datos locales

- **RNF-21.** Pedir almacenamiento persistente (`navigator.storage.persist()`) y mostrar el uso y la cuota.
- **RNF-22.** Avisar de que **los datos pueden perderse** al borrar datos del navegador, o por la política de Safari que elimina datos de sitios no usados durante unos días; ofrecer exportación visible y recordatorios. En iPad conviene instalar la app en la pantalla de inicio (PWA), que evita esa limpieza.
- **RNF-23.** Migraciones de esquema automáticas al abrir datos de versiones anteriores, con copia previa.

### Mantenibilidad y calidad

- **RNF-24.** TypeScript estricto, ESLint, Prettier y tipos compartidos entre dominio y formato JSON.
- **RNF-25.** Pruebas unitarias del dominio geométrico, de integración y E2E (ver sección 8).
- **RNF-26.** Arquitectura modular por capas (sección 6).
- **RNF-27.** Esquema de ejercicios versionado con migraciones y validación (Zod).
- **RNF-28.** Registro de decisiones de arquitectura (ADR) y documentación del formato abierto.

### Despliegue

- **RNF-29.** GitHub Actions: lint, tipos, pruebas y despliegue a GitHub Pages en cada cambio a `main`.
- **RNF-30.** Rutas compatibles con hosting estático (router en modo hash o `404.html` de respaldo) y `base` configurable.
- **RNF-31.** Versionado semántico, registro de cambios y aviso en la app cuando hay una actualización disponible.

### Licencias, contenido y extensibilidad

- **RNF-32.** Código bajo licencia MIT; todas las dependencias con licencias compatibles (MIT, Apache-2.0, BSD o equivalentes), comprobadas en CI.
- **RNF-33.** Tipografías e iconos con licencia libre y alojados en el propio sitio; la fuente de rotulación tipo ISO 3098 debe elegirse con licencia compatible (a verificar).
- **RNF-34.** Cada ejercicio declara su licencia en `meta.license`; por defecto CC BY-SA 4.0.
- **RNF-35.** Se aplican los parámetros de las normas (grosores, formatos, escalas) sin reproducir su texto, que tiene derechos de autor.
- **RNF-36.** API interna de extensión (plugins), a medio plazo, para añadir tipos de ejercicio o instrumentos sin tocar el núcleo.

## 6. Arquitectura

### 6.1 Capas

1. **Dominio geométrico** (TypeScript puro, sin Vue ni DOM): entidades, operaciones, grafo de dependencias, solucionadores numéricos, sistema diédrico, proyecciones. Es la parte más importante y la más probada.
2. **Aplicación**: comandos (deshacer/rehacer), herramientas, estado de selección, reproducción de pasos, importadores y exportadores.
3. **Persistencia**: adaptador de IndexedDB (con Dexie), de localStorage y de ficheros. Detrás de una interfaz para poder cambiarla.
4. **Presentación**: componentes Vue, render SVG, visor Three.js, paneles.
5. **Workers**: cálculo intensivo con Comlink.

### 6.2 Motor geométrico

- **Grafo de construcción (DAG).** Cada entidad es un nodo con padres y una función de cálculo. Al mover un punto libre se recalculan sus descendientes en orden topológico.
- **Operaciones deterministas.** Una operación con los mismos padres produce siempre el mismo resultado; así la animación y la reproducción son exactas.
- **Intersecciones con múltiples soluciones** (recta-circunferencia, circunferencia-circunferencia): cada nodo guarda un **índice de rama** o criterio estable para que, al arrastrar, no «salte» a la otra solución.
- **Robustez numérica:** doble precisión con tolerancia explícita y centralizada; casos degenerados (rectas paralelas, circunferencias tangentes) se manejan como estado «sin solución» visible, nunca como fallo.
- **Restricciones:** primera versión por construcción directa; solucionador iterativo de restricciones solo para el subconjunto necesario.
- **Diédrico:** el modelo es 3D (x, y, z respecto a línea de tierra y planos de proyección). Las proyecciones se derivan, y el **abatimiento** es una transformación explícita del plano horizontal. Las ediciones en 2D se traducen a 3D mediante reglas de determinación (punto, recta por dos puntos, plano por trazas).
- **Visibilidad de aristas** mediante prueba de oclusión sobre el sólido en cada vista.

### 6.3 Formato JSON del ejercicio (v1)

```ts
type I18nText = Record<string, string>;   // { es: '...', en: '...' }; admite {e:id}
type LevelId = 'eso' | 'bachillerato' | 'ciclos' | 'universidad' | 'otros';
type Role = 'data' | 'aux' | 'solution' | 'result';

// ---------- Ejercicio (un fichero .json) ----------
interface Exercise {
  $schema?: string;                        // URL del JSON Schema
  schemaVersion: 1;
  id: string;                              // slug único
  kind: 'problem' | 'lesson';
  meta: Meta;
  statement: Statement;
  canvas: CanvasSetup;
  scene: Scene;                            // estado inicial: los datos del enunciado
  solutions: Solution[];                   // la primera es la oficial
  checks?: GeometricCheck[];               // solo CI; nunca se muestran al alumno
  assets?: Record<string, Asset>;
  extensions?: Record<string, unknown>;    // reservado a plugins
}

interface Meta {
  title: I18nText;
  category: CategoryId;
  subcategory?: string;
  levels: LevelId[];                       // campo de nivel; admite varios
  curriculum?: string;                     // referencia libre, p. ej. 'Dibujo Técnico II'
  difficulty: 'basico' | 'intermedio' | 'avanzado';
  tags: string[];
  authors: string[];
  license: string;                         // 'CC-BY-SA-4.0'
  origin?: { name: string; url?: string };
  reviewed?: { by: string; date: string };
  estimatedMinutes?: number;
  prerequisites?: string[];                // ids de ejercicios o lecciones
  glossary?: string[];                     // términos enlazados
  createdAt: string;
  updatedAt: string;
}

interface Statement {
  text: I18nText;                          // con marcadores {e:id}
  data?: { label: I18nText; value: number | string; unit?: 'mm' | 'deg'; entity?: string }[];
  figure?: 'scene' | { asset: string };
  notes?: I18nText;
}

interface CanvasSetup {
  base: 'blank' | 'cartesian' | 'line' | 'ground-line';
  sheet?: { format: 'A4' | 'A3'; orientation: 'landscape' | 'portrait'; scale: string; frame?: boolean; titleBlock?: boolean };
  grid?: { step: number; snap: boolean; style: 'lines' | 'dots' | 'isometric' };
  axes?: { show: boolean; labels?: boolean };
  view?: { center: [number, number]; zoom: number };
  dihedral?: { profile: boolean; show3d: boolean };
}

// ---------- Escena y entidades ----------
interface Scene { entities: Record<string, Entity>; }   // la clave es el id

interface EntityBase {
  label?: string;                          // 'A', 'r', 'α'; independiente del id
  role: Role;
  style?: StyleRef;
  visible?: boolean;
  locked?: boolean;
  layer?: string;
}

type Entity =
  | (EntityBase & { type: 'point'; at: [number, number] })
  | (EntityBase & { type: 'segment' | 'line' | 'ray'; from: string; to: string })
  | (EntityBase & { type: 'circle'; center: string; radius: number | { through: string } })
  | (EntityBase & { type: 'arc'; center: string; from: string; to: string; ccw: boolean })
  | (EntityBase & { type: 'polygon'; vertices: string[] })
  | (EntityBase & { type: 'text'; at: [number, number]; text: I18nText })
  | (EntityBase & { type: 'image'; asset: string; at: [number, number]; scale: number })
  | (EntityBase & { type: 'd-point'; coords: [number, number, number] })        // (x, alejamiento, cota)
  | (EntityBase & { type: 'd-line'; through: [string, string] })
  | (EntityBase & { type: 'd-plane'; by: { traces: { x: number; angleH: number; angleV: number } }
                                      | { points: [string, string, string] }
                                      | { line: string; point: string } })
  | (EntityBase & { type: 'd-solid'; kind: SolidKind; base: string[]; height?: number; params?: Record<string, number> });

interface StyleRef {                        // tokens, no valores absolutos
  tone?: Role | 'neutral';
  weight?: 'thin' | 'thick';               // 0,25 mm y 0,5 mm por defecto
  dash?: 'solid' | 'dashed' | 'dash-dot';
  opacity?: number;
  fill?: boolean;
}

// ---------- Soluciones, pasos y operaciones ----------
interface Solution {
  id: string;
  kind: 'correct' | 'common-error';
  name: I18nText;
  summary?: I18nText;
  steps: SolutionStep[];
}

interface SolutionStep {
  id: string;
  order: number;
  title?: I18nText;
  instruction: I18nText;
  explanation?: I18nText;
  hints: I18nText[];                       // progresivas
  errorNote?: I18nText;                    // en 'common-error': por qué falla
  operations: Operation[];
  highlight: string[];                     // ids resaltados
  focus?: string[];                        // lo demás se atenúa
  glossary?: string[];
  camera?: { fit: string[] } | { center: [number, number]; zoom: number };
  animation?: { durationMs?: number; mode?: 'strokes' | 'instruments'; instruments?: InstrumentCue[] };
}

interface Operation {
  id: string;
  type: OperationType;                     // catálogo de 6.3 y herramientas de 4.11
  inputs: string[];                        // entidades de la escena o de operaciones previas
  params?: Record<string, number | string | boolean | [number, number] | string[]>;
  branch?: number;                         // solución elegida en intersecciones múltiples
  outputs: { id: string; type: EntityType; label?: string; role: Exclude<Role, 'data'> }[];
  style?: StyleRef;
  expand?: Operation[];                    // desglose en operaciones elementales
}

interface InstrumentCue {
  instrument: 'ruler' | 'set-square' | 'bevel-square' | 'compass' | 'protractor' | 'pencil';
  action: string;                          // 'align-to', 'slide', 'swing-arc'…
  params: Record<string, unknown>;
}

interface GeometricCheck {                   // solo CI
  type: 'equidistant' | 'tangent' | 'perpendicular' | 'parallel' | 'on-entity' | 'length' | 'angle';
  entities: string[];
  value?: number;
  tolerance?: number;
}

interface Asset { type: 'image'; src: string; width: number; height: number; mmPerPixel?: number }

// ---------- Otros ficheros ----------
interface Collection {
  schemaVersion: 1;
  id: string;
  title: I18nText;
  description?: I18nText;
  levels: LevelId[];
  items: { exercise: string; intro?: I18nText }[];
}

interface Project {                          // lo que guarda el panel de dibujo
  schemaVersion: 1;
  id: string;
  title: string;
  exerciseId?: string;                     // ejercicio sobre el que se dibujó
  canvas: CanvasSetup;
  scene: Scene;
  operations: Operation[];                 // mismo lenguaje que las soluciones
  updatedAt: string;
}
```

Reglas de diseño del formato:

- **Fichero:** UTF-8, extensión `.json`, campo `$schema` opcional y `schemaVersion` entero. El mismo esquema sirve para el banco, las colecciones y los ejercicios del usuario.
- **Unidades y ejes:** milímetros sobre la hoja y grados, con sentido antihorario positivo. En el lienzo 2D, x hacia la derecha e y hacia arriba; el origen es el centro del lienzo inicial (en `ground-line`, y = 0 es la línea de tierra).
- **Identificadores:** cadenas en minúsculas, dígitos y guiones, únicas en el ejercicio. Las entidades derivadas llevan el id declarado en `outputs`. La etiqueta visible (A, r, α) es independiente del id.
- **Textos:** `I18nText` por idioma; el marcador `{e:id}` inserta la etiqueta de la entidad y la resalta al pasar el cursor.
- **Grafo:** las entidades de `scene` son los datos; todo lo demás lo producen las operaciones, en orden topológico. Un paso solo referencia entidades de la escena o de pasos anteriores.
- **Determinismo:** mismas entradas, mismas salidas. Las intersecciones con dos soluciones llevan `branch`.
- **Lo derivado no se guarda:** coordenadas calculadas, proyecciones diédricas, perfil y aristas ocultas se recalculan al abrir.
- **Estilo por tokens** (`tone`, `weight`, `dash`) y no por colores absolutos, para respetar los temas y las normas (6.8).
- **Compatibilidad:** los campos desconocidos se conservan al guardar; `extensions` queda reservado a plugins; `checks` solo lo lee la integración continua.

Ejercicio completo mínimo (mediatriz de un segmento):

```json
{
  "schemaVersion": 1,
  "id": "construcciones-mediatriz-01",
  "kind": "problem",
  "meta": {
    "title": { "es": "Mediatriz de un segmento" },
    "category": "construcciones-fundamentales",
    "levels": ["eso", "bachillerato"],
    "difficulty": "basico",
    "tags": ["mediatriz", "compás"],
    "authors": ["GeoDietrix Studio"],
    "license": "CC-BY-SA-4.0",
    "createdAt": "2026-12-02",
    "updatedAt": "2026-12-02"
  },
  "statement": {
    "text": { "es": "Traza la mediatriz del segmento {e:seg-ab}." },
    "figure": "scene"
  },
  "canvas": {
    "base": "cartesian",
    "sheet": { "format": "A4", "orientation": "landscape", "scale": "1:1" }
  },
  "scene": {
    "entities": {
      "a": { "type": "point", "label": "A", "role": "data", "at": [-40, 0] },
      "b": { "type": "point", "label": "B", "role": "data", "at": [40, 0] },
      "seg-ab": { "type": "segment", "role": "data", "from": "a", "to": "b" }
    }
  },
  "solutions": [
    {
      "id": "oficial",
      "kind": "correct",
      "name": { "es": "Con regla y compás" },
      "steps": [
        {
          "id": "p1",
          "order": 1,
          "instruction": { "es": "Con centro en {e:a} y radio AB, traza un arco por encima y otro por debajo del segmento." },
          "hints": [{ "es": "El radio debe ser mayor que la mitad de AB." }],
          "operations": [
            { "id": "op1", "type": "compass-arc", "inputs": ["a"],
              "params": { "opening": ["a", "b"], "from": 40, "to": 80 },
              "outputs": [{ "id": "arc-a-up", "type": "arc", "role": "aux" }] },
            { "id": "op2", "type": "compass-arc", "inputs": ["a"],
              "params": { "opening": ["a", "b"], "from": -80, "to": -40 },
              "outputs": [{ "id": "arc-a-down", "type": "arc", "role": "aux" }] }
          ],
          "highlight": ["arc-a-up", "arc-a-down"],
          "camera": { "fit": ["seg-ab"] },
          "animation": { "mode": "instruments" }
        },
        {
          "id": "p2",
          "order": 2,
          "instruction": { "es": "Repite con centro en {e:b} y la misma abertura." },
          "hints": [{ "es": "No cambies la abertura del compás." }],
          "operations": [
            { "id": "op3", "type": "compass-arc", "inputs": ["b"],
              "params": { "opening": ["a", "b"], "from": 100, "to": 140 },
              "outputs": [{ "id": "arc-b-up", "type": "arc", "role": "aux" }] },
            { "id": "op4", "type": "compass-arc", "inputs": ["b"],
              "params": { "opening": ["a", "b"], "from": -140, "to": -100 },
              "outputs": [{ "id": "arc-b-down", "type": "arc", "role": "aux" }] }
          ],
          "highlight": ["arc-b-up", "arc-b-down"]
        },
        {
          "id": "p3",
          "order": 3,
          "instruction": { "es": "Une los dos puntos de corte de los arcos: es la mediatriz." },
          "explanation": { "es": "Cada punto de corte equidista de A y de B." },
          "hints": [{ "es": "Busca dónde se cruzan los arcos." }],
          "operations": [
            { "id": "op5", "type": "intersect", "inputs": ["arc-a-up", "arc-b-up"], "branch": 0,
              "outputs": [{ "id": "p", "type": "point", "label": "P", "role": "aux" }] },
            { "id": "op6", "type": "intersect", "inputs": ["arc-a-down", "arc-b-down"], "branch": 0,
              "outputs": [{ "id": "q", "type": "point", "label": "Q", "role": "aux" }] },
            { "id": "op7", "type": "line", "inputs": ["p", "q"],
              "outputs": [{ "id": "m", "type": "line", "label": "m", "role": "result" }] }
          ],
          "highlight": ["m"]
        }
      ]
    }
  ],
  "checks": [
    { "type": "perpendicular", "entities": ["m", "seg-ab"] },
    { "type": "equidistant", "entities": ["p", "a", "b"] }
  ]
}
```

Las operaciones de alto nivel (mediatriz) se descomponen en operaciones elementales (arcos, intersecciones, recta) para poder animarlas como lo haría un alumno con regla y compás. Se propone que cada operación declare ambas formas: *compacta* y *desglosada*.

Otros almacenes locales: `progress` (historial de práctica), `userExercises`, `userCollections`, `projects` (borradores y autoguardado), `settings` (localStorage).

**Diédrico en el formato.** Un punto del espacio se guarda como `d-point` con `coords: [x, y, z]` en mm, es decir (x, alejamiento, cota). El lienzo unificado lo proyecta con la misma regla en los cuatro cuadrantes: vertical en (x, z) y horizontal en (x, −y). El perfil y las aristas ocultas se calculan, no se guardan.

| Cuadrante | Alejamiento y | Cota z | Alzado respecto a la LT | Planta respecto a la LT |
| --- | --- | --- | --- | --- |
| I | + | + | Arriba | Abajo |
| II | − | + | Arriba | Arriba |
| III | − | − | Abajo | Arriba |
| IV | + | − | Abajo | Abajo |

Ejemplo: `"A": { "type": "d-point", "label": "A", "role": "data", "coords": [30, 25, -15] }` está en el cuadrante IV; su alzado cae en (30, −15) y su planta en (30, −25), ambos bajo la LT.

**Catálogo de operaciones (`type`).** Cada tipo coincide con el id de una herramienta (4.11) y declara su receta de instrumentos (6.6).

| Familia | Operaciones | Entradas → salidas | Parámetros |
| --- | --- | --- | --- |
| Creación | `create-point`, `midpoint`, `point-on` | datos → punto | `at`, `t` |
| Elementos | `segment`, `line`, `ray`, `circle`, `arc`, `polygon` | puntos → elemento | `radius`, `ccw` |
| Regla y compás | `compass-arc` | centro → arco | `opening` (puntos o mm), `from`, `to` |
|  | `transfer-length` | origen, recta, medida → punto |  |
|  | `intersect` | objeto, objeto → punto | `branch` |
|  | `perpendicular-bisector`, `angle-bisector` | segmento o ángulo → recta |  |
|  | `parallel`, `perpendicular` | recta, punto → recta |  |
|  | `construct-angle`, `copy-angle`, `divide-segment` | recta o segmento → recta o puntos | `degrees`, `n` |
| Tangencias | `tangent-from-point`, `tangent-circle-line-point`, `tangent-circle-two-lines`, `blend-arc` | rectas, circunferencias, puntos → recta, circunferencia o arco | `radius`, `branch` |
| Curvas | `ellipse`, `parabola`, `hyperbola`, `oval`, `ovoid`, `spiral`, `involute`, `cycloid`, `golden-section` | focos, ejes o datos → curva | `method` |
| Transformaciones | `translate`, `rotate`, `reflect-axial`, `reflect-central`, `homothety`, `affinity`, `similarity` | figura y dato → figura | `vector`, `degrees`, `k` |
| Acotación | `dim-linear`, `dim-angular`, `dim-radius`, `dim-diameter` | referencias → cota | `offset` |
| Diédrico | `d-point`, `d-line`, `d-plane`, `d-trace` | coordenadas, puntos o trazas → elemento | `by` |
|  | `d-intersect-line-plane`, `d-intersect-planes`, `d-parallel`, `d-perpendicular`, `d-distance` | elementos → elemento o medida |  |
|  | `d-fold`, `d-rotate`, `d-change-plane`, `d-true-length` | elemento y eje o plano → elemento | `degrees`, `axis` |
|  | `d-solid`, `d-section`, `d-unfold` | base y altura, sólido y plano → sólido, polígono o desarrollo | `kind` |
| Vistas | `orthographic-views`, `section-cut`, `axonometric`, `cabinet`, `conic-perspective` | sólido → vistas | `coefficients`, `eye`, `horizon` |
| Compuestas | `macro` | entradas de la macro → salidas | `macro` (id) |

El catálogo se amplía con plugins (RNF-36). Una operación compuesta puede llevar `expand` con su desglose en operaciones elementales; el reproductor anima el desglose en modo instrumentos y la operación compacta en modo trazos.

**Validación y versionado.** El esquema se define con Zod y se publica como JSON Schema. Cada cambio incompatible sube `schemaVersion` y añade una migración con prueba; al abrir un fichero antiguo se migra en memoria y se guarda una copia previa. La integración continua valida todo el banco contra el esquema y comprueba que las entidades referenciadas existen y que los pasos se recalculan sin errores.

### 6.4 Formato propio y compatibilidad

No se importan ejercicios de Mongge: GeoDietrix Studio define un **formato JSON propio**, abierto y documentado, que contiene todo lo necesario para reproducir un ejercicio: enunciado, lienzo inicial, datos, pasos con sus operaciones, pistas, explicaciones, cámara y coreografía de instrumentos. El esquema se publica como JSON Schema (generado desde Zod) junto con ejemplos y una guía de migración entre versiones. Mongge y Diédrico Studio son referencias de uso: no se copia su código ni sus contenidos.

### 6.5 Compartir sin servidor

- **Banco:** `https://…/#/ejercicio/<id>` apunta a un fichero estático.
- **Ejercicio propio:** comprimido y codificado en el fragmento de la URL (límite práctico de unos pocos KB) o fichero `.json` por correo o aula virtual.
- **Colección:** fichero `.json` o enlace al banco.
- **Aula:** el docente comparte un enlace y el alumnado abre el ejercicio en su dispositivo. La entrega de trabajos y el seguimiento por parte del docente quedan fuera de alcance. Las comprobaciones formativas locales se detallan en RF-115.

### 6.6 Motor de reproducción e instrumentos

- **Línea de tiempo.** Cada paso se compila a una secuencia de operaciones elementales con duración. El reproductor es una máquina de estados (parado, reproduciendo, pausado) con posición continua, lo que permite retroceder y arrastrar la barra de progreso.
- **Retroceso exacto.** Retroceder no deshace el dibujo al revés: se recalcula el estado del grafo hasta ese punto, así no se acumulan errores.
- **Coreografía automática.** Cada operación elemental tiene una receta de instrumentos (por ejemplo, «paralela»: alinear la escuadra con la recta, apoyar el cartabón, deslizar y trazar). La receta toma las posiciones de la propia geometría, de modo que el instrumento siempre coincide con el trazo.
- **Modo trazos.** Sin instrumentos, el trazo se anima y los puntos aparecen con un destello; se recomienda en equipos de poca potencia.
- **Rendimiento.** Los instrumentos son grupos SVG movidos con transformaciones; el grafo no se recalcula en cada fotograma.
- **Movimiento reducido.** Con `prefers-reduced-motion` se omiten las animaciones y se muestra el resultado de cada paso, con la instrucción como subtítulo.

### 6.7 Notación y convenciones diédricas

Convención fija en la primera versión, documentada en el glosario (RF-78).

| Elemento | Convención |
| --- | --- |
| Sistema | Diédrico de Monge, primer diedro (europeo, ISO E); cuadrantes I a IV |
| Planos | Horizontal (PH), vertical (PV) y de perfil (PP); línea de tierra LT |
| Puntos | Mayúsculas: A, B, C |
| Proyecciones de un punto | Horizontal A, vertical A′, de perfil A″ |
| Rectas | Minúsculas: r, s, t, con proyecciones r, r′ y r″ |
| Planos (objetos) | Letras griegas: α, β, γ; trazas horizontal α1, vertical α2 y de perfil α3 |
| Trazas de una recta | Horizontal H y vertical V |
| Coordenadas | (x, y, z): x a lo largo de LT, y alejamiento (positivo delante del PV), z cota (positiva sobre el PH) |
| Disposición | Lienzo unificado con la LT en el centro: vertical en (x, z) y horizontal en (x, −y); en el cuadrante I, alzado sobre la LT y planta bajo ella; perfil abatido a la derecha del alzado |
| Elementos abatidos | Entre paréntesis: (A), (B) |
| Líneas de referencia | Finas, perpendiculares a la LT; aristas ocultas con trazos |

### 6.8 Normas de referencia

Criterio didáctico: se aplican los parámetros esenciales y no la totalidad de cada norma. Los valores deben confirmarse con la edición vigente de cada norma durante la implementación.

| Aspecto | Norma de referencia | Aplicación en la app |
| --- | --- | --- |
| Líneas | UNE-EN ISO 128 | Continua, trazos y punto-raya; proporción 1:2 entre fina y gruesa; por defecto 0,25 mm y 0,5 mm |
| Formatos y marco | UNE-EN ISO 5457 | A4 y A3, marco, margen de archivo y cajetín sencillo |
| Escalas | UNE-EN ISO 5455 | Escalas normalizadas de reducción y ampliación (1:2, 1:5, 1:10, 2:1, 5:1…) |
| Rotulación | UNE-EN ISO 3098 | Escritura vertical e inclinada con alturas normalizadas |
| Acotación | UNE-EN ISO 129-1 | Líneas de cota, líneas auxiliares y flechas; sin tolerancias ni acabados |
| Vistas y cortes | UNE-EN ISO 128 y UNE-EN ISO 5456 | Método europeo, cortes y rayado a 45° |
| Axonometría y perspectiva | UNE-EN ISO 5456 | Isométrica, dimétrica, caballera y cónica con sus coeficientes |

### 6.9 Generación de láminas

Las fichas específicas se asocian al identificador del ejercicio. Para generar las demás, el editor toma el enunciado y el estado inicial o final de la construcción. El Estudio de piezas proporciona su propio modelo de bloques y los parámetros de corte. El generador convierte las fuentes en trazos vectoriales, encuadra los dibujos en el papel y compone el SVG descargable.

```mermaid
sequenceDiagram
    actor Alumno as Alumno o docente
    participant Vista as Estudio o Piezas
    participant Modelo as Datos del ejercicio
    participant Lamina as Generador de láminas
    Alumno->>Vista: Abre la lámina del ejercicio
    alt Ficha específica disponible
        Vista-->>Alumno: Presenta la ficha asociada
    else Ficha generada
        Alumno->>Vista: Selecciona práctica o solución
        Vista->>Modelo: Solicita el estado que corresponde
        Modelo-->>Vista: Devuelve datos, trazos o modelo de bloques
        Vista->>Lamina: Construye la hoja
        Lamina-->>Alumno: Presenta el SVG A4 descargable
    end
```

## 7. Stack tecnológico revisado

| Área | Propuesta | Notas |
| --- | --- | --- |
| Framework | Vue 3 + TypeScript estricto + Composition API |  |
| Build | Vite | `base` configurado para GitHub Pages |
| Rutas | Vue Router en modo hash | Evita 404 en recarga en hosting estático |
| Estado | Pinia | Solo estado de interfaz; el dominio vive fuera de Vue |
| Estilos | Tailwind CSS | Variables para temas claro/oscuro y alto contraste |
| 2D | SVG con motor propio | Selección y exportación sencillas; `d3-zoom` opcional solo para zoom/paneo |
| Vistas espaciales | Proyección orbital SVG | Edición paramétrica de sólidos, selección espacial y abatimiento animado en el editor diédrico |
| Álgebra | gl-matrix | Más tipos propios para dominio 2D |
| Geometría auxiliar | polygon-clipping, robust-predicates | Secciones, recortes, casos degenerados |
| Workers | Comlink |  |
| Esquemas | Zod | Validación de JSON importado, tipos derivados |
| Persistencia | Dexie (IndexedDB) + localStorage |  |
| i18n | vue-i18n | Mensajes por idioma cargados bajo demanda |
| PWA | vite-plugin-pwa (Workbox) | Precaché del banco y actualización controlada |
| Exportación | Serialización SVG propia, svg2pdf.js + jsPDF, fflate (zip) | jsPDF por sí solo no embebe SVG como vector |
| Búsqueda | MiniSearch | Índice generado en la compilación |
| QR | `qrcode` | Generado en cliente |
| Pruebas | Vitest, fast-check, Testing Library, Playwright, axe-core |  |
| CI/CD | GitHub Actions + GitHub Pages |  |

Animación: línea de tiempo propia sobre `requestAnimationFrame` y transformaciones SVG, sin librería de animación; los instrumentos son componentes SVG. Todas las dependencias deben ser compatibles con la licencia MIT (RNF-32).

Prescindibles respecto al borrador: TanStack Query, Axios, VeeValidate, lil-gui, Supabase/Firebase.

## 8. Calidad, pruebas y despliegue

- **Pruebas unitarias del dominio** con casos conocidos (valores de referencia calculados a mano) y **pruebas basadas en propiedades** con fast-check: por ejemplo «todo punto de la mediatriz equidista de A y B», «la proyección de un punto en alzado y planta comparten la misma línea de referencia».
- **Pruebas de regresión visual** de exportaciones SVG de una colección de ejercicios de referencia.
- **Pruebas E2E** con Playwright: abrir ejercicio, dibujar, pedir pista, reproducir solución, exportar, recuperar tras recarga, modo sin conexión; y, en el reproductor, que cada instrumento queda alineado con el trazo que produce.
- **Accesibilidad automatizada** con axe-core en CI, más revisión manual con lector de pantalla y teclado.
- **Rendimiento:** pruebas con escenas de 500 y 2 000 elementos en CI y presupuesto de tamaño de paquete.
- **Validación del banco en CI:** todo JSON del repositorio se valida con el esquema, referencias incluidas, y se comprueba que cada paso de cada solución se recalcula sin errores, que se cumplen las verificaciones geométricas declaradas (RF-79) y que cada ejercicio tiene enunciado, solución completa y al menos una pista por paso.
- **Migraciones:** pruebas con ejercicios de versiones anteriores del esquema.
- **Flujo de contenidos:** los ejercicios iniciales se generan como JSON, pasan la validación automática y una revisión humana antes de publicarse; por ahora no hay aportes externos.

## 9. Riesgos principales

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| Alcance «todo desde la primera versión» | Muy alto: es la suma de varios productos | Hitos internos (sección 10) y publicación incremental aunque el objetivo sea completo |
| Errores geométricos o didácticos en ejercicios generados con IA | Alto: la herramienta enseñaría mal | Verificaciones automáticas (RF-79), recálculo en CI y revisión humana antes de publicar |
| Animación con instrumentos poco fluida o desalineada | Medio-alto: es el núcleo del producto | Instrumentos como transformaciones SVG, coreografía derivada de la geometría, modo trazos y pruebas de alineación |
| Edición bidireccional 2D↔3D en diédrico | Alto: ambigüedades y casos degenerados | Modelo 3D como verdad y reglas de determinación explícitas |
| Rendimiento en portátiles escolares e iPad | Medio | Presupuesto de tamaño, equipos de referencia (RNF-01) y modo trazos |
| Pérdida de datos locales | Bajo-medio: hay poco que perder (favoritos y trabajos propios) | Persistencia solicitada, avisos, exportación y copia completa; PWA en iPad |
| Derechos de enunciados de libros o exámenes | Medio | Enunciados originales y registro del origen |
| Reproducir el texto de las normas | Bajo-medio | Aplicar solo parámetros (RNF-35) |
| Precisión y robustez numérica | Medio | Tolerancia centralizada, pruebas de propiedades y estados «sin solución» |
| Uso táctil impreciso en iPad | Medio | Lupa, imán, entrada numérica y lápiz |
| Mantenimiento del banco por una sola persona | Medio | Esquema validado en CI y documentación del formato |
| Nombre parecido a otra aplicación | Bajo | Comprobar repositorio, dominio y marcas antes de registrar (pregunta 2) |

## 10. Hoja de ruta propuesta

Aunque todo está en el alcance, conviene **ordenar la construcción** para tener algo usable pronto y que cada capa descanse en la anterior:

1. **Cimientos:** dominio geométrico (grafo y operaciones elementales), formato JSON v1 con Zod, lienzo SVG con zoom y desplazamiento, almacenamiento local, i18n, CI/CD y validación del banco.
2. **Dos paneles y reproductor (geometría plana):** interfaz de dos paneles (4.10), reproductor paso a paso en modo trazos e instrumentos, lienzo inicial, banco inicial de geometría plana, búsqueda y PWA sin conexión.
3. **Editor libre (panel de dibujo):** catálogo de herramientas 2D (4.11), capas, propiedades, restricciones, acotación, macros, imagen de fondo, «Inténtalo tú» con superposición, exportación a escala real y hoja de práctica.
4. **Diédrico:** lienzo unificado con la LT en el centro, vista 3D auxiliar con los cuatro cuadrantes, abatimiento animado, aristas ocultas (4.12), sólidos, secciones y desarrollos, con su parte del banco y las lecciones animadas.
5. **Normalización, axonometría y perspectiva:** vistas, cortes, acotación normalizada, sistemas axonométricos, caballera y cónica, con su parte del banco.
6. **Autoría interna y extensibilidad:** grabación de soluciones, editor de pasos, variantes, plantillas, traducciones y API de plugins.
7. **Pulido:** accesibilidad completa, modo presentación, tutoriales, glosario, rendimiento en los equipos de referencia, modo móvil y documentación.

Cada fase termina con una versión desplegable y su batería de pruebas.

### Estado de implementación

| Bloque | Disponible | Pendiente |
| --- | --- | --- |
| Editor 2D (RF-02 a RF-15, RF-67, RF-68, RF-76, RF-77, RF-88) | Construcciones dependientes, transformaciones parametrizadas, combinación de dos a cuatro condiciones sobre un punto, agrupación por capas, orden de trazos, cotas lineales, angulares, de radio y de diámetro, hoja A4/A3, macros con puntos sustituibles, imagen calibrada, minimapa, lupa, pellizco, paneo y rechazo de contactos durante el uso del lápiz | Verificación del rechazo de palma en dispositivos reales y restricciones combinadas para entidades distintas de los puntos |
| Representación y diédrico (RF-16 a RF-34, RF-80, RF-92 a RF-96) | Rectas, planos, polígonos, sólidos habituales y poliedros convexos de 4 a 12 puntos. Incluye edición de referencias, arrastre espacial, selección de caras y aristas, trazas, cambios de plano, abatimiento sincronizado, cortes, verdadera forma, desarrollos, perspectivas y oclusión. Los rótulos automáticos dejan espacio a los rótulos reajustados a mano. | Curvas exactas en las secciones que hoy se representan mediante muestreo. Los desarrollos convexos complejos están sujetos a que se encuentre una disposición sin solape. |
| Reproductor (RF-36 a RF-39, RF-41, RF-69 a RF-73, RF-78, RF-84) | Encuadre opcional por paso, seguimiento geométrico del dibujo, transportador e instrumento de apoyo en la misma operación, pistas generadas cuando el paso carece de ellas y glosario ilustrado vinculado. La mediatriz y la bisectriz incluyen dos métodos correctos y un error común cada una. | Ampliar las pistas específicas, el glosario y los ejemplos alternativos al resto del banco. Ampliar la equivalencia geométrica que usa Seguir mi ritmo. |
| Banco y autoría (RF-44, RF-47 a RF-58, RF-74, RF-79) | Índice generado en compilación, filtro de subtema, tres itinerarios ordenados, plantillas numéricas de mediatriz y bisectriz, pistas y explicaciones editables, traducciones de título, enunciado e instrucciones, soluciones alternativas JSON, versiones restaurables y comprobaciones declarativas en CI. | Ampliar las familias de plantillas y la edición visual de métodos alternativos. |
| Exportación y aula (RF-60 a RF-64, RF-75, RF-95) | Dibujo en SVG, PNG y PDF vectorial, escala real para SVG y PDF, cuadernos A4 de colecciones, enlaces locales codificados, QR cuando el tamaño lo permite, código iframe, copia de seguridad, presentación, alto contraste y estilos de impresión. | Verificar la fidelidad tipográfica del PDF con grafías fuera de los caracteres que admite su fuente básica. |
| Persistencia y calidad (RNF-01 a RNF-05, RNF-07, RNF-11 a RNF-16, RNF-19 a RNF-36) | IndexedDB con copia previa, cuota y persistencia, PWA, presupuesto gzip automatizado, cálculo de oclusión en un worker para proyecciones ortogonales y orbitales, esquemas publicados en la compilación, privacidad, diagnóstico, actualización, API interna y CI con pruebas de navegador y licencias. | Completar todas las cadenas de interfaz en inglés, catalán, gallego y euskera. Verificar WCAG 2.2 AA con lectores de pantalla y dispositivos físicos. |

## 11. Preguntas abiertas

Ya están resueltas la licencia del contenido, los cuadrantes y la interfaz de dos paneles (secciones 1 y 4.10). Quedan estas preguntas, ordenadas por impacto en el diseño:

1. **Modo examen:** queda por decidir si «Inténtalo tú» tendrá una variante sin pistas, con la solución oculta y cronómetro local opcional. Los retos formativos del Taller ya tienen su propio funcionamiento.
2. **Nombre y dominio:** antes de registrar GeoDietrix Studio conviene comprobar repositorio, dominio y marcas, y su parecido con «Diédrico Studio».
3. **Cobertura del banco:** con el catálogo publicado, queda por priorizar qué temas requieren más variedad, pistas o métodos alternativos.
4. **Revisión humana:** ¿quién revisará los ejercicios generados antes de publicarlos? Se propone una marca de «revisado» en cada ejercicio.
5. **Portátiles:** ¿son Chromebooks, Windows o macOS? Afecta al rendimiento mínimo y a los navegadores que hay que probar.
6. **Instrumentos:** ¿incluimos regla graduada, escuadra, cartabón, compás, transportador y lápiz (propuesta), o añades alguno más, como goma o plantillas de curvas?
7. **Seguir mi ritmo:** ¿el panel de solución debe poder colocarse en el paso que corresponde a lo que el alumno ha dibujado (RF-84), o basta con que ambos paneles sean independientes?
8. **Perfil:** ¿se muestra siempre en el lienzo diédrico o solo cuando el ejercicio lo pide? Se propone opcional por ejercicio (`canvas.dihedral.profile`).
9. **Proyectos del alumno:** los dibujos del panel de dibujo se guardan en el dispositivo en el formato `Project`. ¿Quieres poder exportarlos e importarlos como fichero?
10. **Visibilidad de trazas:** conviene fijar el criterio concreto (RF-93) con el material de referencia que uséis en clase, porque varía entre libros.

## 12. Sugerencias de mejora y decisiones

| Sugerencia | Decisión | Dónde se recoge |
| --- | --- | --- |
| Animación del abatimiento | Aceptada | RF-32, RF-69 |
| Compás paso a paso | Aceptada | RF-70 |
| Pistas progresivas, sin nota | Aceptada | RF-38 |
| Modo «error común» | Aceptada | RF-73 |
| Superposición de la solución | Aceptada | RF-39 |
| Plantillas por tipo de problema | Aceptada | RF-74 |
| Generación de variantes | Aceptada | RF-74 |
| Hoja de práctica imprimible | Aceptada | RF-75 |
| Modo presentación y atajo a un solo paso | Aceptada | RF-64 |
| Glosario ilustrado | Aceptada | RF-78 |
| Aulas virtuales: enlaces, iframe, entrega de PDF o PNG | Aceptada | RF-62 |
| Macros del usuario | Aceptada | RF-76 |
| Imagen de fondo con escala calibrable | Aceptada | RF-77 |
| API de plugins | Aceptada | RNF-36 |
| Calidad del banco en CI | Aceptada | Sección 8 |
| Insignias o rachas | Rechazada | Fuera de alcance |
| Modo examen de práctica | En estudio | Pregunta 1 |

### Nuevas sugerencias

- **Enlace a un paso concreto** (`#/ejercicio/<id>/paso/3`), para que el docente señale el paso que quiere comentar.
- **Ficha de solución imprimible:** un PDF con una viñeta por paso, para estudiar sin pantalla.
- **Descarga de la animación como vídeo**, generada en el navegador, para presentaciones o aulas virtuales que no admitan iframe.
- **Lecciones animadas** (tipo `lesson`) sin problema que resolver, que explican un concepto como las proyecciones o el abatimiento y se enlazan desde el glosario.
- **Sello de revisión** en cada ejercicio, para distinguir los verificados por una persona.
- **Lectura en voz alta** de la instrucción de cada paso con la síntesis de voz del navegador, como apoyo de accesibilidad.

## 13. Fuera de alcance (por ahora)

Cuentas y sincronización entre dispositivos, edición simultánea, calificaciones, entrega al docente y seguimiento de alumnos, analítica de cualquier tipo, importación de Mongge, sistema americano de vistas, insignias y rachas, aportes externos al banco, acotación industrial completa, biblioteca de piezas normalizadas, exportación DXF obligatoria y aplicaciones nativas. La comprobación formativa local queda descrita en RF-115.
