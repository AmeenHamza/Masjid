'use client';

import { useTranslations } from 'next-intl';
import { SECTION_ACTIONS, SECTIONS, type Action, type Section } from '@/features/auth/permissions';

type Props = { value: readonly string[]; onChange: (permissions: string[]) => void };

/** One box per section and action. Ticking any action also ticks "view", which it needs. */
export function PermissionGrid({ value, onChange }: Props) {
  const t = useTranslations('users');
  const sections = useTranslations('sections');

  function toggle(section: Section, action: Action, on: boolean) {
    const inSection = (permission: string) => permission.startsWith(`${section}:`);
    if (action === 'view' && !on) return onChange(value.filter((permission) => !inSection(permission)));
    const next = new Set(value);
    if (on) next.add(`${section}:${action}`).add(`${section}:view`);
    else next.delete(`${section}:${action}`);
    onChange([...next]);
  }

  return (
    <ul className="divide-y divide-line rounded-control border border-line">
      {SECTIONS.map((section) => (
        <li key={section}>
          <fieldset className="px-4 py-3 lg:flex lg:items-center lg:gap-4">
            <legend className="float-start w-full text-sm font-semibold lg:w-56">{sections(section)}</legend>
            <div className="flex w-full flex-wrap gap-x-5">
              {SECTION_ACTIONS[section].map((action) => (
                <label key={action} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={value.includes(`${section}:${action}`)}
                    onChange={(event) => toggle(section, action, event.target.checked)}
                    aria-label={`${sections(section)}: ${t(`actions.${action}`)}`}
                    className="h-5 w-5 accent-brand"
                  />
                  {t(`actions.${action}`)}
                </label>
              ))}
            </div>
          </fieldset>
        </li>
      ))}
    </ul>
  );
}
