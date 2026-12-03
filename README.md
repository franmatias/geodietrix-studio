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
```

## Estado actual

El editor ofrece un lienzo cartesiano SVG para crear puntos, construir el punto medio entre dos puntos, segmentos, rectas y semirrectas, mover puntos libres y trazar circunferencias seleccionando su centro y un punto del radio. Los elementos dependientes se actualizan al mover sus puntos; el lienzo conserva los datos del ejercicio, permite deshacer/rehacer y guarda cada borrador local por separado.

El reproductor muestra ejercicios JSON versionados del banco local, anima segmentos paso a paso, ofrece pistas y controles para pausar, avanzar, retroceder y ajustar la velocidad. Los ejercicios y las construcciones del usuario se mantienen separados; cada ejercicio conserva su escena inicial y su borrador local.

Los ejercicios de inicio están en `src/content/exercises/`. Cada fichero sigue `schemaVersion: 1`; el esquema Zod valida metadatos, escenas, operaciones, orden de pasos y referencias geométricas al cargar el banco.

El proyecto guarda los trazos en `localStorage`; no hay cuentas, backend ni analítica. Los datos se pueden perder al borrar el almacenamiento del navegador. Evita guardar información sensible.

El código se distribuye bajo MIT. Los ejercicios y recursos didácticos futuros se publicarán bajo CC BY-SA 4.0, según la especificación.

GitHub Actions ejecuta tests y build en `main` y en cada pull request. El despliegue a GitHub Pages queda pendiente de activar **Settings → Pages → Build and deployment → GitHub Actions** en el repositorio.
