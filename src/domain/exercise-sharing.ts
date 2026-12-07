import { ExerciseSchema, type Exercise } from './exercise'

const maxEncoded = 40_000
const maxDecoded = 400_000

async function readBytes(stream: ReadableStream<Uint8Array>, limit: number) {
  const reader = stream.getReader()
  const parts: Uint8Array[] = []
  let length = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    length += value.length
    if (length > limit) {
      await reader.cancel()
      throw new Error('El ejercicio supera el tamaño permitido para un enlace.')
    }
    parts.push(value)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.length
  }
  return bytes
}

export async function encodeExercise(exercise: Exercise) {
  const source = new Blob([JSON.stringify(exercise)])
  if (source.size > maxDecoded) throw new Error('El ejercicio es demasiado grande para compartirlo por URL. Usa el archivo JSON.')
  const compressed = typeof CompressionStream !== 'undefined'
  const stream = compressed ? source.stream().pipeThrough(new CompressionStream('deflate')) : source.stream()
  const data = await readBytes(stream, maxEncoded)
  const chunks: string[] = []
  for (let offset = 0; offset < data.length; offset += 4096) chunks.push(String.fromCharCode(...data.slice(offset, offset + 4096)))
  const token = (compressed ? 'z.' : 'u.') + btoa(chunks.join('')).replace(/=+$/, '').replaceAll('+', '-').replaceAll('/', '_')
  if (token.length > maxEncoded) throw new Error('El ejercicio es demasiado grande para compartirlo por URL. Usa el archivo JSON.')
  return token
}

export async function decodeExercise(token: string) {
  if (token.length > maxEncoded || !/^[zu]\.[A-Za-z0-9_-]+$/.test(token)) throw new Error('El enlace compartido es inválido.')
  const base64 = token.slice(2).replaceAll('-', '+').replaceAll('_', '/')
  const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0))
  const source = new Blob([bytes]).stream()
  const stream = token[0] === 'z' ? source.pipeThrough(new DecompressionStream('deflate')) : source
  const decoded = new TextDecoder('utf-8', { fatal: true }).decode(await readBytes(stream, maxDecoded))
  return ExerciseSchema.parse(JSON.parse(decoded))
}

export async function exerciseShareLinks(exercise: Exercise, step: number, current: string) {
  const url = new URL(current)
  url.search = ''
  url.hash = exercise.id.startsWith('local-') ? `/compartido?d=${await encodeExercise(exercise)}&paso=${step}`
    : `/ejercicio/${exercise.id}${step ? `/paso/${step}` : ''}`
  const link = url.href
  url.hash += `${url.hash.includes('?') ? '&' : '?'}incrustado=1`
  const source = url.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  return { link, iframe: `<iframe src="${source}" title="Ejercicio de GeoDietrix Studio" width="900" height="680" loading="lazy" allowfullscreen></iframe>` }
}
