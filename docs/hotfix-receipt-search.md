# Receipt number search: the smallest fix for the old code

**Decision so far:** the live site is not being changed. The fix ships with the
new version. This file is kept only in case that decision changes.

## What was wrong

The search in the admin panel looked for exactly what was typed. Only
`SR-000012` found receipt SR-000012. Typing `12`, `000012`, `sr-000012` or
`SR 000012` found nothing.

Two more things made it confusing:

- The public Shop page had a "Serial" column that was only the row's position
  (1, 2, 3 ...), not the receipt number.
- Rent entries saved before 9 July 2026, when receipt numbers were introduced in
  the code, may have no number at all, so no search can find them. Use the shop
  name for those.

## The patch

One file, no change to the database. It applies to commit `b6d4736` (`main`).
It was tested on that code with made-up records only.

```diff
diff --git a/src/app/api/admin/[collection]/route.ts b/src/app/api/admin/[collection]/route.ts
index d0a0816..682ca83 100644
--- a/src/app/api/admin/[collection]/route.ts
+++ b/src/app/api/admin/[collection]/route.ts
@@ -140,7 +140,14 @@ export async function GET(_request: Request, { params }: Params) {
           return apiError('Serial number is required', 400);
         }
 
-        const found = await resource.model.findOne({ serialNumber: trimmedSerial }).lean();
+        // Ignore case, spaces, dashes, leading zeros and Urdu digits.
+        const simplify = (value: unknown) => String(value ?? '')
+          .replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) & 15))
+          .toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/^(\D*)0+(?=\d)/, '$1');
+        const wanted = simplify(trimmedSerial);
+        const records = await resource.model.find({ serialNumber: { $exists: true } }).sort({ createdAt: -1 }).lean() as Array<Record<string, unknown>>;
+        const found = records.find((record) => simplify(record.serialNumber) === wanted)
+          ?? records.find((record) => /^\d+$/.test(wanted) && simplify(record.serialNumber).replace(/^\D+/, '') === wanted);
         if (!found) {
           return json({ ok: true, item: null, found: false, message: 'No shop record found for this serial number.' });
         }
```

## What this patch does not do

It opens the newest match instead of offering a list, does not explain entries
without a number and does not rename "Serial Number" to "Receipt No.". The new
version does all three.
