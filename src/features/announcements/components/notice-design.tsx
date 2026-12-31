import type { ReactNode } from 'react';
import type { Notice, NoticePart } from '@/features/announcements/notice';
import { TypedText } from '@/features/content/components/typed-text';

type Props = { notice: Notice; /** Of the heading. */ id?: string; /** Below the poster, inside the green frame. */ children?: ReactNode };

/**
 * An important notice as a poster. Parts without a text take no space. Its
 * sizes follow its own width, so the preview in the admin panel is the same
 * as a phone. The look is in src/app/notice.css.
 */
export function NoticeDesign({ notice, id, children }: Props) {
  const show = (name: NoticePart) => (notice[name] ? <TypedText hasBold className={`notice-${name}`}>{notice[name]}</TypedText> : null);

  return (
    <div className="notice">
      <div className="notice-poster">
        {notice.title ? <div className="notice-top"><TypedText as="h2" id={id} hasBold className="notice-title">{notice.title}</TypedText></div> : null}
        <div className="notice-paper">
          {show('subtitle')}
          {show('lead')}
          {notice.big || notice.after ? <div className="notice-alarm">{show('big')}{show('after')}</div> : null}
          {show('greeting')}
          {show('text')}
          {notice.quote || notice.source ? <div className="notice-verse">{show('quote')}{show('source')}</div> : null}
          {show('request')}
          {show('warning')}
        </div>
        {notice.signature ? <div className="notice-bottom">{show('signature')}</div> : null}
      </div>
      {children}
    </div>
  );
}
