import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertOctagon } from 'lucide-react';
import { makeT } from '@/i18n/I18nProvider';

/** Catches render errors and shows a friendly recovery screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Receiptly crashed:', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const lang = (document.documentElement.lang === 'en' ? 'en' : 'ar') as 'ar' | 'en';
    const t = makeT(lang);
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="card max-w-md p-8 text-center">
          <AlertOctagon className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-4 text-lg font-semibold">{t('error.title')}</h1>
          <p className="mt-2 text-sm text-slate-500">{t('error.text')}</p>
          <pre className="mt-4 max-h-32 overflow-auto rounded bg-slate-100 p-2 text-start text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300" dir="ltr">
            {this.state.error.message}
          </pre>
          <button className="mt-6 rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800" onClick={() => location.reload()}>
            {t('error.reload')}
          </button>
        </div>
      </div>
    );
  }
}
