import 'server-only';

/** How long public data may be stored when nothing changes. Every save clears it earlier. */
const PUBLIC_CACHE_SECONDS = 300;

/** Next.js ignores a tag that the same request cleared before, so the second clearing after a save needs a name of its own. */
export const secondTag = (tag: string) => `${tag}:second`;

/** The options for stored public data that `revalidatePublicData` can clear. */
export const publicCache = (tag: string) => ({ revalidate: PUBLIC_CACHE_SECONDS, tags: [tag, secondTag(tag)] });
