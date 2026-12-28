import { useCallback, useEffect, useState } from 'react';

export type LoadStatus = 'loading' | 'ready' | 'failed';

/** Reads from the admin API. `failed` means it cannot be read, which is not the same as having nothing. */
export function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<LoadStatus>('loading');

  const reload = useCallback(async (): Promise<T | null> => {
    try {
      const response = await fetch(path, { credentials: 'include' });
      if (!response.ok) throw new Error();
      const result = (await response.json()) as T;
      setData(result);
      setStatus('ready');
      return result;
    } catch {
      setStatus('failed');
      return null;
    }
  }, [path]);

  useEffect(() => { void reload(); }, [reload]);

  return { data, status, reload };
}
