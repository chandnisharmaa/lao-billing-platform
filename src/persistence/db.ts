/**
 * A thin promise wrapper over IndexedDB. IndexedDB belongs to this site's origin in this
 * browser profile; nothing here can reach a network.
 */
/** Keeps the product's first name on purpose. A new name would hide work that people have already saved. */
export const DB_NAME = 'tenths-workspace';
export const DB_VERSION = 1;

export const COLLECTIONS = [
  'cases',
  'logs',
  'files',
  'requests',
  'deadlines',
  'ruleEdits',
  'activity',
  'settings',
] as const;

export type CollectionName = (typeof COLLECTIONS)[number];

export class StorageError extends Error {
  constructor(message: string, readonly reason?: unknown) {
    super(message);
    this.name = 'StorageError';
  }
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function openDatabase(name = DB_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new StorageError('This browser does not offer local database storage.'));
      return;
    }
    const open = indexedDB.open(name, DB_VERSION);
    open.onupgradeneeded = () => {
      for (const collection of COLLECTIONS) {
        if (!open.result.objectStoreNames.contains(collection)) {
          open.result.createObjectStore(collection, { keyPath: 'id' });
        }
      }
    };
    open.onsuccess = () => {
      // Let another tab delete or upgrade the database instead of blocking it.
      open.result.onversionchange = () => open.result.close();
      resolve(open.result);
    };
    open.onerror = () => reject(new StorageError('Local storage could not be opened.', open.error));
    open.onblocked = () => reject(new StorageError('Local storage is in use by another tab. Close it and reload.'));
  });
}

export interface HasId {
  id: string;
}

export class Database {
  private constructor(private readonly db: IDBDatabase) {}

  static async open(name?: string): Promise<Database> {
    return new Database(await openDatabase(name));
  }

  getAll<T extends HasId>(collection: CollectionName): Promise<T[]> {
    return request(this.db.transaction(collection).objectStore(collection).getAll() as IDBRequest<T[]>);
  }

  get<T extends HasId>(collection: CollectionName, id: string): Promise<T | undefined> {
    return request(this.db.transaction(collection).objectStore(collection).get(id) as IDBRequest<T | undefined>);
  }

  /** Writes and deletions in one transaction: all of them happen, or none do. */
  write(changes: { collection: CollectionName; put?: HasId[]; remove?: string[] }[]): Promise<void> {
    if (changes.length === 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([...new Set(changes.map((c) => c.collection))], 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new StorageError('The change was not saved.'));
      for (const change of changes) {
        const store = tx.objectStore(change.collection);
        change.put?.forEach((record) => store.put(record));
        change.remove?.forEach((id) => store.delete(id));
      }
    });
  }

  clear(collections: readonly CollectionName[] = COLLECTIONS): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([...collections], 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      collections.forEach((c) => tx.objectStore(c).clear());
    });
  }

  close() {
    this.db.close();
  }
}
