# Notifications and announcements

## Set up notifications

They stay off, and no button is shown, until these three settings exist. Only a Vercel Preview can do without them: its build makes a pair of test keys once and keeps it in the test database. Make the keys yourself, on your own computer:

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

- Visitors press "Prayer reminders" under the next prayer on the Home page, or at the bottom of every page. They choose the prayers, how many minutes before, the language and other subjects. The browser asks for permission only after they press "Turn on". They can turn everything off in the same place.
- On an iPhone, Apple allows this only after the site was added to the Home Screen. The button explains the steps there.
- Sent by themselves: prayer times that somebody changes (not the step Maghrib takes by itself every day), an announcement the first time it is saved while visitors can see it, and a new project.
- Written by hand: Admin, Notifications. Text in English and Urdu, preview, send.
- An announcement with a later first day appears on that day by itself, but its notification is not sent then, because nothing runs on the server at that time. Send it by hand on that day.
- A browser that no longer exists, or fails five times in a row, is taken off the list.
- Stored per visitor: the address of the browser, the prayers, minutes, subjects and language. No name and no phone number.

## Prayer reminders

A reminder is sent when the job below runs, at or shortly after the chosen moment. It is written down before it is sent, so nobody gets it twice, and nothing is sent once the prayer has started. The browser company also drops it at that time if the phone was off.

### The job

The site cannot wake itself up. Something must call this address **every minute**, with the secret in a header:

```bash
curl -H "Authorization: Bearer THE_SECRET" https://www.jamiamasjidnoorani.com/api/jobs/reminders
```

Set `CRON_SECRET` in Vercel (Production) to at least 16 random characters:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Which scheduler, as found in December 2026:

| Option | Cost | Remarks |
| --- | --- | --- |
| cron-job.org | free | Recommended on a free Vercel plan. Every minute, own headers. Enter the address, the header name `Authorization` and the value `Bearer THE_SECRET`, and switch on its email for failures |
| Vercel Cron Jobs | included in the paid Pro plan | Best if the account is already on Pro: no other company. Add `"crons": [{ "path": "/api/jobs/reminders", "schedule": "* * * * *" }]` to `vercel.json`; Vercel sends `CRON_SECRET` by itself. **Do not add this on the free plan**: it allows one run a day, and the deployment fails |
| Cloudflare Workers cron | free | Reliable, but somebody has to write and look after a small program |
| GitHub Actions | free | Not suitable: often late, every 5 minutes at best |

Admin, Notifications shows when the job last ran and warns after 10 minutes without a run. "Check now" does the same check once, also on a Preview without a scheduler.

## Announcements

Admin, Announcements. There are three styles. A banner stands above every page until the visitor closes it. A popup opens once per visitor. Both have a first and a last day, a switch, an optional amount and an optional button. The button opens an address that starts with `https://`, or a page of this site such as `/donations`.

An important notice (`style: 'Important'`) is a poster: heading, subheading, a line, a big red box with two lines, greeting, text, quotation with its source, request, warning and signature. Only the Urdu heading is needed; empty parts take no space. `src/features/announcements/notice.ts` lists the parts, and the form, the checks, the model and the design all read that list.

- Without English the English pages show the Urdu notice. The two languages are never mixed. An English heading alone does not count while the Urdu says more.
- Words between two stars are bold: `*word*`.
- The Home page and messages to phones get a short version: the subheading and the sentence of the big box.
- The look is in `src/app/notice.css`. All sizes follow the width of the notice, so the preview in the form is what a phone shows.
- It is "seen" like a popup: once per browser, from the moment it opens.

Typed texts of every style take their letters and their direction from what is written, not from the page (`readScript` and `TypedText`).
