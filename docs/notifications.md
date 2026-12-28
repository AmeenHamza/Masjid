# Notifications and announcements

## Set up notifications

They stay off, and no button is shown, until these three settings exist. Make the keys yourself, on your own computer:

```bash
npx web-push generate-vapid-keys
```

| Name | Value |
| --- | --- |
| `VAPID_PUBLIC_KEY` | The public key that was printed |
| `VAPID_PRIVATE_KEY` | The private key. Never share it |
| `VAPID_SUBJECT` | `mailto:` followed by an email address of the masjid, for the browser companies |

Add them in Vercel under Settings, Environment Variables, and deploy again. Use different keys for Preview and Production. Do not change them later: every visitor would have to turn notifications on again.

## How it works

- Visitors choose subjects at the bottom of every page. The browser asks for permission only after they press "Turn on". They can turn everything off in the same place.
- On an iPhone, Apple allows this only after the site was added to the Home Screen.
- Sent by themselves: changed prayer times (not Maghrib, which changes nearly every day), an announcement the first time it is saved while visitors can see it, and a new project.
- Written by hand: Admin, Notifications. Text in English and Urdu, preview, send.
- An announcement with a later first day appears on that day by itself, but its notification is not sent then, because nothing runs on the server at that time. Send it by hand on that day.
- A browser that no longer exists, or fails five times in a row, is taken off the list.
- Stored per visitor: the address of the browser, the subjects and the language. No name and no phone number.

## Announcements

Admin, Announcements. A banner stands above every page until the visitor closes it. A popup opens once per visitor. Both have a first and a last day, a switch, an optional amount and an optional button. The button opens an address that starts with `https://`, or a page of this site such as `/donations`.
