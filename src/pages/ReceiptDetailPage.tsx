import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  CreditCard,
  Download,
  FileWarning,
  Pencil,
  Printer,
  Trash2,
} from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { useReceipt } from '@/hooks/useData';
import { useReceiptActions } from '@/hooks/useReceiptActions';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';
import { recordPayment } from '@/services/receiptService';
import { ValidationError } from '@/services/settingsService';
import { ReceiptDocument } from '@/components/receipt/ReceiptDocument';
import { A4_WIDTH, THERMAL_WIDTH } from '@/components/receipt/shared';
import { ScaledPreview } from '@/components/receipt/ScaledPreview';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, EmptyState, PageHeader, PageLoader, StatusBadge } from '@/components/ui/Card';
import { Field, NumberInput } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';

export function ReceiptDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, lang, dir } = useI18n();
  const navigate = useNavigate();
  const receipt = useReceipt(id);
  const actions = useReceiptActions({ afterDelete: () => navigate('/receipts') });

  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [payErr, setPayErr] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  if (receipt === undefined) return <PageLoader />;
  const BackArrow = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (receipt === null) {
    return (
      <Card>
        <EmptyState
          icon={<FileWarning className="h-8 w-8" />}
          title={t('editor.notFound')}
          text={t('detail.notFoundText')}
          action={
            <Link to="/receipts">
              <Button>{t('common.back')}</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const money = (n: number) => formatMoney(n, receipt.currency, lang);
  const docWidth = receipt.design.template === 'thermal' ? THERMAL_WIDTH : A4_WIDTH;

  const openPayment = () => {
    setPayAmount(receipt.totals.balance);
    setPayErr(null);
    setPayOpen(true);
  };

  const submitPayment = async () => {
    setPaying(true);
    setPayErr(null);
    try {
      await recordPayment(receipt.id, payAmount);
      toast.success(t('detail.paymentRecorded'));
      setPayOpen(false);
    } catch (e) {
      if (e instanceof ValidationError) {
        const first = Object.values(e.errors)[0];
        if (first) setPayErr(t(first.key, first.params));
      } else {
        setPayErr(e instanceof Error ? e.message : String(e));
      }
    } finally {
      setPaying(false);
    }
  };

  return (
    <>
      <PageHeader
        back={
          <Link to="/receipts" className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200">
            <BackArrow className="h-3.5 w-3.5" />
            {t('nav.receipts')}
          </Link>
        }
        title={t('detail.title', { number: receipt.number })}
        subtitle={`${receipt.customer.name} · ${formatDate(receipt.date, lang, 'long')}`}
        actions={
          <>
            {receipt.totals.balance > 0 && (
              <Button variant="outline" icon={<CreditCard className="h-4 w-4" />} onClick={openPayment}>
                {t('detail.recordPayment')}
              </Button>
            )}
            <Button
              icon={<Download className="h-4 w-4" />}
              onClick={() => actions.download(receipt)}
              loading={actions.busy === `pdf:${receipt.id}`}
            >
              {t('common.download')}
            </Button>
            <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => actions.print(receipt)}>
              {t('common.print')}
            </Button>
            <Link to={`/receipts/${receipt.id}/edit`}>
              <Button variant="secondary" icon={<Pencil className="h-4 w-4" />}>
                {t('common.edit')}
              </Button>
            </Link>
            <Button
              variant="secondary"
              icon={<Copy className="h-4 w-4" />}
              onClick={() => actions.duplicate(receipt)}
              loading={actions.busy === `dup:${receipt.id}`}
            >
              {t('common.duplicate')}
            </Button>
            <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => actions.requestDelete(receipt)}>
              {t('common.delete')}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Summary sidebar */}
        <div className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader title={t('detail.summary')} actions={<StatusBadge status={receipt.status} />} />
            <CardBody className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">{t('editor.subtotal')}</span>
                <bdi className="tabular-nums">{money(receipt.totals.subtotal)}</bdi>
              </div>
              {receipt.totals.discountTotal > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('editor.discountTotal')}</span>
                  <bdi className="tabular-nums">− {money(receipt.totals.discountTotal)}</bdi>
                </div>
              )}
              {receipt.totals.taxTotal > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('editor.taxTotal')}</span>
                  <bdi className="tabular-nums">{money(receipt.totals.taxTotal)}</bdi>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold dark:border-slate-800">
                <span>{t('editor.grandTotal')}</span>
                <bdi className="tabular-nums text-brand-700 dark:text-brand-300">{money(receipt.totals.total)}</bdi>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('editor.amountPaid')}</span>
                <bdi className="tabular-nums">{money(receipt.totals.amountPaid)}</bdi>
              </div>
              <div className="flex justify-between font-semibold">
                <span>{t('editor.balance')}</span>
                <bdi className={receipt.totals.balance > 0 ? 'tabular-nums text-rose-600 dark:text-rose-400' : 'tabular-nums text-emerald-600'}>
                  {money(receipt.totals.balance)}
                </bdi>
              </div>
              <div className="border-t border-slate-100 pt-3 text-xs text-slate-500 space-y-1 dark:border-slate-800">
                <div className="flex justify-between">
                  <span>{t('editor.paymentMethod')}</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {t(`payment.${receipt.paymentMethod}`)}
                    {receipt.paymentMethod === 'other' && receipt.paymentMethodNote ? ` (${receipt.paymentMethodNote})` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{t('editor.template')}</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">{t(`template.${receipt.design.template}`)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('detail.items')}</span>
                  <span>{receipt.items.length}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('detail.created')}</span>
                  <span>{formatDateTime(receipt.createdAt, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('detail.updated')}</span>
                  <span>{formatDateTime(receipt.updatedAt, lang)}</span>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Receipt preview */}
        <div className="lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-slate-200/70 p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900/80">
            <ScaledPreview contentWidth={docWidth}>
              <div className="overflow-hidden rounded-lg shadow-xl">
                <ReceiptDocument receipt={receipt} />
              </div>
            </ScaledPreview>
          </div>
        </div>
      </div>

      {/* Record payment modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={t('detail.recordPayment')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={submitPayment} loading={paying}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <Field label={`${t('detail.paymentAmount')} (${receipt.currency})`} error={payErr} hint={`${t('editor.balance')}: ${money(receipt.totals.balance)}`}>
          {(fid, desc, invalid) => <NumberInput id={fid} aria-describedby={desc} invalid={invalid} value={payAmount} onValueChange={setPayAmount} />}
        </Field>
      </Modal>

      {actions.deleteDialog}
    </>
  );
}
