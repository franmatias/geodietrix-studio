// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import jsQR from 'jsqr'
import { ExerciseSchema, getExerciseSolutionState } from './exercise'
import { decodeExercise, encodeExercise, exerciseShareLinks } from './exercise-sharing'
import { stepHints } from './player-hints'
import { qrModules } from './qr-code'
import { completedByDrawing, solutionCriteria } from './student-progress'
import mediatrix from '../content/exercises/construcciones-mediatriz-01.json'

beforeEach(() => {
  const entries = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    get length() { return entries.size },
    key: (index: number) => [...entries.keys()][index] ?? null,
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('persistencia e intercambio', () => {
  it('sigue el avance geométrico y restaura el paso anterior al eliminar un trazado', () => {
    const exercise = ExerciseSchema.parse(mediatrix)
    const id = 'regla-compas'
    const criteria = solutionCriteria(exercise, id)
    const oneCircle = getExerciseSolutionState(exercise, 1, id)
    const twoCircles = getExerciseSolutionState(exercise, 2, id)
    expect(completedByDrawing(criteria, oneCircle)).toBe(1)
    expect(completedByDrawing(criteria, twoCircles)).toBe(2)
    expect(completedByDrawing(criteria, { ...twoCircles, operations: oneCircle.operations })).toBe(1)
  })
  it('migra los datos, los incluye en la copia y restaura sin tocar otras aplicaciones', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    const { initializeDrawingStorage, drawingStorage } = await import('./technical-storage')
    const { createLocalBackup, restoreLocalBackup } = await import('./local-backup')
    const project = 'geodietrix-studio:project:v1:prueba'
    localStorage.setItem(project, '{"version":"anterior"}')
    localStorage.setItem('otro-programa', 'conservar')
    await initializeDrawingStorage()
    expect(drawingStorage.getItem(project)).toBe('{"version":"anterior"}')
    drawingStorage.setItem(project, '{"version":"actual"}')
    const saved = createLocalBackup(localStorage)
    expect(saved.entries).toEqual({ [project]: '{"version":"actual"}' })
    drawingStorage.setItem(project, '{"version":"posterior"}')
    await restoreLocalBackup(localStorage, saved)
    expect(drawingStorage.getItem(project)).toBe('{"version":"actual"}')
    expect(localStorage.getItem('otro-programa')).toBe('conservar')
    const snapshot = await new Promise<string>((resolve, reject) => {
      const request = indexedDB.open('geodietrix-studio', 1)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const backup = db.transaction('migrations').objectStore('migrations').get('localStorage-v1')
        backup.onerror = () => { db.close(); reject(backup.error) }
        backup.onsuccess = () => { db.close(); resolve(backup.result.entries[0][1]) }
      }
    })
    expect(snapshot).toBe('{"version":"anterior"}')
  })

  it('lee un QR de enlace público y un QR de versión alta con un decodificador independiente', () => {
    const urls = ['https://ejemplo.test/#/ejercicio/mediatriz/paso/2',
      'https://ejemplo.test/#/compartido?d=' + Array.from({ length: 1_700 }, (_, i) => (i * 43 % 62).toString(36)).join('')]
    for (const url of urls) {
      const matrix = qrModules(url)!
      const pixelsPerModule = 5
      const size = (matrix.length + 8) * pixelsPerModule
      const image = new Uint8ClampedArray(size * size * 4).fill(255)
      matrix.forEach((row, y) => row.forEach((dark, x) => {
        if (!dark) return
        for (let dy = 0; dy < pixelsPerModule; dy++) for (let dx = 0; dx < pixelsPerModule; dx++) {
          const index = ((y + 4) * pixelsPerModule + dy) * size + (x + 4) * pixelsPerModule + dx
          image.fill(0, index * 4, index * 4 + 3)
        }
      }))
      expect(jsQR(image, size, size)?.data).toBe(url)
    }
    expect(qrModules('a'.repeat(3000))).toBeNull()
  })

  it('genera pistas para un paso sin ellas y abre el enlace local con su contenido', async () => {
    const exercise = ExerciseSchema.parse({ ...mediatrix, id: 'local-prueba' })
    const step = exercise.solutions[0].steps[0]
    expect(stepHints({ ...step, hints: [] })).toHaveLength(2)
    // jsdom no implementa Blob.stream. Usa la implementación web disponible en Node.
    const { Blob } = await import('node:buffer')
    vi.stubGlobal('Blob', Blob)
    const encoded = await encodeExercise(exercise)
    await expect(decodeExercise(encoded)).resolves.toEqual(exercise)
    const { link, iframe } = await exerciseShareLinks(exercise, 3, 'https://ejemplo.test/app/')
    expect(link).toContain('#/compartido?d=')
    expect(link).toContain('&paso=3')
    expect(iframe).toContain('&amp;incrustado=1')
  })
})
