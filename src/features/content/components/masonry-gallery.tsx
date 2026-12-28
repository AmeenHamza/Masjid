import Image from 'next/image';
import { Card } from '@/components/ui/card';
import type { PublicGalleryItem } from '@/features/public-site/server/public-data';

export function MasonryGallery({ items, emptyLabel }: { items: PublicGalleryItem[]; emptyLabel: string }) {
  if (!items.length) return <p className="py-6 text-slate-600 dark:text-slate-400">{emptyLabel}</p>;
  return (
    <div className="columns-1 gap-4 space-y-4 sm:columns-2 xl:columns-3">
      {items.map((item) => (
        <Card key={item._id} className="group break-inside-avoid overflow-hidden p-0 transition duration-300 hover:-translate-y-1 hover:shadow-xl">
          {item.mediaType === 'video' ? (
            <div className="relative aspect-[4/3] w-full">
              <video
                src={item.url}
                controls
                muted
                loop
                playsInline
                className="absolute inset-0 w-full h-full object-cover rounded-lg"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent opacity-0 transition duration-300 group-hover:opacity-100" />
            </div>
          ) : (
            <div className="relative aspect-[4/3] w-full">
              <Image src={item.url} alt={item.title} fill sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent opacity-0 transition duration-300 group-hover:opacity-100" />
            </div>
          )}
          <div className="p-4">
            <h3 className="font-bold">{item.title}</h3>
            {item.caption ? <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{item.caption}</p> : null}
          </div>
        </Card>
      ))}
    </div>
  );
}
