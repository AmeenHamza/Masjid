import { vi } from 'vitest';
// Tests never see real settings: each one sets exactly what it needs.
for (const name of ['MONGO_URI', 'TEST_MONGO_URI', 'JWT_SECRET', 'APP_ENV', 'VERCEL_ENV']) delete process.env[name];

// The hosting server runs in UTC. Using it here proves results do not depend on the server clock.
process.env.TZ = 'UTC';

// Outside a request of Next there is no "after the answer".
vi.mock('@/server/run-later', () => ({ runLater: () => undefined }));

// TEST_CLOCK=02:30 runs every test as if it were that time of today in Karachi. The clock keeps going.
if (process.env.TEST_CLOCK) {
  const RealDate = Date;
  const today = new RealDate(RealDate.now() + 5 * 3_600_000).toISOString().slice(0, 10);
  const shift = RealDate.parse(`${today}T${process.env.TEST_CLOCK}:00+05:00`) - RealDate.now();
  if (Number.isNaN(shift)) throw new Error('TEST_CLOCK must look like 02:30');
  // The name matters: Mongoose knows its types by it.
  globalThis.Date = class Date extends RealDate {
    constructor(...values: [] | [number]) {
      if (values.length) super(...values);
      else super(RealDate.now() + shift);
    }
    static now() { return RealDate.now() + shift; }
  } as DateConstructor;
}
