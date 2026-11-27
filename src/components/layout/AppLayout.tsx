import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { FilePlus2, LayoutDashboard, Languages, Menu, Moon, ReceiptText, Settings, Sun, X } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';

function BrandMark() {
  return (
    <Link to="/" className="flex items-center gap-2.5 px-2">
      <img src="./favicon.svg" alt="" className="h-8 w-8" />
      <span className="font-en text-lg font-bold tracking-tight text-slate-900 dark:text-white">Receiptly</span>
    </Link>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const items = [
    { to: '/', label: t('nav.dashboard'), icon: LayoutDashboard, end: true },
    { to: '/receipts', label: t('nav.receipts'), icon: ReceiptText, end: true },
    { to: '/receipts/new', label: t('nav.newReceipt'), icon: FilePlus2, end: true },
    { to: '/settings', label: t('nav.settings'), icon: Settings, end: true },
  ];
  return (
    <nav className="space-y-1" aria-label={t('nav.menu')}>
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              isActive
                ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
            )
          }
        >
          <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function Preferences() {
  const { t, toggleLang } = useI18n();
  const { resolved, toggle } = useTheme();
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon" onClick={toggle} aria-label={t('theme.toggle')} title={resolved === 'dark' ? t('theme.light') : t('theme.dark')}>
        {resolved === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
      </Button>
      <Button variant="ghost" size="sm" onClick={toggleLang} icon={<Languages className="h-4 w-4" />} className="h-9">
        {t('lang.toggle')}
      </Button>
    </div>
  );
}

export function AppLayout() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e border-slate-200 bg-white px-4 py-5 lg:flex dark:border-slate-800 dark:bg-slate-900">
        <BrandMark />
        <p className="mt-1 px-2 text-xs text-slate-500 dark:text-slate-400">{t('app.tagline')}</p>
        <div className="mt-8 flex-1">
          <NavItems />
        </div>
        <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
          <Preferences />
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 start-0 flex w-72 max-w-[85%] flex-col bg-white px-4 py-5 shadow-xl dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <BrandMark />
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label={t('nav.close')}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="mt-8 flex-1">
              <NavItems onNavigate={() => setOpen(false)} />
            </div>
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <Preferences />
            </div>
          </aside>
        </div>
      )}

      <div className="lg:ps-64">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label={t('nav.menu')}>
              <Menu className="h-5 w-5" />
            </Button>
            <BrandMark />
          </div>
          <Preferences />
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
