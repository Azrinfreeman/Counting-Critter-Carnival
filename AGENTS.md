# AGENTS.md - Counting Critter Carnival

Standalone repository (`Azrinfreeman/Counting-Critter-Carnival`, branch `main`; the repo root is the app root). Split from MathZombieHanana
with its history; that project is a separate repository and must never be edited from here.
Own package, ports 5174 dev / 4174 preview+e2e, save key `ccc:save:v1`, cache prefix `ccc-`.
Never import source or assets from MathZombieHanana. Vanilla JS + Phaser 4.2.1 + Vite.
Plan: `docs/implementation-plan.md` (written before the split; its `counting-critter-carnival/` folder paths now mean the repo root).
Functional interfaces for presentation: `docs/counting-core-contract.md`. Design: `docs/design/`.
UI conventions and the selectors tests rely on: `docs/design/ui-contract.md`.
Ownership: Codex = characters, art, UI/UX, styles, localized copy, generator artwork. Claude = rules, controllers, session, storage, audio, wiring, tests, build/deploy config.
Do not edit the other owner's files; request changes in `docs/counting-core-contract.md`.

- Rules stay pure JS in `src/game/systems` and `src/math` (no Phaser, no DOM).
- Never hand-edit `public/assets/`; edit `scripts/generate-assets.mjs`, run `npm run assets`.
- Text goes in `src/data/localization.js` via `t('key')`.
- Test hook: `?test=1` exposes `window.__mg.app`; `?seed=N` fixes the seed; keep `data-key="fire"` selector.
- Never commit straight to `main`. Work on a feature branch in a sibling worktree
  (`../CountingCritterCarnival-claude`, `../CountingCritterCarnival-codex`); run `npm ci` in a new worktree. No push, PR or deploy without the owner's approval.
- Checks: `npm test` (pure rules), `npx playwright test -g "<name>"` (targeted), then full `npm run test:e2e` and `npm run build` once at the end.
  CI (`.github/workflows/ci.yml`) runs the same three on every pull request, on Chromium with the canvas renderer (no GPU on the runner).
- Android: Capacitor shell in `android/` (see README "Android app"; JDK 21, SDK path in the untracked `android/local.properties`). Claude owns Gradle, manifest, MainActivity, `src/native.js` and signing; Codex owns the launcher icon and splash art under `android/app/src/main/res/` (`mipmap-*`, `drawable*`, `values/colors.xml`). Never commit keystores or `keystore.properties`.
- Host the built app on its own origin (see README "Hosting"): the service worker deletes every cache starting with `ccc-` other than its own.
