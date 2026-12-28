'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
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
      <button type="button" onClick={open} className="min-h-11 rounded-full border border-slate-300 px-5 text-sm font-bold dark:border-white/15">{texts.open}</button>
      <dialog
        ref={dialog}
        aria-labelledby="notifications-title"
        onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
        className="w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-0 text-slate-900 backdrop:bg-black/60"
      >
        <form onSubmit={save} className="p-6">
          <h2 id="notifications-title" className="text-2xl font-black">{texts.title}</h2>
          <p className="mt-2 leading-7">{support === 'install' ? texts.install : texts.intro}</p>
          {support === 'yes' ? (
            <fieldset className="mt-3" disabled={isBusy}>
              <legend className="sr-only">{texts.title}</legend>
              {TOPICS.map((topic) => (
                <label key={topic} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-slate-200 font-semibold">
                  <input
                    type="checkbox"
                    checked={chosen.includes(topic)}
                    onChange={(event) => setChosen(event.target.checked ? [...chosen, topic] : chosen.filter((item) => item !== topic))}
                    className="h-6 w-6 accent-emerald-700"
                  />
                  {texts.topics[topic]}
                </label>
              ))}
            </fieldset>
          ) : null}
          <p role="status" className="mt-4 font-semibold empty:hidden">{result ? texts[result] : ''}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            {support === 'yes' ? <button type="submit" disabled={isBusy} className="min-h-12 flex-1 rounded-xl bg-emerald-700 px-5 font-bold text-white disabled:opacity-60">{texts.save}</button> : null}
            {stored.length ? <button type="button" disabled={isBusy} onClick={() => run(async () => { await turnOff(); setChosen([]); return 'stopped'; })} className="min-h-12 flex-1 rounded-xl border border-slate-300 px-5 font-bold disabled:opacity-60">{texts.turnOff}</button> : null}
            <button type="button" onClick={() => dialog.current?.close()} className="min-h-12 flex-1 rounded-xl border border-slate-300 px-5 font-bold">{texts.close}</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
