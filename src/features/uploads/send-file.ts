import type { UploadProblem } from '@/features/uploads/prepare-file';

const PROBLEMS: Record<number, UploadProblem> = { 0: 'offline', 401: 'signedOut', 403: 'notAllowed', 413: 'pictureTooLarge' };

/** The host and the server may answer with a page or a code; people only ever see one of our own messages. */
export function readUploadAnswer(status: number, body: string, kind: 'image' | 'video'): { url: string } | { problem: UploadProblem } {
  if (status >= 200 && status < 300) {
    try {
      const { url } = JSON.parse(body);
      if (typeof url === 'string' && url) return { url };
    } catch { /* Not our answer. */ }
    return { problem: 'failed' };
  }
  if (status === 413 && kind === 'video') return { problem: 'videoTooLarge' };
  return { problem: PROBLEMS[status] ?? 'failed' };
}

/** Not fetch(), which cannot say how much was sent. */
export function sendFile(file: Blob, kind: 'image' | 'video', onProgress: (percent: number) => void) {
  return new Promise<ReturnType<typeof readUploadAnswer>>((resolve) => {
    const body = new FormData();
    body.append('file', file, file instanceof File ? file.name : 'picture');
    body.append('mediaType', kind);
    const request = new XMLHttpRequest();
    request.upload.onprogress = ({ loaded, total }) => onProgress(Math.round((loaded / total) * 100));
    request.onloadend = () => resolve(readUploadAnswer(request.status, request.responseText, kind));
    request.open('POST', '/api/upload');
    request.send(body);
  });
}
