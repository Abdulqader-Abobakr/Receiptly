import type { AppSettings, Receipt } from '@/types';

/**
 * Local persistence using IndexedDB (with automatic in-memory fallback for
 * headless/unit-test environments where IndexedDB is unavailable) plus a
 * reactive pub/sub listener so hooks update live across components.
 */

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeDb(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function notifyDbChange() {
  for (const fn of listeners) fn();
}

interface StoreTable<T extends { id: string }> {
  get(id: string): Promise<T | undefined>;
  put(item: T): Promise<string>;
  add(item: T): Promise<string>;
  bulkAdd(items: T[]): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
  toArray(): Promise<T[]>;
  count(): Promise<number>;
  where(field: keyof T): {
    equals(val: unknown): {
      first(): Promise<T | undefined>;
      count(): Promise<number>;
    };
  };
}

function hasNativeIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null && typeof indexedDB.open === 'function';
}

class HybridDatabase {
  receipts: StoreTable<Receipt>;
  settings: StoreTable<AppSettings>;
  private memReceipts = new Map<string, Receipt>();
  private memSettings = new Map<string, AppSettings>();
  private idbPromise: Promise<IDBDatabase | null> | null = null;
  private hydratedPromise: Promise<void> | null = null;

  constructor(private readonly dbName = 'receiptly_v1') {
    this.receipts = this.createTable<Receipt>('receipts', this.memReceipts);
    this.settings = this.createTable<AppSettings>('settings', this.memSettings);
  }

  private openIdb(): Promise<IDBDatabase | null> {
    if (!hasNativeIndexedDB()) return Promise.resolve(null);
    if (!this.idbPromise) {
      this.idbPromise = new Promise((resolve) => {
        try {
          const req = indexedDB.open(this.dbName, 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains('receipts')) {
              db.createObjectStore('receipts', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('settings')) {
              db.createObjectStore('settings', { keyPath: 'id' });
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }
    return this.idbPromise;
  }

  private ensureHydrated(): Promise<void> {
    if (!this.hydratedPromise) {
      this.hydratedPromise = (async () => {
        const idb = await this.openIdb();
        if (!idb) return;
        const readAll = <T extends { id: string }>(storeName: string, target: Map<string, T>) =>
          new Promise<void>((resolve) => {
            try {
              const tx = idb.transaction(storeName, 'readonly');
              const req = tx.objectStore(storeName).getAll();
              req.onsuccess = () => {
                for (const item of (req.result as T[]) ?? []) {
                  if (!target.has(item.id)) target.set(item.id, item);
                }
                resolve();
              };
              req.onerror = () => resolve();
            } catch {
              resolve();
            }
          });
        await Promise.all([
          readAll('receipts', this.memReceipts),
          readAll('settings', this.memSettings),
        ]);
      })();
    }
    return this.hydratedPromise;
  }

  private async persistIdb(storeName: string, op: (store: IDBObjectStore) => void): Promise<void> {
    const idb = await this.openIdb();
    if (!idb) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = idb.transaction(storeName, 'readwrite');
        op(tx.objectStore(storeName));
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private createTable<T extends { id: string }>(storeName: string, map: Map<string, T>): StoreTable<T> {
    const clone = <V,>(v: V): V => JSON.parse(JSON.stringify(v)) as V;
    return {
      get: async (id: string) => {
        await this.ensureHydrated();
        const v = map.get(id);
        return v ? clone(v) : undefined;
      },
      put: async (item: T) => {
        await this.ensureHydrated();
        const copy = clone(item);
        map.set(copy.id, copy);
        await this.persistIdb(storeName, (s) => s.put(copy));
        notifyDbChange();
        return copy.id;
      },
      add: async (item: T) => {
        await this.ensureHydrated();
        const copy = clone(item);
        map.set(copy.id, copy);
        await this.persistIdb(storeName, (s) => s.put(copy));
        notifyDbChange();
        return copy.id;
      },
      bulkAdd: async (items: T[]) => {
        await this.ensureHydrated();
        const copies = items.map(clone);
        for (const c of copies) map.set(c.id, c);
        await this.persistIdb(storeName, (s) => {
          for (const c of copies) s.put(c);
        });
        notifyDbChange();
      },
      delete: async (id: string) => {
        await this.ensureHydrated();
        map.delete(id);
        await this.persistIdb(storeName, (s) => s.delete(id));
        notifyDbChange();
      },
      clear: async () => {
        await this.ensureHydrated();
        map.clear();
        await this.persistIdb(storeName, (s) => s.clear());
        notifyDbChange();
      },
      toArray: async () => {
        await this.ensureHydrated();
        return Array.from(map.values()).map(clone);
      },
      count: async () => {
        await this.ensureHydrated();
        return map.size;
      },
      where: (field: keyof T) => ({
        equals: (val: unknown) => ({
          first: async () => {
            await this.ensureHydrated();
            for (const item of map.values()) {
              if (item[field] === val) return clone(item);
            }
            return undefined;
          },
          count: async () => {
            await this.ensureHydrated();
            let n = 0;
            for (const item of map.values()) {
              if (item[field] === val) n++;
            }
            return n;
          },
        }),
      }),
    };
  }

  async transaction<R>(_mode: string, ...args: unknown[]): Promise<R> {
    const fn = args[args.length - 1] as () => Promise<R>;
    return fn();
  }
}

export const db = new HybridDatabase();
