import 'server-only';
import { after } from 'next/server';

/** Runs `work` once the answer has been sent, so nobody waits for it. A failure is only logged. */
export function runLater(name: string, work: () => Promise<unknown>) {
  after(async () => {
    try {
      await work();
    } catch (error) {
      console.error(`[later] ${name} failed:`, error);
    }
  });
}
