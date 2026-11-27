import assert from 'node:assert/strict';
import { calculateLine, calculateTotals, deriveStatus, amountForStatus } from '../lib/calculations';
import { round, decimalPlaces, parseNumberInput } from '../lib/money';
import { formatReceiptNumber, isValidNumberFormat, isValidISODate } from '../lib/numbering';
import { validateReceiptDraft, validateSettings, hasErrors } from '../lib/validation';
import { receiptsToCsv, escapeCsvCell } from '../lib/csv';
import { filterReceipts, sortReceipts, computeDashboardStats, EMPTY_FILTERS } from '../lib/receiptQueries';
import { buildPdfFromJpegPages } from '../lib/pdfEngine';
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '../services/settingsService';
import {
  clearAllData,
  createDraftFromSettings,
  createReceipt,
  deleteReceipt,
  DuplicateNumberError,
  duplicateReceipt,
  getReceipt,
  listReceipts,
  recordPayment,
  updateReceipt,
} from '../services/receiptService';
import { createBackup, importBackup, InvalidBackupError } from '../services/backupService';
import { loadDemoData } from '../services/demoData';

interface TestCase {
  name: string;
  fn: () => void | Promise<void>;
}

const tests: TestCase[] = [];
function test(name: string, fn: () => void | Promise<void>) {
  tests.push({ name, fn });
}

// 1. Financial precision & calculations
test('Money arithmetic avoids IEEE-754 floating point drift (0.1 + 0.2 === 0.3)', () => {
  const line = calculateLine(
    { quantity: 3, unitPrice: 0.1, discountType: 'percent', discountValue: 0, taxRate: 0 },
    2,
  );
  assert.equal(line.gross, 0.3);
  assert.equal(line.total, 0.3);
  assert.equal(round(1.005, 2), 1.01);
  assert.equal(decimalPlaces(12.345), 3);
  assert.equal(parseNumberInput('١٢٣٫٤٥'), 123.45);
});

test('Line item discounts (percent & fixed) and tax calculations are exact', () => {
  // 2 * 150 = 300 gross; 10% discount = 30; net = 270; 15% tax = 40.5; total = 310.5
  const pctLine = calculateLine(
    { quantity: 2, unitPrice: 150, discountType: 'percent', discountValue: 10, taxRate: 15 },
    2,
  );
  assert.deepEqual(pctLine, {
    gross: 300,
    discount: 30,
    net: 270,
    tax: 40.5,
    total: 310.5,
  });

  // Fixed discount capped at gross
  const fixedLine = calculateLine(
    { quantity: 1, unitPrice: 100, discountType: 'fixed', discountValue: 25, taxRate: 15 },
    2,
  );
  assert.deepEqual(fixedLine, {
    gross: 100,
    discount: 25,
    net: 75,
    tax: 11.25,
    total: 86.25,
  });
});

test('Receipt totals and payment status derivation work across currencies (2 and 3 decimals)', () => {
  const items = [
    { id: '1', name: 'Service A', description: '', quantity: 2, unitPrice: 199.99, discountType: 'percent' as const, discountValue: 5, taxRate: 15 },
    { id: '2', name: 'Service B', description: '', quantity: 1, unitPrice: 50, discountType: 'fixed' as const, discountValue: 10, taxRate: 15 },
  ];
  const totals = calculateTotals(items, 200, 'SAR');
  // Item 1: gross 399.98, discount 20.00, net 379.98, tax 57.00, total 436.98
  // Item 2: gross 50.00, discount 10.00, net 40.00, tax 6.00, total 46.00
  assert.equal(totals.subtotal, 449.98);
  assert.equal(totals.discountTotal, 30);
  assert.equal(totals.taxableAmount, 419.98);
  assert.equal(totals.taxTotal, 63);
  assert.equal(totals.total, 482.98);
  assert.equal(totals.amountPaid, 200);
  assert.equal(totals.balance, 282.98);

  assert.equal(deriveStatus(482.98, 0), 'unpaid');
  assert.equal(deriveStatus(482.98, 200), 'partial');
  assert.equal(deriveStatus(482.98, 482.98), 'paid');
  assert.equal(amountForStatus('paid', 482.98, 0), 482.98);
  assert.equal(amountForStatus('unpaid', 482.98, 200), 0);

  // 3-decimal currency (KWD)
  const kwdTotals = calculateTotals(
    [{ id: '1', name: 'Item', description: '', quantity: 1, unitPrice: 12.345, discountType: 'percent', discountValue: 0, taxRate: 0 }],
    12.345,
    'KWD',
  );
  assert.equal(kwdTotals.total, 12.345);
  assert.equal(kwdTotals.balance, 0);
});

// 2. Numbering & Validation
test('Receipt number formatting and validation rules enforce constraints', () => {
  assert.equal(isValidNumberFormat('RCP-{YYYY}-{SEQ}'), true);
  assert.equal(isValidNumberFormat('INVALID-NO-SEQ'), false);
  assert.equal(formatReceiptNumber('RCP-{YYYY}/{MM}-{SEQ}', 7, '2026-11-27', 4), 'RCP-2026/11-0007');
  assert.equal(isValidISODate('2026-11-27'), true);
  assert.equal(isValidISODate('2026-02-30'), false);

  const badDraft = createDraftFromSettings({
    ...DEFAULT_SETTINGS,
    business: { ...DEFAULT_SETTINGS.business, name: '' },
  });
  const errs = validateReceiptDraft(badDraft);
  assert.equal(hasErrors(errs), true);
  assert.ok(errs['business.name']);
  assert.ok(errs['customer.name']);
  assert.ok(errs['items.0.name']);

  const settingsErrs = validateSettings({ ...DEFAULT_SETTINGS, numberFormat: 'BAD' });
  assert.ok(settingsErrs.numberFormat);
});

// 3. Storage CRUD, Duplication, Payment Recording & Demo Data
test('Receipt CRUD, auto-numbering, duplicate detection, payment recording & duplication', async () => {
  await clearAllData();
  const settings = await saveSettings({
    ...DEFAULT_SETTINGS,
    business: {
      ...DEFAULT_SETTINGS.business,
      name: 'شركة الاختبار التقني',
      phone: '0500000000',
    },
  });

  const draft = createDraftFromSettings(settings, '2026-11-27');
  draft.customer.name = 'عميل تجريبي';
  draft.items = [
    { id: 'i1', name: 'خدمة تطوير ويب', description: 'واجهة أمامية', quantity: 2, unitPrice: 500, discountType: 'percent', discountValue: 10, taxRate: 15 },
  ];
  draft.amountPaid = 500;

  const created = await createReceipt(draft, { autoNumber: true });
  assert.equal(created.number, 'RCP-2026-0001');
  assert.equal(created.totals.total, 1035); // 1000 - 100 + 135
  assert.equal(created.totals.balance, 535);
  assert.equal(created.status, 'partial');

  // Sequence incremented in settings
  const afterSettings = await getSettings();
  assert.equal(afterSettings.nextSequence, 2);

  // Duplicate number rejected when autoNumber is false
  await assert.rejects(
    () => createReceipt({ ...draft, number: 'RCP-2026-0001' }, { autoNumber: false }),
    DuplicateNumberError,
  );

  // Update receipt
  const updated = await updateReceipt(created.id, {
    ...draft,
    number: created.number,
    customer: { ...draft.customer, name: 'عميل معدل' },
    amountPaid: 400,
  });
  assert.equal(updated.customer.name, 'عميل معدل');
  assert.equal(updated.totals.balance, 635);

  // Record remaining payment
  const paidReceipt = await recordPayment(created.id, 635);
  assert.equal(paidReceipt.status, 'paid');
  assert.equal(paidReceipt.totals.balance, 0);

  // Duplicate receipt
  const copy = await duplicateReceipt(created.id);
  assert.notEqual(copy.id, created.id);
  assert.equal(copy.number, 'RCP-2026-0002');
  assert.equal(copy.status, 'unpaid');
  assert.equal(copy.totals.amountPaid, 0);

  // Delete copy
  await deleteReceipt(copy.id);
  assert.equal(await getReceipt(copy.id), undefined);
  assert.equal((await listReceipts()).length, 1);
});

// 4. Search, filter, dashboard stats, CSV, PDF & Backup
test('Filtering, sorting, dashboard stats, CSV export, PDF binary header and JSON backup', async () => {
  await clearAllData();
  const demoCount = await loadDemoData();
  assert.equal(demoCount, 16);

  const all = await listReceipts();
  assert.equal(all.length, 16);

  // Arabic search with normalized hamza
  const arabicMatches = filterReceipts(all, { ...EMPTY_FILTERS, query: 'احمد العتيبي' });
  assert.equal(arabicMatches.length, 1);

  // Status filter
  const unpaid = filterReceipts(all, { ...EMPTY_FILTERS, status: 'unpaid' });
  assert.ok(unpaid.length > 0 && unpaid.every((r) => r.status === 'unpaid'));

  // Sort by total descending
  const sorted = sortReceipts(all, 'total', 'desc');
  assert.ok(sorted[0].totals.total >= sorted[sorted.length - 1].totals.total);

  // Dashboard stats
  const stats = computeDashboardStats(all, 'SAR');
  assert.equal(stats.count, 16);
  assert.equal(stats.byStatus.paid + stats.byStatus.partial + stats.byStatus.unpaid, 16);
  assert.ok(stats.primary.total > 0);
  assert.equal(stats.primary.paid + stats.primary.outstanding, stats.primary.total);

  // CSV export & formula injection protection
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('=cmd|"/c calc"!A0'), `"'=cmd|""/c calc""!A0"`);
  const csv = receiptsToCsv(all);
  assert.ok(csv.startsWith('\uFEFFReceipt Number,Date,Customer'));
  assert.equal(csv.trim().split('\r\n').length, 17);

  // PDF binary generator produces valid %PDF-1.4 document with xref and %%EOF
  const pdfBlob = buildPdfFromJpegPages(
    [
      {
        jpegBytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
        pixelWidth: 794,
        pixelHeight: 1123,
        ptWidth: 595.28,
        ptHeight: 841.89,
      },
    ],
    { title: 'Test Receipt', author: 'Receiptly' },
  );
  const pdfText = await pdfBlob.text();
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('/Type /Catalog'));
  assert.ok(pdfText.includes('/Subtype /Image'));
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'));

  // Backup export & import roundtrip
  const backup = await createBackup();
  await clearAllData();
  assert.equal((await listReceipts()).length, 0);
  const importedCount = await importBackup(JSON.stringify(backup));
  assert.equal(importedCount, 16);
  await assert.rejects(() => importBackup('{"invalid": true}'), InvalidBackupError);
});

async function run() {
  let passed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  ✓ ${t.name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${t.name}`);
      console.error(err);
      process.exit(1);
    }
  }
  console.log(`\nAll ${passed}/${tests.length} test suites passed.`);
}

run();
