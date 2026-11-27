import { A4_HEIGHT, A4_WIDTH, Amount, Logo, ReceiptStatusPill, contactLines, customerLines, discountLabel, rootStyle, tint, totalsRows, type TemplateCtx } from './shared';

export function ModernTemplate({ ctx }: { ctx: TemplateCtx }) {
  const { r, L, money, num, color } = ctx;
  const t = r.totals;
  return (
    <div dir={ctx.dir} style={rootStyle(r, { width: A4_WIDTH, minHeight: A4_HEIGHT })} className="flex flex-col text-[13px]">
      {/* Color band header */}
      <div style={{ backgroundColor: color, color: '#fff' }} className="px-12 pb-16 pt-10" data-pdf-row>
        <div className="flex items-start justify-between gap-8">
          <div className="flex min-w-0 items-center gap-4">
            {r.design.showLogo && r.business.logo && (
              <div className="rounded-xl bg-white p-2">
                <Logo r={r} size={56} />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[22px] font-bold leading-tight">{r.business.name || '—'}</div>
              <div className="mt-1 flex flex-wrap gap-x-3 text-[11.5px]" style={{ color: 'rgba(255,255,255,.82)' }}>
                {contactLines(ctx).map((l, i) => (
                  <span key={i}>{l}</span>
                ))}
              </div>
            </div>
          </div>
          <div className="shrink-0 text-end">
            <div className="text-[12px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,.75)' }}>{L.receipt}</div>
            <div className="text-[22px] font-bold"><bdi>{r.number}</bdi></div>
            <div className="text-[12px]" style={{ color: 'rgba(255,255,255,.85)' }}>{ctx.date}</div>
          </div>
        </div>
      </div>

      <div className="-mt-10 flex flex-1 flex-col px-12 pb-10">
        {/* Info cards */}
        <div className="grid grid-cols-3 gap-4" data-pdf-row>
          <div className="rounded-xl bg-white p-4" style={{ boxShadow: '0 4px 14px rgba(15,23,42,.08)', border: '1px solid #eef2f7' }}>
            <div className="text-[11px] font-semibold uppercase" style={{ color: '#94a3b8' }}>{L.billedTo}</div>
            <div className="mt-1 text-[14px] font-bold">{r.customer.name || '—'}</div>
            {customerLines(ctx).map((l, i) => (
              <div key={i} className="break-words text-[11.5px]" style={{ color: '#64748b' }}>{l}</div>
            ))}
          </div>
          <div className="rounded-xl bg-white p-4" style={{ boxShadow: '0 4px 14px rgba(15,23,42,.08)', border: '1px solid #eef2f7' }}>
            <div className="text-[11px] font-semibold uppercase" style={{ color: '#94a3b8' }}>{L.paymentMethod}</div>
            <div className="mt-1 text-[14px] font-bold">{ctx.method}</div>
            <div className="mt-2">
              <ReceiptStatusPill status={r.status} label={L.statuses[r.status]} />
            </div>
          </div>
          <div className="rounded-xl p-4" style={{ backgroundColor: tint(color, 0.08), border: `1px solid ${tint(color, 0.2)}` }}>
            <div className="text-[11px] font-semibold uppercase" style={{ color }}>{L.grandTotal}</div>
            <div className="mt-1 text-[20px] font-bold" style={{ color }}>
              <Amount>{money(t.total)}</Amount>
            </div>
            <div className="text-[11.5px]" style={{ color: '#64748b' }}>
              {L.balance}: <Amount>{money(t.balance)}</Amount>
            </div>
          </div>
        </div>

        {/* Items */}
        <table className="mt-8 w-full border-separate text-[12px]" style={{ borderSpacing: '0 6px' }}>
          <thead>
            <tr data-pdf-row>
              <th className="px-3 pb-1 text-start text-[11px] font-semibold uppercase" style={{ color: '#94a3b8' }}>{L.item}</th>
              <th className="px-3 pb-1 text-center text-[11px] font-semibold uppercase" style={{ color: '#94a3b8' }}>{L.qty}</th>
              <th className="px-3 pb-1 text-end text-[11px] font-semibold uppercase" style={{ color: '#94a3b8' }}>{L.unitPrice}</th>
              <th className="px-3 pb-1 text-end text-[11px] font-semibold uppercase" style={{ color: '#94a3b8' }}>{L.discount}</th>
              <th className="px-3 pb-1 text-center text-[11px] font-semibold uppercase" style={{ color: '#94a3b8' }}>{L.tax}</th>
              <th className="px-3 pb-1 text-end text-[11px] font-semibold uppercase" style={{ color: '#94a3b8' }}>{L.total}</th>
            </tr>
          </thead>
          <tbody>
            {r.items.map((it, i) => (
              <tr key={it.id} data-pdf-row style={{ backgroundColor: '#f8fafc' }}>
                <td className="rounded-s-lg px-3 py-2.5 align-top">
                  <div className="font-semibold">{it.name || '—'}</div>
                  {it.description && <div className="text-[11px]" style={{ color: '#64748b' }}>{it.description}</div>}
                </td>
                <td className="px-3 py-2.5 text-center align-top"><Amount>{num(it.quantity)}</Amount></td>
                <td className="px-3 py-2.5 text-end align-top"><Amount>{money(it.unitPrice)}</Amount></td>
                <td className="px-3 py-2.5 text-end align-top"><Amount>{discountLabel(ctx, i)}</Amount></td>
                <td className="px-3 py-2.5 text-center align-top"><Amount>{it.taxRate ? `${num(it.taxRate)}%` : '—'}</Amount></td>
                <td className="rounded-e-lg px-3 py-2.5 text-end align-top font-bold" style={{ color }}>
                  <Amount>{money(t.lines[i]?.total ?? 0)}</Amount>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="mt-6 flex items-start justify-between gap-8" data-pdf-row>
          <div className="min-w-0 flex-1">
            {r.notes && (
              <div className="text-[12px]">
                <div className="mb-1 font-semibold" style={{ color }}>{L.notes}</div>
                <div className="whitespace-pre-line" style={{ color: '#475569' }}>{r.notes}</div>
              </div>
            )}
          </div>
          <div className="w-[300px] shrink-0 overflow-hidden rounded-xl" style={{ border: '1px solid #e2e8f0' }}>
            <div className="space-y-1.5 p-4">
              {totalsRows(ctx).map((row) => (
                <div key={row.key} className="flex justify-between">
                  <span style={{ color: '#64748b' }}>{row.label}</span>
                  <Amount>{row.value}</Amount>
                </div>
              ))}
              <div className="flex justify-between">
                <span style={{ color: '#64748b' }}>{L.amountPaid}</span>
                <Amount>{money(t.amountPaid)}</Amount>
              </div>
            </div>
            <div className="flex justify-between px-4 py-3 text-[15px] font-bold" style={{ backgroundColor: color, color: '#fff' }}>
              <span>{L.balance}</span>
              <Amount>{money(t.balance)}</Amount>
            </div>
          </div>
        </div>

        <div className="flex-1" />
        {r.thankYouMessage && (
          <div className="mt-10 rounded-xl px-6 py-4 text-center text-[15px] font-semibold" style={{ backgroundColor: tint(color, 0.08), color }} data-pdf-row>
            {r.thankYouMessage}
          </div>
        )}
      </div>
    </div>
  );
}
