import type { Tool } from '../stores/editor'

export const shortcuts = {
  select: ['v', 'Seleccionar'], move: ['m', 'Mover'], erase: ['b', 'Borrar'], label: ['t', 'Etiqueta'],
  point: ['p', 'Punto'], midpoint: ['n', 'Punto medio'], segment: ['s', 'Segmento'],
  'angle-segment': ['z', 'Segmento de ángulo'],
  line: ['l', 'Recta'], ray: ['r', 'Semirrecta'], circle: ['c', 'Circunferencia'],
  arc: ['a', 'Arco'], intersect: ['i', 'Intersección'], conic: ['o', 'Cónica'],
  'parallel-segment': ['q', 'Segmento paralelo'], 'perpendicular-segment': ['w', 'Segmento perpendicular'],
  'parallel-line': ['e', 'Recta paralela'], 'perpendicular-line': ['y', 'Recta perpendicular'],
  polyline:['4','Polilínea'], isocircle:['2','Isocírculo'],
  'closed-curve': ['k', 'Curva cerrada'], polygon:['x','Polígono plano'], fill: ['f', 'Relleno'],
  'd-point': ['d', 'Punto diédrico'], 'd-plane': ['j', 'Plano por tres puntos'],
  pan: ['h', 'Desplazar vista'], measure: ['u', 'Regla para medir'],
  'measurement-hud': ['1', 'Cotas dinámicas'],
} as const satisfies Record<Tool, readonly [string, string]>

export const snapShortcut = 'g'
export const toolKeys = new Map<string, Tool>(
  (Object.keys(shortcuts) as Tool[]).map((tool) => [shortcuts[tool][0], tool]),
)
