import { useCallback } from 'react';
import { useData } from '@/features/admin/hooks/use-data';
import type { AdminRecord } from '@/features/admin/record';

const NONE: AdminRecord[] = [];

/** The records of one section. `reload` gives back the new list. */
export function useRecords(apiPath: string) {
  const { data, status, reload: load } = useData<{ items: AdminRecord[] }>(apiPath);
  const reload = useCallback(async () => (await load())?.items ?? NONE, [load]);
  return { records: data?.items ?? NONE, status, reload };
}
