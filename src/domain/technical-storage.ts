import { ref } from 'vue'

const databaseName = 'geodietrix-studio'
const dbVersion = 1
const dataStore = 'drawing-data'
const migrationStore = 'migrations'
let database: IDBDatabase | undefined
let loaded = new Map<string, string>()
let pending: Promise<void> = Promise.resolve()
const failed = new Set<string>()
export const storageNotice = ref('')

export function isDrawingData(key: string) {
  return /^geodietrix-studio:(?:project:|exercises:local:|exercise-snapshots:|solid:)/.test(key)
}

function request<T>(operation: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result)
    operation.onerror = () => reject(operation.error)
  })
}

function finished(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('La transacción se interrumpió.'))
  })
}

async function openDatabase() {
  const opening = indexedDB.open(databaseName, dbVersion)
  opening.onblocked = () => { storageNotice.value = 'Cierra otras pestañas de GeoDietrix para terminar la migración.' }
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore(dataStore)
    opening.result.createObjectStore(migrationStore)
  }
  const connection = await request(opening)
  connection.onversionchange = () => connection.close()
  return connection
}

async function migrate(connection: IDBDatabase) {
  const transaction = connection.transaction([dataStore, migrationStore], 'readwrite')
  const completion = finished(transaction)
  const migration = transaction.objectStore(migrationStore)
  const data = transaction.objectStore(dataStore)
  // Schedule writes inside the success event so Safari keeps the transaction active.
  const check = migration.get('localStorage-v1')
  check.onsuccess = () => {
    if (check.result) return
    const snapshot: [string, string][] = []
    try {
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index)
        const value = key && isDrawingData(key) ? localStorage.getItem(key) : null
        if (key && value !== null) snapshot.push([key, value])
      }
      migration.put({ date: new Date().toISOString(), entries: snapshot }, 'localStorage-v1')
      for (const [key, value] of snapshot) data.put(value, key)
    } catch { transaction.abort() }
  }
  await completion
}

export async function initializeDrawingStorage() {
  if (!('indexedDB' in globalThis)) return
  let connection: IDBDatabase | undefined
  try {
    connection = await openDatabase()
    await migrate(connection)
    const transaction = connection.transaction(dataStore, 'readonly')
    const data = transaction.objectStore(dataStore)
    const [keys, values] = await Promise.all([request(data.getAllKeys()), request(data.getAll())])
    loaded = new Map(keys.map((key, index) => [String(key), String(values[index])]))
    database = connection
  } catch {
    connection?.close()
    storageNotice.value = 'IndexedDB no está disponible. Se usará el almacenamiento local del navegador.'
  }
}

export const drawingStorage = {
  getItem(key: string) {
    return database ? loaded.get(key) ?? null : localStorage.getItem(key)
  },
  setItem(key: string, value: string) {
    if (!database) {
      localStorage.setItem(key, value)
      return
    }
    loaded.set(key, value)
    const connection = database
    pending = pending.then(async () => {
      const transaction = connection.transaction(dataStore, 'readwrite')
      const completion = finished(transaction)
      transaction.objectStore(dataStore).put(value, key)
      await completion
      failed.delete(key)
      if (!failed.size) storageNotice.value = ''
    }).catch(() => {
      failed.add(key)
      storageNotice.value = 'No se pudo guardar un cambio en el navegador. Descarga una copia antes de cerrar.'
    })
  },
}

export const persistentDrawingEntries = () => database ? Object.fromEntries(loaded) : null

export async function replaceDrawingEntries(entries: Record<string, string>) {
  if (!database) return
  await pending
  const transaction = database.transaction(dataStore, 'readwrite')
  const completion = finished(transaction)
  const store = transaction.objectStore(dataStore)
  const next = Object.entries(entries).filter(([key]) => isDrawingData(key))
  store.clear()
  for (const [key, value] of next) store.put(value, key)
  await completion
  loaded = new Map(next)
  failed.clear()
  storageNotice.value = ''
}
