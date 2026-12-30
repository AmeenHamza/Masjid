import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { MAX_UPLOAD_BYTES, toMegabytes } from '@/features/uploads/limits';
import { prepareFile } from '@/features/uploads/prepare-file';
import { sendFile } from '@/features/uploads/send-file';

export type UploadState = { step: 'idle' } | { step: 'preparing' } | { step: 'uploading'; percent: number } | { step: 'finishing' };

/** Prepares and sends one file at a time. `problem` is a message in the language of the page. */
export function useUpload(onUploaded: (address: string) => void) {
  const t = useTranslations('media');
  const [state, setState] = useState<UploadState>({ step: 'idle' });
  const [problem, setProblem] = useState('');

  async function upload(file: File, kind: 'image' | 'video') {
    setProblem('');
    setState({ step: 'preparing' });
    const words = (name: Parameters<typeof t>[0], size: number) => t(name, { size, limit: toMegabytes(MAX_UPLOAD_BYTES) });
    try {
      const prepared = await prepareFile(file, kind);
      if ('problem' in prepared) return setProblem(words(prepared.problem, prepared.size ?? 0));
      const answer = await sendFile(prepared.file, kind, (percent) => setState(percent < 100 ? { step: 'uploading', percent } : { step: 'finishing' }));
      if ('problem' in answer) return setProblem(words(answer.problem, toMegabytes(prepared.file.size)));
      onUploaded(answer.url);
    } catch {
      setProblem(t('failed'));
    } finally {
      setState({ step: 'idle' });
    }
  }

  return { state, problem, upload };
}
