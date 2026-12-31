# Jami Masjid Noori & Madrasa

Production-ready bilingual Next.js 15 application for the masjid and madrasa in Korangi No. 1, Karachi.

## Stack

- Next.js 15 App Router
- Next.js API routes
- TypeScript strict mode
- Tailwind CSS
- shadcn/ui style component setup
- next-intl v3 for English/Urdu and RTL switching
- MongoDB + Mongoose
- JWT + bcryptjs auth
- Redux Toolkit, framer-motion, lucide-react, zod, react-hook-form, TanStack Table, Recharts, next-themes

## Setup

Needs Node.js 20.9 or newer.

```bash
npm ci
```

```bash
npm run dev:memory
```

This runs the site with a temporary database and made-up data, and prints a login. To use your own test database, or to set up the live site, see [docs/environments.md](docs/environments.md).

Development, tests and previews refuse to use the live database.

## Checks

`npm run check` runs the type check, lint and all tests. The tests use a temporary database on your computer.

## Guides

- [Backup and restore](docs/backup-and-restore.md)
- [Go live](docs/go-live.md)
- [Environments, settings and passwords](docs/environments.md)
- [Urdu letters that are not cut off](docs/urdu-letters.md)
- [Plan for the next round](docs/plan-next-round.md)

## Language Routes

- English site: `/en`
- Urdu site: `/ur`

## Where things are

- `src/app`: pages and API routes, one folder per URL
- `src/features/<feature>`: everything for one area (shops, prayer-times, staff, finance, ramadan, content, reports, admin, auth, public-site), with `components`, `models` and `server` inside
- `src/lib/calculations`: **all** money and date calculations. Pages never do their own
- `src/server`: database connection and the live database protection
- `src/components/ui`: basic buttons, cards and inputs
- `tests`: automated tests
- `messages`: English and Urdu texts

## Notes

- Public routes include Home, Income, Expense, Shop, Donations, Fitrah, Projects, Gallery.
- Prayer names are displayed in Urdu across locales.
- Admin changes update MongoDB and appear on the website automatically.
