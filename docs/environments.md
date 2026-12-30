# Environments and settings

| Where | Database setting used | Protection |
| --- | --- | --- |
| Live site | `MONGO_URI` | Only when Vercel reports production, or `APP_ENV=production` is set on another host |
| Development, tests, scripts, preview deployments | `TEST_MONGO_URI` | Refuses to start unless it is on this computer, or its database name ends in `_test`, `_testing`, `_dev`, `_development` or `_staging` |

The check runs before every connection, in `src/server/environment.ts`. Having the live address in `MONGO_URI` on a developer's computer is harmless: it is never used there. A test address that is the same database as `MONGO_URI` is refused.

If `TEST_MONGO_URI` names no database, `masjid_test` is used, never MongoDB's own default called `test`. A name that is given must still pass the check.

## Work without any database

```bash
npm run dev:memory
```

Starts the site with a temporary database and made-up data, and prints a login. It is wiped when it stops. The first run downloads MongoDB.

## Work with your test database

Copy `.env.example` to `.env.local`, set `TEST_MONGO_URI` and `JWT_SECRET`, then create an admin and start:

```bash
npm run seed:admin
```

To add made-up records to an empty test database (it creates no login):

```bash
npm run seed:sample
```

```bash
npm run dev
```

## Preview deployments

During a Vercel **Preview** build, `scripts/setup-preview.ts` prepares the test database. It uses `TEST_MONGO_URI`, and only a database whose name ends in `_test` (or `masjid_test` if none is named).

- It adds made-up shops, donations, income, expenses and prayer times only if the database has no records.
- It adds made-up Ramadan, Fitrah, Projects, Gallery and staff attendance records only to those of these collections that are empty. A collection whose records were all deleted in the admin panel does not count as empty.
- It creates the first admin only if there is no admin, from two settings. In Vercel, tick **Preview only**:

| Name | Rules |
| --- | --- |
| `PREVIEW_ADMIN_EMAIL` | A valid email address |
| `PREVIEW_ADMIN_PASSWORD` | 12 to 72 characters, no space at the start or end, not a published example |

- If the three notification settings are missing, it makes a pair of keys once and keeps it in the test database. The keys are never printed. The live site never makes or reads such keys.

It never changes or deletes anything, and never runs in Production. The build log shows the result in lines starting with `[preview setup]`. If the database is not a test one or cannot be reached, the build stops with the reason. If the admin email or password is missing or breaks a rule, no admin is created, one line starting with `WARNING` says why, and the build goes on. Changing the password setting later does not change an existing admin, so both settings can be removed after the first login.

## Settings for the live site

| Name | Needed | Notes |
| --- | --- | --- |
| `MONGO_URI` | yes | Live database. In Vercel, tick **Production only** |
| `JWT_SECRET` | yes | At least 32 random characters. Changing it logs every admin out once |
| `NEXT_PUBLIC_APP_URL` | yes | `https://www.jamiamasjidnoorani.com` |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | for notifications | See [notifications.md](notifications.md) |
| `CRON_SECRET` | for prayer reminders | At least 16 random characters. See [notifications.md](notifications.md) |
| `ADMIN_RECOVERY_KEY` | only while nobody can sign in | At least 32 random characters. Opens `/admin/recover`. Remove it afterwards. Use another key for Preview than for Production. See [users-and-permissions.md](users-and-permissions.md#nobody-can-sign-in) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | for uploads | |
| `TEST_MONGO_URI` | no | In Vercel, tick **Preview** and **Development** only |
| `APP_ENV` | only outside Vercel | `production`, on the live host only |

Create a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

A live build stops if `MONGO_URI` or `JWT_SECRET` is missing or unsafe, and the host keeps serving the previous version.

"Today" and "this month" are always Asia/Karachi. The old `APP_TIME_ZONE` setting is no longer used.

## Change a live admin password

Without a computer that has this project: use the [recovery page](users-and-permissions.md#nobody-can-sign-in). Otherwise:

1. Create `.env.live.local` in the project folder. Git ignores it.

   ```
   APP_ENV=production
   MONGO_URI=the live connection string
   ```

2. Run this, and type `LIVE` when asked. The password is not shown while you type.

   ```bash
   npm run live:set-admin-password
   ```

3. Delete `.env.live.local`.

This is the only script that can reach the live database.
