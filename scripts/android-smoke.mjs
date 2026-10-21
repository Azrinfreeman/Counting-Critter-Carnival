/**
 * On-device smoke test for the Android app: attaches Playwright to the app's WebView over the DevTools socket and checks the Back
 * button, Pause > Main menu, Home/return and audio. Needs a running emulator or device with the debug APK installed and started.
 *
 *   ANDROID_SERIAL=emulator-5554 node scripts/android-smoke.mjs     (ANDROID_HOME or the default SDK path locates adb)
 *
 * It is not part of CI. Exit code 0 means every check passed.
 */
import { execSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || `${process.env.LOCALAPPDATA}/Android/Sdk`;
const ADB = `${sdk}/platform-tools/adb`;
const D = process.env.ANDROID_SERIAL;
if (!D) { console.error('Set ANDROID_SERIAL to the emulator or device serial (adb devices).'); process.exit(2); }
const pkg = 'com.azrinfreeman.countingcritter';
const adb = (a) => execSync(`"${ADB}" -s ${D} ${a}`, { encoding: 'utf8', timeout: 60000 }).replace(/\r/g, '').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const note = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(ok ? 'PASS' : 'FAIL', name, detail); };
const problems = [];

async function attach() {
  const pid = adb(`shell pidof ${pkg}`);
  adb(`forward tcp:9333 localabstract:webview_devtools_remote_${pid}`);
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
  const page = browser.contexts()[0].pages()[0];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(`[${m.type()}] ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
  return { browser, page, pid };
}
const state = (page) => page.evaluate(() => {
  const s = window.__mg?.app?.session;
  return { session: !!s, state: s?.state?.current ?? null, screen: window.__mg?.app?.currentScreen, dialog: !!document.querySelector('#dialogs .backdrop') };
});
const waitFor = async (page, fn, arg, timeout = 90000) => page.waitForFunction(fn, arg, { timeout });
const focus = () => adb('shell dumpsys window').split('\n').filter((l) => l.includes('mCurrentFocus')).join(' ').trim();

(async () => {
  let { browser, page } = await attach();
  await page.goto('https://localhost/?test=1&seed=7', { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('[data-screen="title"]', { timeout: 90000 });
  const env = await page.evaluate(async () => ({
    native: window.Capacitor?.isNativePlatform?.(), platform: window.Capacitor?.getPlatform?.(),
    sw: (await navigator.serviceWorker?.getRegistrations?.())?.length ?? 'n/a', ls: !!localStorage,
    ua: navigator.userAgent.slice(0, 40), w: innerWidth, h: innerHeight,
  }));
  note('native platform, no service worker registered', env.native === true && env.sw === 0, JSON.stringify(env));

  // Count & Bubble practice round
  await page.click('[data-action=count]');
  await page.click('[data-count-max="5"]');
  await page.click('[data-choice=count-practice]');
  await waitFor(page, () => window.__mg.app.session?.state.current === 'playing');
  note('round reaches playing', true);

  // Back while playing -> paused with dialog
  adb('shell input keyevent KEYCODE_BACK'); await sleep(1500);
  let s = await state(page);
  note('Back during a round pauses it and shows the dialog', s.state === 'paused' && s.dialog, JSON.stringify(s));

  // Back with the pause dialog open -> dialog closes, round resumes
  adb('shell input keyevent KEYCODE_BACK'); await sleep(1500);
  s = await state(page);
  note('Back with the pause dialog open closes it and resumes', !s.dialog && ['playing', 'countdown'].includes(s.state), JSON.stringify(s));

  // Pause, then Main menu button -> title; Back from setup -> title; Back at title leaves the app
  await waitFor(page, () => window.__mg.app.session?.state.current === 'playing');
  adb('shell input keyevent KEYCODE_BACK'); await sleep(1000);
  await page.click('[data-action=menu]');
  await page.waitForSelector('[data-screen="title"]', { timeout: 30000 });
  s = await state(page);
  note('Pause > Main menu returns to a clean title screen', !s.dialog && !s.session, JSON.stringify(s));
  await page.click('[data-action=count]');
  await page.waitForSelector('[data-choice=count-play]');
  adb('shell input keyevent KEYCODE_BACK'); await sleep(1500);
  s = await state(page);
  note('Back on a setup screen goes back to the title', s.screen === 'title', JSON.stringify(s));

  // HOME during a round, then return
  await page.click('[data-action=count]');
  await page.click('[data-count-max="5"]');
  await page.click('[data-choice=count-play]');
  await waitFor(page, () => window.__mg.app.session?.state.current === 'playing');
  adb('shell input keyevent KEYCODE_HOME'); await sleep(3000);
  adb(`shell am start -n ${pkg}/.MainActivity`); await sleep(3000);
  s = await state(page);
  note('HOME during a round leaves it paused on return', s.state === 'paused', JSON.stringify(s));
  const audio = await page.evaluate(() => ({ ctx: window.__mg.app.audio.ctx?.state ?? 'none', ready: window.__mg.app.audio.ready }));
  note('audio context is running again after return', audio.ctx === 'running' || audio.ctx === 'none', JSON.stringify(audio));
  await page.click('[data-action=resume]');
  await waitFor(page, () => window.__mg.app.session?.state.current === 'playing', null, 60000);
  note('resume after HOME continues the round', true);

  // Back at the title screen leaves the app
  adb('shell input keyevent KEYCODE_BACK'); await sleep(800);
  await page.click('[data-action=menu]');
  await page.waitForSelector('[data-screen="title"]');
  adb('shell input keyevent KEYCODE_BACK'); await sleep(3000);
  const f = focus();
  note('Back on the title screen leaves the app', !f.includes(pkg), f);

  console.log('PROBLEMS', JSON.stringify(problems, null, 1));
  await browser.close().catch(() => {});
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})().catch((e) => { console.log('SCRIPT ERROR', e.message); console.log('PROBLEMS', JSON.stringify(problems)); process.exit(2); });
