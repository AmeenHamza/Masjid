import 'server-only';
import { unstable_cache } from 'next/cache';
import { HomeContent } from '@/features/home-content/models/HomeContent';
import type { ContentPart, ContentValues } from '@/features/home-content/parts';
import { SAMPLE_CONTENT } from '@/features/home-content/sample-content';
import { loadOrNull } from '@/features/public-site/server/load-or-null';
import { publicCache } from '@/features/public-site/server/public-cache';
import { connectToDatabase } from '@/server/db/connect';
import { getRuntimeEnvironment } from '@/server/environment';

export type ShownContent = { values: ContentValues; isSample: boolean };
export type HomeContentParts = Partial<Record<ContentPart, ContentValues>>;

const readAll = unstable_cache(async (): Promise<HomeContentParts> => {
  await connectToDatabase();
  const parts = await HomeContent.find().select('values').lean<Array<{ _id: string; values?: ContentValues }>>();
  return Object.fromEntries(parts.map((part) => [part._id, part.values ?? {}]));
}, ['public-home-content'], publicCache('public-home-content'));

/** Null when it cannot be read. */
export const getHomeContent = () => loadOrNull('Texts of the Home page', readAll);

/** Which values make a part worth showing. A picture, a link or a note alone does not. */
const REAL_VALUES: Record<keyof typeof SAMPLE_CONTENT, RegExp> = {
  madrasa: /^text(En|Ur)$/,
  history: /^text(En|Ur)$/,
  services: /(En|Ur)$/,
  donate: /^(bankAccount|bankIban|easypaisaNumber|jazzcashNumber)$/
};

/**
 * What visitors see of one part. Null hides its section: in Production as long
 * as the real text is missing. Elsewhere marked sample text takes its place.
 */
export function chooseContent(parts: HomeContentParts | null, part: keyof typeof SAMPLE_CONTENT): ShownContent | null {
  if (!parts) return null;
  const values = parts[part] ?? {};
  if (Object.entries(values).some(([name, value]) => value && REAL_VALUES[part].test(name))) return { values, isSample: false };
  return getRuntimeEnvironment() === 'safe' ? { values: SAMPLE_CONTENT[part], isSample: true } : null;
}
