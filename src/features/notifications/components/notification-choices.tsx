import type { ReactNode } from 'react';
import { Field, Select } from '@/components/ui/control';
import type { Choices } from '@/features/notifications/browser-push';
import { REMINDER_MINUTES } from '@/features/notifications/reminders';
import { TOPICS, type Topic } from '@/features/notifications/topics';
import type { PrayerKey } from '@/features/prayer-times/prayer-activity';
import { PRAYERS } from '@/features/prayer-times/prayer-moment';
import type { Locale } from '@/i18n/config';

export type FullChoices = Choices & { locale: Locale };
export type ChoiceTexts = Record<'remindMe' | 'before' | 'language' | 'news' | 'timesNote', string> & { topics: Record<Topic, string>; prayers: Record<PrayerKey, string>; minutes: Record<number, string> };
type Props = { choices: FullChoices; onChange: (choices: FullChoices) => void; disabled: boolean; texts: ChoiceTexts };

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item]);

/** Which prayers, how long before, in which language, and what else to be told. */
export function NotificationChoices({ choices, onChange, disabled, texts }: Props) {
  return (
    <>
      <fieldset className="mt-4" disabled={disabled}>
        <legend className="font-semibold">{texts.remindMe}</legend>
        <div className="grid grid-cols-2 gap-x-6">
          {PRAYERS.map((prayer) => (
            <Choice key={prayer} name={prayer} checked={choices.prayers.includes(prayer)} onChange={() => onChange({ ...choices, prayers: toggle(choices.prayers, prayer) })}>{texts.prayers[prayer]}</Choice>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-6">
          <Field label={texts.before}>
            <Select name="minutes" value={choices.minutes} onChange={(event) => onChange({ ...choices, minutes: Number(event.target.value) })}>
              {REMINDER_MINUTES.map((minutes) => <option key={minutes} value={minutes}>{texts.minutes[minutes]}</option>)}
            </Select>
          </Field>
          <Field label={texts.language}>
            <Select name="language" value={choices.locale} onChange={(event) => onChange({ ...choices, locale: event.target.value as Locale })}>
              <option value="en" lang="en">English</option>
              <option value="ur" lang="ur">اردو</option>
            </Select>
          </Field>
        </div>
      </fieldset>
      <fieldset className="mt-6" disabled={disabled}>
        <legend className="font-semibold">{texts.news}</legend>
        {TOPICS.map((topic) => (
          <Choice key={topic} name={topic} checked={choices.topics.includes(topic)} onChange={() => onChange({ ...choices, topics: toggle(choices.topics, topic) })}>{texts.topics[topic]}</Choice>
        ))}
        <p className="mt-2 text-sm text-soft">{texts.timesNote}</p>
      </fieldset>
    </>
  );
}

const Choice = ({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) => (
  <label className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-line">
    <input type="checkbox" name={name} checked={checked} onChange={onChange} className="h-6 w-6 shrink-0 accent-brand" />
    {children}
  </label>
);
