import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { toPayload, type AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';
import { send } from '@/features/admin/send';
import type { Locale } from '@/i18n/config';
import { showRecalculatedMonths, type RentChangeResponse } from '@/features/shops/components/recalculated-toast';

export type SaveProblem = { message: string; invalidFields: string[] };

/** Adds a record, or changes the one it is given. Returns what was wrong, or null when it is saved. */
export function useSave(apiPath: string, fields: FieldConfig[], onSaved: () => Promise<unknown>) {
  const t = useTranslations('toast');
  const locale = useLocale() as Locale;

  return async (values: AdminRecord, id?: unknown, fixedValues: AdminRecord = {}): Promise<SaveProblem | null> => {
    const result = await send<RentChangeResponse>(id ? `${apiPath}/${id}` : apiPath, id ? 'PATCH' : 'POST', { ...fixedValues, ...toPayload(fields, values) });
    if (!result.ok) {
      return { message: result.invalidFields.length ? t('checkFields') : result.message || t('unableToSaveRecord'), invalidFields: result.invalidFields };
    }
    await onSaved();
    toast.success(t(id ? 'updatedSuccessfully' : 'savedSuccessfully'));
    showRecalculatedMonths(result.data, t, locale);
    return null;
  };
}
