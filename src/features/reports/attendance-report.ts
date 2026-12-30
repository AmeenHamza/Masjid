import { startPdf, type PdfPage } from '@/features/reports/pdf-page';
import { escapeHtml, printPage } from '@/features/reports/print-page';
import type { ReportSettings } from '@/features/reports/use-report-settings';
import { PRAYER_ORDER } from '@/features/staff/attendance';
import { countStatus, type ShownMonth, type ShownStatus } from '@/features/staff/prayer-due';
import { formatDate, getMonthName } from '@/lib/calculations';

const PRAYER_NAMES = ['Fajr', 'Zohar', 'Asr', 'Maghrib', 'Isha'];
const COLORS: Record<ShownStatus, [number, number, number]> = { Present: [4, 120, 87], Absent: [190, 18, 60], NotMarked: [80, 90, 92], Later: [80, 90, 92] };
const BLACK: [number, number, number] = [0, 0, 0];
const NOTHING = 'No attendance found for this month.';
const LINE = 6;

type Cell = { text: string; status?: ShownStatus };

const getName = (status: ShownStatus) => (status === 'NotMarked' ? 'Not marked' : status);
const getTitle = (month: ShownMonth) => `${month.role} Monthly Attendance${month.staffName ? ` - ${month.staffName}` : ''}`;
const getPeriod = (month: ShownMonth) => `${getMonthName(month.month)} ${month.year}`;
const getSummaryTitle = (month: ShownMonth) => `Monthly Summary (Total Days: ${month.summary.daysCounted})`;

function getSummaryRows(month: ShownMonth): Cell[][] {
  return (['Present', 'Absent', 'NotMarked'] as const).filter((status) => status !== 'NotMarked' || PRAYER_ORDER.some((prayer) => countStatus(month, prayer, status))).map((status) => [
    { text: getName(status) },
    ...PRAYER_ORDER.map((prayer) => ({ text: String(countStatus(month, prayer, status)), status }))
  ]);
}

const getDayRows = ({ days }: ShownMonth): Cell[][] =>
  days.map((day) => [{ text: formatDate(day.dateKey) }, ...PRAYER_ORDER.map((prayer) => ({ text: getName(day.prayers[prayer]), status: day.prayers[prayer] }))]);

function buildHtmlTable(rows: Cell[][]) {
  const cells = (row: Cell[]) => row.map((cell) => `<td class="${cell.status?.toLowerCase() ?? ''}">${escapeHtml(cell.text)}</td>`).join('');
  return `<table><thead><tr><th></th>${PRAYER_NAMES.map((name) => `<th>${name}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${cells(row)}</tr>`).join('')}</tbody></table>`;
}

export function printAttendance(settings: ReportSettings, month: ShownMonth) {
  const days = month.days.length ? buildHtmlTable(getDayRows(month)) : `<p>${NOTHING}</p>`;
  printPage({ settings, title: getTitle(month), lines: [getPeriod(month)], body: `<h2>${getSummaryTitle(month)}</h2>${buildHtmlTable(getSummaryRows(month))}<h2>Daily Attendance Detail</h2>${days}` });
}

function drawTable(page: PdfPage, title: string, rows: Cell[][]) {
  const { pdf, left } = page;
  const column = (page.width - 32) / PRAYER_NAMES.length;
  const drawRow = (cells: Cell[]) => {
    page.keep(LINE);
    cells.forEach((cell, index) => {
      pdf.setTextColor(...(cell.status ? COLORS[cell.status] : BLACK));
      pdf.text(cell.text, index ? left + 32 + (index - 1) * column : left, page.y);
    });
    page.y += LINE;
  };

  page.keep(25);
  pdf.setFont('helvetica', 'bold').setFontSize(11).setTextColor(0, 0, 0).text(title, left, page.y);
  pdf.setFontSize(9);
  page.y += 7;
  drawRow([{ text: '' }, ...PRAYER_NAMES.map((text) => ({ text }))]);
  pdf.setFont('helvetica', 'normal');
  rows.forEach(drawRow);
  pdf.setTextColor(0, 0, 0);
  page.y += 6;
}

export async function downloadAttendancePdf(settings: ReportSettings, month: ShownMonth) {
  const page = await startPdf(settings, getTitle(month), getPeriod(month));
  drawTable(page, getSummaryTitle(month), getSummaryRows(month));
  drawTable(page, 'Daily Attendance Detail', month.days.length ? getDayRows(month) : [[{ text: NOTHING }]]);
  page.save(`${month.role}-attendance-${getPeriod(month)}`);
}
