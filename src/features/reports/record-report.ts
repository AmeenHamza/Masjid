import type { AdminRecord } from '@/features/admin/record';
import type { Media } from '@/features/media/record-media';
import { startPdf } from '@/features/reports/pdf-page';
import { drawWrappedPdfText } from '@/features/reports/pdf-urdu-text';
import { loadReportPictures } from '@/features/reports/report-picture';
import { printPage, printRows } from '@/features/reports/print-page';
import type { ReportSettings } from '@/features/reports/use-report-settings';
import { formatDate } from '@/lib/calculations';

export type RecordReport = {
  title: string;
  period?: string;
  facts: Array<{ label: string; value: string }>;
  /** Days of a staff member. */
  days: AdminRecord[];
  pictures?: Media[];
};

const DAY_FIELDS = [['Fajr', 'fajrAttendance'], ['Zohar', 'zoharAttendance'], ['Asr', 'asrAttendance'], ['Maghrib', 'maghribAttendance'], ['Isha', 'ishaAttendance']] as const;
const LINE = 6;
const PICTURE_HEIGHT = 90;

const describeDay = (day: AdminRecord) => DAY_FIELDS.map(([label, name]) => `${label}: ${day[name] === 'NotMarked' ? 'Not marked' : day[name] ?? '-'}`).join(' | ');
const getDayName = (day: AdminRecord) => formatDate(day.dateKey ?? day.createdAt);

export async function printRecord(settings: ReportSettings, { title, period = '', facts, days, pictures = [] }: RecordReport) {
  const images = (await loadReportPictures(pictures)).map(({ data }) => `<img class="picture" alt="" src="${data}">`).join('');
  const history = days.length ? `<h2>Daily Attendance History</h2>${printRows(days.map((day) => [getDayName(day), describeDay(day)]))}` : '';
  printPage({ settings, title, lines: [period], body: images + printRows(facts.map((fact) => [fact.label, fact.value])) + history });
}

export async function downloadRecordPdf(settings: ReportSettings, { title, period, facts, days, pictures = [] }: RecordReport) {
  const images = await loadReportPictures(pictures);
  const page = await startPdf(settings, title, period);
  const { pdf, left, width } = page;
  pdf.setFontSize(10);

  for (const { data, width: pixelWidth, height: pixelHeight } of images) {
    const scale = Math.min(width / pixelWidth, PICTURE_HEIGHT / pixelHeight);
    page.keep(pixelHeight * scale + LINE);
    pdf.addImage(data, 'JPEG', left, page.y - LINE / 2, pixelWidth * scale, pixelHeight * scale);
    page.y += pixelHeight * scale + LINE;
  }

  for (const { label, value } of facts) {
    page.keep(LINE);
    pdf.setFont('helvetica', 'bold').text(`${label}:`, left, page.y);
    pdf.setFont('helvetica', 'normal');
    page.y += Math.max(1, drawWrappedPdfText(pdf, value, left + 52, page.y, 10, width - 54, LINE)) * LINE;
  }

  if (days.length) {
    page.keep(20);
    page.y += 6;
    pdf.setFont('helvetica', 'bold').setFontSize(12).text('Daily Attendance History', left, page.y);
    pdf.setFont('helvetica', 'normal').setFontSize(10);
    page.y += 8;
    for (const day of days) {
      const lines = pdf.splitTextToSize(`${getDayName(day)} | ${describeDay(day)}`, width) as string[];
      page.keep(lines.length * LINE);
      pdf.text(lines, left, page.y);
      page.y += lines.length * LINE;
    }
  }
  page.save(title);
}
