import type { Topic } from '@/features/notifications/topics';
import type { Locale } from '@/i18n/config';

const KEY = 'notification-topics';

/** `install` is an iPhone in the browser: Apple allows notifications only for sites on the Home Screen. */
export type PushSupport = 'yes' | 'no' | 'install';

export function getPushSupport(): PushSupport {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'yes';
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'install' : 'no';
}

export function readChosenTopics(): Topic[] {
  try {
    const topics: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(topics) && Notification.permission === 'granted' ? topics : [];
  } catch {
    return [];
  }
}

const remember = (topics: Topic[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(topics));
  } catch {
    // The server still knows the choice.
  }
};

function decodeKey(key: string) {
  const text = atob(key.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (key.length % 4)) % 4));
  return Uint8Array.from(text, (letter) => letter.charCodeAt(0));
}

const isSameKey = (stored: ArrayBuffer | null, wanted: Uint8Array) => !stored || String(new Uint8Array(stored)) === String(wanted);

const send = async (method: 'POST' | 'DELETE', body: unknown) => {
  const response = await fetch('/api/public/push', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`Notifications: ${response.status}`);
};

/** Call this only after a tap: it makes the browser ask for permission. */
export async function turnOn(topics: Topic[], locale: Locale, publicKey: string): Promise<'on' | 'denied'> {
  if ((await Notification.requestPermission()) !== 'granted') return 'denied';
  const { pushManager } = await navigator.serviceWorker.ready;
  const key = decodeKey(publicKey);
  let subscription = await pushManager.getSubscription();
  // After new keys were made, the old subscription can no longer be used.
  if (subscription && !isSameKey(subscription.options.applicationServerKey, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { endpoint, keys } = subscription.toJSON();
  await send('POST', { endpoint, keys, topics, locale });
  remember(topics);
  return 'on';
}

export async function turnOff() {
  const { pushManager } = await navigator.serviceWorker.ready;
  const subscription = await pushManager.getSubscription();
  if (subscription) {
    await send('DELETE', { endpoint: subscription.endpoint });
    await subscription.unsubscribe();
  }
  remember([]);
}
