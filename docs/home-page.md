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

It is calculated with the Umm al-Qura calendar and can differ from the local moon by a day. The admin picks today's date from a list of five; the following days move with it. Check it again when a new month starts.

## Stored data

New and optional: the collection `homecontents` (one document per part) and the field `sitevisibilities.homeOrder`. Nothing existing was changed.
