import type { AdminRecord } from '@/features/admin/record';
import { startPdf } from '@/features/reports/pdf-page';
import { drawWrappedPdfText } from '@/features/reports/pdf-urdu-text';
import { PRINT_GREEN_RGB } from '@/features/reports/print-footer';
import { escapeHtml, printPage, printRows } from '@/features/reports/print-page';
import type { ReportSettings } from '@/features/reports/use-report-settings';
import { formatCurrency, formatReportDate, getMonthName, toAmount } from '@/lib/calculations';

const TITLE = 'Shop Receipt';
const LINE = 7;

const money = (value: unknown) => formatCurrency(toAmount(value));
const getShopLine = (record: AdminRecord) => `Shop: ${record.shopName} (Receipt No. ${record.serialNumber || '-'})`;

const getRows = (record: AdminRecord): Array<[string, string]> => [
  ['Receipt No.', String(record.serialNumber || '-')],
  ['Shop Name', String(record.shopName ?? '-')],
  ['Rental Name', String(record.ownerName ?? '-')],
  ['Month', `${getMonthName(record.month)} ${record.year || '-'}`],
  ['Payment Date', formatReportDate(record.date || record.buyDate)],
  ['Previous Balance', money(record.previousBalance)],
  ...(record.previousCredit ? [['Credit Brought In', money(record.previousCredit)] as [string, string]] : []),
  ['Monthly Rent', money(record.monthlyRent)],
  ['Paid Amount', money(record.paymentAmount)],
  ['Notes', String(record.note || '-')]
];

/** What is still owed, or what stays as credit for the next month. */
const getBalance = (record: AdminRecord) => (record.creditAmount ? ['Credit For Next Month', money(record.creditAmount)] : ['Shop Balance', money(record.debtAmount)]);

export function printReceipt(settings: ReportSettings, record: AdminRecord) {
  const [balanceLabel, amount] = getBalance(record);
  const balance = `<div class="row total"><span>${balanceLabel}</span><span>${escapeHtml(amount)}</span></div>`;
  printPage({ settings, title: TITLE, lines: [getShopLine(record)], body: printRows(getRows(record)) + balance });
}

export async function downloadReceiptPdf(settings: ReportSettings, record: AdminRecord) {
  const page = await startPdf(settings, TITLE);
  const { pdf, left, right, center, width } = page;

  pdf.setFont('helvetica', 'bold').setFontSize(11);
  drawWrappedPdfText(pdf, getShopLine(record), center, page.y, 11, width, LINE, 'center');
  page.y += 9;

  pdf.setFontSize(10);
  for (const [label, value] of getRows(record)) {
    page.keep(LINE + 2);
    pdf.setFont('helvetica', 'bold').text(`${label}:`, left, page.y);
    pdf.setFont('helvetica', 'normal');
    page.y += drawWrappedPdfText(pdf, value, left + 50, page.y, 10, width - 50, LINE) * LINE + 2;
  }

  page.keep(20);
  page.y += 4;
  pdf.setFillColor(236, 253, 245);
  pdf.rect(left, page.y - 6, width, 11, 'F');
  pdf.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...PRINT_GREEN_RGB);
  const [balanceLabel, amount] = getBalance(record);
  pdf.text(balanceLabel, left + 4, page.y + 1);
  pdf.text(amount, right - 4, page.y + 1, { align: 'right' });
  page.save(`shop-record-${record.shopName}`);
}
