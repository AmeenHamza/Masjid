# Users, permissions and what visitors see

## Kinds of user

- **Super admin**: can do everything. Only a super admin can manage users and
  choose what visitors see. Every account that existed before this feature is a
  super admin; nothing in the database had to be edited for that.
- **Limited user**: can do only what is ticked for them, per section and per
  action (view, add, edit, delete, restore, reports). Two presets fill in the
  boxes: *Admin* (all records, no user management) and *Imam / Muazzin* (view,
  add and edit prayer times, nothing else).

The rules are in `src/features/auth/permissions.ts`. Every admin API route
checks them with `requirePermission`; hiding a button is only for convenience.

## Good to know

- Ticking any action also ticks "view".
- Saving a month, day or date that is already recorded counts as "edit", not
  "add", even when it is done from the "add" form.
- Correcting an old month's rent also updates the later months of that shop.
- "Reports" hides PDF, print and CSV buttons. It cannot stop someone who may
  view a section from copying what they see.
- A disabled user is signed out with their next click. The last super admin
  cannot be disabled or limited, and nobody can limit themselves.
- If every super admin has lost their password, see "Nobody can sign in" below.
- Limited and disabled accounts cannot sign in to a version of the site from
  before this feature, which would have treated them as full admins.

## Nobody can sign in

The recovery page creates a new super admin or gives an existing admin a new
password. It does not exist (404) until a key is set in the hosting settings.
Never send the key in a chat or an email.

1. Make a key on your own computer. It must be new, random and at least 32
   characters. Shorter keys, examples and repeated patterns count as no key.

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. Vercel → Project → Settings → Environment Variables: add
   `ADMIN_RECOVERY_KEY` with the key, tick **Production** only and **Sensitive**.
3. Deployments → the newest Production deployment → **Redeploy**.
4. Open `/admin/recover` (Urdu: `/ur/admin/recover`). No menu links to it.
5. Paste the key, choose what to do, type the new password twice and save.
6. Sign in on the normal page. The recovery page does not sign you in.
7. Delete `ADMIN_RECOVERY_KEY` in Vercel and redeploy. The page is gone again.

Good to know:

- A key works once. If something was wrong (short password, email already
  used), it is not used up. For another recovery, set a new key.
- With the right key and an email address nobody has, the page lists the
  accounts that exist.
- A new password ends all old sessions of that account. It never changes the
  access level. A disabled account stays disabled and is refused: create a new
  super admin and enable the account under Users.
- After 5 wrong tries from one address, or 20 from everybody, in one clock hour,
  every try is refused until the next hour, even with the right key.
- The activity log shows it as done by "Admin recovery".
- Without the page: `npm run set:admin-password` (test) or
  `npm run live:set-admin-password`, see [environments.md](environments.md).

The code is in `src/features/recovery`. The new collection `usedrecoverykeys`
holds a hash of each used key. Do not empty it while an old key is still set.

## Hiding pages from visitors

A hidden page answers "does not exist", leaves the menu, Home and the sitemap,
and its records are not sent to browsers. The Income page is a summary of its
own and also lists shop rent and donations, and other income goes with it; the Ramadan page also lists fitrah.
Hide those too if those records must not be seen.

The sections of Home can be hidden and moved there too, see `home-page.md`.

## New fields

All additions are optional: `adminusers.accessLevel`, `.permissions`,
`.disabled`, `.sessionVersion`, and the new collection `sitevisibilities`.

## Attendance of past prayers

- A past prayer nobody marked counts as Present. A super admin can change that to "Not marked" under Admin, Imam / Muazzin & Staff. No saved mark is changed by it, so it can be switched back at any time.
- Prayers still to come always show "Later". They cannot be marked and are not saved, whatever is sent; the server checks the time as well. Once their time begins they can be marked, and until somebody does, the rule above applies.
- To correct a past day, choose the person and the date in "Mark attendance", or press "Correct" beside a day in "View Details". Super admins can always do this; other users need the permission for this section. The activity log keeps the old and the new mark.
