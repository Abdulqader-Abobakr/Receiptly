import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building2,
  Calculator,
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  FileWarning,
  Palette,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  User,
} from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { useReceipt, useSettings } from '@/hooks/useData';
import { amountForStatus, calculateTotals, deriveStatus } from '@/lib/calculations';
import { CURRENCIES } from '@/lib/currencies';
import { formatMoney, formatNumber } from '@/lib/format';
import { formatReceiptNumber } from '@/lib/numbering';
import { hasErrors, validateReceiptDraft, type FieldErrors } from '@/lib/validation';
import {
  createDraftFromSettings,
  createReceipt,
  DuplicateNumberError,
  emptyLineItem,
  receiptToDraft,
  updateReceipt,
} from '@/services/receiptService';
import { ValidationError } from '@/services/settingsService';
import { downloadReceiptPdf, printReceipt } from '@/services/exportService';
import { ReceiptDocument } from '@/components/receipt/ReceiptDocument';
import { A4_WIDTH, THERMAL_WIDTH } from '@/components/receipt/shared';
import { ScaledPreview } from '@/components/receipt/ScaledPreview';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, EmptyState, PageHeader, PageLoader, StatusBadge } from '@/components/ui/Card';
import { Field, Input, NumberInput, Select, Textarea, useFieldError } from '@/components/ui/Field';
import { LogoUploader } from '@/components/ui/LogoUploader';
import { cn, uid } from '@/lib/utils';
import {
  FONT_IDS,
  PAYMENT_METHODS,
  RECEIPT_STATUSES,
  TEMPLATE_IDS,
  type DiscountType,
  type FontId,
  type Lang,
  type LineItem,
  type PaymentMethod,
  type ReceiptDraft,
  type ReceiptStatus,
  type TemplateId,
} from '@/types';

const COLOR_SWATCHES = ['#16695d', '#0f766e', '#1e3a8a', '#0e7490', '#334155', '#7c2d12', '#86198f', '#b45309'];

export function ReceiptEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const { t, lang, dir } = useI18n();
  const navigate = useNavigate();

  const settings = useSettings();
  const existing = useReceipt(id);

  const [draft, setDraft] = useState<ReceiptDraft | null>(null);
  const [autoNumber, setAutoNumber] = useState<boolean>(!isEdit);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState<'save' | 'download' | null>(null);
  const [mobileTab, setMobileTab] = useState<'form' | 'preview'>('form');
  const initializedFor = useRef<string | null>(null);

  useEffect(() => {
    const key = isEdit ? `edit:${id}` : 'new';
    if (initializedFor.current === key) return;
    if (isEdit) {
      if (existing) {
        setDraft(receiptToDraft(existing));
        setAutoNumber(false);
        initializedFor.current = key;
      }
    } else if (settings) {
      setDraft(createDraftFromSettings(settings));
      setAutoNumber(true);
      initializedFor.current = key;
    }
  }, [isEdit, id, existing, settings]);

  // Re-validate live once the user has attempted a submit
  useEffect(() => {
    if (submitted && draft) setErrors(validateReceiptDraft(draft));
  }, [submitted, draft]);

  const totals = useMemo(
    () => (draft ? calculateTotals(draft.items, draft.amountPaid, draft.currency) : null),
    [draft],
  );

  // Keep status synchronised with total vs amountPaid
  const derivedStatus: ReceiptStatus = useMemo(
    () => (totals && draft ? deriveStatus(totals.total, draft.amountPaid) : 'unpaid'),
    [totals, draft],
  );

  const err = useFieldError(errors);
  const BackArrow = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (!settings || (isEdit && existing === undefined)) return <PageLoader />;
  if (isEdit && existing === null) {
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
  if (!draft || !totals) return <PageLoader />;

  const viewModel = { ...draft, status: derivedStatus, totals };
  const money = (n: number) => formatMoney(n, draft.currency, lang);
  const docWidth = draft.design.template === 'thermal' ? THERMAL_WIDTH : A4_WIDTH;

  const updateItem = (idx: number, patch: Partial<LineItem>) =>
    setDraft((d) => (d ? { ...d, items: d.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) } : d));

  const addItem = () =>
    setDraft((d) => (d ? { ...d, items: [...d.items, emptyLineItem(settings.defaultTaxRate)] } : d));

  const removeItem = (idx: number) =>
    setDraft((d) => (d && d.items.length > 1 ? { ...d, items: d.items.filter((_, i) => i !== idx) } : d));

  const duplicateItem = (idx: number) =>
    setDraft((d) => {
      if (!d) return d;
      const copy = { ...d.items[idx], id: uid() };
      const next = [...d.items];
      next.splice(idx + 1, 0, copy);
      return { ...d, items: next };
    });

  const moveItem = (idx: number, delta: -1 | 1) =>
    setDraft((d) => {
      if (!d) return d;
      const target = idx + delta;
      if (target < 0 || target >= d.items.length) return d;
      const next = [...d.items];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...d, items: next };
    });

  const regenerateNumber = () => {
    const number = formatReceiptNumber(settings.numberFormat, settings.nextSequence, draft.date, settings.sequencePadding);
    setDraft((d) => (d ? { ...d, number } : d));
    if (!isEdit) setAutoNumber(true);
  };

  const onDateChange = (date: string) => {
    setDraft((d) => {
      if (!d) return d;
      const number =
        !isEdit && autoNumber
          ? formatReceiptNumber(settings.numberFormat, settings.nextSequence, date, settings.sequencePadding)
          : d.number;
      return { ...d, date, number };
    });
  };

  const setStatus = (s: ReceiptStatus) => {
    setDraft((d) => (d ? { ...d, status: s, amountPaid: amountForStatus(s, totals.total, d.amountPaid) } : d));
  };

  const handleSave = async (andDownload = false) => {
    setSubmitted(true);
    const currentErrors = validateReceiptDraft({ ...draft, status: derivedStatus });
    setErrors(currentErrors);
    if (hasErrors(currentErrors)) {
      toast.error(t('editor.fixErrors'));
      setMobileTab('form');
      return;
    }

    setSaving(andDownload ? 'download' : 'save');
    try {
      const payload = { ...draft, status: derivedStatus };
      const saved = isEdit && id ? await updateReceipt(id, payload) : await createReceipt(payload, { autoNumber });
      toast.success(t('editor.saved', { number: saved.number }));
      if (andDownload) {
        const tid = toast.loading(t('pdf.generating'));
        try {
          await downloadReceiptPdf(saved);
          toast.success(t('pdf.done'), { id: tid });
        } catch (e) {
          toast.error(t('error.pdf'), { id: tid, description: e instanceof Error ? e.message : undefined });
        }
      }
      navigate(`/receipts/${saved.id}`);
    } catch (e) {
      if (e instanceof DuplicateNumberError) {
        setErrors((prev) => ({ ...prev, number: { key: 'v.duplicateNumber' } }));
        setAutoNumber(false);
        toast.error(t('v.duplicateNumber'));
      } else if (e instanceof ValidationError) {
        setErrors(e.errors);
        toast.error(t('editor.fixErrors'));
      } else {
        toast.error(t('error.generic', { message: e instanceof Error ? e.message : String(e) }));
      }
    } finally {
      setSaving(null);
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
        title={isEdit ? t('editor.editTitle', { number: existing?.number ?? '' }) : t('editor.newTitle')}
        subtitle={t('editor.subtitle')}
        actions={
          <>
            <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => printReceipt(viewModel)}>
              {t('common.print')}
            </Button>
            <Button
              variant="secondary"
              icon={<Download className="h-4 w-4" />}
              loading={saving === 'download'}
              disabled={saving !== null}
              onClick={() => handleSave(true)}
            >
              {t('editor.saveAndDownload')}
            </Button>
            <Button icon={<Save className="h-4 w-4" />} loading={saving === 'save'} disabled={saving !== null} onClick={() => handleSave(false)}>
              {t('common.save')}
            </Button>
          </>
        }
      />

      {/* Mobile form/preview switcher */}
      <div className="mb-4 flex rounded-xl border border-slate-200 bg-white p-1 xl:hidden dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMobileTab('form')}
          className={cn(
            'flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition',
            mobileTab === 'form' ? 'bg-brand-700 text-white' : 'text-slate-600 dark:text-slate-300',
          )}
        >
          <FileText className="h-4 w-4" />
          {t('common.form')}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={cn(
            'flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition',
            mobileTab === 'preview' ? 'bg-brand-700 text-white' : 'text-slate-600 dark:text-slate-300',
          )}
        >
          <Eye className="h-4 w-4" />
          {t('common.preview')}
        </button>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Form column */}
        <div className={cn('space-y-6 xl:col-span-7', mobileTab === 'preview' && 'hidden xl:block')}>
          {/* 1. Receipt Info */}
          <Card>
            <CardHeader title={t('editor.sectionInfo')} icon={<FileText className="h-4 w-4" />} />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Field label={t('editor.number')} required error={err('number')} hint={!isEdit && autoNumber ? t('editor.numberAuto') : undefined}>
                {(fid, desc, invalid) => (
                  <div className="flex gap-1.5">
                    <Input
                      id={fid}
                      aria-describedby={desc}
                      invalid={invalid}
                      dir="ltr"
                      value={draft.number}
                      onChange={(e) => {
                        setAutoNumber(false);
                        setDraft({ ...draft, number: e.target.value });
                      }}
                    />
                    <Button variant="secondary" size="icon" onClick={regenerateNumber} title={t('editor.regenerate')} aria-label={t('editor.regenerate')}>
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </Field>

              <Field label={t('editor.date')} required error={err('date')}>
                {(fid, desc, invalid) => (
                  <Input id={fid} type="date" aria-describedby={desc} invalid={invalid} value={draft.date} onChange={(e) => onDateChange(e.target.value)} />
                )}
              </Field>

              <Field label={t('editor.currency')}>
                {(fid) => (
                  <Select id={fid} value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value })}>
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} — {lang === 'ar' ? c.nameAr : c.nameEn}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>

              <Field label={t('editor.paymentMethod')}>
                {(fid) => (
                  <Select id={fid} value={draft.paymentMethod} onChange={(e) => setDraft({ ...draft, paymentMethod: e.target.value as PaymentMethod })}>
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {t(`payment.${m}`)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>

              {draft.paymentMethod === 'other' && (
                <Field label={t('editor.paymentMethodNote')} error={err('paymentMethodNote')} className="sm:col-span-2">
                  {(fid, desc, invalid) => (
                    <Input
                      id={fid}
                      aria-describedby={desc}
                      invalid={invalid}
                      value={draft.paymentMethodNote}
                      onChange={(e) => setDraft({ ...draft, paymentMethodNote: e.target.value })}
                    />
                  )}
                </Field>
              )}
            </CardBody>
          </Card>

          {/* 2. Business */}
          <Card>
            <CardHeader
              title={t('editor.sectionBusiness')}
              icon={<Building2 className="h-4 w-4" />}
              actions={
                settings.business.name && (
                  <Button variant="ghost" size="sm" onClick={() => setDraft({ ...draft, business: { ...settings.business } })}>
                    {t('editor.loadFromSettings')}
                  </Button>
                )
              }
            />
            <CardBody className="space-y-4">
              <LogoUploader value={draft.business.logo} onChange={(logo) => setDraft({ ...draft, business: { ...draft.business, logo } })} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('editor.businessName')} required error={err('business.name')}>
                  {(fid, desc, invalid) => (
                    <Input
                      id={fid}
                      aria-describedby={desc}
                      invalid={invalid}
                      value={draft.business.name}
                      onChange={(e) => setDraft({ ...draft, business: { ...draft.business, name: e.target.value } })}
                    />
                  )}
                </Field>
                <Field label={t('editor.taxNumber')} error={err('business.taxNumber')}>
                  {(fid, desc, invalid) => (
                    <Input
                      id={fid}
                      dir="ltr"
                      aria-describedby={desc}
                      invalid={invalid}
                      value={draft.business.taxNumber}
                      onChange={(e) => setDraft({ ...draft, business: { ...draft.business, taxNumber: e.target.value } })}
                    />
                  )}
                </Field>
                <Field label={t('editor.phone')} error={err('business.phone')}>
                  {(fid, desc, invalid) => (
                    <Input
                      id={fid}
                      dir="ltr"
                      aria-describedby={desc}
                      invalid={invalid}
                      value={draft.business.phone}
                      onChange={(e) => setDraft({ ...draft, business: { ...draft.business, phone: e.target.value } })}
                    />
                  )}
                </Field>
                <Field label={t('editor.email')} error={err('business.email')}>
                  {(fid, desc, invalid) => (
                    <Input
                      id={fid}
                      type="email"
                      dir="ltr"
                      aria-describedby={desc}
                      invalid={invalid}
                      value={draft.business.email}
                      onChange={(e) => setDraft({ ...draft, business: { ...draft.business, email: e.target.value } })}
                    />
                  )}
                </Field>
                <Field label={t('editor.website')} error={err('business.website')}>
                  {(fid, desc, invalid) => (
                    <Input
                      id={fid}
                      dir="ltr"
                      aria-describedby={desc}
                      invalid={invalid}
                      value={draft.business.website}
                      onChange={(e) => setDraft({ ...draft, business: { ...draft.business, website: e.target.value } })}
                    />
                  )}
                </Field>
                <Field label={t('editor.address')} error={err('business.address')}>
                  {(fid, desc, invalid) => (
                    <Input
                      id={fid}
                      aria-describedby={desc}
                      invalid={invalid}
                      value={draft.business.address}
                      onChange={(e) => setDraft({ ...draft, business: { ...draft.business, address: e.target.value } })}
                    />
                  )}
                </Field>
              </div>
            </CardBody>
          </Card>

          {/* 3. Customer */}
          <Card>
            <CardHeader title={t('editor.sectionCustomer')} icon={<User className="h-4 w-4" />} />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Field label={t('editor.customerName')} required error={err('customer.name')}>
                {(fid, desc, invalid) => (
                  <Input
                    id={fid}
                    aria-describedby={desc}
                    invalid={invalid}
                    value={draft.customer.name}
                    onChange={(e) => setDraft({ ...draft, customer: { ...draft.customer, name: e.target.value } })}
                  />
                )}
              </Field>
              <Field label={t('editor.phone')} error={err('customer.phone')}>
                {(fid, desc, invalid) => (
                  <Input
                    id={fid}
                    dir="ltr"
                    aria-describedby={desc}
                    invalid={invalid}
                    value={draft.customer.phone}
                    onChange={(e) => setDraft({ ...draft, customer: { ...draft.customer, phone: e.target.value } })}
                  />
                )}
              </Field>
              <Field label={t('editor.email')} error={err('customer.email')}>
                {(fid, desc, invalid) => (
                  <Input
                    id={fid}
                    type="email"
                    dir="ltr"
                    aria-describedby={desc}
                    invalid={invalid}
                    value={draft.customer.email}
                    onChange={(e) => setDraft({ ...draft, customer: { ...draft.customer, email: e.target.value } })}
                  />
                )}
              </Field>
              <Field label={t('editor.address')} error={err('customer.address')}>
                {(fid, desc, invalid) => (
                  <Input
                    id={fid}
                    aria-describedby={desc}
                    invalid={invalid}
                    value={draft.customer.address}
                    onChange={(e) => setDraft({ ...draft, customer: { ...draft.customer, address: e.target.value } })}
                  />
                )}
              </Field>
            </CardBody>
          </Card>

          {/* 4. Line Items */}
          <Card>
            <CardHeader
              title={t('editor.sectionItems')}
              description={t('editor.itemsCount', { count: draft.items.length })}
              icon={<Calculator className="h-4 w-4" />}
              actions={
                <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={addItem}>
                  {t('editor.addItem')}
                </Button>
              }
            />
            <CardBody className="space-y-4">
              {err('items') && (
                <p role="alert" className="text-xs text-rose-600">
                  {err('items')}
                </p>
              )}
              {draft.items.map((item, idx) => {
                const line = totals.lines[idx];
                const p = `items.${idx}`;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/30"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800 dark:bg-brand-500/20 dark:text-brand-200">
                        {formatNumber(idx + 1, lang)}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="me-2 text-xs text-slate-500">
                          {t('editor.lineTotal')}:{' '}
                          <bdi className="font-bold text-slate-900 tabular-nums dark:text-white">{money(line?.total ?? 0)}</bdi>
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          title={t('editor.moveUp')}
                          aria-label={t('editor.moveUp')}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={idx === draft.items.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          title={t('editor.moveDown')}
                          aria-label={t('editor.moveDown')}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => duplicateItem(idx)}
                          title={t('editor.duplicateItem')}
                          aria-label={t('editor.duplicateItem')}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-rose-600 dark:text-rose-400"
                          disabled={draft.items.length <= 1}
                          onClick={() => removeItem(idx)}
                          title={t('editor.removeItem')}
                          aria-label={t('editor.removeItem')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-12">
                      <Field label={t('editor.itemName')} required error={err(`${p}.name`)} className="sm:col-span-7">
                        {(fid, desc, invalid) => (
                          <Input
                            id={fid}
                            aria-describedby={desc}
                            invalid={invalid}
                            value={item.name}
                            onChange={(e) => updateItem(idx, { name: e.target.value })}
                          />
                        )}
                      </Field>
                      <Field label={t('editor.itemDescription')} error={err(`${p}.description`)} className="sm:col-span-5">
                        {(fid, desc, invalid) => (
                          <Input
                            id={fid}
                            aria-describedby={desc}
                            invalid={invalid}
                            value={item.description}
                            onChange={(e) => updateItem(idx, { description: e.target.value })}
                          />
                        )}
                      </Field>

                      <Field label={t('editor.quantity')} required error={err(`${p}.quantity`)} className="sm:col-span-2">
                        {(fid, desc, invalid) => (
                          <NumberInput
                            id={fid}
                            aria-describedby={desc}
                            invalid={invalid}
                            value={item.quantity}
                            onValueChange={(quantity) => updateItem(idx, { quantity })}
                          />
                        )}
                      </Field>
                      <Field label={t('editor.unitPrice')} required error={err(`${p}.unitPrice`)} className="sm:col-span-3">
                        {(fid, desc, invalid) => (
                          <NumberInput
                            id={fid}
                            aria-describedby={desc}
                            invalid={invalid}
                            value={item.unitPrice}
                            onValueChange={(unitPrice) => updateItem(idx, { unitPrice })}
                          />
                        )}
                      </Field>
                      <Field label={t('editor.discount')} error={err(`${p}.discountValue`)} className="sm:col-span-4">
                        {(fid, desc, invalid) => (
                          <div className="flex gap-1.5">
                            <NumberInput
                              id={fid}
                              aria-describedby={desc}
                              invalid={invalid}
                              value={item.discountValue}
                              onValueChange={(discountValue) => updateItem(idx, { discountValue })}
                            />
                            <Select
                              value={item.discountType}
                              onChange={(e) => updateItem(idx, { discountType: e.target.value as DiscountType })}
                              className="w-24 shrink-0"
                              aria-label={t('editor.discountType')}
                            >
                              <option value="percent">{t('editor.discountPercent')}</option>
                              <option value="fixed">{t('editor.discountFixed')}</option>
                            </Select>
                          </div>
                        )}
                      </Field>
                      <Field label={t('editor.tax')} error={err(`${p}.taxRate`)} className="sm:col-span-3">
                        {(fid, desc, invalid) => (
                          <NumberInput
                            id={fid}
                            aria-describedby={desc}
                            invalid={invalid}
                            value={item.taxRate}
                            onValueChange={(taxRate) => updateItem(idx, { taxRate })}
                          />
                        )}
                      </Field>
                    </div>
                  </div>
                );
              })}

              <Button variant="outline" size="sm" icon={<Plus className="h-4 w-4" />} onClick={addItem} className="w-full">
                {t('editor.addItem')}
              </Button>
            </CardBody>
          </Card>

          {/* 5. Payment & Totals */}
          <Card>
            <CardHeader title={t('editor.sectionPayment')} actions={<StatusBadge status={derivedStatus} />} />
            <CardBody className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <span className="label">{t('editor.status')}</span>
                  <div className="grid grid-cols-3 gap-2">
                    {RECEIPT_STATUSES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStatus(s)}
                        className={cn(
                          'rounded-lg border px-2.5 py-2 text-xs font-medium transition',
                          derivedStatus === s
                            ? 'border-brand-600 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-200'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800',
                        )}
                      >
                        {t(`status.${s}`)}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('editor.statusHint')}</p>
                </div>

                <Field label={`${t('editor.amountPaid')} (${draft.currency})`} error={err('amountPaid')}>
                  {(fid, desc, invalid) => (
                    <div className="flex gap-2">
                      <NumberInput
                        id={fid}
                        aria-describedby={desc}
                        invalid={invalid}
                        value={draft.amountPaid}
                        onValueChange={(amountPaid) => setDraft({ ...draft, amountPaid })}
                      />
                      <Button variant="secondary" size="sm" onClick={() => setDraft({ ...draft, amountPaid: totals.total })} className="h-auto">
                        {t('editor.payFull')}
                      </Button>
                    </div>
                  )}
                </Field>
              </div>

              <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/50">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('editor.subtotal')}</span>
                  <bdi className="tabular-nums">{money(totals.subtotal)}</bdi>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('editor.discountTotal')}</span>
                  <bdi className="tabular-nums">− {money(totals.discountTotal)}</bdi>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('editor.taxTotal')}</span>
                  <bdi className="tabular-nums">{money(totals.taxTotal)}</bdi>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold dark:border-slate-700">
                  <span>{t('editor.grandTotal')}</span>
                  <bdi className="tabular-nums text-brand-700 dark:text-brand-300">{money(totals.total)}</bdi>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('editor.amountPaid')}</span>
                  <bdi className="tabular-nums">{money(totals.amountPaid)}</bdi>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>{t('editor.balance')}</span>
                  <bdi className={totals.balance > 0 ? 'tabular-nums text-rose-600 dark:text-rose-400' : 'tabular-nums text-emerald-600'}>
                    {money(totals.balance)}
                  </bdi>
                </div>
              </div>
            </CardBody>
          </Card>

          {/* 6. Design */}
          <Card>
            <CardHeader title={t('editor.sectionDesign')} icon={<Palette className="h-4 w-4" />} />
            <CardBody className="space-y-4">
              <div>
                <span className="label">{t('editor.template')}</span>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {TEMPLATE_IDS.map((tpl) => {
                    const active = draft.design.template === tpl;
                    return (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setDraft({ ...draft, design: { ...draft.design, template: tpl as TemplateId } })}
                        className={cn(
                          'flex items-start justify-between rounded-xl border p-3 text-start transition',
                          active
                            ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-600 dark:border-brand-400 dark:bg-brand-500/10'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50',
                        )}
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">{t(`template.${tpl}`)}</div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t(`template.${tpl}.desc`)}</div>
                        </div>
                        {active && <Check className="h-4 w-4 shrink-0 text-brand-600" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <span className="label">{t('editor.color')}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {COLOR_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDraft({ ...draft, design: { ...draft.design, primaryColor: c } })}
                        style={{ backgroundColor: c }}
                        className={cn('h-7 w-7 rounded-full ring-offset-2 transition', draft.design.primaryColor.toLowerCase() === c && 'ring-2 ring-slate-900 dark:ring-white')}
                        aria-label={c}
                      />
                    ))}
                    <input
                      type="color"
                      value={draft.design.primaryColor}
                      onChange={(e) => setDraft({ ...draft, design: { ...draft.design, primaryColor: e.target.value } })}
                      className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-transparent p-0.5 dark:border-slate-700"
                      aria-label={t('editor.customColor')}
                      title={t('editor.customColor')}
                    />
                  </div>
                </div>

                <Field label={t('editor.font')}>
                  {(fid) => (
                    <Select id={fid} value={draft.design.font} onChange={(e) => setDraft({ ...draft, design: { ...draft.design, font: e.target.value as FontId } })}>
                      {FONT_IDS.map((f) => (
                        <option key={f} value={f}>
                          {t(`font.${f}`)}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>

                <Field label={t('editor.receiptLanguage')}>
                  {(fid) => (
                    <Select
                      id={fid}
                      value={draft.design.language}
                      onChange={(e) => setDraft({ ...draft, design: { ...draft.design, language: e.target.value as Lang } })}
                    >
                      <option value="ar">{t('lang.ar')} (RTL)</option>
                      <option value="en">{t('lang.en')} (LTR)</option>
                    </Select>
                  )}
                </Field>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={draft.design.showLogo}
                  onChange={(e) => setDraft({ ...draft, design: { ...draft.design, showLogo: e.target.checked } })}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                {t('editor.showLogo')}
              </label>
            </CardBody>
          </Card>

          {/* 7. Notes & Thank-you */}
          <Card>
            <CardHeader title={t('editor.sectionNotes')} />
            <CardBody className="space-y-4">
              <Field label={t('editor.notes')} error={err('notes')}>
                {(fid, desc, invalid) => (
                  <Textarea
                    id={fid}
                    aria-describedby={desc}
                    invalid={invalid}
                    value={draft.notes}
                    onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  />
                )}
              </Field>
              <Field label={t('editor.thankYou')} error={err('thankYouMessage')}>
                {(fid, desc, invalid) => (
                  <Input
                    id={fid}
                    aria-describedby={desc}
                    invalid={invalid}
                    value={draft.thankYouMessage}
                    onChange={(e) => setDraft({ ...draft, thankYouMessage: e.target.value })}
                  />
                )}
              </Field>
            </CardBody>
          </Card>
        </div>

        {/* Live preview column */}
        <div className={cn('xl:col-span-5', mobileTab === 'form' && 'hidden xl:block')}>
          <div className="sticky top-6 space-y-3">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5" />
                {t('common.preview')} — {t(`template.${draft.design.template}`)}
              </span>
              <span className="uppercase">{draft.design.language}</span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-200/70 p-4 dark:border-slate-800 dark:bg-slate-900/80">
              <ScaledPreview contentWidth={docWidth}>
                <div className="overflow-hidden rounded-lg shadow-xl">
                  <ReceiptDocument receipt={viewModel} />
                </div>
              </ScaledPreview>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
