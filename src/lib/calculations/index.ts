/**
 * Every money and date calculation in the app lives here. Pages, API routes
 * and PDFs import from '@/lib/calculations' and never do their own.
 * Pure functions only: no database, no React, safe in the browser.
 */
export * from './dates';
export * from './money';
export * from './income';
export * from './shop-balances';
export * from './families';
export * from './rent-ledger';
export * from './projects';
export * from './hijri';
