'use client';

import { useEffect, useState } from 'react';

type InstallEvent = Event & { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }> };
type InstallWindow = Window & { installEvent?: InstallEvent };

type Props = { texts: { install: string; iphone: string } };

/** Shown only where installing is possible. The browser's own question opens after a tap. */
export function InstallButton({ texts }: Props) {
  const [way, setWay] = useState<'none' | 'button' | 'iphone'>('none');
  const [showsSteps, setShowsSteps] = useState(false);

  useEffect(() => {
    const isInstalled = window.matchMedia('(display-mode: standalone)').matches || 'standalone' in navigator && navigator.standalone === true;
    const update = () => {
      if (isInstalled) return;
      if ((window as InstallWindow).installEvent) setWay('button');
      else if (/iphone|ipad|ipod/i.test(navigator.userAgent)) setWay('iphone');
    };
    update();
    const onInstalled = () => setWay('none');
    window.addEventListener('installable', update);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('installable', update);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (way === 'none') return null;

  async function install() {
    if (way === 'iphone') return setShowsSteps((shown) => !shown);
    const holder = window as InstallWindow;
    await holder.installEvent?.prompt();
    // A browser lets each question be asked once.
    holder.installEvent = undefined;
    setWay('none');
  }

  return (
    <div>
      <button type="button" onClick={install} aria-expanded={way === 'iphone' ? showsSteps : undefined} className="min-h-11 rounded-full border border-slate-300 px-5 text-sm font-bold dark:border-white/15">{texts.install}</button>
      {showsSteps ? <p role="status" className="mt-2 max-w-sm text-sm leading-6">{texts.iphone}</p> : null}
    </div>
  );
}
