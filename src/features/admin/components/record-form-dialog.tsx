'use client';

import { useTranslations } from 'next-intl';
import { Dialog } from '@/components/ui/dialog';
import { RecordForm, type FormBody } from '@/features/admin/components/record-form';
import type { SaveProblem } from '@/features/admin/hooks/use-save';
import type { AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';

type Props = {
  title: string;
  description?: string;
  fields: FieldConfig[];
  record: AdminRecord;
  onSave: (values: AdminRecord) => Promise<SaveProblem | null>;
  onClose: () => void;
  Body?: FormBody;
};

/** Adds or changes a record on top of the list, and closes when it is saved. */
export function RecordFormDialog({ title, description, fields, record, onSave, onClose, Body }: Props) {
  const common = useTranslations('common');

  async function save(values: AdminRecord) {
    const problem = await onSave(values);
    if (!problem) onClose();
    return problem;
  }

  return (
    <Dialog wide keepOnOutsidePress title={title} description={description} closeLabel={common('close')} onClose={onClose}>
      <RecordForm fields={fields} record={record} onSave={save} onCancel={onClose} Body={Body} />
    </Dialog>
  );
}
