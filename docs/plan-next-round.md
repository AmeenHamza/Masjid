# What is still open

Nothing here is built yet. No step removes or renames a collection or field.

## Done since the first plan

Safe delete with restore and change history (see `safe-delete.md`), one place to record rent, Hero Slides, project amounts, matching Home and Shop balances, "unavailable" messages instead of made-up figures, and the package updates that were safe.

## Package updates that need a larger, risky upgrade

`npm audit` still reports 4 problems. Do one at a time, with all tests after each:

1. `mongoose` 8 to 9 (with its `mongodb` driver 6 to 7). Run all database tests and a trial on a restored copy.
2. `next-intl` 3 to 4. Check both languages, links and the language switch.
3. `zod` 3 to 4 with `@hookform/resolvers`. Check every admin form.
4. Run `npm audit` in automated checks, so new problems are noticed.

## Later rounds

Admin roles, receipts and the redesign.

## Other problems found while reading the code

| Problem | Suggestion |
| --- | --- |
| A payment larger than the amount due is cut down to it, and the rest is not recorded | Decide: keep as credit, or refuse with a message |
| Renaming a tenant with Edit changes only the newest month, so the shop splits into two accounts and the old debt is counted as well | Rename all months together |
| Deleting an uploaded picture hides the record, but the file stays at Cloudinary | Decide whether files should ever be removed; restore needs them |
| `middleware.ts` is in the wrong folder and never runs | Test the redirects, then move it to `src/` |
| Many labels of the older admin forms and all PDF reports are in English only | Translate with the redesign |
| The admin password may be 6 characters, and login attempts are limited per server only | Covered by the admin roles round |
| Unused code: `src/store`, `filter-controls.tsx` | Remove with the redesign |
