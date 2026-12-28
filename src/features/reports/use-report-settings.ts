import { useCallback, useRef } from 'react';
import type { PaperSettings } from '@/features/reports/print-footer';

export type ReportSettings = PaperSettings & { siteTitle: string };

/** The name and paper size every report uses, asked for once and only when a report is made. */
export function useReportSettings() {
  const settings = useRef<Promise<ReportSettings> | null>(null);

  return useCallback(() => {
    settings.current ??= fetch('/api/public/settings')
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => ({ siteTitle: data?.masjidName || 'Masjid', paperSize: data?.paperSize, paperWidth: data?.paperWidth, paperHeight: data?.paperHeight }))
      .catch(() => {
        settings.current = null;
        return { siteTitle: 'Masjid' };
      });
    return settings.current;
  }, []);
}
