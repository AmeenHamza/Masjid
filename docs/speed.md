# Speed

Measured on the production build on one computer: a phone that is four times slower than it, on 4G (9 Mbit/s, 170 ms), middle of three visits. The server is on the same computer, so on the real site the distance to the server comes on top.

| Page | Server before → after | Largest content before → after | JavaScript before → after | Everything before → after |
| --- | --- | --- | --- | --- |
| Home | 19 → 3 ms | 648 → 508 ms | 356 → 118 KB | 525 → 178 KB |
| Shop | 14 → 3 ms | 632 → 504 ms | 276 → 121 KB | 430 → 174 KB |
| Donations | 9 → 3 ms | 596 → 492 ms | 276 → 121 KB | 428 → 172 KB |
| Gallery | 7 → 3 ms | 872 → 836 ms | 149 → 119 KB | 316 → 182 KB |
| Home in Urdu | 18 → 3 ms | 744 → 616 ms | 359 → 118 KB | 528 → 185 KB |

Nothing moves while loading (layout shift 0), before and after.

## How it works

- Every public page is stored ready-made in English and Urdu (`src/app/[locale]/(public)`). `src/middleware.ts` picks the language.
- Saving in the admin panel throws away the stored pages that show those records (`revalidate-public.ts`), so the next visitor gets the new ones. Changes made directly in the database appear after five minutes at most.
- A page with a filter in its address is put together on request; only its records are stored.
- An open page asks for newer figures every minute (`keep-fresh.tsx`).
- PDF code is only loaded when somebody presses a PDF button.
- Pages are also made while building. The build therefore reads (never writes) the database of that deployment. If it cannot, the page says "not available" and is made again after five seconds.
