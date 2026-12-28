import type jsPDF from 'jspdf';
import { drawPdfFooter, drawPdfHeader, PRINT_GREEN_RGB, resolvePdfFormat } from '@/features/reports/print-footer';
import type { ReportSettings } from '@/features/reports/use-report-settings';

const MARGIN = 15;

export type PdfPage = {
  pdf: jsPDF;
  left: number;
  right: number;
  center: number;
  width: number;
  /** Where the next line goes. */
  y: number;
  /** Starts a new page when less than this many millimetres are left above the signatures. */
  keep: (height: number) => void;
  save: (name: string) => void;
};

/** A portrait page with the masjid's header, a title and a line below it. The PDF code loads only now. */
export async function startPdf(settings: ReportSettings, title: string, subtitle?: string | null): Promise<PdfPage> {
  const { default: JsPDF } = await import('jspdf');
  const { format, orientation } = resolvePdfFormat(settings, 'portrait');
  const pdf = new JsPDF({ orientation, unit: 'mm', format });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const center = pageWidth / 2;
  let y = drawPdfHeader(pdf, { siteTitle: settings.siteTitle, pageWidth, startY: MARGIN + 3 });

  pdf.setFont('helvetica', 'normal').setFontSize(14).setTextColor(0, 0, 0);
  pdf.text(title, center, y, { align: 'center' });
  y += 7;
  if (subtitle) {
    pdf.setFontSize(10).setTextColor(80, 80, 80);
    pdf.text(subtitle, center, y, { align: 'center' });
    pdf.setTextColor(0, 0, 0);
    y += 7;
  }
  pdf.setDrawColor(...PRINT_GREEN_RGB);
  pdf.line(MARGIN, y, pageWidth - MARGIN, y);

  const page: PdfPage = {
    pdf,
    left: MARGIN,
    right: pageWidth - MARGIN,
    center,
    width: pageWidth - 2 * MARGIN,
    y: y + 8,
    keep(height) {
      if (page.y + height <= pageHeight - 35) return;
      pdf.addPage();
      page.y = MARGIN;
    },
    save(name) {
      drawPdfFooter(pdf, { marginLeft: MARGIN, marginRight: MARGIN, pageWidth, pageHeight });
      pdf.save(`${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase()}.pdf`);
    }
  };
  return page;
}
