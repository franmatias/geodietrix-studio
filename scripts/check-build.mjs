import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const output = new URL('../dist/', import.meta.url)
const document = await readFile(new URL('index.html', output), 'utf8')
const initialAssets = new Set([...document.matchAll(/(?:src|href)="[^"]*?(assets\/[^"]+\.(?:js|css))"/g)].map(match => match[1]))
if (!initialAssets.size) throw new Error('No se encontraron recursos iniciales en dist/index.html.')
let bytes = gzipSync(document).length
for (const filename of initialAssets) bytes += gzipSync(await readFile(new URL(filename, output))).length
console.log(`Entrada de producción: ${(bytes / 1000).toFixed(1)} KB gzip. Presupuesto: 300 KB.`)
if (bytes > 300_000) throw new Error('La entrada de producción supera el presupuesto.')

const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'))
const allowed = new Set(['Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'MIT', 'MIT-0', 'MPL-2.0'])
const reviewed = new Map([
  ['node_modules/dompurify', '(MPL-2.0 OR Apache-2.0)'],
  ['node_modules/pako', '(MIT AND Zlib)'],
  ['node_modules/rgbcolor', 'MIT OR SEE LICENSE IN FEEL-FREE.md'],
])
const unresolved = Object.entries(lock.packages).filter(([name, dependency]) =>
  name && !allowed.has(dependency.license) && reviewed.get(name) !== dependency.license)
if (unresolved.length) throw new Error(`Revisar licencias: ${unresolved.map(([name, dependency]) => `${name} (${dependency.license ?? 'sin licencia'})`).join(', ')}`)
for (const filename of ['exercise-v1.json', 'project-v1.json']) {
  const schema = JSON.parse(await readFile(new URL(`schema/${filename}`, output), 'utf8'))
  if (!schema.$schema || !schema.properties?.schemaVersion) throw new Error(`Esquema ausente o inválido: ${filename}`)
}
