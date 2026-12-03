import { block, unique, type Cell, type Section } from '../domain/solid'

type SolidExercise = {
  id: string
  title: string
  level: 'Básico' | 'Intermedio' | 'Avanzado'
  statement: string
  model: Cell[]
  section?: Section
}

export const solidExercises: SolidExercise[] = [
  {
    id: 'escalon', title: 'Pieza escalonada', level: 'Básico',
    statement: 'Reconstruye la pieza a partir del alzado y la planta. Las dos alturas se mantienen constantes en toda la profundidad.',
    model: unique([...block(4, 2, 1), ...block(2, 2, 1, [0, 0, 1])]),
  },
  {
    id: 'soporte', title: 'Soporte en L con nervio', level: 'Intermedio',
    statement: 'Usa el perfil para colocar el nervio. Comprueba en planta a qué extremo de la base llega.',
    model: unique([...block(4, 3, 1), ...block(4, 1, 3, [0, 0, 1]), ...block(1, 2, 1, [0, 1, 1])]),
  },
  {
    id: 'puente', title: 'Puente con paso inferior', level: 'Intermedio',
    statement: 'Mantén libre el paso de dos módulos entre los apoyos. Activa las aristas ocultas para comprobar la altura del dintel.',
    model: unique([...block(1, 3, 3), ...block(1, 3, 3, [3, 0, 0]), ...block(2, 3, 1, [1, 0, 2])]),
  },
  {
    id: 'corte-vertical', title: 'Corte longitudinal de un bloque perforado', level: 'Intermedio',
    statement: 'Localiza el conducto longitudinal con las aristas ocultas. Realiza el corte por Y = 2 y conserva Y < 2 para mostrar el conducto en alzado.',
    model: block(5, 4, 4).filter(([, y, z]) => !(y >= 1 && y <= 2 && z >= 1 && z <= 2)),
    section: { axis: 1, at: 2, keep: 'low' },
  },
  {
    id: 'corte-horizontal', title: 'Sección horizontal de un alojamiento', level: 'Avanzado',
    statement: 'Localiza el alojamiento en las vistas. Corta a la cota Z = 2 conservando la parte inferior y observa en planta qué zonas se rayan.',
    model: block(5, 5, 4).filter(([x, y, z]) => !(x >= 1 && x <= 3 && y >= 1 && y <= 3 && z >= 1)),
    section: { axis: 2, at: 2, keep: 'low' },
  },
  {
    id: 'corte-perfil', title: 'Corte transversal de una pieza con rebaje', level: 'Avanzado',
    statement: 'Distingue el paso inferior del rebaje superior. Corta por X = 3, conserva X ≥ 3 y comprueba la sección en el perfil y la isométrica.',
    model: block(6, 4, 4).filter(([x, y, z]) => !((y === 1 && z === 1) || (x >= 2 && y >= 2 && z >= 3))),
    section: { axis: 0, at: 3, keep: 'high' },
  },
]
