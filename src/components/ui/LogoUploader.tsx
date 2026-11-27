import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { LogoUploadError, processLogo } from '@/lib/image';
import { Button } from './Button';

export function LogoUploader({ value, onChange }: { value: string | null; onChange: (dataUrl: string | null) => void }) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await processLogo(file);
      onChange(dataUrl);
    } catch (e) {
      if (e instanceof LogoUploadError) {
        toast.error(e.reason === 'size' ? t('error.logoSize') : t('error.logoType'));
      } else {
        toast.error(t('error.logoType'));
      }
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="flex items-center gap-3">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50">
        {value ? <img src={value} alt="" className="max-h-14 max-w-14 object-contain" /> : <ImagePlus className="h-6 w-6 text-slate-400" />}
      </div>
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" loading={busy} onClick={() => inputRef.current?.click()}>
            {value ? t('common.change') : t('common.upload')}
          </Button>
          {value && (
            <Button variant="ghost" size="sm" onClick={() => onChange(null)} icon={<Trash2 className="h-3.5 w-3.5" />} className="text-rose-600 dark:text-rose-400">
              {t('settings.removeLogo')}
            </Button>
          )}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t('settings.logoHint')}</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}
