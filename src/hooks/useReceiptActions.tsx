import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/I18nProvider';
import { ConfirmDialog } from '@/components/ui/Modal';
import { deleteReceipt, duplicateReceipt } from '@/services/receiptService';
import { downloadReceiptPdf, printReceipt } from '@/services/exportService';
import type { ReceiptViewModel } from '@/components/receipt/shared';
import type { Receipt } from '@/types';

/** Shared receipt actions (download / print / duplicate / delete) with feedback. */
export function useReceiptActions(opts: { afterDelete?: () => void } = {}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Receipt | null>(null);
  const [deleting, setDeleting] = useState(false);

  const download = async (r: ReceiptViewModel & { id?: string }) => {
    const key = `pdf:${r.id ?? r.number}`;
    setBusy(key);
    const id = toast.loading(t('pdf.generating'));
    try {
      await downloadReceiptPdf(r);
      toast.success(t('pdf.done'), { id });
    } catch (e) {
      console.error(e);
      toast.error(t('error.pdf'), { id, description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(null);
    }
  };

  const print = async (r: ReceiptViewModel) => {
    try {
      await printReceipt(r);
    } catch (e) {
      toast.error(t('error.generic', { message: e instanceof Error ? e.message : String(e) }));
    }
  };

  const duplicate = async (r: Receipt) => {
    setBusy(`dup:${r.id}`);
    try {
      const copy = await duplicateReceipt(r.id);
      toast.success(t('receipts.duplicated', { number: copy.number }));
      navigate(`/receipts/${copy.id}/edit`);
    } catch (e) {
      toast.error(t('error.generic', { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteReceipt(pendingDelete.id);
      toast.success(t('receipts.deleted'));
      setPendingDelete(null);
      opts.afterDelete?.();
    } catch (e) {
      toast.error(t('error.generic', { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setDeleting(false);
    }
  };

  const deleteDialog = (
    <ConfirmDialog
      open={!!pendingDelete}
      title={t('receipts.deleteTitle')}
      message={t('receipts.deleteText', { number: pendingDelete?.number ?? '' })}
      confirmLabel={t('common.delete')}
      loading={deleting}
      onConfirm={confirmDelete}
      onCancel={() => setPendingDelete(null)}
    />
  );

  return { busy, download, print, duplicate, requestDelete: setPendingDelete, deleteDialog };
}
