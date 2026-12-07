import { plane } from './plane-construction'

export function polygon(id: string, title: string, statement: string, topic: string, difficulty: Parameters<typeof plane>[3],
  given: Parameters<typeof plane>[5], draw: Parameters<typeof plane>[6]) {
  const exercise = plane(id, title, topic, difficulty, statement, given, draw)
  return { ...exercise, id: `poligonos-${id}`, meta: {
    ...exercise.meta, category: 'poligonos', tags: ['polígonos', topic],
  } }
}
