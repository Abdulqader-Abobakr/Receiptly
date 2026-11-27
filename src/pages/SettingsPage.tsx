import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Building2, Database, Download, Hash, Palette, Save, Sliders, Sparkles, Trash2, Upload } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { useSettings } from '@/hooks/useData';
import { CURRENCIES } from '@/lib/currencies';
import { formatReceiptNumber, isValidNumberFormat, toISODate } from '@/lib/numbering';
import { hasErrors, validateSettings, type FieldErrors } from '@/lib/validation';
import { saveSettings } from '@/services/settingsService';
import { clearAllData } from '@/services/receiptService';
import { loadDemoData } from '@/services/demoData';
import { createBackup, importBackup, InvalidBackupError } from '@/services/backupService';
import { downloadJson } from '@/services/exportService';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, PageHeader, PageLoader } from '@/components/ui/Card';
import { Field, Input, NumberInput, Select, Textarea, useFieldError } from '@/components/ui/Field';
import { LogoUploader } from '@/components/ui/LogoUploader';
import { ConfirmDialog } from '@/components/ui/Modal';
import { FONT_IDS, PAYMENT_METHODS, TEMPLATE_IDS, type AppSettings, type FontId, type Lang, type PaymentMethod, type TemplateId } from '@/types';

export function SettingsPage() {
  const { t, lang } = useI18n();
  const stored = useSettings();
  const [form, setForm] = useState<AppSettings | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (stored && !form) setForm(stored);
  }, [stored, form]);

  const err = useFieldError(errors);

  const previewNumber = useMemo(() => {
    if (!form || !isValidNumberFormat(form.numberFormat)) return '—';
    return formatReceiptNumber(form.numberFormat, form.nextSequence || 1, toISODate(), form.sequencePadding || 4);
  }, [form]);

  if (!form) return <PageLoader />;

  const onSave = async () => {
    const e = validateSettings(form);
    setErrors(e);
    if (hasErrors(e)) {
      toast.error(t('editor.fixErrors'));
      return;
    }
    setSaving(true);
    try {
      const saved = await saveSettings(form);
      setForm(saved);
      toast.success(t('settings.saved'));
    } catch (err) {
      toast.error(t('error.generic', { message: err instanceof Error ? err.message : String(err) }));
    } finally {
      setSaving(false);
    }
  };

  const onLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      const count = await loadDemoData();
      setForm(null); // reload from db
      toast.success(t('settings.demoLoaded', { count }));
    } catch (e) {
      toast.error(t('error.generic', { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setLoadingDemo(false);
    }
  };

  const onExportBackup = async () => {
    const backup = await createBackup();
    downloadJson(backup, `receiptly-backup-${toISODate()}.json`);
  };

  const onFileChosen = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    if (fileRef.current) fileRef.current.value = '';
    setPendingImport(text);
  };

  const confirmImport = async () => {
    if (!pendingImport) return;
    setImporting(true);
    try {
      const count = await importBackup(pendingImport);
      setPendingImport(null);
      setForm(null);
      toast.success(t('settings.backupImported', { count }));
    } catch (e) {
      toast.error(e instanceof InvalidBackupError ? t('settings.backupInvalid') : t('error.generic', { message: String(e) }));
    } finally {
      setImporting(false);
    }
  };

  const confirmClear = async () => {
    setClearing(true);
    try {
      await clearAllData();
      setClearOpen(false);
      setForm(null);
      toast.success(t('settings.cleared'));
    } finally {
      setClearing(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        actions={
          <Button icon={<Save className="h-4 w-4" />} onClick={onSave} loading={saving}>
            {t('common.save')}
          </Button>
        }
      />

      <div className="space-y-6">
        {/* Business */}
        <Card>
          <CardHeader title={t('settings.business')} description={t('settings.businessHint')} icon={<Building2 className="h-4 w-4" />} />
          <CardBody className="space-y-4">
            <LogoUploader value={form.business.logo} onChange={(logo) => setForm({ ...form, business: { ...form.business, logo } })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('editor.businessName')} error={err('business.name')}>
                {(fid, desc, invalid) => (
                  <Input
                    id={fid}
                    aria-describedby={desc}
                    invalid={invalid}
                    value={form.business.name}
                    onChange={(e) => setForm({ ...form, business: { ...form.business, name: e.target.value } })}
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
                    value={form.business.taxNumber}
                    onChange={(e) => setForm({ ...form, business: { ...form.business, taxNumber: e.target.value } })}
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
                    value={form.business.phone}
                    onChange={(e) => setForm({ ...form, business: { ...form.business, phone: e.target.value } })}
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
                    value={form.business.email}
                    onChange={(e) => setForm({ ...form, business: { ...form.business, email: e.target.value } })}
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
                    value={form.business.website}
                    onChange={(e) => setForm({ ...form, business: { ...form.business, website: e.target.value } })}
                  />
                )}
              </Field>
              <Field label={t('editor.address')} error={err('business.address')}>
                {(fid, desc, invalid) => (
                  <Input
                    id={fid}
                    aria-describedby={desc}
                    invalid={invalid}
                    value={form.business.address}
                    onChange={(e) => setForm({ ...form, business: { ...form.business, address: e.target.value } })}
                  />
                )}
              </Field>
            </div>
          </CardBody>
        </Card>

        {/* Defaults */}
        <Card>
          <CardHeader title={t('settings.defaults')} icon={<Sliders className="h-4 w-4" />} />
          <CardBody className="grid gap-4 sm:grid-cols-3">
            <Field label={t('settings.currency')}>
              {(fid) => (
                <Select id={fid} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {lang === 'ar' ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t('settings.taxRate')} error={err('defaultTaxRate')}>
              {(fid, desc, invalid) => (
                <NumberInput id={fid} aria-describedby={desc} invalid={invalid} value={form.defaultTaxRate} onValueChange={(defaultTaxRate) => setForm({ ...form, defaultTaxRate })} />
              )}
            </Field>
            <Field label={t('settings.paymentMethod')}>
              {(fid) => (
                <Select id={fid} value={form.defaultPaymentMethod} onChange={(e) => setForm({ ...form, defaultPaymentMethod: e.target.value as PaymentMethod })}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {t(`payment.${m}`)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t('settings.notes')} error={err('defaultNotes')} className="sm:col-span-2">
              {(fid, desc, invalid) => (
                <Textarea id={fid} aria-describedby={desc} invalid={invalid} value={form.defaultNotes} onChange={(e) => setForm({ ...form, defaultNotes: e.target.value })} />
              )}
            </Field>
            <Field label={t('settings.thankYou')} error={err('defaultThankYou')}>
              {(fid, desc, invalid) => (
                <Input id={fid} aria-describedby={desc} invalid={invalid} value={form.defaultThankYou} onChange={(e) => setForm({ ...form, defaultThankYou: e.target.value })} />
              )}
            </Field>
          </CardBody>
        </Card>

        {/* Numbering */}
        <Card>
          <CardHeader title={t('settings.numbering')} icon={<Hash className="h-4 w-4" />} />
          <CardBody className="grid gap-4 sm:grid-cols-4">
            <Field label={t('settings.numberFormat')} hint={t('settings.numberFormatHint')} error={err('numberFormat')} className="sm:col-span-2">
              {(fid, desc, invalid) => (
                <Input id={fid} dir="ltr" aria-describedby={desc} invalid={invalid} value={form.numberFormat} onChange={(e) => setForm({ ...form, numberFormat: e.target.value })} />
              )}
            </Field>
            <Field label={t('settings.padding')} error={err('sequencePadding')}>
              {(fid, desc, invalid) => (
                <NumberInput id={fid} aria-describedby={desc} invalid={invalid} value={form.sequencePadding} onValueChange={(sequencePadding) => setForm({ ...form, sequencePadding })} />
              )}
            </Field>
            <Field label={t('settings.nextSequence')} error={err('nextSequence')}>
              {(fid, desc, invalid) => (
                <NumberInput id={fid} aria-describedby={desc} invalid={invalid} value={form.nextSequence} onValueChange={(nextSequence) => setForm({ ...form, nextSequence })} />
              )}
            </Field>
            <div className="sm:col-span-4 rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              {t('settings.numberPreview')}: <bdi className="ms-1 font-mono font-semibold text-brand-700 dark:text-brand-300">{previewNumber}</bdi>
            </div>
          </CardBody>
        </Card>

        {/* Design defaults */}
        <Card>
          <CardHeader title={t('settings.design')} icon={<Palette className="h-4 w-4" />} />
          <CardBody className="grid gap-4 sm:grid-cols-4">
            <Field label={t('settings.template')}>
              {(fid) => (
                <Select id={fid} value={form.defaultTemplate} onChange={(e) => setForm({ ...form, defaultTemplate: e.target.value as TemplateId })}>
                  {TEMPLATE_IDS.map((tpl) => (
                    <option key={tpl} value={tpl}>
                      {t(`template.${tpl}`)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t('editor.font')}>
              {(fid) => (
                <Select id={fid} value={form.defaultFont} onChange={(e) => setForm({ ...form, defaultFont: e.target.value as FontId })}>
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
                <Select id={fid} value={form.receiptLanguage} onChange={(e) => setForm({ ...form, receiptLanguage: e.target.value as Lang })}>
                  <option value="ar">{t('lang.ar')} (RTL)</option>
                  <option value="en">{t('lang.en')} (LTR)</option>
                </Select>
              )}
            </Field>
            <Field label={t('editor.color')} error={err('defaultColor')}>
              {(fid) => (
                <div className="flex items-center gap-2">
                  <input
                    id={fid}
                    type="color"
                    value={form.defaultColor}
                    onChange={(e) => setForm({ ...form, defaultColor: e.target.value })}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-1 dark:border-slate-700"
                  />
                  <Input dir="ltr" value={form.defaultColor} onChange={(e) => setForm({ ...form, defaultColor: e.target.value })} />
                </div>
              )}
            </Field>
          </CardBody>
        </Card>

        {/* Data management */}
        <Card>
          <CardHeader title={t('settings.data')} description={t('settings.dataHint')} icon={<Database className="h-4 w-4" />} />
          <CardBody className="flex flex-wrap gap-3">
            <Button variant="secondary" icon={<Sparkles className="h-4 w-4" />} onClick={onLoadDemo} loading={loadingDemo}>
              {t('settings.loadDemo')}
            </Button>
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={onExportBackup}>
              {t('settings.exportBackup')}
            </Button>
            <Button variant="secondary" icon={<Upload className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>
              {t('settings.importBackup')}
            </Button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFileChosen(e.target.files?.[0])} />
            <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setClearOpen(true)}>
              {t('settings.clearAll')}
            </Button>
          </CardBody>
        </Card>
      </div>

      <ConfirmDialog
        open={clearOpen}
        title={t('settings.clearTitle')}
        message={t('settings.clearText')}
        confirmLabel={t('settings.clearAll')}
        loading={clearing}
        onConfirm={confirmClear}
        onCancel={() => setClearOpen(false)}
      />

      <ConfirmDialog
        open={!!pendingImport}
        title={t('settings.importConfirmTitle')}
        message={t('settings.importConfirmText')}
        confirmLabel={t('common.confirm')}
        danger={false}
        loading={importing}
        onConfirm={confirmImport}
        onCancel={() => setPendingImport(null)}
      />
    </>
  );
}
