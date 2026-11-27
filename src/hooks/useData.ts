import { useEffect, useState } from 'react';
import { db, subscribeDb } from '@/services/db';
import { withDefaults } from '@/services/settingsService';
import type { AppSettings, Receipt } from '@/types';

function useDbQuery<T>(fn: () => Promise<T>, deps: unknown[]): T | undefined {
  const [value, setValue] = useState<T | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const run = () => {
      fn().then((res) => {
        if (active) setValue(res);
      });
    };
    run();
    const unsub = subscribeDb(run);
    return () => {
      active = false;
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return value;
}

/** Reactive settings (undefined while loading). */
export function useSettings(): AppSettings | undefined {
  return useDbQuery(async () => withDefaults(await db.settings.get('app')), []);
}

/** Reactive receipts list sorted newest first (undefined while loading). */
export function useReceipts(): Receipt[] | undefined {
  return useDbQuery(async () => {
    const all = await db.receipts.toArray();
    return all.sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));
  }, []);
}

/** Reactive single receipt: undefined = loading, null = not found. */
export function useReceipt(id: string | undefined): Receipt | null | undefined {
  return useDbQuery(async () => (id ? ((await db.receipts.get(id)) ?? null) : null), [id]);
}
