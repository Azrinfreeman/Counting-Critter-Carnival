import { defineConfig } from '@playwright/test';

// Uses the locally installed Chrome (channel: 'chrome') so no browser download is required.
// Set PW_CHANNEL= (empty) to use Playwright's bundled Chromium after `npx playwright install chromium`.
const channel = process.env.PW_CHANNEL === undefined ? 'chrome' : process.env.PW_CHANNEL || undefined;
// The preview/e2e port is 4174. Set CCC_PREVIEW_PORT to run a second worktree's suite in parallel with another one.
const port = Number(process.env.CCC_PREVIEW_PORT) || 4174;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    channel,
    viewport: { width: 1280, height: 720 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run build && npm run preview -- --strictPort --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false, // always test a fresh production build
    timeout: 120_000,
  },
});
