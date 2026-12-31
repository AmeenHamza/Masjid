'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Facts } from '@/components/ui/card';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import type { AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';
import { TypedText } from '@/features/content/components/typed-text';
import { isUrdu } from '@/features/content/written-words';
import { MediaLarge } from '@/features/media/media-large';
import { getMedia, getMediaTitle, isMediaName } from '@/features/media/record-media';

/** Every value of a record to read: pictures as pictures, the rest as names with values. */
export function RecordFacts({ record, fields }: { record: AdminRecord; fields: FieldConfig[] }) {
  const text = useRecordText();
  const t = useTranslations('media');
  const { pictures, facts } = useMemo(() => {
    const all = text.details(record, fields).map((fact) => ({ ...fact, isMedia: isMediaName(fact.name), media: isMediaName(fact.name) ? getMedia(record, fact.name) : null }));
    // The still picture of a video is already on its player.
    const shown = all.filter(({ name }) => !(name === 'thumbnailUrl' && record.mediaType === 'video'));
    return {
      pictures: shown.flatMap(({ media, name, label }) => (media ? [{ media, name, label }] : [])),
      facts: shown.filter(({ media }) => !media).map(({ name, label, value, isMedia }) => ({ name, label, value: isMedia ? t('none') : isUrdu(value) ? <TypedText as="span" className="block">{value}</TypedText> : value }))
    };
  }, [text, record, fields, t]);

  return (
    <>
      {pictures.map(({ media, name, label }) => <MediaLarge key={name} media={media} title={getMediaTitle(record) || label} className="mb-4" />)}
      <Facts items={facts} />
    </>
  );
}
