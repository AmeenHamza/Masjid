import { vi } from 'vitest';
// Tests never see real settings: each one sets exactly what it needs.
for (const name of ['MONGO_URI', 'TEST_MONGO_URI', 'JWT_SECRET', 'APP_ENV', 'VERCEL_ENV']) delete process.env[name];

// The hosting server runs in UTC. Using it here proves results do not depend on the server clock.
process.env.TZ = 'UTC';

// Outside a request of Next there is no "after the answer".
vi.mock('@/server/run-later', () => ({ runLater: () => undefined }));
