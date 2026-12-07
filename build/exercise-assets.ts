import { createServer, type Plugin } from 'vite'

export function exerciseAssets(): Plugin {
  let search = '{}'
  let schemas: Record<string, unknown> = {}
  let initial = '{}'
  let exerciseShards: Record<string, unknown>[] = []
  return {
    name: 'geodietrix-exercise-assets',
    apply: 'build',
    async buildStart() {
      const loader = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
      try {
        const [bank, index, exercises, drawings, zod, catalog, print, polygons] = await Promise.all([
          loader.ssrLoadModule('/src/content/exercise-bank.ts'),
          loader.ssrLoadModule('/src/domain/exercise-search.ts'),
          loader.ssrLoadModule('/src/domain/exercise.ts'),
          loader.ssrLoadModule('/src/domain/project.ts'),
          import('zod'),
          loader.ssrLoadModule('/src/content/exercise-catalog.ts'),
          loader.ssrLoadModule('/src/domain/printable-drawing.ts'),
          loader.ssrLoadModule('/src/content/polygon-exercises.ts'),
        ])
        const content = bank.builtInBank()
        if (content.errors.length) this.error(content.errors.join('\n'))
        search = JSON.stringify(Object.fromEntries(content.exercises.map(
          (exercise: { id: string }) => [exercise.id, index.exerciseSearchText(exercise)],
        )))
        const featured = new Set(['construcciones-mediatriz-01', 'construcciones-triangulo-01'])
        exerciseShards = Array.from({ length: 32 }, () => ({}))
        initial = JSON.stringify({
          errors: [], exercises: content.exercises.filter((exercise: { id: string }) => featured.has(exercise.id)),
          catalog: content.exercises.map((exercise: { id: string }) => {
            exerciseShards[catalog.exerciseShard(exercise.id)][exercise.id] = exercise
            const entry = catalog.catalogEntry(exercise)
            const { project, bounds, profile } = print.exercisePrintProject(exercise, true)
            const drawing = print.projectSheet(project, bounds, profile, 1)
            const b = drawing.bounds
            const strokes: { path: string; tone?: string }[] = drawing.strokes
            const path = strokes.filter(stroke => !stroke.tone).slice(0, 25).map(stroke => stroke.path).join('')
            return { ...entry, syllabusPolygon: polygons.polygonSyllabusIds.has(exercise.id) || undefined,
              preview: path ? { viewBox: `${b.minX} ${b.minY} ${b.maxX-b.minX} ${b.maxY-b.minY}`, path } : undefined }
          }),
        })
        schemas = {
          'exercise-v1.json': zod.z.toJSONSchema(exercises.ExerciseSchema, { unrepresentable: 'any' }),
          'project-v1.json': zod.z.toJSONSchema(drawings.ProjectSchema, { unrepresentable: 'any' }),
        }
      } finally { await loader.close() }
    },
    transform(_source, id) {
      if (id.endsWith('/src/content/generated-search.ts')) return `export const compiledTerms = ${search}`
      if (id.endsWith('/src/content/initial-bank.ts')) return `export const initialBank = () => (${initial})`
    },
    generateBundle() {
      for (const [fileName, schema] of Object.entries(schemas)) {
        this.emitFile({ type: 'asset', fileName: `schema/${fileName}`, source: JSON.stringify(schema, null, 2) })
      }
      exerciseShards.forEach((shard, index) => {
        this.emitFile({ type: 'asset', fileName: `bank/${index}.json`, source: JSON.stringify(shard) })
      })
    },
  }
}
