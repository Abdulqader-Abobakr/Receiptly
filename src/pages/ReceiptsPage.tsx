import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Copy,
  Download,
  Eye,
  FilePlus2,
  FileSpreadsheet,
  Pencil,
  Printer,
  ReceiptText,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { useReceipts } from '@/hooks/useData';
import { useReceiptActions } from '@/hooks/useReceiptActions';
import { EMPTY_FILTERS, filterReceipts, sortReceipts, type ReceiptFilters, type SortDir, type SortKey } from '@/lib/receiptQueries';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import { exportReceiptsCsv } from '@/services/exportService';
import { Button } from '@/components/ui/Button';
import { Card, EmptyState, PageHeader, PageLoader, StatusBadge } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { RECEIPT_STATUSES, type ReceiptStatus } from '@/types';

const PAGE_SIZES = [10, 25, 50] as const;

export function ReceiptsPage() {
  const { t, lang } = useI18n();
  const receipts = useReceipts();
  const actions = useReceiptActions();

  const [filters, setFilters] = useState<ReceiptFilters>(EMPTY_FILTERS);
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(1);

  const filtered = useMemo(() => {
    if (!receipts) return [];
    return sortReceipts(filterReceipts(receipts, filters), sortKey, sortDir);
  }, [receipts, filters, sortKey, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [filters, sortKey, sortDir, pageSize]);

  if (!receipts) return <PageLoader />;

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const hasActiveFilters =
    filters.query.trim() !== '' || filters.status !== 'all' || filters.from !== '' || filters.to !== '';

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(k);
      setSortDir(k === 'date' || k === 'total' || k === 'balance' ? 'desc' : 'asc');
    }
  };

  const SortIcon = ({ k }: { k: SortKey }) => {
    if (sortKey !== k) return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />;
    return sortDir === 'asc' ? <ArrowUp className="h-3.5 w-3.5 text-brand-600" /> : <ArrowDown className="h-3.5 w-3.5 text-brand-600" />;
  };

  const onExportCsv = () => {
    if (filtered.length === 0) {
      toast.info(t('receipts.nothingToExport'));
      return;
    }
    exportReceiptsCsv(filtered);
    toast.success(t('receipts.csvExported', { count: filtered.length }));
  };

  const headerActions = (
    <>
      <Button variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" />} onClick={onExportCsv} disabled={filtered.length === 0}>
        {t('common.exportCsv')}
      </Button>
      <Link to="/receipts/new">
        <Button icon={<FilePlus2 className="h-4 w-4" />}>{t('nav.newReceipt')}</Button>
      </Link>
    </>
  );

  if (receipts.length === 0) {
    return (
      <>
        <PageHeader title={t('receipts.title')} subtitle={t('receipts.subtitle')} actions={headerActions} />
        <Card>
          <EmptyState
            icon={<ReceiptText className="h-8 w-8" />}
            title={t('receipts.emptyTitle')}
            text={t('receipts.emptyText')}
            action={
              <Link to="/receipts/new">
                <Button icon={<FilePlus2 className="h-4 w-4" />}>{t('nav.newReceipt')}</Button>
              </Link>
            }
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={t('receipts.title')}
        subtitle={`${t('receipts.subtitle')} · ${t('receipts.count', { count: filtered.length })}`}
        actions={headerActions}
      />

      {/* Filter bar */}
      <Card className="mb-5 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-5">
            <Search className="pointer-events-none absolute inset-y-0 inset-s-3 my-auto h-4 w-4 text-slate-400" />
            <Input
              value={filters.query}
              onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
              placeholder={t('receipts.searchPlaceholder')}
              className="ps-9"
              aria-label={t('common.search')}
            />
          </div>
          <div className="lg:col-span-2">
            <Select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value as ReceiptStatus | 'all' }))}
              aria-label={t('receipts.status')}
            >
              <option value="all">{t('receipts.status')}: {t('common.all')}</option>
              {RECEIPT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`status.${s}`)}
                </option>
              ))}
            </Select>
          </div>
          <div className="lg:col-span-2">
            <Input
              type="date"
              value={filters.from}
              onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))}
              aria-label={t('receipts.from')}
              title={t('receipts.from')}
            />
          </div>
          <div className="lg:col-span-2">
            <Input
              type="date"
              value={filters.to}
              onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))}
              aria-label={t('receipts.to')}
              title={t('receipts.to')}
            />
          </div>
          <div className="flex items-center justify-end lg:col-span-1">
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)} icon={<X className="h-4 w-4" />} title={t('common.clearFilters')}>
                <span className="lg:sr-only">{t('common.clearFilters')}</span>
              </Button>
            )}
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Search className="h-8 w-8" />}
            title={t('receipts.noResults')}
            text={t('receipts.noResultsText')}
            action={
              <Button variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
                {t('common.clearFilters')}
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40">
                  <th className="table-th">
                    <button type="button" onClick={() => toggleSort('number')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                      {t('receipts.number')} <SortIcon k="number" />
                    </button>
                  </th>
                  <th className="table-th">
                    <button type="button" onClick={() => toggleSort('customer')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                      {t('receipts.customer')} <SortIcon k="customer" />
                    </button>
                  </th>
                  <th className="table-th">
                    <button type="button" onClick={() => toggleSort('date')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                      {t('receipts.date')} <SortIcon k="date" />
                    </button>
                  </th>
                  <th className="table-th">{t('receipts.method')}</th>
                  <th className="table-th">
                    <button type="button" onClick={() => toggleSort('total')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                      {t('receipts.total')} <SortIcon k="total" />
                    </button>
                  </th>
                  <th className="table-th">{t('receipts.paid')}</th>
                  <th className="table-th">
                    <button type="button" onClick={() => toggleSort('balance')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                      {t('receipts.balance')} <SortIcon k="balance" />
                    </button>
                  </th>
                  <th className="table-th">{t('receipts.status')}</th>
                  <th className="table-th text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {slice.map((r) => (
                  <tr key={r.id} className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="table-td font-semibold">
                      <Link to={`/receipts/${r.id}`} className="text-brand-700 hover:underline dark:text-brand-300">
                        <bdi>{r.number}</bdi>
                      </Link>
                    </td>
                    <td className="table-td">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{r.customer.name}</div>
                      {r.customer.phone && <div className="text-xs text-slate-400"><bdi>{r.customer.phone}</bdi></div>}
                    </td>
                    <td className="table-td text-slate-600 dark:text-slate-300">{formatDate(r.date, lang)}</td>
                    <td className="table-td text-slate-600 dark:text-slate-300">{t(`payment.${r.paymentMethod}`)}</td>
                    <td className="table-td font-semibold tabular-nums text-slate-900 dark:text-white">
                      <bdi>{formatMoney(r.totals.total, r.currency, lang)}</bdi>
                    </td>
                    <td className="table-td tabular-nums text-slate-600 dark:text-slate-300">
                      <bdi>{formatMoney(r.totals.amountPaid, r.currency, lang)}</bdi>
                    </td>
                    <td className="table-td tabular-nums">
                      <bdi className={r.totals.balance > 0 ? 'font-medium text-rose-600 dark:text-rose-400' : 'text-slate-400'}>
                        {formatMoney(r.totals.balance, r.currency, lang)}
                      </bdi>
                    </td>
                    <td className="table-td">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="table-td">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/receipts/${r.id}`}>
                          <Button variant="ghost" size="icon" title={t('common.view')} aria-label={t('common.view')}>
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Link to={`/receipts/${r.id}/edit`}>
                          <Button variant="ghost" size="icon" title={t('common.edit')} aria-label={t('common.edit')}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => actions.download(r)}
                          loading={actions.busy === `pdf:${r.id}`}
                          title={t('common.download')}
                          aria-label={t('common.download')}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => actions.print(r)} title={t('common.print')} aria-label={t('common.print')}>
                          <Printer className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => actions.duplicate(r)}
                          loading={actions.busy === `dup:${r.id}`}
                          title={t('common.duplicate')}
                          aria-label={t('common.duplicate')}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => actions.requestDelete(r)}
                          title={t('common.delete')}
                          aria-label={t('common.delete')}
                          className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <Select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="h-8 w-20 py-1 text-xs"
                aria-label={t('receipts.perPage')}
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {formatNumber(n, lang)}
                  </option>
                ))}
              </Select>
              <span>{t('receipts.perPage')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span>
                {formatNumber(safePage, lang)} {t('common.of')} {formatNumber(totalPages, lang)}
              </span>
              <Button variant="secondary" size="sm" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                {t('common.previous')}
              </Button>
              <Button variant="secondary" size="sm" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                {t('common.next')}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {actions.deleteDialog}
    </>
  );
}
