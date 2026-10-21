import { test, expect } from './helpers.js';

test('a warmed install reloads offline with its required assets', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await expect(page.locator('.hero-zombie')).toBeVisible();
  await context.setOffline(false);
});

test('the service worker cleans only its own ccc- caches and leaves another app on the origin alone', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    for (const name of ['ccc-stale-build', 'other-app-v1']) await (await caches.open(name)).put('/marker', new Response(name));
  });
  // A fresh load registers, installs and activates the worker again; activation prunes old ccc- caches only,
  // and the page is controlled (clients.claim) only after that cleanup has finished.
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const keys = await page.evaluate(() => caches.keys());
  expect(keys).not.toContain('ccc-stale-build');
  expect(keys.filter((k) => k.startsWith('ccc-'))).toHaveLength(1);
  expect(keys).toContain('other-app-v1');
});
