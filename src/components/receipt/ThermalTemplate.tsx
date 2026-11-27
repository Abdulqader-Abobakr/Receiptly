import { Amount, Logo, THERMAL_WIDTH, contactLines, rootStyle, type TemplateCtx } from './shared';

const Dashed = () => <div className="my-2.5" style={{ borderTop: '1.5px dashed #94a3b8' }} />;

export function ThermalTemplate({ ctx }: { ctx: TemplateCtx }) {
  const { r, L, money, num } = ctx;
  const t = r.totals;
  const Row = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
    <div className={`flex justify-between gap-2 ${bold ? 'text-[13px] font-bold' : ''}`}>
      <span>{label}</span>
      <Amount>{value}</Amount>
    </div>
  );
  return (
    <div dir={ctx.dir} style={rootStyle(r, { width: THERMAL_WIDTH, color: '#0f172a' })} className="px-4 py-5 text-[11px]">
      <div className="flex flex-col items-center text-center" data-pdf-row>
        <Logo r={r} size={52} className="mb-2" />
        <div className="text-[15px] font-bold leading-tight">{r.business.name || '—'}</div>
        {contactLines(ctx).map((l, i) => (
          <div key={i} className="break-all text-[10px]" style={{ color: '#475569' }}>{l}</div>
        ))}
      </div>
      <Dashed />
      <div className="text-center text-[13px] font-bold" data-pdf-row>{L.receipt}</div>
      <div className="mt-1 space-y-0.5" data-pdf-row>
        <Row label={L.receiptNo} value={r.number} />
        <Row label={L.date} value={ctx.date} />
        <Row label={L.billedTo} value={r.customer.name || '—'} />
        {r.customer.phone && <Row label={L.phone} value={r.customer.phone} />}
        <Row label={L.paymentMethod} value={ctx.method} />
      </div>
      <Dashed />
      <div className="space-y-2">
        {r.items.map((it, i) => (
          <div key={it.id} data-pdf-row>
            <div className="font-semibold">{it.name || '—'}</div>
            <div className="flex justify-between" style={{ color: '#475569' }}>
              <Amount>
                {num(it.quantity)} × {money(it.unitPrice)}
              </Amount>
              <Amount className="font-semibold" style={{ color: '#0f172a' }}>{money(t.lines[i]?.total ?? 0)}</Amount>
            </div>
            {(t.lines[i]?.discount ?? 0) > 0 && (
              <div className="flex justify-between text-[10px]" style={{ color: '#64748b' }}>
                <span>{L.discount}{it.discountType === 'percent' ? ` (${num(it.discountValue)}%)` : ''}</span>
                <Amount>− {money(t.lines[i].discount)}</Amount>
              </div>
            )}
            {it.taxRate > 0 && (
              <div className="flex justify-between text-[10px]" style={{ color: '#64748b' }}>
                <span>{L.tax} ({num(it.taxRate)}%)</span>
                <Amount>{money(t.lines[i]?.tax ?? 0)}</Amount>
              </div>
            )}
          </div>
        ))}
      </div>
      <Dashed />
      <div className="space-y-0.5" data-pdf-row>
        <Row label={L.subtotal} value={money(t.subtotal)} />
        {t.discountTotal > 0 && <Row label={L.discountTotal} value={`− ${money(t.discountTotal)}`} />}
        {t.taxTotal > 0 && <Row label={L.taxTotal} value={money(t.taxTotal)} />}
      </div>
      <div className="my-2" style={{ borderTop: '1.5px solid #0f172a' }} />
      <div className="space-y-0.5" data-pdf-row>
        <Row label={L.grandTotal} value={money(t.total)} bold />
        <Row label={L.amountPaid} value={money(t.amountPaid)} />
        <Row label={L.balance} value={money(t.balance)} />
        <div className="pt-1 text-center font-bold">[ {L.statuses[r.status]} ]</div>
      </div>
      {r.notes && (
        <>
          <Dashed />
          <div className="whitespace-pre-line text-center text-[10px]" style={{ color: '#475569' }} data-pdf-row>{r.notes}</div>
        </>
      )}
      {r.thankYouMessage && (
        <>
          <Dashed />
          <div className="text-center text-[12px] font-bold" data-pdf-row>{r.thankYouMessage}</div>
        </>
      )}
    </div>
  );
}
