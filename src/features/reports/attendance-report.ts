import { startPdf, type PdfPage } from '@/features/reports/pdf-page';
import { escapeHtml, printPage } from '@/features/reports/print-page';
import type { ReportSettings } from '@/features/reports/use-report-settings';
import { PRAYER_ORDER, type AttendanceStatus, type StaffAttendanceMonth } from '@/features/staff/attendance';
import { formatDate, getMonthName } from '@/lib/calculations';

const PRAYER_NAMES = ['Fajr', 'Zohar', 'Asr', 'Maghrib', 'Isha'];
const COLORS: Record<AttendanceStatus, [number, number, number]> = { Present: [4, 120, 87], Absent: [190, 18, 60] };
const BLACK: [number, number, number] = [0, 0, 0];
const NOTHING = 'No attendance found for this month.';
const LINE = 6;

type Cell = { text: string; status?: AttendanceStatus };

const getTitle = (month: StaffAttendanceMonth) => `${month.role} Monthly Attendance${month.staffName ? ` - ${month.staffName}` : ''}`;
const getPeriod = (month: StaffAttendanceMonth) => `${getMonthName(month.month)} ${month.year}`;
const getSummaryTitle = (month: StaffAttendanceMonth) => `Monthly Summary (Total Days: ${month.summary.daysCounted})`;

function getSummaryRows({ summary }: StaffAttendanceMonth): Cell[][] {
  return (['Present', 'Absent'] as const).map((status) => [
    { text: status },
    ...PRAYER_ORDER.map((prayer) => ({ text: String(status === 'Present' ? summary[prayer] : summary.daysCounted - summary[prayer]), status }))
  ]);
}

const getDayRows = ({ days }: StaffAttendanceMonth): Cell[][] =>
  days.map((day) => [{ text: formatDate(day.dateKey) }, ...PRAYER_ORDER.map((prayer) => ({ text: day.prayers[prayer], status: day.prayers[prayer] }))]);

function buildHtmlTable(rows: Cell[][]) {
  const cells = (row: Cell[]) => row.map((cell) => `<td class="${cell.status?.toLowerCase() ?? ''}">${escapeHtml(cell.text)}</td>`).join('');
  return `<table><thead><tr><th></th>${PRAYER_NAMES.map((name) => `<th>${name}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${cells(row)}</tr>`).join('')}</tbody></table>`;
}

export function printAttendance(settings: ReportSettings, month: StaffAttendanceMonth) {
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

export async function downloadAttendancePdf(settings: ReportSettings, month: StaffAttendanceMonth) {
  const page = await startPdf(settings, getTitle(month), getPeriod(month));
  drawTable(page, getSummaryTitle(month), getSummaryRows(month));
  drawTable(page, 'Daily Attendance Detail', month.days.length ? getDayRows(month) : [[{ text: NOTHING }]]);
  page.save(`${month.role}-attendance-${getPeriod(month)}`);
}
