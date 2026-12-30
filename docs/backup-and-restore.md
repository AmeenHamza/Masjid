# Backup and restore

You run these steps yourself. Nobody needs your password or connection string. Never paste them in a chat, an email or a commit.

**Make a backup before every deployment, and at least once a week.** A backup has only been proven once you have restored it to a test database (step 3).

## 1. Prepare, once

1. Install **MongoDB Database Tools** (gives you `mongodump` and `mongorestore`): <https://www.mongodb.com/docs/database-tools/installation/>. Check with:

   ```bash
   mongodump --version
   ```

2. In MongoDB Atlas, go to **Database Access** and create a user for backups with the built-in role **Only read any database**. A read-only user cannot damage anything by mistake.
3. In **Network Access**, allow your own IP address.
4. Outside the project, create a private folder with two small text files.

   `masjid-backups/live-read-only.yaml`

   ```yaml
   uri: "the live connection string, with the read-only user"
   ```

   `masjid-backups/test.yaml`

   ```yaml
   uri: "the connection string of your separate TEST database"
   ```

   The tools read the address from these files, so the password never appears in your command history. Put **no database name** at the end of the address in `test.yaml`; it is chosen in step 3.
5. Find the exact name of the live database in Atlas under **Browse Collections**. It is written as `LIVE_DB_NAME` below. If the site's address has no name in it, MongoDB uses a database called `test`.

## 2. Make a backup

Open a terminal in the `masjid-backups` folder. Replace `LIVE_DB_NAME` and the date.

```bash
mongodump --config=live-read-only.yaml --db=LIVE_DB_NAME --gzip --archive=masjid-2026-01-31.archive.gz
```

This only reads. The last lines list each collection with the number of documents saved. Check that `shoprecords`, `donations` and `adminusers` are there and not 0.

Keep a second copy somewhere else, such as an encrypted drive or private cloud folder. The file holds names, balances and student details, so treat it like the account books. Keep the last 8 weekly backups and one per month.

Photos and videos are stored in Cloudinary and are **not** in this backup.

## 3. Practise: restore to the test database

First a trial that writes nothing:

```bash
mongorestore --config=test.yaml --gzip --archive=masjid-2026-01-31.archive.gz --nsFrom="LIVE_DB_NAME.*" --nsTo="masjid_test.*" --dryRun --verbose
```

Every collection must be listed as going to `masjid_test`. The tool does not show the server, so open `test.yaml` and check that it holds the **test** address, not the live one. Then restore. `--drop` replaces the collections in `masjid_test`:

```bash
mongorestore --config=test.yaml --gzip --archive=masjid-2026-01-31.archive.gz --nsFrom="LIVE_DB_NAME.*" --nsTo="masjid_test.*" --drop
```

It must end with `0 document(s) failed to restore`. Then set `TEST_MONGO_URI` in `.env.local` (see [environments.md](environments.md)), run `npm run dev`, and compare the Shop page and Home totals with the live site.

With the copy in place, this lists shop balances that do not add up. It changes nothing:

```bash
npm run check:shop-balances
```

## 4. Emergency: restore the live site

Do this only if live data is lost or damaged. **Everything entered after the backup will be missing.**

1. Ask everyone to stop using the admin panel.
2. Make a fresh backup of the damaged database (step 2) under a different file name. Never skip this.
3. Practise the restore on the test database (step 3) and check the numbers.
4. Restore into a **new** database next to the damaged one. Nothing is overwritten. Use a user with write access, in a file called `live-write.yaml`, and delete that file afterwards.

   ```bash
   mongorestore --config=live-write.yaml --gzip --archive=masjid-2026-01-31.archive.gz --nsFrom="LIVE_DB_NAME.*" --nsTo="masjid_restored.*"
   ```

5. In the hosting settings, change the database name at the end of `MONGO_URI` to `masjid_restored` and redeploy.
6. Check the site. If anything is wrong, change `MONGO_URI` back; the old database is still there.

If only a few records were deleted, do not restore everything. Look them up in the test copy and enter them again in the admin panel.
