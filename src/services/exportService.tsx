import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ReceiptDocument } from '@/components/receipt/ReceiptDocument';
import { FONT_FAMILY, type ReceiptViewModel } from '@/components/receipt/shared';
import { buildPdfFromJpegPages, renderReceiptToPdfPages } from '@/lib/pdfEngine';
import { downloadBlob, safeFilename } from '@/lib/utils';
import { receiptsToCsv } from '@/lib/csv';
import { toISODate } from '@/lib/numbering';
import type { Receipt } from '@/types';

interface Mounted {
  host: HTMLDivElement;
  el: HTMLElement;
  cleanup: () => void;
}

async function waitForAssets(root: HTMLElement, receipt: ReceiptViewModel) {
  const family = FONT_FAMILY[receipt.design.font];
  if (typeof document !== 'undefined' && document.fonts) {
    const sample = 'إيصال Receipt 0123';
    await Promise.allSettled(
      ['400', '600', '700'].flatMap((w) => [
        document.fonts.load(`${w} 16px "${family}"`, sample),
        document.fonts.load(`${w} 16px "IBM Plex Sans Arabic"`, sample),
      ]),
    );
    await document.fonts.ready;
  }
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.allSettled(imgs.map((img) => (img.complete ? Promise.resolve() : img.decode())));
}

/** Mount a receipt into a detached host element. */
export async function mountReceipt(receipt: ReceiptViewModel, hostId?: string, visible = false): Promise<Mounted> {
  const host = document.createElement('div');
  if (hostId) host.id = hostId;
  if (!visible) {
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;top:0;left:-20000px;pointer-events:none;z-index:-1;';
  }
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(<ReceiptDocument receipt={receipt} />));
  const el = host.querySelector<HTMLElement>('[data-receipt-root]')!;
  await waitForAssets(el, receipt);
  return {
    host,
    el,
    cleanup: () => {
      root.unmount();
      host.remove();
    },
  };
}

/** Compute page cut positions (CSS px) avoiding cuts through rows. */
export function computePageCuts(totalHeight: number, pageHeight: number, rows: Array<{ top: number; bottom: number }>): number[] {
  const cuts = [0];
  let start = 0;
  let guard = 0;
  while (totalHeight - start > pageHeight + 1 && guard++ < 500) {
    let cut = start + pageHeight;
    const crossing = rows.find((r) => r.top < cut && r.bottom > cut);
    if (crossing && crossing.top > start + pageHeight * 0.2) cut = crossing.top;
    cuts.push(cut);
    start = cut;
  }
  cuts.push(totalHeight);
  return cuts;
}

export async function generateReceiptPdf(receipt: ReceiptViewModel): Promise<Blob> {
  const pages = await renderReceiptToPdfPages(receipt);
  return buildPdfFromJpegPages(pages, {
    title: `${receipt.number} - ${receipt.business.name}`,
    author: receipt.business.name || 'Receiptly',
  });
}

export function receiptFilename(receipt: Pick<ReceiptViewModel, 'number' | 'customer'>, ext = 'pdf') {
  return `${safeFilename(receipt.number)}${receipt.customer.name ? '_' + safeFilename(receipt.customer.name) : ''}.${ext}`;
}

export async function downloadReceiptPdf(receipt: ReceiptViewModel): Promise<void> {
  const blob = await generateReceiptPdf(receipt);
  downloadBlob(blob, receiptFilename(receipt));
}

/** Print a receipt using the browser's native print dialog. */
export async function printReceipt(receipt: ReceiptViewModel): Promise<void> {
  document.getElementById('receiptly-print-root')?.remove();
  document.getElementById('receiptly-print-style')?.remove();

  const style = document.createElement('style');
  style.id = 'receiptly-print-style';
  style.textContent =
    receipt.design.template === 'thermal'
      ? '@page { size: 80mm auto; margin: 0; }'
      : '@page { size: A4 portrait; margin: 0; }';
  document.head.appendChild(style);

  const mounted = await mountReceipt(receipt, 'receiptly-print-root', true);
  const cleanup = () => {
    mounted.cleanup();
    style.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  await new Promise((r) => requestAnimationFrame(() => r(null)));
  window.print();
  setTimeout(() => {
    if (document.getElementById('receiptly-print-root')) cleanup();
  }, 60_000);
}

export function exportReceiptsCsv(receipts: Receipt[]): void {
  const csv = receiptsToCsv(receipts);
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `receipts-${toISODate()}.csv`);
}

export function downloadJson(data: unknown, filename: string) {
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), filename);
}
