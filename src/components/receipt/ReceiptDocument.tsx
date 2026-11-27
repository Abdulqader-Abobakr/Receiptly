import { forwardRef, useMemo } from 'react';
import { buildCtx, type ReceiptViewModel } from './shared';
import { ClassicTemplate } from './ClassicTemplate';
import { ModernTemplate } from './ModernTemplate';
import { MinimalTemplate } from './MinimalTemplate';
import { ThermalTemplate } from './ThermalTemplate';

/**
 * Renders a receipt at its real print size (A4 = 794px wide, thermal = 302px).
 * The same component is used for the live preview, PDF capture and printing,
 * guaranteeing WYSIWYG output.
 */
export const ReceiptDocument = forwardRef<HTMLDivElement, { receipt: ReceiptViewModel }>(function ReceiptDocument({ receipt }, ref) {
  const ctx = useMemo(() => buildCtx(receipt), [receipt]);
  const Template = {
    classic: ClassicTemplate,
    modern: ModernTemplate,
    minimal: MinimalTemplate,
    thermal: ThermalTemplate,
  }[receipt.design.template] ?? ModernTemplate;
  return (
    <div ref={ref} data-receipt-root data-template={receipt.design.template} style={{ width: 'fit-content', backgroundColor: '#fff' }}>
      <Template ctx={ctx} />
    </div>
  );
});
