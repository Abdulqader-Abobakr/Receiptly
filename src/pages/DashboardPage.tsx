import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Banknote, CircleDollarSign, FilePlus2, Hourglass, ReceiptText, Sparkles, Wallet } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { useReceipts, useSettings } from '@/hooks/useData';
import { computeDashboardStats } from '@/lib/receiptQueries';
import { formatDate, formatMoney, formatMonth, formatNumber } from '@/lib/format';
import { loadDemoData } from '@/services/demoData';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, EmptyState, PageHeader, PageLoader, StatusBadge } from '@/components/ui/Card';
import type { ReceiptStatus } from '@/types';

function StatCard({ label, value, icon, tone, sub }: { label: string; value: string; icon: React.ReactNode; tone: string; sub?: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white" dir="auto">
            {value}
          </p>
          {sub && <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{sub}</div>}
        </div>
        <div className={`rounded-xl p-2.5 ${tone}`}>{icon}</div>
      </div>
    </Card>
  );
}

export function DashboardPage() {
  const { t, lang, dir } = useI18n();
  const receipts = useReceipts();
  const settings = useSettings();
  const [loadingDemo, setLoadingDemo] = useState(false);

  const stats = useMemo(
    () => (receipts && settings ? computeDashboardStats(receipts, settings.currency) : null),
    [receipts, settings],
  );

  if (!receipts || !settings || !stats) return <PageLoader />;

  const money = (n: number, c = settings.currency) => formatMoney(n, c, lang);
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const onLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      const n = await loadDemoData();
      toast.success(t('settings.demoLoaded', { count: n }));
    } catch (e) {
      toast.error(t('error.generic', { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setLoadingDemo(false);
    }
  };

  const newBtn = (
    <Link to="/receipts/new">
      <Button icon={<FilePlus2 className="h-4 w-4" />}>{t('nav.newReceipt')}</Button>
    </Link>
  );

  if (receipts.length === 0) {
    return (
      <>
        <PageHeader title={t('dashboard.title')} subtitle={t('dashboard.subtitle')} actions={newBtn} />
        <Card>
          <EmptyState
            icon={<ReceiptText className="h-8 w-8" />}
            title={t('dashboard.emptyTitle')}
            text={t('dashboard.emptyText')}
            action={
              <>
                {newBtn}
                <Button variant="secondary" icon={<Sparkles className="h-4 w-4" />} onClick={onLoadDemo} loading={loadingDemo}>
                  {t('dashboard.loadDemo')}
                </Button>
              </>
            }
          />
        </Card>
      </>
    );
  }

  const maxMonth = Math.max(1, ...stats.monthly.map((m) => m.total));
  const statusOrder: ReceiptStatus[] = ['paid', 'partial', 'unpaid'];
  const statusColor: Record<ReceiptStatus, string> = { paid: 'bg-emerald-500', partial: 'bg-amber-500', unpaid: 'bg-rose-500' };
  const otherSub =
    stats.others.length > 0 ? (
      <span>
        + {t('dashboard.otherCurrencies')}: {stats.others.map((o) => formatMoney(o.total, o.currency, lang)).join('، ')}
      </span>
    ) : (
      t('dashboard.inCurrency', { currency: settings.currency })
    );

  return (
    <>
      <PageHeader title={t('dashboard.title')} subtitle={t('dashboard.subtitle')} actions={newBtn} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('dashboard.receiptsCount')}
          value={formatNumber(stats.count, lang)}
          icon={<ReceiptText className="h-5 w-5" />}
          tone="bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
          sub={`${t('dashboard.thisMonth')}: ${money(stats.thisMonthTotal)}`}
        />
        <StatCard
          label={t('dashboard.totalSales')}
          value={money(stats.primary.total)}
          icon={<CircleDollarSign className="h-5 w-5" />}
          tone="bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"
          sub={otherSub}
        />
        <StatCard
          label={t('dashboard.totalPaid')}
          value={money(stats.primary.paid)}
          icon={<Wallet className="h-5 w-5" />}
          tone="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
          sub={t('dashboard.inCurrency', { currency: settings.currency })}
        />
        <StatCard
          label={t('dashboard.totalOutstanding')}
          value={money(stats.primary.outstanding)}
          icon={<Hourglass className="h-5 w-5" />}
          tone="bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
          sub={t('dashboard.inCurrency', { currency: settings.currency })}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('dashboard.salesLast6')} icon={<Banknote className="h-4 w-4" />} />
          <div className="px-5 pb-5 pt-6">
            <div className="flex h-52 items-end gap-3 sm:gap-5" dir="ltr">
              {stats.monthly.map((m) => {
                const h = (m.total / maxMonth) * 100;
                const ph = m.total ? (m.paid / m.total) * 100 : 0;
                return (
                  <div key={`${m.year}-${m.month}`} className="group flex h-full flex-1 flex-col items-center justify-end gap-2">
                    <div className="text-[10px] font-medium text-slate-500 opacity-0 transition group-hover:opacity-100 dark:text-slate-400" dir="auto">
                      {money(m.total)}
                    </div>
                    <div
                      className="relative w-full max-w-[52px] overflow-hidden rounded-t-lg bg-brand-200 dark:bg-brand-900"
                      style={{ height: `${Math.max(h, m.total ? 3 : 1)}%` }}
                      title={`${money(m.total)}`}
                    >
                      <div className="absolute inset-x-0 bottom-0 bg-brand-600 dark:bg-brand-500" style={{ height: `${ph}%` }} />
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatMonth(m.year, m.month, lang)}</div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand-600" />{t('dashboard.totalPaid')}</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand-200 dark:bg-brand-900" />{t('dashboard.totalOutstanding')}</span>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('dashboard.statusBreakdown')} />
          <div className="space-y-4 p-5">
            <div className="flex h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              {statusOrder.map((s) => (
                <div key={s} className={statusColor[s]} style={{ width: `${(stats.byStatus[s] / stats.count) * 100}%` }} />
              ))}
            </div>
            {statusOrder.map((s) => (
              <div key={s} className="flex items-center justify-between text-sm">
                <StatusBadge status={s} />
                <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {formatNumber(stats.byStatus[s], lang)}
                  <span className="ms-2 text-xs font-normal text-slate-400">
                    {formatNumber(Math.round((stats.byStatus[s] / stats.count) * 100), lang)}%
                  </span>
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title={t('dashboard.recent')}
          icon={<ReceiptText className="h-4 w-4" />}
          actions={
            <Link to="/receipts" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">
              {t('dashboard.viewAll')}
              <Arrow className="h-4 w-4" />
            </Link>
          }
        />
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {receipts.slice(0, 6).map((r) => (
            <li key={r.id}>
              <Link to={`/receipts/${r.id}`} className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <div className="min-w-0">
                  <div className="truncate font-medium text-slate-900 dark:text-slate-100">{r.customer.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <bdi>{r.number}</bdi> · {formatDate(r.date, lang)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden sm:inline-flex">
                    <StatusBadge status={r.status} />
                  </span>
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-white" dir="auto">
                    {formatMoney(r.totals.total, r.currency, lang)}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
