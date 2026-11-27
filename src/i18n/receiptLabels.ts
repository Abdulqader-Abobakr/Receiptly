import type { Lang } from '@/types';

/** Labels printed ON the receipt (independent from the UI language). */
export interface ReceiptLabels {
  receipt: string;
  receiptNo: string;
  date: string;
  billedTo: string;
  from: string;
  paymentMethod: string;
  status: string;
  item: string;
  qty: string;
  unitPrice: string;
  discount: string;
  tax: string;
  total: string;
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  grandTotal: string;
  amountPaid: string;
  balance: string;
  notes: string;
  taxNumber: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  page: string;
  methods: Record<'cash' | 'card' | 'bank_transfer' | 'other', string>;
  statuses: Record<'paid' | 'partial' | 'unpaid', string>;
}

export const receiptLabels: Record<Lang, ReceiptLabels> = {
  ar: {
    receipt: 'إيصال دفع',
    receiptNo: 'رقم الإيصال',
    date: 'التاريخ',
    billedTo: 'العميل',
    from: 'من',
    paymentMethod: 'طريقة الدفع',
    status: 'الحالة',
    item: 'البند',
    qty: 'الكمية',
    unitPrice: 'سعر الوحدة',
    discount: 'الخصم',
    tax: 'الضريبة',
    total: 'الإجمالي',
    subtotal: 'المجموع الفرعي',
    discountTotal: 'الخصومات',
    taxTotal: 'الضريبة',
    grandTotal: 'المبلغ النهائي',
    amountPaid: 'المبلغ المدفوع',
    balance: 'الرصيد المتبقي',
    notes: 'ملاحظات',
    taxNumber: 'الرقم الضريبي',
    phone: 'هاتف',
    email: 'بريد',
    website: 'موقع',
    address: 'العنوان',
    page: 'صفحة',
    methods: { cash: 'نقداً', card: 'بطاقة', bank_transfer: 'تحويل بنكي', other: 'أخرى' },
    statuses: { paid: 'مدفوع', partial: 'مدفوع جزئياً', unpaid: 'غير مدفوع' },
  },
  en: {
    receipt: 'Payment Receipt',
    receiptNo: 'Receipt No.',
    date: 'Date',
    billedTo: 'Billed to',
    from: 'From',
    paymentMethod: 'Payment method',
    status: 'Status',
    item: 'Item',
    qty: 'Qty',
    unitPrice: 'Unit price',
    discount: 'Discount',
    tax: 'Tax',
    total: 'Total',
    subtotal: 'Subtotal',
    discountTotal: 'Discounts',
    taxTotal: 'Tax',
    grandTotal: 'Grand total',
    amountPaid: 'Amount paid',
    balance: 'Balance due',
    notes: 'Notes',
    taxNumber: 'Tax No.',
    phone: 'Phone',
    email: 'Email',
    website: 'Web',
    address: 'Address',
    page: 'Page',
    methods: { cash: 'Cash', card: 'Card', bank_transfer: 'Bank transfer', other: 'Other' },
    statuses: { paid: 'Paid', partial: 'Partially paid', unpaid: 'Unpaid' },
  },
};
