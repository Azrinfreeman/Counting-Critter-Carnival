import { test } from '@playwright/test';

test('diag: frame rate and renderer on this machine', async ({ page }) => {
  page.on('console', (m) => console.log('[console]', m.type(), m.text().slice(0, 200)));
  await page.goto('/?test=1&seed=1&renderer=canvas');
  await page.waitForFunction(() => !!window.__mg?.app, null, { timeout: 30000 });
  const info = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return { gl: !!gl, renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null, cores: navigator.hardwareConcurrency };
  });
  console.log('[diag] webgl', JSON.stringify(info));
  const fps = () => page.evaluate(() => new Promise((res) => {
    let n = 0; const t0 = performance.now();
    const f = () => { n++; if (performance.now() - t0 > 3000) res(n / 3); else requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }));
  console.log('[diag] idle menu fps', await fps());
  await page.click('[data-action=count]');
  await page.click('[data-count-max="5"]');
  await page.click('[data-choice=count-play]');
  const t0 = Date.now();
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(2500);
    console.log('[diag]', Date.now() - t0, 'ms state', await page.evaluate(() => window.__mg.app.session?.state.current), 'fps', await fps(),
      'renderer', await page.evaluate(() => window.__mg.app.session?.game?.renderer?.type));
  }
});
