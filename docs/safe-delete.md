# Safe delete and change history

**Delete** never removes a record. It sets `deletedAt`, `deletedBy` and `deleteGroup`, and the plugin in `src/server/db/soft-delete.ts` leaves such records out of every query, so they disappear from the site, totals and PDFs. Records saved before these fields existed count as not deleted.

- A row in Shop Records stands for a whole shop, so deleting it deletes all its months together. One month can be deleted under View Details. Staff attendance works the same way.
- Deleting or restoring a rent month recalculates the balances of later months. An opening balance typed in by hand is left alone, and the admin is told.
- Settings cannot be deleted.
- **Restore** is on the Deleted Records page and brings back everything that was deleted together. It is refused if the same shop month or staff day has been entered again.
- Prayer times are stored once per date. Saving times for a date that was deleted brings that record back with the new times.

**Change history** is the `auditlogs` collection: who, when, which record, and each field before and after. It is written in the same transaction as the change, so one cannot be saved without the other. The site only ever adds to it.

Code that reads a collection without its Mongoose model must filter on `deletedAt: null` itself. In MongoDB Atlas, deleted records are still visible.

If an older version of the site is put back, it does not know these fields and **shows deleted records again**.
