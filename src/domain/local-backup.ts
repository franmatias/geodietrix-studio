import { z } from 'zod'
import { isDrawingData, persistentDrawingEntries, replaceDrawingEntries } from './technical-storage'

const prefix = 'geodietrix-studio:'
const BackupSchema = z.object({
  format: z.literal('geodietrix-backup'),
  version: z.literal(1),
  createdAt: z.iso.datetime(),
  entries: z.record(z.string().startsWith(prefix), z.string()),
})

export function createLocalBackup(storage: Storage) {
  const drawings = persistentDrawingEntries()
  const entries = Object.fromEntries(Array.from({ length: storage.length }, (_, index) => storage.key(index))
    .filter((key): key is string => key !== null && key.startsWith(prefix))
    .filter(key => !drawings || !isDrawingData(key))
    .flatMap(key => {
      const value = storage.getItem(key)
      return value === null ? [] : [[key, value]]
    }))
  return { format: 'geodietrix-backup', version: 1, createdAt: new Date().toISOString(), entries: { ...entries, ...drawings } } as const
}

export async function restoreLocalBackup(storage: Storage, input: unknown) {
  const backup = BackupSchema.parse(input)
  const withDatabase = persistentDrawingEntries() !== null
  const local = (entries: Record<string, string>) => Object.fromEntries(Object.entries(entries).filter(([key]) =>
    !withDatabase || !isDrawingData(key),
  ))
  const previous = local(createLocalBackup(storage).entries)
  const replacement = local(backup.entries)
  for (const value of Object.values(backup.entries)) {
    // Theme, progress and current exercise can be stored as plain strings.
    if (value.includes('\0')) throw new Error('La copia contiene un valor de almacenamiento inválido.')
  }
  const remove = (entries: Record<string, string>) => Object.keys(entries).forEach(key => storage.removeItem(key))
  const write = (entries: Record<string, string>) => Object.entries(entries).forEach(([key, value]) => storage.setItem(key, value))
  remove(previous)
  try {
    write(replacement)
    await replaceDrawingEntries(backup.entries)
  } catch (error) {
    remove(replacement)
    write(previous)
    throw error
  }
}
