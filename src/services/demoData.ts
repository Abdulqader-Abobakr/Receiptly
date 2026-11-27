import { db } from './db';
import { createReceipt } from './receiptService';
import { getSettings, saveSettings } from './settingsService';
import { toISODate } from '@/lib/numbering';
import { calculateTotals } from '@/lib/calculations';
import { uid } from '@/lib/utils';
import type { LineItem, PaymentMethod, ReceiptDraft, TemplateId, Lang, FontId } from '@/types';

/** Inline SVG logo for the demo business (no network needed). */
export const DEMO_LOGO =
  'data:image/svg+xml;base64,' +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">' +
      '<rect width="160" height="160" rx="36" fill="#16695d"/>' +
      '<circle cx="80" cy="66" r="30" fill="#7fd8c2"/>' +
      '<path d="M30 124c14-26 32-38 50-38s36 12 50 38" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round"/>' +
      '</svg>',
  );

interface DemoSpec {
  daysAgo: number;
  customer: { name: string; phone?: string; email?: string; address?: string };
  items: Array<[name: string, qty: number, price: number, discount?: [type: 'percent' | 'fixed', value: number]]>;
  method: PaymentMethod;
  paid: 'full' | 'none' | number;
  template?: TemplateId;
  lang?: Lang;
  font?: FontId;
  color?: string;
  notes?: string;
}

const SPECS: DemoSpec[] = [
  { daysAgo: 1, customer: { name: 'أحمد العتيبي', phone: '0501234567', email: 'ahmed@example.com', address: 'الرياض، حي النخيل' }, items: [['تصميم شعار احترافي', 1, 1200], ['هوية بصرية كاملة', 1, 3500, ['percent', 10]]], method: 'bank_transfer', paid: 'full', template: 'modern' },
  { daysAgo: 3, customer: { name: 'سارة القحطاني', phone: '0559876543' }, items: [['قهوة عربية (كيلو)', 2, 85], ['تمر سكري فاخر', 3, 60], ['دلة نحاسية', 1, 240, ['fixed', 40]]], method: 'cash', paid: 'full', template: 'thermal' },
  { daysAgo: 6, customer: { name: 'Global Trade LLC', email: 'accounts@globaltrade.example', address: 'Dubai Silicon Oasis' }, items: [['Website development', 1, 9000], ['Hosting (12 months)', 12, 75], ['Maintenance hours', 10, 150, ['percent', 5]]], method: 'card', paid: 5000, template: 'classic', lang: 'en', font: 'inter', color: '#1e3a8a' },
  { daysAgo: 12, customer: { name: 'مؤسسة الريادة', phone: '0114567890', address: 'جدة، طريق الملك' }, items: [['استشارة مالية', 4, 450], ['إعداد قوائم مالية', 1, 2800]], method: 'bank_transfer', paid: 'none', template: 'minimal', font: 'tajawal' },
  { daysAgo: 18, customer: { name: 'خالد الشمري' }, items: [['صيانة مكيف', 2, 180], ['قطع غيار', 1, 320]], method: 'cash', paid: 'full', template: 'modern', color: '#9a3412' },
  { daysAgo: 25, customer: { name: 'Nora Hassan', email: 'nora@example.com' }, items: [['Photography session', 1, 1500], ['Edited photos', 40, 15, ['percent', 15]]], method: 'card', paid: 'full', template: 'minimal', lang: 'en', font: 'inter' },
  { daysAgo: 34, customer: { name: 'فاطمة الزهراني', phone: '0533332211' }, items: [['دورة تدريبية - إكسل متقدم', 1, 950], ['شهادة معتمدة', 1, 150]], method: 'other', paid: 600, template: 'classic' },
  { daysAgo: 41, customer: { name: 'شركة البناء الحديث', address: 'الدمام، المنطقة الصناعية' }, items: [['أسمنت (كيس)', 120, 18.5], ['حديد تسليح (طن)', 3, 2850, ['fixed', 300]], ['نقل وتوصيل', 1, 450]], method: 'bank_transfer', paid: 8000, template: 'modern', color: '#334155' },
  { daysAgo: 55, customer: { name: 'محمد الدوسري' }, items: [['اشتراك نادي رياضي (شهري)', 3, 299]], method: 'card', paid: 'full', template: 'thermal' },
  { daysAgo: 63, customer: { name: 'Bright Minds Academy', email: 'finance@brightminds.example' }, items: [['Tablet', 15, 1199, ['percent', 8]], ['Protective case', 15, 89]], method: 'bank_transfer', paid: 'full', template: 'classic', lang: 'en' },
  { daysAgo: 78, customer: { name: 'ريم العنزي', phone: '0547778899' }, items: [['فستان سهرة', 1, 1350, ['percent', 20]], ['تعديل مقاس', 1, 120]], method: 'cash', paid: 'full', template: 'minimal', color: '#86198f' },
  { daysAgo: 92, customer: { name: 'عبدالله المطيري' }, items: [['تركيب كاميرات مراقبة', 6, 380], ['جهاز تسجيل DVR', 1, 950], ['أجور التركيب', 1, 600]], method: 'cash', paid: 'none', template: 'modern' },
  { daysAgo: 110, customer: { name: 'مطعم الأصالة', address: 'الخبر' }, items: [['تصميم قائمة طعام', 1, 800], ['طباعة قوائم', 50, 12]], method: 'bank_transfer', paid: 'full', template: 'classic', font: 'plex' },
  { daysAgo: 130, customer: { name: 'Omar Farouk' }, items: [['Laptop repair', 1, 650], ['SSD 1TB', 1, 420]], method: 'card', paid: 500, template: 'thermal', lang: 'en', font: 'inter' },
  { daysAgo: 150, customer: { name: 'هند السبيعي', email: 'hind@example.com' }, items: [['جلسة استشارية', 2, 350]], method: 'other', paid: 'full', template: 'modern', color: '#0e7490' },
  { daysAgo: 168, customer: { name: 'مكتبة المعرفة' }, items: [['كتب أطفال', 30, 35, ['percent', 12]], ['قرطاسية متنوعة', 1, 640]], method: 'cash', paid: 'full', template: 'minimal' },
];

/** Inserts demo receipts (and demo business details if none are set). */
export async function loadDemoData(): Promise<number> {
  let settings = await getSettings();
  if (!settings.business.name) {
    settings = await saveSettings({
      ...settings,
      business: {
        name: 'استوديو الواحة للحلول الرقمية',
        logo: DEMO_LOGO,
        address: 'الرياض، طريق الملك فهد، برج الواحة',
        phone: '+966 11 234 5678',
        email: 'hello@alwaha.example',
        website: 'www.alwaha.example',
        taxNumber: '300123456700003',
      },
      defaultThankYou: settings.defaultThankYou || 'شكراً لتعاملكم معنا!',
    });
  }

  const today = new Date();
  let count = 0;
  for (const spec of SPECS) {
    const date = toISODate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - spec.daysAgo));
    const lang = spec.lang ?? 'ar';
    const items: LineItem[] = spec.items.map(([name, qty, price, disc]) => ({
      id: uid(),
      name,
      description: '',
      quantity: qty,
      unitPrice: price,
      discountType: disc?.[0] ?? 'percent',
      discountValue: disc?.[1] ?? 0,
      taxRate: settings.defaultTaxRate,
    }));
    const draft: ReceiptDraft = {
      number: '',
      date,
      currency: settings.currency,
      paymentMethod: spec.method,
      paymentMethodNote: spec.method === 'other' ? (lang === 'ar' ? 'محفظة إلكترونية' : 'E-wallet') : '',
      business: { ...settings.business },
      customer: { name: spec.customer.name, phone: spec.customer.phone ?? '', email: spec.customer.email ?? '', address: spec.customer.address ?? '' },
      items,
      amountPaid: 0,
      status: 'unpaid',
      notes: spec.notes ?? (lang === 'ar' ? 'البضاعة المباعة لا تُرد بعد 14 يوماً من تاريخ الشراء.' : 'Payment is due within 14 days.'),
      thankYouMessage: lang === 'ar' ? 'شكراً لتعاملكم معنا!' : 'Thank you for your business!',
      design: {
        template: spec.template ?? settings.defaultTemplate,
        primaryColor: spec.color ?? settings.defaultColor,
        font: spec.font ?? (lang === 'ar' ? 'cairo' : 'inter'),
        language: lang,
        showLogo: true,
      },
    };
    // Compute the paid amount from the computed total
    const total = calculateTotals(items, 0, draft.currency).total;
    draft.amountPaid = spec.paid === 'full' ? total : spec.paid === 'none' ? 0 : Math.min(spec.paid, total);
    await createReceipt(draft, { autoNumber: true });
    count++;
  }
  return count;
}

export async function hasAnyReceipts(): Promise<boolean> {
  return (await db.receipts.count()) > 0;
}
