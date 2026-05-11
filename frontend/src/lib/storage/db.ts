import type { NormalizedHealthData, DayMetrics, PhysiologicalDay } from '@/types'

const DB_NAME = 'openwhoop'
const DB_VERSION = 1

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains('rawData'))
        db.createObjectStore('rawData', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('days'))
        db.createObjectStore('days', { keyPath: 'date' })
      if (!db.objectStoreNames.contains('metrics'))
        db.createObjectStore('metrics', { keyPath: 'date' })
      if (!db.objectStoreNames.contains('meta'))
        db.createObjectStore('meta', { keyPath: 'key' })
    }
  })
}

function tx<T>(db: IDBDatabase, store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode)
    const req = fn(t.objectStore(store))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function saveRawData(data: NormalizedHealthData): Promise<void> {
  const db = await openDB()
  await tx(db, 'rawData', 'readwrite', s => s.put({ id: 'main', ...data, savedAt: Date.now() }))
}

export async function loadRawData(): Promise<NormalizedHealthData | null> {
  try {
    const db = await openDB()
    const result = await tx<{ id: string } & NormalizedHealthData | undefined>(db, 'rawData', 'readonly', s => s.get('main'))
    if (!result) return null
    // Re-hydrate Date objects (IndexedDB serializes them fine but just in case)
    return result as NormalizedHealthData
  } catch {
    return null
  }
}

export async function saveDays(days: PhysiologicalDay[]): Promise<void> {
  const db = await openDB()
  const t = db.transaction('days', 'readwrite')
  const store = t.objectStore('days')
  for (const day of days) store.put(day)
  await new Promise<void>((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error) })
}

export async function loadDays(): Promise<PhysiologicalDay[]> {
  const db = await openDB()
  return tx<PhysiologicalDay[]>(db, 'days', 'readonly', s => s.getAll())
}

export async function saveMetrics(metrics: DayMetrics[]): Promise<void> {
  const db = await openDB()
  const t = db.transaction('metrics', 'readwrite')
  const store = t.objectStore('metrics')
  for (const m of metrics) store.put(m)
  await new Promise<void>((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error) })
}

export async function loadMetrics(): Promise<DayMetrics[]> {
  const db = await openDB()
  return tx<DayMetrics[]>(db, 'metrics', 'readonly', s => s.getAll())
}

export async function clearAll(): Promise<void> {
  const db = await openDB()
  const stores = ['rawData', 'days', 'metrics', 'meta']
  const t = db.transaction(stores, 'readwrite')
  stores.forEach(s => t.objectStore(s).clear())
  await new Promise<void>((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error) })
}
