# Decisiones de arquitectura

## Almacenamiento y migraciones

La versión 1 de IndexedDB usa la base `geodietrix-studio` y los almacenes `drawing-data` y `migrations`. Antes de abrir el editor, una transacción copia los proyectos, ejercicios locales e inventarios de Piezas desde las claves de la versión anterior. La misma transacción guarda una instantánea con fecha en `migrations/localStorage-v1`. El marcador hace que el proceso se ejecute una sola vez. Las preferencias, los favoritos y el progreso del reproductor usan el almacenamiento local de clave y valor. Si el navegador bloquea IndexedDB, el editor usa ese almacenamiento también para los dibujos.

La copia de seguridad `geodietrix-backup` v1 reúne el contenido vigente de ambos almacenes. La restauración valida el formato y sustituye los datos de GeoDietrix. Si falla la transacción de IndexedDB, se recuperan las preferencias anteriores. La página de privacidad permite consultar la cuota del sitio y solicitar persistencia al navegador.

Una futura migración debe incrementar la versión de IndexedDB, guardar una copia anterior a la transformación y escribir copia, datos y marcador dentro de la misma transacción. La versión de la base, la de la copia de seguridad y el `schemaVersion` de los documentos se mantienen por separado.

## Banco, validación y carga

Vite genera un catálogo pequeño con miniaturas, un índice de búsqueda y 32 archivos de datos completos. La portada carga el catálogo y dos ejercicios de demostración. Las soluciones restantes se solicitan al abrir su ejercicio. El servicio de aplicación sin conexión prepara el banco completo en segundo plano después de que carga la portada. Las cachés se identifican con un hash del contenido generado y la interfaz ofrece aplicar las actualizaciones.

La compilación publica `schema/exercise-v1.json` y `schema/project-v1.json`. El esquema describe la estructura intercambiable. Las restricciones entre operaciones, los identificadores y las relaciones geométricas también se verifican en tiempo de ejecución con Zod y las pruebas del banco.

Los ejercicios pueden declarar `checks`. Si omiten `solution`, la comprobación se aplica a todos los métodos correctos. Las distancias se expresan en milímetros. El paralelismo y la perpendicularidad se verifican con el coseno absoluto del ángulo.

```json
{
  "checks": [
    { "solution": "regla-compas", "geometry": { "type": "perpendicular", "points": ["a", "b", "p", "q"] } },
    { "geometry": { "type": "distance", "points": ["a", "b"], "value": 48, "tolerance": 0.01 } }
  ]
}
```

## Visibilidad diédrica

Las proyecciones ortogonales y el visor orbital preparan las caras oclusoras una vez por vista y descartan triángulos por su caja proyectada antes de recortar una arista. Para escenas grandes, un Web Worker recibe las figuras y devuelve los tramos visibles y ocultos. Mientras calcula, los cambios de geometría se agrupan y solo se conserva el último encargo pendiente. Al girar el visor orbital se muestran las aristas proyectadas mientras se actualiza la visibilidad.

## Extensiones internas

`registerStudioExtension` admite extensiones de confianza incluidas en la compilación. La API v1 registra visualizaciones SVG de instrumentos y fábricas de ejercicios con un origen y un parámetro numérico. Un instrumento recibe los extremos de la construcción, el tamaño de un píxel en coordenadas del dibujo, el progreso y el papel de instrumento de apoyo. Las plantillas registradas aparecen en el banco. Su salida se valida antes de crear el ejercicio local. Los identificadores usan el prefijo `extension:`.

Los documentos JSON pueden referirse a un instrumento registrado. La aplicación valida estos identificadores y solo ejecuta los componentes y fábricas incluidos en el código de la aplicación.
