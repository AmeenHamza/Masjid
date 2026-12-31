import { buildPrintFooterHtml, PRINT_FONT_STACK, PRINT_FOOTER_STYLES, PRINT_GREEN_HEX, PRINT_HEADER_ADDRESS_LINE, PRINT_HEADER_WEBSITE_EMAIL_LINE, resolvePageSizeCss } from '@/features/reports/print-footer';
import type { ReportSettings } from '@/features/reports/use-report-settings';

/** Names and notes are typed by people; in a printed page they must stay text. */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

/** Rows of a name and a value. */
export function printRows(rows: Array<[label: string, value: unknown]>): string {
  return rows.map(([label, value]) => `<div class="row"><span class="label">${escapeHtml(label)}</span><span class="value">${escapeHtml(value)}</span></div>`).join('');
}

const STYLES = `
  body { font-family: ${PRINT_FONT_STACK}; margin: 0 auto; padding: 20px; max-width: 760px; background: white; color: #222; }
  .center { text-align: center; }
  .site-name { font-size: 20px; font-weight: 700; color: ${PRINT_GREEN_HEX}; }
  .small { font-size: 12px; color: #444; margin-top: 4px; }
  h1 { font-size: 16px; margin: 12px 0 4px; }
  h2 { font-size: 14px; color: ${PRINT_GREEN_HEX}; margin: 20px 0 6px; }
  .picture { display: block; max-width: 100%; max-height: 90mm; margin: 12px auto; }
  .row { display: flex; justify-content: space-between; gap: 24px; padding: 6px 0; border-bottom: 1px dashed #ddd; }
  .label { font-weight: 600; color: #333; }
  .value { white-space: pre-wrap; overflow-wrap: anywhere; }
  .total { margin-top: 16px; padding: 10px 12px; background: #ecfdf5; border: 0; }
  .total span { color: ${PRINT_GREEN_HEX}; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: center; font-size: 12px; }
  th { background: #f1f5f9; }
  .present { color: #047857; font-weight: 600; }
  .absent { color: #be123c; font-weight: 600; }
  ${PRINT_FOOTER_STYLES}
`;

type PrintPage = { settings: ReportSettings; title: string; /** Below the title, for example the month. */ lines?: string[]; /** HTML; every value in it must have been escaped. */ body: string };

/** Opens the page in a window of its own, with the header and signatures of every report, and prints it. */
export function printPage({ settings, title, lines = [], body }: PrintPage) {
  const page = window.open('', '', 'width=800,height=700');
  if (!page) return;

  page.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>@page { size: ${resolvePageSizeCss(settings, 'portrait')}; }${STYLES}</style></head><body>
    <div class="center">
      <div class="site-name">${escapeHtml(settings.siteTitle)}</div>
      <div class="small">${PRINT_HEADER_ADDRESS_LINE}</div>
      <div class="small">${PRINT_HEADER_WEBSITE_EMAIL_LINE}</div>
      <h1>${escapeHtml(title)}</h1>
      ${lines.filter(Boolean).map((line) => `<div class="small">${escapeHtml(line)}</div>`).join('')}
    </div>
    ${body}
    ${buildPrintFooterHtml()}
  </body></html>`);
  page.document.close();
  setTimeout(() => page.print(), 250);
}
