import { Picture } from '@/features/public-site/components/picture';
import type { PublicGalleryItem } from '@/features/public-site/server/public-data';

/** Titles that say nothing, such as "." or "-", are typed only because the form asks for one. */
const readTitle = (title?: string) => (title && /[\p{L}\p{N}]/u.test(title) ? title : '');

export function MasonryGallery({ items, emptyLabel }: { items: PublicGalleryItem[]; emptyLabel: string }) {
  if (!items.length) return <p className="py-6 text-slate-600 dark:text-slate-400">{emptyLabel}</p>;
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => {
        const title = readTitle(item.title);
        const caption = readTitle(item.caption);
        return (
          <li key={item._id}>
            <figure>
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-200 dark:bg-white/10">
                {item.mediaType === 'video'
                  ? <video src={item.url} poster={item.thumbnailUrl || undefined} controls playsInline preload="metadata" aria-label={title || undefined} className="h-full w-full object-cover" />
                  : <Picture src={item.url} alt={title || caption} sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw" />}
              </div>
              {title || caption ? (
                <figcaption className="py-3">
                  {title ? <span className="block font-bold">{title}</span> : null}
                  {caption ? <span className="block text-sm text-slate-600 dark:text-slate-400">{caption}</span> : null}
                </figcaption>
              ) : null}
            </figure>
          </li>
        );
      })}
    </ul>
  );
}
