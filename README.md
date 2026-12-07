# GeoDietrix Studio

Editor web gratuito y local-first para aprender dibujo técnico y sistema diédrico. La especificación funcional y de arquitectura está en [Especificación del editor de dibujo técnico y diédrico.md](./Especificación%20del%20editor%20de%20dibujo%20técnico%20y%20diédrico.md).

## Inicio

Requiere Node.js 22 o posterior.

```sh
npm install
npm run dev
```

## Comprobaciones

```sh
npm run typecheck
npm test
npm run build
npm run check:build
npm run test:e2e
```

## Estado actual

La portada muestra una demostración con regla y compás y enlaza al banco de ejercicios. El menú superior permite abrir el editor, volver al estudio o elegir el tema claro, oscuro o del sistema.

- **Espacio de trabajo.** Dibujo y solución comparten el encuadre inicial. El divisor es ajustable y la vista puede enlazarse para compartir zoom y desplazamiento. «Inténtalo tú» oculta la solución y «Superponer» permite compararla con el dibujo al revelar los pasos.
- **Geometría plana.** Puntos, puntos medios, segmentos, rectas, semirrectas, circunferencias e intersecciones entre circunferencias. El lienzo recalcula los puntos dependientes al arrastrar, conserva los datos del enunciado y permite deshacer, rehacer y consultar la construcción.
- **Diédrico.** Lección de los cuatro cuadrantes con cota y alejamiento. Cada punto se define por sus dos proyecciones o por coordenadas exactas. El lienzo muestra alzado, planta y perfil opcional a partir de la misma terna.
- **Soluciones.** Línea de tiempo por operaciones, navegación por pasos, reproducción de trazos o con regla y compás, velocidad ajustable y pistas progresivas. Los enlaces admiten `#/ejercicio/<id>/paso/<n>`.
- **Proyectos.** Cada ejercicio guarda su dibujo por separado. El JSON editable se puede exportar e importar desde el mismo ejercicio.
- **Autoría.** En el editor libre, dibuja y abre «Guardar como ejercicio animado». Puedes escribir el enunciado, agrupar operaciones en pasos, redactar instrucciones y elegir el instrumento y duración de cada operación. El ejercicio guardado aparece en el banco de este navegador.
- **Reproducción.** «Tiempo» ajusta la duración base y la velocidad. Los pasos pueden usar regla, escuadra, cartabón, compás o lápiz. El banco incluye una construcción de un arco de 90°.
- **Avance preciso.** Usa las flechas para cambiar de paso y Mayús + ← o → para retroceder o avanzar una operación.
- **Estilos de línea.** Usa Dato, Auxiliar, Eje, Solución y Solución final para aplicar una combinación de color, grosor y patrón. La barra ofrece Color, Grosor, Tipo y Opacidad para los trazos nuevos o el trazo seleccionado. Los auxiliares se ocultan al elegir «Resultado» en el reproductor. «Capas y elementos» permite agrupar, ocultar y bloquear elementos.
- **Banco.** El catálogo incluye 378 ejercicios y muestra el número de coincidencias al buscar o filtrar. Geometría plana reúne 100 construcciones y el filtro Polígonos cubre 70 objetivos. Perspectiva caballera y Normalización tienen cinco ejercicios cada una. El filtro «Láminas de geometría aplicada» reúne 25 ejercicios de perfiles planos, taller, transmisiones, motor y arquitectura, con práctica y solución acotada en SVG A4. Los once ejercicios de Símbolos incluyen una lámina vectorial A4. La búsqueda «Selectividad» encuentra quince adaptaciones del tomo 1 de Ismael Ibáñez, entre ellas la botella y la cuchara.
- **Ayuda.** El menú abre lecciones con demostraciones reproducibles y controles para recorrer cada paso. Los cuatro bloques cubren instrumental y normalización básica, geometría plana, sistemas de representación e interpretación de piezas.
- **Láminas.** Cada ejercicio del banco y del estudio de piezas ofrece una lámina imprimible. Se conservan las fichas específicas. Las generadas desde el enunciado y la geometría del ejercicio se pueden descargar en SVG DIN A4 en modo práctica o solución.
- **Taller de dibujo.** Dentro de Ayuda hay una mesa A4 interactiva, práctica libre y cinco retos evaluados con tolerancia de 1 mm y 1°. Incluye instrumentos graduados, dibujo con compás, plantilla de borrar y protección del papel.
- **Perspectiva isométrica.** Los 28 ejercicios del banco tienen un visor de la figura al pie del lienzo. Se puede girar, acercar, desplazar y ajustar la vista. Los 20 ejercicios avanzados también se pueden reconstruir por capas en el estudio de piezas.
- **Ajedrez Staunton.** Seis ejercicios técnicos con solución guiada y láminas SVG A3 a escala 2:1. Incluyen proyecciones ortogonales, cotas y secciones.
- **Panel de capas.** Configuración permite elegir si el panel se abre desplegado o plegado al entrar en un dibujo. La opción inicial es Plegado.
- **Búsqueda y biblioteca personal.** El banco permite filtrar por nivel, tipo, idioma del enunciado y etiqueta. La búsqueda incluye las instrucciones y pistas de la solución. Los favoritos y recientes se guardan en el navegador.
- **Gestión de ejercicios.** Desde el editor se puede iniciar un borrador, guardar o actualizar un ejercicio local y eliminarlo del banco tras confirmar. «Centrar vista» encuadra el centro de la construcción sin cambiar el nivel de zoom.
- **Intercambio y plantillas.** «Exportar ejercicio JSON» descarga el enunciado, los datos iniciales y las soluciones. «Importar ejercicio JSON» añade una copia local. «Duplicar ejercicio» abre una copia editable con la autoría y la licencia originales.
- **Visor diédrico.** Dibuja puntos y planos definidos por tres puntos con una cámara orbital SVG. La selección se refleja en alzado, planta y perfil. Las trazas del plano seleccionado aparecen en el visor con las proyectantes activadas.
- **Trazado de cónicas.** La herramienta Cónica usa centro o vértice, orientación y parámetros geométricos para dibujar elipses, parábolas e hipérbolas. Los pasos de una solución pueden reproducir esas curvas.
- **Edición y acotación.** La barra está agrupada en dos columnas. Los segmentos auxiliares siguen la dirección de su referencia y se terminan con un clic o Intro. Las curvas se cierran con Intro, con un clic en su primer punto o con «Cerrar curva». Selecciona un segmento para ajustar sus puntas en el panel derecho, que también contiene las capas y el historial de construcción.
- **Medición y vista.** Las ayudas muestran longitud y ángulo del segmento activo. La regla mide entre dos puntos del lienzo. Los dos lienzos tienen un control de pantalla completa junto al centrado.
- **Isométrica.** En el editor, elige la retícula isométrica y su paso. Las direcciones isométricas fijan segmentos, rectas y semirrectas a los ejes. Alt permite trazar libremente. En Piezas, gira con el arrastre, desplaza con Mayús y arrastre o con Mano, y acerca o aleja con la rueda. Ajustar encuadra el modelo e Isométrica restaura la orientación.

Los ejercicios de inicio están en `src/content/exercises/`. Cada fichero sigue `schemaVersion: 1`; el esquema Zod valida metadatos, escenas, operaciones, orden de pasos y referencias geométricas al cargar el banco.

Los proyectos, piezas y ejercicios locales se guardan en IndexedDB. La página **Privacidad y datos locales** permite descargar y restaurar copias, configurar recordatorios y consultar la cuota del navegador. La compilación incluye una aplicación instalable que prepara el banco para su uso sin conexión. Los esquemas y las decisiones técnicas se documentan en [Decisiones de arquitectura](./docs/arquitectura.md).

La suite de navegador usa Playwright y axe. Para instalar los navegadores de CI, ejecuta `npx playwright install chromium firefox webkit msedge`. La prueba de perfil iPad usa WebKit emulado. Las pruebas manuales con lectores de pantalla y dispositivos físicos siguen un alcance propio.

El código se distribuye bajo MIT y los ejercicios, bajo CC BY-SA 4.0.

GitHub Actions ejecuta tests y build en `main` y en cada pull request. Cada push a `main` también publica el sitio en GitHub Pages y el workflow intenta habilitar Pages automáticamente. Si la política del repositorio no permite la habilitación automática, selecciona **Settings → Pages → Build and deployment → GitHub Actions**.
