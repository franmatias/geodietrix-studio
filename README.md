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

La primera entrega incluye el esqueleto Vue 3 + TypeScript, un lienzo cartesiano SVG, creación de puntos y segmentos, cuadrícula, ajuste a cuadrícula, zoom, desplazamiento, deshacer/rehacer y guardado local del proyecto. El banco de ejercicios, el reproductor y el motor de construcciones dependientes quedan para las siguientes fases de la hoja de ruta.

El proyecto guarda los trazos en `localStorage`; no hay cuentas, backend ni analítica. Los datos se pueden perder al borrar el almacenamiento del navegador. Evita guardar información sensible.

El código se distribuye bajo MIT. Los ejercicios y recursos didácticos futuros se publicarán bajo CC BY-SA 4.0, según la especificación.

GitHub Actions ejecuta tests y build en `main` y en cada pull request. El despliegue a GitHub Pages queda pendiente de activar **Settings → Pages → Build and deployment → GitHub Actions** en el repositorio.
