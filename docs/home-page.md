# The Home page

## Order and hiding

Under **What visitors see** a super admin can hide every section and move it up or down. The prayer times always stay first and the address always last. `plan-sections.ts` gives each section its ground and its edge from its place, so neighbours never look the same, in any order.

A section leaves the page by itself when it has nothing to show: no staff recorded, no projects, no pictures.

## Texts

| What | Who writes it | Where |
| --- | --- | --- |
| Islamic date, madrasa, our masjid with its timeline, services, map link | Users with the permission "Home Page Texts" | Home Page Texts |
| Bank, Easypaisa and JazzCash | Super admins only; no permission can grant it | Donation Accounts |

- If only one language is filled in, visitors of both see that one.
- An IBAN is checked with its two check digits, a mobile number must have 11 digits, and every number needs the name of its owner.
- Every change is written to the change history. Changes of the accounts are shown there to super admins only.

## Samples

While a text is missing, previews show a marked sample (`sample-content.ts`). The live site never does: the section stays hidden until its real text is saved. The sample accounts contain no digits, so nobody can mistake them for real ones.

## Islamic date

A month begins after the first evening on which the crescent can be seen from Karachi. `scripts/make-moon-table.ts` works that out by the rule of B. D. Yallop and prints `moon-table.ts`, which reaches to the year 1480 (2058).

Compared with 31 months announced by the Ruet-e-Hilal Committee between 2024 and 2026, it was right for 27. In the other four, all in August and September, the announced month began a day later. The Saudi calendar was right for 3, and the Saudi calendar plus one day for 24.

The admin picks today's date from a list. The correction belongs to one month: it lasts until that month ends, because the next one begins with a new sighting.

## Attendance

Until a prayer's time has come it shows "Later", whatever is saved, also in the month view, its totals and its PDF (`prayer-due.ts`). A prayer that has passed and was not marked still counts as present.

## Movements

`motion.tsx` lets each part move once, by the clock, when it comes onto the screen. Nothing follows the scroll position, and without JavaScript or with reduced motion everything is finished from the start.

## Stored data

New and optional: the collection `homecontents` (one document per part) and the field `sitevisibilities.homeOrder`. Nothing existing was changed.
