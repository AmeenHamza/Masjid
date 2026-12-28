# Plan for the findings not fixed in this round

Nothing here is built yet. No step removes or renames a collection or field.

## 3. Home and Shop show different balances

Cause: Home adds the newest balance of **every** shop. The Shop page adds only shops with an entry in the chosen month, so a shop that skipped a month disappears from the total.

1. Add `getBalancesAsOf(records, period)` to `src/lib/calculations/shop-balances.ts`: the newest entry of each shop up to that month.
2. Use it for Home, the Shop page total and the PDF, so all three always agree.
3. On the Shop page, list shops without an entry for the month under "No entry this month", with their last balance and its month.
4. Add one line under both totals, in English and Urdu: "Total owed by all shops up to July 2026".
5. Test that Home and Shop are equal when a shop skips a month.

**Changes a number the client sees:** the Shop page total goes up when shops are missing from the month.
**Decision needed:** should a vacated shop's old debt stay in the total? Today it does.

## 5. Rent collection page saves nothing

Cause: it posts to `/api/admin/rent-records`, which does not exist. Nothing links to the page, and the payment form on Shop Records already does this job.

1. Point `/admin/rent-collect` to `/admin/shop-records`, so there is one place to record rent.
2. Remove the unused page and `RentRecord` code. Leave any `rentrecords` collection in the database untouched.
3. Test that the old address redirects.

## 6. Hero Slides missing from the admin menu

The Home page slider shows **Gallery** pictures and never reads Hero Slides, so a menu link alone would lead to a page with no effect.

1. Home shows active Hero Slides in their order, and falls back to Gallery pictures when there are none, so nothing changes until a slide is added.
2. Add the menu link after Gallery (`src/features/admin/components/admin-shell.tsx`); the translation already exists.
3. Test the order, hidden slides and the fallback.

## 7. Project cards show a bar without amounts

1. Show "Rs 40,000 collected of Rs 100,000 (40%)" and the amount left, in English and Urdu.
2. If the target is 0, show only the amount collected and no bar. Limit the bar to 100% but show the true amounts.
3. Move the percentage to `src/lib/calculations` with tests for 0, over target and missing values.

**Decision needed:** the amounts become public.

## 9. Deletes are permanent and unconfirmed

Deleting a shop row deletes **all months** of that shop, and deleting a staff row deletes all their attendance.

1. First, a confirmation that names the record and how many entries will go; for a shop or staff member, type the name.
2. Add optional fields `deletedAt`, `deletedBy`, `deleteReason`. Old records without them count as not deleted.
3. Every read skips deleted records through one shared query helper; a test checks each collection.
4. Deleting one rent month recalculates later months with the ledger built in this round.
5. A "Deleted records" admin page with Restore.
6. New `auditlogs` collection: who, when, what, before and after.
7. Unique dates and serial numbers must still work when the old one is deleted.

## 12. Vulnerable packages

`npm audit` reports 9 (3 critical, 4 high, 2 moderate). Each fix is a major version, so one at a time, with the tests after each:

1. `jspdf` 2 to 4 (brings a fixed `dompurify`). Compare every PDF report, especially Urdu text.
2. `mongoose` 8 to 9. Run all database tests and a trial on the restored copy.
3. `sharp` 0.33 to 0.35. Check image display.
4. `next-intl` 3 to 4. Check both languages, links and the language switch.
5. `zod` 3 to 4 with `@hookform/resolvers`. Check every admin form.
6. `next` 15 to 16 (brings a fixed `postcss`). Last and largest.
7. Run `npm audit` in automated checks, so new problems are noticed.

## Other problems found while reading the code

| Problem | Suggestion |
| --- | --- |
| If the database cannot be reached, Home shows **made-up totals** (Rs 65,000 income, Rs 21,000 expense, Rs 12,000 donations) | Show "temporarily unavailable" |
| A payment larger than the amount due is cut down to it, and the rest is not recorded | Decide: keep as credit, or refuse with a message |
| Renaming a tenant with Edit changes only the newest month, so the shop splits into two accounts and the old debt is counted as well | Rename all months together |
| `middleware.ts` is in the wrong folder and never runs | Test the redirects, then move it to `src/` |
| Tenant contact numbers can be stored; they are no longer sent to the public pages | Keep it so |
| The admin password may be 6 characters, and login attempts are limited per server only | Covered by the admin roles round |
| Unused code: `src/store`, `filter-controls.tsx`, repeated admin pages under `[locale]/admin` | Remove with the redesign |
