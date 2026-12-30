import type { AdminRecord } from '@/features/admin/record';
import type { Section } from '@/features/auth/permissions';

export type GroupPage = 'donations' | 'ramadan';

/** The names shown are in the messages under `recordGroups.<key>`; `reportTitle` is for the PDF. */
type RecordGroup = { key: string; section: Section; reportTitle: string; fixedValues?: AdminRecord };

const donation = (type: string): RecordGroup => ({ key: type.toLowerCase(), section: 'donations', reportTitle: `${type} Donation`, fixedValues: { type } });

const GROUPS: Record<GroupPage, RecordGroup[]> = {
  donations: ['Friday', 'Box', 'Masjid', 'Madrasa'].map(donation),
  ramadan: [
    { key: 'ramadan-donation', section: 'ramadan-donations', reportTitle: 'Ramadan Donation' },
    { key: 'ramadan-expense', section: 'ramadan-expenses', reportTitle: 'Ramadan Expense' },
    { key: 'fitrah', section: 'fitrah-records', reportTitle: 'Fitrah', fixedValues: { type: 'Fitrah' } },
    { key: 'zakat', section: 'fitrah-records', reportTitle: 'Zakat', fixedValues: { type: 'Zakat' } }
  ]
};

export const getRecordGroups = (page: GroupPage) => GROUPS[page];
