# Go live

Steps to move `AmeenHamza/Masjid` from the old version (`b6d4736`) to the new one. Never paste a password or connection string in a chat or an email. Allow about two hours, on a day when nobody enters records.

## 1. Settings in Vercel, before anything is pushed

Project → Settings → Environment Variables.

| Name | Where | If missing or wrong |
| --- | --- | --- |
| `MONGO_URI` | **Production only** | The build stops, the old version stays online. Untick Preview: Previews of **old** branches do use it |
| `JWT_SECRET` | Production | Under 32 characters, missing or a published example: the build stops, the old version stays online. If the present value is long enough, keep it. A new value only makes admins sign in again |
| `NEXT_PUBLIC_APP_URL` | Production | `https://www.jamiamasjidnoorani.com`. Missing: shared links and the list for Google say `localhost`. Nothing stops |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Production | Uploads answer with an error. Pictures already on the site keep working |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Production, new | No notifications and no button for them. Everything else works. See [notifications.md](notifications.md) |
| `CRON_SECRET` | Production, new | At least 16 characters. No prayer reminders. The timer (cron-job.org) must send the same value |
| `JWT_EXPIRES_IN`, `CLOUDINARY_FOLDER` | optional | `7d` and `masjid` are used |

- Tick **Automatically expose System Environment Variables**. Without it the site cannot tell that it is the live one and the build stops.
- Do **not** set `APP_ENV` in Vercel. `TEST_MONGO_URI`, `PREVIEW_ADMIN_EMAIL` and `PREVIEW_ADMIN_PASSWORD` are never for Production.
- Settings → Build: **Build Command** is not overridden. Settings → Git: the production branch is `main`.
- No longer used, can stay: `APP_TIME_ZONE`, `DEFAULT_LOCALE`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`, `BACKEND_PORT`, `NEXT_PUBLIC_BACKEND_URL`. Leave them for a rollback.

A changed setting only counts from the next deployment. Do not redeploy the old version now.

## 2. Backup

Do steps 1 and 2 of [backup-and-restore.md](backup-and-restore.md). Check the number of records in the last lines. Keep a second copy elsewhere.

## 3. Rehearsal on a copy

Restore the backup into a **new** database called `masjid_copy_test`, on the test server. Not `masjid_test`: that belongs to the Preview, whose builds add sample records.

Trial that writes nothing. Check that every line goes to `masjid_copy_test` and that `test.yaml` holds the **test** address:

```bash
mongorestore --config=test.yaml --gzip --archive=masjid-2026-01-31.archive.gz --nsFrom="LIVE_DB_NAME.*" --nsTo="masjid_copy_test.*" --dryRun --verbose
```

```bash
mongorestore --config=test.yaml --gzip --archive=masjid-2026-01-31.archive.gz --nsFrom="LIVE_DB_NAME.*" --nsTo="masjid_copy_test.*" --drop
```

In `.env.local` put the test address in `TEST_MONGO_URI`, with `/masjid_copy_test` as its database name, and any `JWT_SECRET`. Then:

```bash
npm run compare:totals
```

It only reads, and refuses any database whose name does not end in `_test`. It lists each figure as `old -> new` with the reason.

- `STOP` or `UNEXPLAINED`: do not go live, find the cause first.
- Read the points at the end: duplicates, shops written in two ways, slides that will now be shown.
- Compare three "old" figures with the live site (Home income, Home shop balance, Shop page last month). They must match, or the copy is not from today.

```bash
npm run check:shop-balances
```

This lists stored balances that do not add up. The new version shows them as they are and never corrects them by itself. To correct one, open the month listed and enter the right previous balance.

Now try the site on the copy:

```bash
npm run dev
```

Texts marked as sample can appear here for empty parts; the live site never shows them. Sign in with a **real** admin account, look at every page in both languages, save one rent payment and one donation, delete and restore one record.

The copy holds real names and logins. Delete `masjid_copy_test` when you are done, and never restore a test database into the live one: sample records would come along.

## 4. Merge

1. Tell all admins to stop. Make a **second backup**.
2. Write down the present Production deployment in Vercel (its address and commit `b6d4736`).
3. Push the branch to `AmeenHamza/Masjid`. Vercel may show a **failed** Preview: `TEST_MONGO_URI is not set`. That is the protection working. The live database was not touched.
4. Open a pull request to `main` and merge it with a merge commit, not "squash". Vercel builds Production by itself.
5. If the build fails, the old version is still online. Read the last lines of the log, correct the setting, redeploy.

At its first start the new version adds empty collections and indexes to the database. It changes no record.

## 5. Checks, in the first 15 minutes

- [ ] Home, Shop and Income show the "new" figures from the rehearsal, in English and Urdu.
- [ ] No page says "unavailable". Prayer times are right, also Maghrib.
- [ ] An existing admin can sign in. **Users** lists everyone as super admin: every account from before has full access. Limit or disable those who should not, and give anyone with an old, short or shared password a new one.
- [ ] Hero Slides, Gallery and Projects show only what the masjid wants to show.
- [ ] A small donation can be saved, appears on the site, and can be deleted.
- [ ] A picture can be uploaded.
- [ ] A receipt number can be found.
- [ ] If set up: a test notification arrives, and the timer gets the answer 200.
- [ ] **Do not redeploy** without need: see below.

## 6. Rollback

**Before saving many records, decide.** On the first day going back is easy. Later it costs work.

Quick way: Vercel → Deployments → Instant Rollback. The free plan can only go back **one** Production deployment. After any second deployment of the new version, that is no longer the old one. Vercel then also stops putting new pushes online until a deployment is promoted.

Way that always works: in GitHub press **Revert** on the merged pull request and merge that. Vercel builds the old code again, with the settings that are there now.

The old version runs on the same database; nothing has to be restored. But:

| In the new version | In the old version |
| --- | --- |
| Deleted records | **Appear again** and count in all totals. The old Delete button removes them for good |
| Rent paid in advance | Ignored: the next month is charged in full |
| A deleted shop month | Entering it again updates the deleted record; it disappears when you return to the new version |
| Older timetables | Saving prayer times **deletes** all others for good |
| Hidden pages | Visible again, also Shop |
| Total income | Without Income Records again |
| Attendance that nobody marked | Shown as Present |
| Limited and disabled users | Cannot sign in. Other admins have full access |
| Announcements, home texts, accounts for donations, Hijri setting, notifications, change history | Not shown, but kept. Changes made in the old version are not in the history |

So, before a rollback:

1. Make a backup.
2. In the admin panel, open **Deleted Records** and write the list down.
3. Write down the shops with credit.

While the old version runs, do not enter prayer times or rent if it can wait. After returning to the new version, run `npm run check:shop-balances` on a fresh copy. For each shop listed with "expected Rs -..." (credit), collect the rent of **the month listed** once more with the same payment, the oldest month first. The credit is then used.

Restore the backup only if records are damaged: everything entered since would be lost. Follow step 4 of [backup-and-restore.md](backup-and-restore.md).
