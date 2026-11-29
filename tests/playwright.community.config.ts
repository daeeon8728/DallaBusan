import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import existing from '../playwright.config.js';

// Keep the member-flow suite isolated from a developer's catalog preview.
export default defineConfig({
  ...existing,
  testDir: './e2e',
  use: { ...existing.use, baseURL: 'http://127.0.0.1:4335' },
  webServer: {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    command: 'node apps/server/dist/index.js --serve-web',
    url: 'http://127.0.0.1:4335/api/health',
    env: { NODE_ENV: 'test', HOST: '127.0.0.1', PORT: '4335', DATABASE_PATH: ':memory:', COMMUNITY_ALLOWED_ORIGINS: 'http://127.0.0.1:4335' },
    reuseExistingServer: true,
  },
});
