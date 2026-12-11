# Checklist de GeoDietrix Studio

Revisión del 11 de diciembre de 2026 sobre la especificación 0.5 y el código del repositorio. Una casilla marcada indica que se ha localizado la funcionalidad descrita. Las casillas sin marcar distinguen **Parcial**, **Pendiente** y **Por verificar**. Las pruebas automáticas aportan evidencia en los escenarios que cubren. Las comprobaciones en dispositivos físicos, la revisión docente y la certificación de accesibilidad se indican por separado.

| Estado | Requisitos |
| --- | ---: |
| Implementado | 105 |
| Parcial | 36 |
| Por verificar | 8 |
| Pendiente | 1 |
| **Total** | **150** |

## 1. Editor 2D y herramientas

- [x] **RF-01, RF-02, RF-06.** Lienzo vectorial, zoom, paneo, cuadrícula configurable e isométrica, unidades, herramientas base y recálculo de geometría dependiente. Evidencia en el editor, el motor de proyecto y sus pruebas.
- [x] **RF-03, RF-04.** Transformaciones, mediatriz y bisectriz, paralelas y perpendiculares, cónicas y curvas técnicas. El compás permite fijar y reutilizar la abertura, previsualizar y trazar arcos parciales. Hay herramientas específicas de tangencia, enlaces y rectificación.
- [x] **RF-05, RF-08–RF-12, RF-14, RF-15.** Seleccionar, mover, copiar, borrar, agrupar, bloquear y ordenar, historial, cotas, ayudas visuales, entrada exacta, estilos, plantillas A4/A3 y regla y transportador de medición. El panel de construcción registra operaciones.
- [x] **RF-67, RF-68, RF-76, RF-77.** Navegación con minimapa y lupa, ajuste de dibujo o elemento, macros reutilizables e imagen de fondo calibrable.
- [x] **RF-90, RF-91, RF-100, RF-101.** Capas, roles, modos de visualización, estilos y extremos de segmento, controles de longitud y ángulo, ajuste fino y direcciones isométricas. El editor incorpora además isocírculo, NURBS y polilínea editable.
- [ ] **Parcial · RF-07.** Hay restricciones y combinación de condiciones para puntos. Falta extender la combinación y edición de restricciones a otras entidades.
- [ ] **Por verificar · RF-13.** Hay gestos táctiles y rechazo de contactos durante el uso del lápiz. Falta comprobar el rechazo de palma, la precisión y el arrastre en iPad y lápiz físicos.
- [ ] **Parcial · RF-88, RF-89.** Hay imán, vistas previas, entrada exacta, atajos y un formato compartido de operaciones. Falta verificar la paridad de Tab, Intro, Esc y Mayús en todos los flujos y la granularidad de acciones compuestas o de varios resultados.

## 2. Diédrico, perspectivas y Piezas

- [x] **RF-16, RF-18, RF-20, RF-21.** Vistas ISO E, acotación didáctica y herramientas de perspectiva caballera, militar y cónica para figuras sencillas.
- [x] **RF-22–RF-25, RF-27, RF-29–RF-33, RF-80, RF-94, RF-96.** Lienzo diédrico, cuatro cuadrantes, edición y selección sincronizadas, trazas, intersecciones, abatimiento, cambios de plano, sólidos, cámaras orbitales y rótulos reajustables. Se puede marcar una primera proyección y resolver la segunda.
- [x] **RF-34, RF-105.** El visor actual usa proyección orbital SVG y funciona en navegadores sin WebGL. El escenario de degradación previsto para un visor WebGL queda cubierto por esta decisión de arquitectura.
- [x] **RF-103, RF-104.** Referencia isométrica y Piezas con cuatro vistas, capas, aristas ocultas, cortes, comprobador y deshacer/rehacer. La versión actual añade dos disposiciones, selección, escala, giro, extrusión de perfiles planos cerrados y barrido de cara de cubo por tramos ortogonales.
- [ ] **Parcial · RF-17, RF-28.** Hay cortes, rayado, sección verdadera y desarrollos. Falta llevar todas las variantes a un flujo paramétrico uniforme, tratar las curvas exactas donde hoy hay muestreo y ampliar los desarrollos complejos que puedan desplegarse sin solapes.
- [ ] **Parcial · RF-19.** Hay isométrica, dimétrica, trimétrica e isocírculo. Falta comprobar de manera transversal los coeficientes y la cobertura de circunferencias proyectadas en las distintas axonometrías.
- [ ] **Parcial · RF-26, RF-92, RF-93.** Hay cálculo de visibilidad y oclusión, incluido un trabajador para escenas diédricas. Falta verificar combinaciones de recta, plano, traza, sección y sólidos curvos, así como cerrar el criterio didáctico común de las trazas y su aplicación en los cuatro cuadrantes.

## 3. Reproductor, ejercicios y autoría

- [x] **RF-35, RF-37, RF-39, RF-42–RF-46, RF-48, RF-71, RF-72.** Enunciado y escena inicial, solución guiada, práctica, superposición, favoritos y recientes, búsqueda con índice de compilación y encuadre por paso. Banco público de **378 ejercicios** y reproductor móvil.
- [x] **RF-49, RF-52–RF-55, RF-58, RF-79, RF-102.** Ciclo de edición local, grabación de pasos, distinción dato/resultado, vista de alumno, versiones restaurables y comprobaciones geométricas declarativas en las pruebas del banco. **Un ejercicio** declara comprobaciones en sus datos.
- [x] **RF-78.** Glosario con 100 términos, definiciones, procedimientos, demostraciones interactivas y ejercicios enlazados. Los términos se pueden abrir desde los pasos y desde los ejercicios asociados.
- [ ] **Parcial · RF-36, RF-69, RF-70.** Hay reproducción, velocidad, barra de progreso y animación de trazos e instrumentos, incluido el transportador. Falta verificar el control individual por operación, la cobertura de atajos y las coreografías coordinadas en todas las familias.
- [ ] **Parcial · RF-38.** El reproductor ofrece pistas progresivas y genera una ayuda cuando falta una pista específica. **1.743 de 2.660 pasos** del banco público carecen de pistas escritas en los datos. Falta redactar y revisar ayudas graduadas propias.
- [ ] **Parcial · RF-41, RF-56, RF-73.** Hay selector de métodos, errores comunes en ejercicios de muestra y edición de soluciones alternativas mediante JSON. La compilación contiene **dos ejercicios** con más de una solución correcta. Falta ampliar su presencia en el banco y la edición visual de los métodos.
- [ ] **Parcial · RF-47.** Hay filtros de catálogo y búsqueda. Falta verificar la cobertura sistemática de nivel educativo y etiquetas y la distinción entre nivel y dificultad.
- [ ] **Parcial · RF-50, RF-51.** Hay itinerarios públicos y exportación e importación de ejercicios JSON. Falta la gestión de colecciones locales ordenadas y su importación/exportación como unidad.
- [ ] **Parcial · RF-57.** Se editan textos traducibles de título, enunciado e instrucciones. Falta cubrir todos los campos textuales y señalar de forma sistemática los idiomas incompletos.
- [ ] **Parcial · RF-74.** Las plantillas numéricas iniciales generan variantes guardables. Falta ampliar las familias y parametrizar variantes de un ejercicio arbitrario a partir de sus datos libres.
- [ ] **Parcial · RF-84.** «Seguir mi ritmo» compara construcciones. Falta ampliar las equivalencias para reconocer procedimientos geométricamente válidos con secuencias u operaciones diferentes.

## 4. Impresión, exportación, aula e interfaz

- [x] **RF-59, RF-61–RF-63.** Autoguardado, proyectos JSON, enlaces de banco y locales, QR, iframe y copia de seguridad con restauración y recordatorios.
- [x] **RF-65, RF-66, RF-81–RF-83, RF-87, RF-95, RF-97–RF-99.** Preferencias, ayuda, dos paneles y cámara enlazada, selección por familias, alto contraste e impresión, buscador global, panel plegable y controles de los lienzos.
- [x] **RF-106–RF-109.** Láminas de práctica y solución, fichas A4 con cajetín y referencia de impresión, fichas específicas y series didácticas.
- [x] **RF-110–RF-115.** Lecciones animadas, mesa de dibujo, instrumentos, limpieza y cinco retos locales. La comprobación de los retos y de Piezas convive con la comparación visual del banco principal.
- [ ] **Parcial · RF-60, RF-75.** Hay SVG, PNG y PDF vectorial, escala real para el proyecto y cuadernos PDF. Falta verificar escala física del espacio de trabajo del cuaderno y fidelidad de caracteres técnicos y fuentes en el PDF.
- [ ] **Parcial · RF-64.** Hay modo de presentación. Queda verificar en aula la legibilidad y el acceso por atajo a un solo paso.
- [ ] **Parcial · RF-85, RF-86.** Hay diseño adaptable y paneles que se pliegan. Falta validar las dos orientaciones en iPad físico y completar la opción de ventana flotante del glosario y demás paneles secundarios donde corresponda.

## 5. Persistencia, calidad y entrega

- [x] **RNF-03, RNF-05.** Carga diferida y comprobación del tamaño de entrada gzip en CI. La compilación revisada ocupa **272,7 KB gzip**, dentro del presupuesto de 300 KB.
- [x] **RNF-10, RNF-13, RNF-15, RNF-17–RNF-21, RNF-23.** Preferencias del sistema, textos traducibles con respaldo, instalación PWA, privacidad local, autohospedaje, diagnóstico copiable, persistencia, cuota y migración de localStorage a IndexedDB con copia previa.
- [x] **RNF-25, RNF-26, RNF-28, RNF-30, RNF-32, RNF-34–RNF-36.** Pruebas unitarias, integración y E2E, arquitectura por capas, decisiones documentadas, rutas estáticas, verificación de licencias, licencia de ejercicios, parámetros de normas y API de extensión interna.
- [ ] **Por verificar · RNF-01, RNF-02.** Playwright incluye medición del trabajador de visibilidad con 500 y 2.000 piezas. Faltan resultados reproducibles de latencia de interacción y fotogramas por segundo en portátil escolar e iPad físico.
- [ ] **Parcial · RNF-04.** La oclusión ortogonal y orbital usa un trabajador. Falta trasladar o medir secciones, desarrollos y curvas intensivos.
- [ ] **Por verificar · RNF-06–RNF-09, RNF-14.** Hay pruebas con axe, teclado, navegadores de escritorio y WebKit con perfil de iPad, y una lista de operaciones. Faltan revisión WCAG 2.2 AA de todos los flujos, pruebas con lector de pantalla y dispositivos físicos, y contraste/objetivos táctiles comprobados de forma sistemática.
- [ ] **Parcial · RNF-11, RNF-12.** Hay infraestructura de traducción y selector de idioma. Quedan textos fijos y glosario solo en español. Falta traducir y revisar toda la interfaz, el glosario y los formatos por idioma.
- [ ] **Parcial · RNF-16.** El service worker prepara recursos y hay una prueba sin conexión para un ejercicio. Falta comprobar toda la navegación y el uso de recursos diferidos tras la precarga en cada navegador objetivo.
- [ ] **Parcial · RNF-22.** Hay exportación y recordatorios. Falta comprobar la comunicación específica para Safari/iPad y contrastar el flujo de recuperación en dispositivo.
- [ ] **Parcial · RNF-24, RNF-27, RNF-29, RNF-31.** TypeScript estricto, Zod, esquemas v1 publicados, compilación y CI, despliegue y aviso de actualización. Queda incorporar lint/formato automatizado, ampliar la política de migración de documentos entre versiones y mantener un historial de versiones y cambios.
- [ ] **Pendiente · RNF-33.** Elegir y verificar la licencia de una tipografía de rotulación tipo ISO 3098 y documentar su alcance.

**RF-40** está retirado de la especificación.

## Evidencias en el repositorio

- El esquema, las particiones del banco y el índice se generan en `build/exercise-assets.ts`. El presupuesto gzip, los esquemas publicados y las licencias se comprueban en `scripts/check-build.mjs`.
- El banco se valida y recalcula en `src/domain/bank.spec.ts`. Las pruebas de navegador y la medición del trabajador están en `e2e/studio.spec.ts`.
- Los flujos de persistencia, migración, visibilidad y extensión se describen en `docs/arquitectura.md`. El pipeline de comprobación y el despliegue están en `.github/workflows/`.
