# Speed

These numbers are from one computer. For the real site, see "Measuring a real deployment" below.

Measured on the production build on one computer: a phone that is four times slower than it, on 4G (9 Mbit/s, 170 ms), middle of three visits. The server is on the same computer, so on the real site the distance to the server comes on top.

| Page | Server before → after | Largest content before → after | JavaScript before → after | Everything before → after |
| --- | --- | --- | --- | --- |
| Home | 19 → 3 ms | 648 → 508 ms | 356 → 118 KB | 525 → 178 KB |
| Shop | 14 → 3 ms | 632 → 504 ms | 276 → 121 KB | 430 → 174 KB |
| Donations | 9 → 3 ms | 596 → 492 ms | 276 → 121 KB | 428 → 172 KB |
| Gallery | 7 → 3 ms | 872 → 836 ms | 149 → 119 KB | 316 → 182 KB |
| Home in Urdu | 18 → 3 ms | 744 → 616 ms | 359 → 118 KB | 528 → 185 KB |

The table is from before the longer Home page. With all its sections: Home 1.0 s, Home in Urdu 1.2 s to the largest content, 132 KB JavaScript, 206 and 387 KB in all.

Nothing moves while loading (layout shift 0), before and after.

## How it works

- Every public page is stored ready-made in English and Urdu (`src/app/[locale]/(public)`). `src/i18n/address-rules.ts` says which copy an address opens. These are routing rules, not a middleware, so no program runs in front of a stored page.
- Saving in the admin panel throws away the stored pages that show those records (`revalidate-public.ts`), so the next visitor gets the new ones. It does so again two seconds later under a second tag (`public-cache.ts`), for a page that was being made at that very moment. Changes made directly in the database appear after five minutes at most.
- A page with a filter in its address is put together on request; only its records are stored.
- An open page asks for newer figures every minute (`keep-fresh.tsx`).
- Sections of Home that are still far below the screen are laid out only when they come near (`far-below` in `home.css`), and their pictures are loaded then.
- PDF code is only loaded when somebody presses a PDF button.
- Pages are also made while building. The build therefore reads (never writes) the database of that deployment. If it cannot, the page says "not available" and is made again after five seconds.

## Where it runs

`vercel.json` runs everything that needs the server or the database in Mumbai (`bom1`), the nearest region to Karachi. The stored pages are kept in the same region, with copies at the host's other locations. Without this setting the host uses Washington (`iad1`). The database should be in Mumbai as well: a page put together on request asks it several questions.

## Measuring a real deployment

From a computer in Karachi, after a new deployment is ready:

```
node scripts/measure-site.mjs https://the-address
```

It opens each address eleven times, leaves out the first, and shows the middle time, the cache and the way (`x-vercel-id`).

- **way `bom1`, cache `HIT` (or `STALE`/`PRERENDER`)**: a stored page, answered nearby. This is what `/en`, `/ur` and pages without a filter should show.
- **way `bom1 > bom1`**: put together on request in Mumbai. Right for a chosen filter, the admin panel and the API.
- **anything with `iad1`**: still travels to Washington.
- The first line is a plain picture: only the connection and the host. What a page takes on top of it is ours.

A protected preview answers with a login page. Create a "Protection Bypass for Automation" secret in the Vercel project settings, under Deployment Protection, and set it as `VERCEL_AUTOMATION_BYPASS_SECRET` on your own computer only. Never send it to anybody. Without it, use the browser in which you are logged in: F12, Network, reload twice, choose the first line, then Timing ("Waiting for server response") and Headers (`x-vercel-id`, `x-vercel-cache`).

## Distance to the database

- The build log of a preview says where the test database is: `[preview setup] The test database is in AWS AP_SOUTH_1 …`. The time beside it is from the build computer, which may be elsewhere.
- Logged in as Super Admin, open `/api/admin/speed` on the deployment. It shows where the site runs, where the database is, and how many milliseconds one question takes. Up to about 5 is the same city; about 200 is another continent.

## When the database does not answer

A sleeping server can wake up with dead database connections. Before the limits below, a page then waited more than 50 seconds.

- All records of one page together get 6 seconds (`load-or-null.ts`). What is missing then is shown as not available, and the page asks again every 6 seconds.
- Connections that rested for a minute are not used again, and no answer is awaited longer than 15 seconds (`connect.ts`).
- The host ends the work on a public page after 20 seconds.
- Each build starts without records stored by an earlier build.
