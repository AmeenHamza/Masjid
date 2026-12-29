import 'server-only';
import { PreviewKeys } from '@/features/notifications/models/PreviewKeys';
import { connectToDatabase } from '@/server/db/connect';

type Env = Record<string, string | undefined>;
export type PushSettings = { publicKey: string; privateKey: string; subject: string };

/** Browser companies want an address of the sender. Used for generated Preview keys only. */
const PREVIEW_SUBJECT = 'https://www.jamiamasjidnoorani.com';
let previewSettings: PushSettings | null = null;

function readEnvironment({ VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject }: Env): PushSettings | null {
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

/**
 * Null while notifications are not set up, which turns them off everywhere.
 * The keys come from the settings of the host. Only a Vercel Preview may use a
 * pair that its build once made and keeps in the test database.
 */
export async function getPushSettings(env: Env = process.env): Promise<PushSettings | null> {
  const settings = readEnvironment(env);
  if (settings || env.VERCEL_ENV !== 'preview') return settings;
  if (previewSettings) return previewSettings;
  try {
    // For a Preview this can only be the test database: the guard refuses any other.
    await connectToDatabase();
    const saved = await PreviewKeys.findById('vapid').lean<{ publicKey: string; privateKey: string } | null>();
    if (saved) previewSettings = { publicKey: saved.publicKey, privateKey: saved.privateKey, subject: PREVIEW_SUBJECT };
    return previewSettings;
  } catch (error) {
    console.error('[notifications] the keys could not be read:', error instanceof Error ? error.message : error);
    return null;
  }
}
