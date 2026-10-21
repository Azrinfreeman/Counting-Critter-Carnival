# Counting Critter Carnival

A sunny garden-carnival math game for children, hosted by friendly animals. Children count a group of nonliving carnival objects, type the
number and send that many bubbles to them (**Count & Bubble**), or solve arithmetic to pop floating carnival targets (**Math Carnival**).
Animals are guides and spectators; nothing is hurt or defeated.

Vanilla JavaScript, Phaser 4.2.1 and Vite. No server, accounts or analytics: it is a static site that keeps its data in the browser.

This is a standalone repository (`Azrinfreeman/Counting-Critter-Carnival`). It was split from MathZombieHanana with its history, but shares no
source, assets, storage keys or caches with it.

## Identity

| | |
| --- | --- |
| Package | `counting-critter-carnival` |
| Dev server | `http://localhost:5174` (strict port) |
| Preview / e2e | `http://localhost:4174` (strict port; set `CCC_PREVIEW_PORT` to run a second checkout's suite alongside) |
| Save key (`localStorage`) | `ccc:save:v1` |
| Service-worker cache prefix | `ccc-` |

## Commands

```bash
npm ci                 # install exactly what package-lock.json says
npm run dev            # http://localhost:5174  (?test=1 exposes window.__mg.app, ?seed=N fixes the seed)
npm test               # unit tests for the pure rules (Vitest)
npm run test:e2e       # Playwright against a fresh production build served on 4174
npx playwright test -g "<name>"   # one targeted e2e test while iterating
npm run build          # production bundle in dist/
npm run assets         # regenerate the SVG art (edit scripts/generate-assets.mjs, never public/assets/)
```

End-to-end tests drive the locally installed Google Chrome (`channel: 'chrome'`). To use Playwright's bundled Chromium instead:
`npx playwright install chromium`, then `PW_CHANNEL= npm run test:e2e`.

## Layout

```text
src/math/              pure question generation, validation, weak-quantity bookkeeping (no Phaser, no DOM)
src/game/systems/      pure round controllers and summaries (no Phaser, no DOM)
src/game/              session orchestration, audio, Phaser scenes, assets
src/storage/           the one place that touches localStorage
src/data/              tuning data and localized text (use t('key'))
src/ui/, src/styles/   DOM screens, panels and styles
scripts/               generate-assets.mjs
public/                manifest, icon, service worker, generated assets
tests/unit, tests/e2e  Vitest and Playwright
docs/                  implementation plan, counting-core-contract.md, design/
```

Roles: Codex owns characters, art, UI/UX, styles, copy and the generator artwork; Claude owns rules, controllers, session, storage, audio,
wiring, tests and build/deploy config. Cross-role requests go in `docs/counting-core-contract.md`. See `AGENTS.md` for working conventions.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request: `npm ci`, `npm test`, the full Playwright suite (`npm run test:e2e`, which builds
and serves a production bundle itself) and `npm run build`. Failure traces are kept as an artifact. The workflow only verifies; it never
deploys or publishes.

The runner has no GPU, and software WebGL there runs the game at about 10 fps, which makes the suite time out. CI therefore uses Playwright's
Chromium (`PW_CHANNEL=`) and Phaser's 2D canvas renderer (`CCC_RENDERER=canvas`, which makes the test fixture set `window.__CCC_RENDERER`).
Local runs keep Google Chrome and WebGL, so WebGL-only rendering problems show up locally, not in CI.

## Android app

The web build is wrapped with Capacitor 8 (`capacitor.config.json`, project in `android/`). App id `com.azrinfreeman.countingcritter`; it shares
no id, key or data with MathZombieHanana. The app asks for no permissions (it makes no network calls), is locked to landscape and plays full
screen. Inside the app the service worker is not registered, because the files ship in the package. `src/native.js` handles the Back button:
close an open dialog, else pause a running round, else go back one screen, and leave the app only from the title screen.

```bash
npm run android:sync          # vite build, then copy dist/ into android/
cd android
./gradlew assembleDebug       # android/app/build/outputs/apk/debug/app-debug.apk (debug-signed, for testing)
./gradlew assembleRelease     # app-release.apk, signed when the signing file below is found
```

Needs the Android SDK (`android/local.properties` with `sdk.dir=...`, not committed) and **JDK 21** as `JAVA_HOME` (JDK 17 fails: Capacitor 8
compiles for 21). Release signing reads the properties file named by `CCC_KEYSTORE_PROPERTIES`, else `android/keystore.properties`
(`storeFile`, `storePassword`, `keyAlias`, `keyPassword`; a relative `storeFile` is resolved next to that file). The keystore and its
properties file are never committed. Keep a backup of the keystore: an app signed with a different key cannot be installed over an existing one.
Raise `versionCode` and `versionName` in `android/app/build.gradle` for each build you hand out. CI does not build the APK, and nothing is
uploaded to any store.

When the app goes to the background the round is paused and the audio context is suspended; coming back resumes the audio and leaves the
round paused until the child taps Resume.

**On-device check.** With a running emulator or device and the debug APK installed:
`ANDROID_SERIAL=<serial> node scripts/android-smoke.mjs` attaches Playwright to the app's WebView (debug builds only) and checks Back (pause,
close dialog, go back, leave from the title), Pause > Main menu, Home and return, and the audio context. It is not part of CI. Use your own
emulator (`avdmanager create avd ... -d pixel_tablet`; it boots in minutes under WHPX): a second emulator on the same AVD is refused.

The manual workflow `.github/workflows/android-debug.yml` (Actions > Android debug APK > Run workflow) builds the debug APK and keeps it as an
artifact for 7 days. It never signs with the release key and never publishes. GitHub lists a manual workflow only once the file is on the
default branch.

Launcher layers, themed icons, legacy PNGs and splash artwork are regenerated with `npm run assets` using the existing Playwright browser.
See [Android artwork and landscape review](docs/design/android-art.md) for source files, safe-zone measurements and screenshots.

## Hosting

`npm run build` writes a static site to `dist/` (relative base, so it works from any path). Any static host works, with these requirements:

1. **Serve the game on its own origin** (its own domain, subdomain or a host that gives each project its own hostname). A sub-path of a
   host shared with another game is not enough. The service worker deletes every cache on the origin whose name starts with `ccc-` and is not its
   current version, and the browser shares one cache store and one `localStorage` per origin, not per path. Two apps on one origin can therefore
   evict or overwrite each other's offline caches and saved data. Examples of acceptable setups: a custom domain such as
   `critters.example.org`, or a Cloudflare Pages / Netlify / Vercel project hostname. Not acceptable: a path under the same host that serves
   MathZombieHanana (including the same `*.github.io` user host).
2. **HTTPS**, which service workers and installability require (`localhost` is exempt for development).
3. **Caching headers**: serve `index.html`, `sw.js` and `manifest.webmanifest` with `Cache-Control: no-cache` so a new release is noticed.
   The bundled `assets/index-*.js` and `index-*.css` files are content-hashed and may be cached long-term; the generated artwork under
   `assets/floats|garden|guides|items|props/` keeps stable file names, so give it a revalidating policy (for example `no-cache`) or a short `max-age`.
   The service worker serves cached files first, so returning visitors get new artwork when a release changes the cache name.
4. `sw.js` must be served from the app root, since its scope is the base URL.

The build stamps `sw.js` with a hash of the output, so each release gets a new cache name; the service worker prunes older `ccc-` caches
and the page offers a "reload for the update" prompt. Saved progress (`ccc:save:v1`) is untouched by updates; the in-app adult reset clears only
this app's data.

To check a build before publishing: `npm run build && npm run preview`, open `http://localhost:4174`, load once online, then switch the
network off and reload; the title screen should still appear. Nothing in this repository deploys the site; publishing is a separate, deliberate step.
