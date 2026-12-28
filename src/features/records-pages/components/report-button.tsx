'use client';

import { useState } from 'react';
import type { MonthlyReportOptions } from '@/features/reports/monthly-report-pdf';

type Props = { href: string; disabled: boolean; texts: { download: string; preparing: string; failed: string } };

/** The PDF code and the records behind it are only loaded when somebody asks for the report. */
export function ReportButton({ href, disabled, texts }: Props) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');

  async function download() {
    setState('busy');
    try {
      const [response, { buildMonthlyReportPdf }] = await Promise.all([fetch(href), import('@/features/reports/monthly-report-pdf')]);
      if (!response.ok) throw new Error(`Report: ${response.status}`);
      const { fileName, ...options } = (await response.json()) as MonthlyReportOptions & { fileName: string };
      buildMonthlyReportPdf(options).save(fileName);
      setState('idle');
    } catch {
      setState('failed');
    }
  }

  return (
    <div className="max-sm:w-full">
      <button type="button" onClick={download} disabled={disabled || state === 'busy'} className="min-h-11 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 max-sm:w-full">
        {state === 'busy' ? texts.preparing : texts.download}
      </button>
      <p role="alert" className="text-sm font-semibold text-rose-700 empty:hidden dark:text-rose-300">{state === 'failed' ? texts.failed : ''}</p>
    </div>
  );
}
