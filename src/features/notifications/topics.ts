/** What a visitor can be told about. */
export const TOPICS = ['prayer-times', 'announcements', 'ramadan', 'projects'] as const;
export type Topic = (typeof TOPICS)[number];
