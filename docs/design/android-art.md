# Android artwork and landscape layout

Branch: `feat/android-art`, based on `origin/feat/android-apk` (`91bfe94`).
Only this Counting Critter Carnival worktree was changed.

## Rebuilding the artwork

Run `npm ci`, then `npm run assets`. `scripts/generate-assets.mjs` calls
`scripts/generate-android-art.mjs`; every launcher XML, launcher PNG, splash PNG,
`values/colors.xml` and `values/ic_launcher_background.xml` is generated. Edit the
generator rather than these outputs. `values/styles.xml` contains the two launch
theme references for the Android system splash; it is maintained as source.

The artwork is original vector geometry, with the game's existing palette and
Pip illustration. No stock assets, external images, network services or AI image
generation are involved. SVG and Android VectorDrawable paths share one portrait
definition. PNGs are rasterized with the repository's existing Playwright/Chrome
dependency at device scale 1; no package or lockfile changes are needed. The
generator follows `PW_CHANNEL` in the same way as the Playwright configuration.
Splash text comes from `src/data/localization.js` through `t()`; raster text uses
Segoe UI with Arial fallback (Windows). Regenerate localized splashes when changing
that copy. Font rasterization can differ across operating systems.

## Launcher and splash

- Pip's calm portrait has cream fur, coral cheeks and a teal scarf against sky
  `#DDF4FF`. A single white silhouette with transparent facial details supplies
  Android's themed-icon layer. All important art fits inside the stricter central
  **66dp diameter circle** on the 108dp canvas (also inside the requested 66% area).
  The generator samples every nontransparent foreground pixel at 4x resolution
  and rejects any radius above 33dp; measured radius: **30.83dp**.
- Adaptive and round adaptive XML point to foreground, background and monochrome
  vector drawables. The old `drawable-v24` override is regenerated too, so it
  cannot bring back the Capacitor logo. Legacy square/round PNGs are 48, 72, 96,
  144 and 192px; transparent foreground PNGs are 108, 162, 216, 324 and 432px.
- All five landscape and portrait fallback splash densities, plus the unqualified
  splash, use a sky-to-cream background, Pip, ink `#23354A` and the localized
  carnival wordmark. These match the in-game splash's palette and illustration.
- Android 12+ uses the platform's centered icon on a solid cream background via
  `windowSplashScreenBackground` and `windowSplashScreenAnimatedIcon`. Android
  controls that screen's geometry; the full wordmark/gradient image is the older
  drawable fallback. See [Android splash behavior](https://developer.android.com/develop/ui/views/launch/splash-screen).

## Layout changes

Safe-area variables read `env(safe-area-inset-*)`; the viewport already uses
`viewport-fit=cover`. Menus, splash, dialogs, update toast and gameplay respect
each edge. The short-height menu rule retains those insets. Gameplay applies
insets once at its shell, including the bottom, so the keypad does not double
the left/right inset. Cards and dialogs fit the available padded width and scroll
vertically when needed.

Buttons, chips, select/range controls, checkbox labels, pause, hint and keypad
targets have a 48px minimum. Solo phone controls have at least 368px of width.
Four-player controls retain separate board quarters and use three keypad rows
with digits arranged as 123 / 456 / 789, with delete, sign and zero at the right.
No selectors, pointer handling, rules, routing or canvas aspect were changed.

## Verification

The extra landscape review is a temporary Playwright harness in
ignored `tmp/`, using the existing fixture/helpers; repository tests are unchanged.
Its cut-out cases inject the CSS safe-area variables (44px left/right, 12px
bottom), which exercises the padding paths without claiming physical cut-out
hardware coverage.

- `npm ci`: passed; dependency files unchanged.
- `npm test`: **135 passed**, 6 files.
- Targeted `visual.spec.js`: **11 passed**, default Chrome/WebGL.
- Additional review: **33 distinct cases passed**, covering Count & Bubble Play
  and focused Practice, Math Carnival solo/2P, tablet 4P, title/setup/settings,
  all three requested tablet sizes and phone landscape with either camera edge.
  The initial pass was 31 passed / 2 startup timeouts at the existing 15s
  `waitPlaying` limit. Both cases passed unchanged on focused rerun; the 1280x800
  four-player case was also rerun after the final keypad ordering change.
- One final `npm run test:e2e -- --workers=1`: **63 passed**, 6.6 minutes,
  default Chrome/WebGL, `CCC_PREVIEW_PORT=4184`. This includes all 11 unchanged
  visual tests. No repository tests were edited.
- One final `npm run build`: passed, 56 modules. `npm run android:sync`: passed
  (its prescribed command also runs Vite internally).
- `gradlew.bat assembleDebug --console=plain`: **BUILD SUCCESSFUL**, 123 tasks,
  25s, using JBR **21.0.11** and the supplied SDK path in ignored
  `android/local.properties`. An initial assembly was started before sync had
  fully exited and failed on its not-yet-generated Cordova stub; rerun after sync
  completed succeeded without any Gradle changes.
- APK: `android/app/build/outputs/apk/debug/app-debug.apk`, 4,890,930 bytes.
  SHA-256: `8A7EEBC3097C90675DDD604728D2E56D706C3D69C7C6CB07F1B45A61C7581A64`.
  AAPT2 inspection confirms the packaged adaptive icon contains foreground,
  background and monochrome layers.
- APK installed successfully in an isolated read-only Android 17 phone emulator.
  Native launcher and system splash were inspected. With Android's hole cut-out
  overlay enabled, WebView reported **914x411 CSS px**, DPR **2.625**, and
  `env(safe-area-inset-left)` resolved to **52px**. The shell used 52px left
  padding; pause was 48x48px, digit targets at least 50.34px wide. Gameplay was
  captured through ADB (DevTools screenshots omit the composited WebGL surface).
  This supplements the 915x412 browser simulations; no physical device was used.
- `git diff --check`: passed. Gradle, manifest, MainActivity, `src/native.js`,
  signing, dependency/build configuration and test sources are unchanged.

Committed browser screenshots:

- [Count & Bubble, 1280x800](android-art/tablet-count-1280x800.png)
- [Math Carnival, 1920x1200](android-art/tablet-math-1920x1200.png)
- [Four players, 2000x1200](android-art/tablet-four-2000x1200.png)
- [Phone practice with left cut-out](android-art/phone-count-cutout-left.png)
- [Phone Math Carnival with right cut-out](android-art/phone-math-cutout-right.png)
- [Installed Android launcher](android-art/android-launcher.png)
- [Android system splash](android-art/android-system-splash.png)
- [Android Count & Bubble with OS cut-out insets](android-art/android-count-cutout.png)
- [Android Math Carnival with OS cut-out insets](android-art/android-math-cutout.png)

The complete local set of 45 browser captures is in ignored `output/android-art/`.
The cut-out screenshots show reserved cream gutters; those gutters simulate
insets rather than drawing a fake physical camera over the content.
