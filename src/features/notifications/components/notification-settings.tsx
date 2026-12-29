'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { buttonStyle } from '@/components/ui/button-style';
import { Sheet, SheetTitle } from '@/components/ui/sheet';
import { getPushSupport, readChoices, turnOff, turnOn, type PushSupport } from '@/features/notifications/browser-push';
import { NotificationChoices, type ChoiceTexts, type FullChoices } from '@/features/notifications/components/notification-choices';
import { DEFAULT_MINUTES } from '@/features/notifications/reminders';
import { PRAYERS } from '@/features/prayer-times/prayer-moment';
import type { Locale } from '@/i18n/config';

type Result = 'saved' | 'stopped' | 'denied' | 'failed' | 'chooseOne';
export type NotificationTexts = ChoiceTexts & Record<Result | 'open' | 'title' | 'intro' | 'save' | 'turnOff' | 'close' | 'install', string> & { installSteps: string[] };
type Props = { locale: Locale; publicKey: string; texts: NotificationTexts; className?: string };

/** Without an account: a visitor chooses what to be told about. The browser asks for permission only after "turn on". */
export function NotificationSettings({ locale, publicKey, texts, className = 'min-h-12' }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [support, setSupport] = useState<PushSupport>('no');
  // Everybody starts with the prayers and their changes; the other news is for those who want it.
  const [choices, setChoices] = useState<FullChoices>({ prayers: [...PRAYERS], minutes: DEFAULT_MINUTES, topics: ['prayer-times'], locale });
  const [isOn, setIsOn] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => setSupport(getPushSupport()), []);

  // Keeps its place while it is not known yet, so nothing on the page moves.
  if (support === 'no') return <div className={className} />;

  const open = () => {
    const saved = support === 'yes' ? readChoices() : null;
    if (saved) setChoices({ locale, ...saved });
    setIsOn(Boolean(saved));
    setResult(null);
    dialog.current?.showModal();
  };
  const run = async (work: () => Promise<Result>) => {
    setIsBusy(true);
    const answer = await work().catch(() => 'failed' as const);
    if (answer === 'saved' || answer === 'stopped') setIsOn(answer === 'saved');
    setResult(answer);
    setIsBusy(false);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!choices.prayers.length && !choices.topics.length) return setResult('chooseOne');
    void run(async () => ((await turnOn(choices, publicKey)) === 'on' ? 'saved' : 'denied'));
  };

  return (
    <div className={className}>
      <button type="button" onClick={open} className="min-h-12 bg-on-night px-5 font-medium text-deep hover:bg-on-night/90">{texts.open}</button>
      <Sheet dialog={dialog} labelledBy={titleId}>
        <form onSubmit={save} className="px-6 pb-6 pt-3">
          <SheetTitle id={titleId} closeLabel={texts.close} onClose={() => dialog.current?.close()}>{texts.title}</SheetTitle>
          {support === 'yes' ? (
            <>
              <p className="mt-2">{texts.intro}</p>
              <NotificationChoices choices={choices} onChange={setChoices} disabled={isBusy} texts={texts} />
            </>
          ) : (
            <>
              <p className="mt-2">{texts.install}</p>
              <ol className="mt-3 list-decimal space-y-2 ps-6">{texts.installSteps.map((step) => <li key={step}>{step}</li>)}</ol>
            </>
          )}
          <p role="status" className="mt-4 font-semibold empty:hidden">{result ? texts[result] : ''}</p>
          {support === 'yes' ? (
            <div className="sticky bottom-0 -mx-6 -mb-6 mt-3 flex flex-wrap gap-3 bg-surface px-6 pb-6 pt-3">
              <button type="submit" disabled={isBusy} className={`${buttonStyle('primary', 'lg')} flex-1`}>{texts.save}</button>
              {isOn ? <button type="button" disabled={isBusy} onClick={() => run(async () => { await turnOff(); return 'stopped'; })} className={`${buttonStyle('outline', 'lg')} flex-1`}>{texts.turnOff}</button> : null}
            </div>
          ) : null}
        </form>
      </Sheet>
    </div>
  );
}
