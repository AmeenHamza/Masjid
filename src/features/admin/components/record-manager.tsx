'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/features/admin/components/data-table';
import { LoadState } from '@/features/admin/components/load-state';
import { PageHeading } from '@/features/admin/components/page-heading';
import { RecordActions } from '@/features/admin/components/record-actions';
import { RecordDetails } from '@/features/admin/components/record-details';
import { RecordFilters, getFilterPeriod, isInFilters, type Filters } from '@/features/admin/components/record-filters';
import { RecordFormDialog } from '@/features/admin/components/record-form-dialog';
import type { FormBody } from '@/features/admin/components/record-form';
import { getRecordLabel } from '@/features/admin/components/record-label';
import { ReportDownload } from '@/features/admin/components/report-download';
import { useColumns } from '@/features/admin/hooks/use-columns';
import { useDelete } from '@/features/admin/hooks/use-delete';
import { useIncomeTotals } from '@/features/admin/hooks/use-income-totals';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { useRecords } from '@/features/admin/hooks/use-records';
import { useSave } from '@/features/admin/hooks/use-save';
import { getNewRecordDefaults, listValues, type AdminRecord } from '@/features/admin/record';
import { getFieldsOf, type ResourceConfig } from '@/features/admin/resource-config';
import { AnnouncementFields } from '@/features/announcements/components/announcement-fields';
import { useCan } from '@/features/auth/components/session-context';
import { buildPeriodLabel } from '@/lib/calculations';

export type RecordManagerProps = {
  resource: ResourceConfig;
  title: string;
  description?: string;
  /** English, for the PDF. */
  reportTitle?: string;
  /** Set on every new record and not offered in the form, for example the type of a donation. */
  fixedValues?: AdminRecord;
  /** Between the heading and the list. */
  children?: ReactNode;
};

const FORM_BODIES: Record<string, FormBody> = { announcements: AnnouncementFields };

/** Lists the records of a section, and adds, changes, deletes and reports them as far as the user may. */
export function RecordManager({ resource, title, description, reportTitle = resource.title, fixedValues, children }: RecordManagerProps) {
  const t = useTranslations('admin');
  const text = useRecordText();
  const allowed = useCan(resource.key);
  const { records, status, reload } = useRecords(resource.apiPath);
  const formFields = useMemo(() => resource.fields.filter((field) => !(fixedValues && field.name in fixedValues)), [resource, fixedValues]);
  const columns = useColumns(resource.fields);
  const save = useSave(resource.apiPath, formFields, reload);
  const { ask, dialog } = useDelete(resource.apiPath, reload);
  const [filters, setFilters] = useState<Filters>(fixedValues?.type ? { type: String(fixedValues.type) } : {});
  const [editing, setEditing] = useState<AdminRecord | null>(null);
  const [viewing, setViewing] = useState<AdminRecord | null>(null);

  const has = (name: string) => resource.fields.some((field) => field.name === name);
  const listed = useMemo(() => records.filter((record) => isInFilters(record, filters)), [records, filters]);
  const { month, year } = getFilterPeriod(filters);
  const loadIncomeTotals = useIncomeTotals(listed, { month, year });
  // A tab starts with its own type; the others can still be found from every tab.
  const listNames = [...(fixedValues?.type ? ['type'] : []), ...(has('class') ? ['class'] : [])];
  const lists = listNames.map((name) => ({
    name,
    label: text.label({ name, label: name === 'type' ? 'Type' : 'Class' }),
    all: t(name === 'type' ? 'allTypes' : 'allClasses'),
    options: [...new Set([...(name === 'type' ? [String(fixedValues?.type)] : []), ...listValues(records, name)])]
  }));
  const periodLabel = has('class') ? (filters.class ? `Class: ${filters.class}` : 'All Classes') : buildPeriodLabel(month, year);

  return (
    <div className="space-y-4">
      <PageHeading title={title} description={description}>
        {allowed('add') ? <Button onClick={() => setEditing({ ...getNewRecordDefaults(resource.key), ...fixedValues })}><Plus aria-hidden="true" className="h-4 w-4" />{t('newRecord')}</Button> : null}
      </PageHeading>
      {children}
      {status !== 'ready' ? <LoadState status={status} /> : (
        <>
          {has('year') || lists.length ? (
            <RecordFilters records={records} value={filters} onChange={setFilters} lists={lists} withPeriod={has('year')}>
              {allowed('reports') ? <ReportDownload title={`${reportTitle} Report`} periodLabel={periodLabel} fields={formFields} records={listed} loadTotals={resource.key === 'income-records' ? loadIncomeTotals : undefined} /> : null}
              <span className="self-center text-sm text-soft">{t('countShown', { shown: listed.length, count: records.length })}</span>
            </RecordFilters>
          ) : null}
          <DataTable
            caption={title}
            columns={columns}
            records={listed}
            canExport={allowed('reports')}
            actions={(record) => (
              <RecordActions
                onView={() => setViewing(record)}
                onEdit={allowed('edit') ? () => setEditing(record) : undefined}
                onDelete={allowed('delete') ? () => ask({ id: String(record._id), label: getRecordLabel(record), count: 1 }) : undefined}
              />
            )}
          />
        </>
      )}
      {editing ? (
        <RecordFormDialog
          title={t(editing._id ? 'editRecord' : 'createRecord')}
          fields={formFields}
          record={editing}
          onSave={(values) => save(values, editing._id, editing._id ? undefined : fixedValues)}
          onClose={() => setEditing(null)}
          Body={FORM_BODIES[resource.key]}
        />
      ) : null}
      {viewing ? <RecordDetails title={title} reportTitle={`${reportTitle} Details`} record={viewing} fields={getFieldsOf(resource.fields, viewing)} canReport={allowed('reports')} onClose={() => setViewing(null)} /> : null}
      {dialog}
    </div>
  );
}
