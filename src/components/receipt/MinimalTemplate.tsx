import { A4_HEIGHT, A4_WIDTH, Amount, Logo, ReceiptStatusPill, contactLines, customerLines, discountLabel, rootStyle, totalsRows, type TemplateCtx } from './shared';

export function MinimalTemplate({ ctx }: { ctx: TemplateCtx }) {
  const { r, L, money, num, color } = ctx;
  const t = r.totals;
  const muted = '#94a3b8';
  return (
    <div dir={ctx.dir} style={rootStyle(r, { width: A4_WIDTH, minHeight: A4_HEIGHT })} className="flex flex-col px-14 py-14 text-[13px]">
      <div className="flex items-start justify-between gap-8" data-pdf-row>
        <div>
          <div className="text-[34px] font-light tracking-tight" style={{ color: '#0f172a' }}>{L.receipt}</div>
          <div className="mt-1 text-[12px]" style={{ color: muted }}>
            <bdi>{r.number}</bdi> · {ctx.date}
          </div>
        </div>
        <Logo r={r} size={64} />
      </div>

      <div className="mt-12 grid grid-cols-3 gap-8 text-[12px]" data-pdf-row>
        <div>
          <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color }}>{L.from}</div>
          <div className="font-semibold" style={{ color: '#0f172a' }}>{r.business.name || '—'}</div>
          {contactLines(ctx).map((l, i) => (
            <div key={i} className="break-words" style={{ color: '#64748b' }}>{l}</div>
          ))}
        </div>
        <div>
          <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color }}>{L.billedTo}</div>
          <div className="font-semibold" style={{ color: '#0f172a' }}>{r.customer.name || '—'}</div>
          {customerLines(ctx).map((l, i) => (
            <div key={i} className="break-words" style={{ color: '#64748b' }}>{l}</div>
          ))}
        </div>
        <div>
          <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color }}>{L.paymentMethod}</div>
          <div className="font-semibold" style={{ color: '#0f172a' }}>{ctx.method}</div>
          <div className="mt-2">
            <ReceiptStatusPill status={r.status} label={L.statuses[r.status]} small />
          </div>
        </div>
      </div>

      <table className="mt-12 w-full border-collapse text-[12px]">
        <thead>
          <tr data-pdf-row style={{ borderBottom: '1px solid #0f172a' }}>
            <th className="py-2 text-start font-medium" style={{ color: '#0f172a' }}>{L.item}</th>
            <th className="py-2 text-center font-medium" style={{ color: '#0f172a' }}>{L.qty}</th>
            <th className="py-2 text-end font-medium" style={{ color: '#0f172a' }}>{L.unitPrice}</th>
            <th className="py-2 text-end font-medium" style={{ color: '#0f172a' }}>{L.discount}</th>
            <th className="py-2 text-center font-medium" style={{ color: '#0f172a' }}>{L.tax}</th>
            <th className="py-2 text-end font-medium" style={{ color: '#0f172a' }}>{L.total}</th>
          </tr>
        </thead>
        <tbody>
          {r.items.map((it, i) => (
            <tr key={it.id} data-pdf-row style={{ borderBottom: '1px solid #f1f5f9' }}>
              <td className="py-3 pe-3 align-top">
                <div>{it.name || '—'}</div>
                {it.description && <div className="text-[11px]" style={{ color: muted }}>{it.description}</div>}
              </td>
              <td className="py-3 text-center align-top"><Amount>{num(it.quantity)}</Amount></td>
              <td className="py-3 text-end align-top"><Amount>{money(it.unitPrice)}</Amount></td>
              <td className="py-3 text-end align-top"><Amount>{discountLabel(ctx, i)}</Amount></td>
              <td className="py-3 text-center align-top"><Amount>{it.taxRate ? `${num(it.taxRate)}%` : '—'}</Amount></td>
              <td className="py-3 text-end align-top"><Amount>{money(t.lines[i]?.total ?? 0)}</Amount></td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-8 flex justify-end" data-pdf-row>
        <div className="w-[280px] space-y-2 text-[12.5px]">
          {totalsRows(ctx).map((row) => (
            <div key={row.key} className="flex justify-between">
              <span style={{ color: muted }}>{row.label}</span>
              <Amount>{row.value}</Amount>
            </div>
          ))}
          <div className="flex justify-between pt-3 text-[18px]" style={{ borderTop: '1px solid #0f172a' }}>
            <span className="font-medium">{L.grandTotal}</span>
            <Amount className="font-semibold" style={{ color }}>{money(t.total)}</Amount>
          </div>
          <div className="flex justify-between">
            <span style={{ color: muted }}>{L.amountPaid}</span>
            <Amount>{money(t.amountPaid)}</Amount>
          </div>
          <div className="flex justify-between font-medium">
            <span>{L.balance}</span>
            <Amount>{money(t.balance)}</Amount>
          </div>
        </div>
      </div>

      <div className="flex-1" />
      <div className="mt-12 grid grid-cols-2 gap-8 text-[12px]" data-pdf-row>
        <div>
          {r.notes && (
            <>
              <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color }}>{L.notes}</div>
              <div className="whitespace-pre-line" style={{ color: '#64748b' }}>{r.notes}</div>
            </>
          )}
        </div>
        <div className="self-end text-end text-[16px] font-light" style={{ color: '#0f172a' }}>{r.thankYouMessage}</div>
      </div>
    </div>
  );
}
