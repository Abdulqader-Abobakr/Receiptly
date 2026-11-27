import { A4_HEIGHT, A4_WIDTH, Amount, Logo, ReceiptStatusPill, contactLines, customerLines, discountLabel, rootStyle, tint, totalsRows, type TemplateCtx } from './shared';

export function ClassicTemplate({ ctx }: { ctx: TemplateCtx }) {
  const { r, L, money, num, color } = ctx;
  const t = r.totals;
  return (
    <div dir={ctx.dir} style={rootStyle(r, { width: A4_WIDTH, minHeight: A4_HEIGHT, borderTop: `8px solid ${color}` })} className="flex flex-col px-12 pb-10 pt-10 text-[13px]">
      {/* Header */}
      <div className="flex items-start justify-between gap-8" data-pdf-row>
        <div className="flex min-w-0 items-start gap-4">
          <Logo r={r} size={72} />
          <div className="min-w-0">
            <div className="text-xl font-bold" style={{ color: '#0f172a' }}>{r.business.name || '—'}</div>
            <div className="mt-1 space-y-0.5 text-[12px]" style={{ color: '#64748b' }}>
              {contactLines(ctx).map((l, i) => (
                <div key={i} className="break-words">{l}</div>
              ))}
            </div>
          </div>
        </div>
        <div className="shrink-0 text-end">
          <div className="text-[26px] font-bold uppercase leading-tight" style={{ color }}>{L.receipt}</div>
          <table className="ms-auto mt-2 text-[12px]">
            <tbody>
              <tr>
                <td className="pe-3" style={{ color: '#64748b' }}>{L.receiptNo}</td>
                <td className="font-semibold"><bdi>{r.number}</bdi></td>
              </tr>
              <tr>
                <td className="pe-3" style={{ color: '#64748b' }}>{L.date}</td>
                <td className="font-semibold">{ctx.date}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Parties */}
      <div className="mt-8 grid grid-cols-2 gap-4" data-pdf-row>
        <div className="rounded-md p-4" style={{ border: '1px solid #e2e8f0' }}>
          <div className="mb-1 text-[11px] font-semibold uppercase" style={{ color }}>{L.billedTo}</div>
          <div className="text-[15px] font-semibold">{r.customer.name || '—'}</div>
          {customerLines(ctx).map((l, i) => (
            <div key={i} className="text-[12px]" style={{ color: '#64748b' }}>{l}</div>
          ))}
        </div>
        <div className="rounded-md p-4" style={{ border: '1px solid #e2e8f0' }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase" style={{ color }}>{L.paymentMethod}</span>
            <ReceiptStatusPill status={r.status} label={L.statuses[r.status]} />
          </div>
          <div className="mt-1 text-[15px] font-semibold">{ctx.method}</div>
          <div className="mt-2 text-[12px]" style={{ color: '#64748b' }}>
            {L.grandTotal}: <Amount className="font-semibold" style={{ color: '#0f172a' }}>{money(t.total)}</Amount>
          </div>
        </div>
      </div>

      {/* Items */}
      <table className="mt-8 w-full border-collapse text-[12px]">
        <thead>
          <tr style={{ backgroundColor: color, color: '#fff' }} data-pdf-row>
            <th className="w-8 px-3 py-2.5 text-start font-semibold">#</th>
            <th className="px-3 py-2.5 text-start font-semibold">{L.item}</th>
            <th className="px-3 py-2.5 text-center font-semibold">{L.qty}</th>
            <th className="px-3 py-2.5 text-end font-semibold">{L.unitPrice}</th>
            <th className="px-3 py-2.5 text-end font-semibold">{L.discount}</th>
            <th className="px-3 py-2.5 text-center font-semibold">{L.tax}</th>
            <th className="px-3 py-2.5 text-end font-semibold">{L.total}</th>
          </tr>
        </thead>
        <tbody>
          {r.items.map((it, i) => (
            <tr key={it.id} data-pdf-row style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: i % 2 ? '#f8fafc' : '#fff' }}>
              <td className="px-3 py-2.5 align-top" style={{ color: '#94a3b8' }}>{i + 1}</td>
              <td className="px-3 py-2.5 align-top">
                <div className="font-medium">{it.name || '—'}</div>
                {it.description && <div className="text-[11px]" style={{ color: '#64748b' }}>{it.description}</div>}
              </td>
              <td className="px-3 py-2.5 text-center align-top"><Amount>{num(it.quantity)}</Amount></td>
              <td className="px-3 py-2.5 text-end align-top"><Amount>{money(it.unitPrice)}</Amount></td>
              <td className="px-3 py-2.5 text-end align-top"><Amount>{discountLabel(ctx, i)}</Amount></td>
              <td className="px-3 py-2.5 text-center align-top"><Amount>{it.taxRate ? `${num(it.taxRate)}%` : '—'}</Amount></td>
              <td className="px-3 py-2.5 text-end align-top font-semibold"><Amount>{money(t.lines[i]?.total ?? 0)}</Amount></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="mt-6 flex justify-end" data-pdf-row>
        <div className="w-[320px] text-[13px]">
          {totalsRows(ctx).map((row) => (
            <div key={row.key} className="flex justify-between py-1.5" style={{ borderBottom: '1px dashed #e2e8f0' }}>
              <span style={{ color: '#64748b' }}>{row.label}</span>
              <Amount>{row.value}</Amount>
            </div>
          ))}
          <div className="mt-2 flex justify-between rounded-md px-3 py-2.5 text-[15px] font-bold" style={{ backgroundColor: tint(color, 0.1), color }}>
            <span>{L.grandTotal}</span>
            <Amount>{money(t.total)}</Amount>
          </div>
          <div className="flex justify-between px-3 pt-2.5">
            <span style={{ color: '#64748b' }}>{L.amountPaid}</span>
            <Amount>{money(t.amountPaid)}</Amount>
          </div>
          <div className="flex justify-between px-3 pt-1 font-semibold">
            <span>{L.balance}</span>
            <Amount style={{ color: t.balance > 0 ? '#b91c1c' : '#166534' }}>{money(t.balance)}</Amount>
          </div>
        </div>
      </div>

      <div className="flex-1" />

      {r.notes && (
        <div className="mt-8 rounded-md p-4 text-[12px]" style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }} data-pdf-row>
          <div className="mb-1 font-semibold" style={{ color }}>{L.notes}</div>
          <div className="whitespace-pre-line" style={{ color: '#475569' }}>{r.notes}</div>
        </div>
      )}
      {r.thankYouMessage && (
        <div className="mt-8 pt-5 text-center text-[15px] font-semibold" style={{ borderTop: `2px solid ${tint(color, 0.25)}`, color }} data-pdf-row>
          {r.thankYouMessage}
        </div>
      )}
    </div>
  );
}
