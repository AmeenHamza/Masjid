'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { buttonStyle } from '@/components/ui/button-style';
import { Sheet, SheetTitle } from '@/components/ui/sheet';
import { getPushSupport, readChosenTopics, turnOff, turnOn, type PushSupport } from '@/features/notifications/browser-push';
import { TOPICS, type Topic } from '@/features/notifications/topics';
import type { Locale } from '@/i18n/config';

export type NotificationTexts = Record<'open' | 'title' | 'intro' | 'save' | 'turnOff' | 'close' | 'saved' | 'stopped' | 'denied' | 'failed' | 'chooseOne' | 'install', string> & { topics: Record<Topic, string> };
type Result = 'saved' | 'stopped' | 'denied' | 'failed' | 'chooseOne';

/** Lets a visitor choose what to be told about. The browser asks for permission only after "save". */
export function NotificationSettings({ locale, publicKey, texts }: { locale: Locale; publicKey: string; texts: NotificationTexts }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [support, setSupport] = useState<PushSupport>('no');
  const [chosen, setChosen] = useState<Topic[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => setSupport(getPushSupport()), []);

  if (support === 'no') return null;

  const stored = support === 'yes' ? readChosenTopics() : [];
  const open = () => {
    setChosen(stored.length ? stored : [...TOPICS]);
    setResult(null);
    dialog.current?.showModal();
  };
  const run = async (work: () => Promise<Result>) => {
    setIsBusy(true);
    setResult(await work().catch(() => 'failed' as const));
    setIsBusy(false);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!chosen.length) return setResult('chooseOne');
    void run(async () => ((await turnOn(chosen, locale, publicKey)) === 'on' ? 'saved' : 'denied'));
  };

  return (
    <div>
      <button type="button" onClick={open} className="min-h-12 bg-on-night px-5 font-medium text-deep hover:bg-on-night/90">{texts.open}</button>
      <Sheet dialog={dialog} labelledBy="notifications-title">
        <form onSubmit={save} className="px-6 pb-6 pt-3">
          <SheetTitle id="notifications-title" closeLabel={texts.close} onClose={() => dialog.current?.close()}>{texts.title}</SheetTitle>
          <p className="mt-2">{support === 'install' ? texts.install : texts.intro}</p>
          {support === 'yes' ? (
            <fieldset className="mt-3" disabled={isBusy}>
              <legend className="sr-only">{texts.title}</legend>
              {TOPICS.map((topic) => (
                <label key={topic} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-line">
                  <input
                    type="checkbox"
                    checked={chosen.includes(topic)}
                    onChange={(event) => setChosen(event.target.checked ? [...chosen, topic] : chosen.filter((item) => item !== topic))}
                    className="h-6 w-6 accent-brand"
                  />
                  {texts.topics[topic]}
                </label>
              ))}
            </fieldset>
          ) : null}
          <p role="status" className="mt-4 font-semibold empty:hidden">{result ? texts[result] : ''}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            {support === 'yes' ? <button type="submit" disabled={isBusy} className={`${buttonStyle('primary', 'lg')} flex-1`}>{texts.save}</button> : null}
            {stored.length ? <button type="button" disabled={isBusy} onClick={() => run(async () => { await turnOff(); setChosen([]); return 'stopped'; })} className={`${buttonStyle('outline', 'lg')} flex-1`}>{texts.turnOff}</button> : null}
          </div>
        </form>
      </Sheet>
    </div>
  );
}
