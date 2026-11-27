import { useEffect, useState } from 'react';
import { CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';
import { uid } from './utils';

type ToastKind = 'success' | 'error' | 'info' | 'loading';

interface ToastItem {
  id: string;
  kind: ToastKind;
  title: string;
  description?: string;
}

type Listener = (items: ToastItem[]) => void;

let items: ToastItem[] = [];
const listeners = new Set<Listener>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function emit() {
  for (const fn of listeners) fn([...items]);
}

function pushToast(kind: ToastKind, title: string, opts?: { id?: string; description?: string; duration?: number }): string {
  const id = opts?.id ?? uid();
  const existingIdx = items.findIndex((t) => t.id === id);
  const entry: ToastItem = { id, kind, title, description: opts?.description };
  if (existingIdx >= 0) {
    items = items.map((t, i) => (i === existingIdx ? entry : t));
  } else {
    items = [...items.slice(-4), entry];
  }
  const prevTimer = timers.get(id);
  if (prevTimer) clearTimeout(prevTimer);
  if (kind !== 'loading') {
    const t = setTimeout(() => dismissToast(id), opts?.duration ?? 3800);
    timers.set(id, t);
  }
  emit();
  return id;
}

export function dismissToast(id?: string) {
  if (!id) {
    items = [];
    timers.forEach((t) => clearTimeout(t));
    timers.clear();
  } else {
    items = items.filter((t) => t.id !== id);
    const t = timers.get(id);
    if (t) clearTimeout(t);
    timers.delete(id);
  }
  emit();
}

export const toast = {
  success: (title: string, opts?: { id?: string; description?: string }) => pushToast('success', title, opts),
  error: (title: string, opts?: { id?: string; description?: string }) => pushToast('error', title, opts),
  info: (title: string, opts?: { id?: string; description?: string }) => pushToast('info', title, opts),
  loading: (title: string, opts?: { id?: string; description?: string }) => pushToast('loading', title, opts),
  dismiss: dismissToast,
};

export function Toaster({
  dir = 'rtl',
}: {
  theme?: 'light' | 'dark';
  dir?: 'rtl' | 'ltr';
  position?: string;
  richColors?: boolean;
  closeButton?: boolean;
}) {
  const [list, setList] = useState<ToastItem[]>(items);

  useEffect(() => {
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);

  if (list.length === 0) return null;

  return (
    <div
      dir={dir}
      aria-live="polite"
      className={`fixed bottom-4 z-50 flex max-w-sm flex-col gap-2 ${dir === 'rtl' ? 'left-4' : 'right-4'}`}
    >
      {list.map((item) => (
        <div
          key={item.id}
          role="status"
          className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {item.kind === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
          {item.kind === 'error' && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />}
          {item.kind === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />}
          {item.kind === 'loading' && <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-brand-600" />}
          <div className="min-w-0 flex-1">
            <div className="font-medium text-slate-900 dark:text-slate-100">{item.title}</div>
            {item.description && <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.description}</div>}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(item.id)}
            className="rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
