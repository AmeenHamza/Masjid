import type { Notice, NoticeField } from '@/features/announcements/notice';

export const ANNOUNCEMENT_STYLES = ['Banner', 'Popup', 'Important'] as const;
export type AnnouncementStyle = (typeof ANNOUNCEMENT_STYLES)[number];

/** The parts of an important notice are missing in all others. */
export type StoredAnnouncement = Partial<Record<NoticeField, string>> & {
  _id: unknown;
  style: AnnouncementStyle;
  /** Empty only in an important notice. */
  titleEn: string;
  titleUr: string;
  textEn?: string;
  textUr?: string;
  amount?: number;
  buttonEn?: string;
  buttonUr?: string;
  buttonLink?: string;
  startDate: Date | string;
  endDate: Date | string;
  active?: boolean;
};

const dayOf = (value: Date | string) => new Date(value).toISOString().slice(0, 10);

/** Shown from the start of the first day to the end of the last one. `today` is the day in Karachi. */
export function isRunning(item: Pick<StoredAnnouncement, 'active' | 'startDate' | 'endDate'>, today: string) {
  return item.active !== false && dayOf(item.startDate) <= today && today <= dayOf(item.endDate);
}

/** What the visitor's browser gets, in one language. */
export type ShownAnnouncement = { id: string; style: AnnouncementStyle; title: string; text: string; amount: string; /** Only of an important notice: all its parts. `title` and `text` are then a short version. */ notice?: Notice; button?: { label: string; href: string }; from: string; until: string };

export const getDays = (item: Pick<StoredAnnouncement, 'startDate' | 'endDate'>) => ({ from: dayOf(item.startDate), until: dayOf(item.endDate) });

/** `data` is what was sent; a change of one day only is checked against nothing. */
export function hasValidDays(data: object) {
  const { startDate, endDate } = data as { startDate?: Date; endDate?: Date };
  return !startDate || !endDate || startDate <= endDate;
}
