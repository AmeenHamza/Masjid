import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { MAX_UPLOAD_BYTES, toMegabytes } from '@/features/uploads/limits';
import { prepareFile } from '@/features/uploads/prepare-file';
import { sendFile } from '@/features/uploads/send-file';

export type UploadState = { step: 'idle' } | { step: 'preparing' } | { step: 'uploading'; percent: number } | { step: 'finishing' };

/** Prepares and sends one file at a time. `problem` is a message in the language of the page. */
export function useUpload() {
  const t = useTranslations('media');
  const [state, setState] = useState<UploadState>({ step: 'idle' });
  const [problem, setProblem] = useState('');
  // `state` is only up to date after the next drawing of the page; a form that is checked before that needs this.
  const isRunning = useRef(false);

  /** The address of the uploaded file, or null when it failed. By then nothing is running any more. */
  async function upload(file: File, kind: 'image' | 'video'): Promise<string | null> {
    isRunning.current = true;
    setProblem('');
    setState({ step: 'preparing' });
    const words = (name: Parameters<typeof t>[0], size: number) => t(name, { size, limit: toMegabytes(MAX_UPLOAD_BYTES) });
    try {
      const prepared = await prepareFile(file, kind);
      if ('problem' in prepared) return fail(words(prepared.problem, prepared.size ?? 0));
      const answer = await sendFile(prepared.file, kind, (percent) => setState(percent < 100 ? { step: 'uploading', percent } : { step: 'finishing' }));
      if ('problem' in answer) return fail(words(answer.problem, toMegabytes(prepared.file.size)));
      return answer.url;
    } catch {
      return fail(t('failed'));
    } finally {
      isRunning.current = false;
      setState({ step: 'idle' });
    }
  }

  function fail(message: string) {
    setProblem(message);
    return null;
  }

  return { state, problem, upload, isRunning, forgetProblem: () => setProblem('') };
}
