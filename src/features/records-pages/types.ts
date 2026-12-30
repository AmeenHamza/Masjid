import type { ReportColumn, ReportTotal } from '@/features/reports/monthly-report-pdf';
import type { ShopBalanceSummaryData } from '@/features/shops/shop-report';
import type { Filters } from '@/features/records-pages/filters';

export type Tone = 'good' | 'warning' | 'bad';
export type Cell = string | { text: string; tone: Tone };
export type Column = { key: string; label: string; isAmount?: boolean };
export type FilterField = { name: string; label: string; value: string; options: Array<{ value: string; label: string }> };

/** The records behind the PDF. They are only sent when somebody asks for the PDF. */
export type RecordsReport = {
  title: string;
  periodLabel: string;
  columns: ReportColumn[];
  rows: Array<Record<string, unknown>>;
  totals: ReportTotal[];
  fileName: string;
};

/** Everything a public records page shows, already in the visitor's language. */
export type RecordsPage = {
  title: string;
  subtitle: string;
  tabs?: Array<{ label: string; href: string; isActive: boolean }>;
  filters: FilterField[];
  /** What is chosen now, also what is not in a visible filter. */
  chosen: Filters;
  figures: Array<{ label: string; value: string; /** What the value is made of. */ parts?: Array<{ label: string; value: string }> }>;
  columns: Column[];
  rows: Array<Record<string, Cell>>;
  total?: { label: string; values: Record<string, string> };
  shopBalances?: { summary: ShopBalanceSummaryData; allShops: boolean };
  report?: RecordsReport;
};
