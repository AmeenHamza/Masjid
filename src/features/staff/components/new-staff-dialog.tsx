'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/control';
import { Dialog } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/feedback';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { send } from '@/features/admin/send';
import { ATTENDANCE_FIELDS, STAFF_ROLES } from '@/features/staff/attendance';
import type { UnmarkedRule } from '@/features/site-options/options';
import { getTodayKey } from '@/lib/calculations';

/** The last entry of the list: opens a field for a role that does not exist yet. */
const NEW_ROLE = '+';
type Props = { apiPath: string; unmarked: UnmarkedRule; onSaved: () => Promise<unknown>; onClose: () => void };

/** Adds a person, starting today. Attendance is marked on the page itself. */
export function NewStaffDialog({ apiPath, unmarked, onSaved, onClose }: Props) {
  const t = useTranslations('staffAdmin');
  const common = useTranslations('common');
  const toasts = useTranslations('toast');
  const text = useRecordText();
  const [roles, setRoles] = useState<string[]>([...STAFF_ROLES]);
  const [role, setRole] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    fetch('/api/admin/staff-roles', { credentials: 'include' })
      .then((response) => response.json())
      .then((data) => { if (data?.roles?.length) setRoles(data.roles); })
      .catch(() => undefined);
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newRole = String(form.get('newRole') ?? '').trim();
    const marks = Object.fromEntries(Object.values(ATTENDANCE_FIELDS).map((field) => [field, unmarked === 'Present' ? 'Present' : null]));
    setBusy(true);
    setProblem('');

    if (role === NEW_ROLE) {
      const added = await send('/api/admin/staff-roles', 'POST', { name: newRole });
      if (!added.ok) {
        setProblem(added.message || toasts('unableToSaveRecord'));
        return setBusy(false);
      }
      // Should the next step fail, the role is not added a second time.
      setRoles((current) => [...current, newRole]);
      setRole(newRole);
    }

    const result = await send(apiPath, 'POST', { staffName: String(form.get('staffName')).trim(), role: role === NEW_ROLE ? newRole : role, dateKey: getTodayKey(), note: '', ...marks });
    if (result.ok) {
      toast.success(toasts('savedSuccessfully'));
      await onSaved();
      return onClose();
    }
    setProblem(result.message || toasts('unableToSaveRecord'));
    setBusy(false);
  }

  return (
    <Dialog keepOnOutsidePress title={t('newStaff')} description={t(unmarked === 'NotMarked' ? 'newStaffNoteUnmarked' : 'newStaffNote')} closeLabel={common('close')} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label={t('name')}><Input name="staffName" required autoFocus dir="auto" /></Field>
        <Field label={t('role')}>
          <Select name="role" required value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="">{t('chooseRole')}</option>
            {roles.map((name) => <option key={name} value={name}>{text.option(name)}</option>)}
            <option value={NEW_ROLE}>{t('addRole')}</option>
          </Select>
        </Field>
        {role === NEW_ROLE ? <Field label={t('newRole')} hint={t('newRoleHint')}><Input name="newRole" required autoFocus dir="auto" /></Field> : null}
        {problem ? <Notice tone="danger">{problem}</Notice> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" busy={busy}>{common('save')}</Button>
          <Button variant="outline" disabled={busy} onClick={onClose}>{common('cancel')}</Button>
        </div>
      </form>
    </Dialog>
  );
}
