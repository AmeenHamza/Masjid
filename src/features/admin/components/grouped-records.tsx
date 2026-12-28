'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { RecordManager } from '@/features/admin/components/record-manager';
import { getRecordGroups, type GroupPage } from '@/features/admin/record-groups';
import { getResourceConfig } from '@/features/admin/resource-config';
import { useSession } from '@/features/auth/components/session-context';
import { can } from '@/features/auth/permissions';
import { cn } from '@/lib/utils';

/** Several kinds of records that belong together, one at a time. */
export function GroupedRecords({ page }: { page: GroupPage }) {
  const session = useSession();
  const t = useTranslations('recordGroups');
  const groups = getRecordGroups(page).filter((group) => can(session, group.section, 'view'));
  const [chosen, setChosen] = useState(groups[0]?.key);
  const group = groups.find(({ key }) => key === chosen);
  const resource = group && getResourceConfig(group.section);
  if (!group || !resource) return null;

  return (
    <div className="space-y-4">
      <div role="group" aria-label={t(page)} className="grid grid-cols-2 gap-1 lg:grid-cols-4">
        {groups.map(({ key }) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === chosen}
            onClick={() => setChosen(key)}
            className={cn('min-h-11 rounded-control border border-line px-3 py-1.5 text-sm font-medium transition-colors duration-quick', key === chosen ? 'bg-brand text-on-brand' : 'bg-surface hover:bg-sunken')}
          >
            {t(`${key}.title`)}
          </button>
        ))}
      </div>
      <RecordManager key={group.key} resource={resource} title={t(`${group.key}.title`)} description={t(`${group.key}.description`)} reportTitle={group.reportTitle} fixedValues={group.fixedValues} />
    </div>
  );
}
