// Minimal promise wrapper over IndexedDB for local mode: one object store per table.

const DB_NAME = 'zeyen-notebook';
const STORES = ['habits', 'journal_days', 'user_settings', 'goal_topics', 'notes', 'note_items', 'recipes'] as const;
// Raised whenever a store is added: opening at a higher version runs onupgradeneeded, which makes the missing ones.
const DB_VERSION = 2;
export type StoreName = (typeof STORES)[number];

let dbp: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const d = req.result;
        for (const s of STORES) {
          if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: s === 'journal_days' ? 'day' : s === 'user_settings' ? 'key' : 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

const done = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

export async function getAll<T>(store: StoreName): Promise<T[]> {
  return done((await db()).transaction(store).objectStore(store).getAll()) as Promise<T[]>;
}

export async function get<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  return done((await db()).transaction(store).objectStore(store).get(key)) as Promise<T | undefined>;
}

export async function put(store: StoreName, ...rows: object[]): Promise<void> {
  const tx = (await db()).transaction(store, 'readwrite');
  for (const r of rows) tx.objectStore(store).put(r);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function del(store: StoreName, ...keys: IDBValidKey[]): Promise<void> {
  const tx = (await db()).transaction(store, 'readwrite');
  for (const k of keys) tx.objectStore(store).delete(k);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
