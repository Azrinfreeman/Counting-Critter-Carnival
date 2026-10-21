# Design verification and integration handoff

## Standalone practice-indicator preparation — 2026-10-21

Worktree: `D:/UProject/ProjectAIVibeCode/CountingCritterCarnival-codex`, branch
`feat/design-polish`, based on standalone `main` at `7e8ce68`. The standalone main
worktree remains clean. No files in the original game were accessed or edited.
The older integration record below is historical.

The play-test fix list has not arrived. This preparation adds only a hidden
localized practice status and its presentation contract. Claude must enable it
for the forthcoming weak-quantity practice; no rule, session, storage, audio or
test source was changed. CountingLayer and all preserved selectors remain intact.

Changed files: `src/ui/playerPanel.js`, `src/data/localization.js`,
`src/styles/components.css`, `src/styles/accessibility.css`,
`docs/design/ui-contract.md`, and this review.

Chrome visual checks used the real ten-object practice tray with the indicator
explicitly enabled for review. All six cases passed: 915×412, 1280×720 and
1920×1080, each at normal settings and at 150% text + high contrast + OS reduced
motion. The hook was hidden by default in every case. There was no document
scroll, clipped indicator or offscreen control. Minimum button dimensions were
50 / 50 px at 915×412, 52.92 / 50.69 px at 1280×720, and 91.59 / 87.73 px at
1920×1080 (normal / accessibility settings). Text scaling was never bypassed.
The status has no animation. Its normal label/body contrast is 6.19:1 / 12.19:1
against the paper surface; high contrast uses yellow/white on black.

The initial full-row status squeezed the 1280×720 keys; the final composition
places it beside the entry on desktop and above it on the short phone layout.
An intermediate visual script timed out awaiting final results while source was
still changing. The unchanged final rerun passed all six cases, including real
keypad submission, pause/resume and counting results, with no console warnings
or page errors. Temporary QA scripts, JSON measurements and screenshots are in
the ignored `tmp/design-qa*` paths; existing test files were not edited.

Copy audit: all 233 English localized values, menu/setup/tutorial/settings/about/
teacher screens, counting, pause dialogs, counting results, metadata and manifest
contain no zombie, Halloween, weapon or old-project-name copy. Results and dialog
source also consume the audited dictionary. The icon, three guides, panorama,
four counting props, bubble stations and arithmetic float variants were visually
inspected: rabbit/garden hosts, nonliving craft props and round bubble bowls.
Internal filenames/scene names retained for compatibility are not visible copy.
No artwork changes or asset regeneration were needed.

Verification:

- `npm test`: 100 passed, 5 files (final rerun 923 ms).
- `npx playwright test -g "Count & Bubble"`: 14 passed (1.7 min).
- `npm run test:e2e`: final source rerun, 58 passed, 0 failed (4.4 min).
- `npm run build`: passed, 50 modules (1.42 s).
- `git diff --check`: passed.

The collaborative preview twice returned “Preview automation snapshot timed out
after 15000ms.” Visual inspection therefore used the repository's local
Playwright/Chrome workflow. Physical touch devices, screen-reader speech and
Safari/Firefox remain unverified. No push, PR or deployment was performed.

## Historical integrated design record

2026-10-21. Design branch: `feat/critter-design`, sibling worktree `MathZombieHanana-critter-codex`. All design changes are inside `counting-critter-carnival/`. The original worktree has not been edited. No PR, publishing or deployment.

Scaffold: `fe3e816209cab68b25160cfffbc5c5e270834258`.
DESIGN_CONTRACT_COMMIT: `7296f2f5cb5d73bfdc4ba63623f985f7597ec596`.
DESIGN_READY_COMMIT: `230575e620fdad23f01de731f2529f0bd340d214`.

## Delivered

Original generated SVG guides Pip, Tilly, Momo and four bird identities; nonliving counting and arithmetic props; garden panorama, backdrop, tray, bubbles and app icon. Cream/sky/mint surfaces, ink text and teal controls replace the inherited theme. Menus, selections, HUD, keypad, hints, tutorial, dialogs, settings, teacher summaries and results use the carnival presentation. Artwork remains deterministic generator output. Legacy internal aliases are retained for API/test compatibility.

Claude's counting, tutorial, hint, audio and reduced-motion commits have been cherry-picked for review. Input handlers, pure rules, tuning, persistence and configuration have no design changes. The hint button consumes Claude's optional `onHint` interface. Counting teacher summaries consume existing `kind`, `correct` and `hints` fields.

## Visual observations

- Solo and two-player layouts checked at 1280×720, 1920×1080, 2560×1600 and 915×412; four-player checked at its three supported desktop sizes. Twelve focused browser checks passed before the interrupted session.
- Ten-object tray reviewed at 150% text, high contrast and reduced motion. Countable objects remain inside the tray; guides and scenery stay outside. Deliberate hints and the fixed three-object tutorial were exercised through completion.
- At 915×412 and 150% text, counting keys remain inside the viewport without document scroll. Two-player keys were measured at about 50 px. At 1280×720 and 150%, four-player minimum key dimension was about 45 px and HUDs did not overflow. Four-player pause was clicked successfully after the final placement fix.
- Focus review found a visible 3 px ring in high contrast. Checked normal text colors exceed 4.5:1; primary button contrast is 6.35:1. Score effects retain a dark outline for contrast against the garden.
- Settings and teacher screens use bounded internal scrolling. Results hide the tutorial coach. Teacher count summaries say “Groups counted” and “Hints used.”

Screenshots: [welcome](review-title.png), [four players at 150% text](review-four-player.png), [counting at 915×412 and 150% text](review-counting-phone.png).

## Automated verification

- `npm test`: 100 passed, 5 files.
- Full `npm run test:e2e`: 53 passed, 4 failed in 3.7 minutes. The four failures were obsolete English copy expectations in the correct-answer, retry, round-end and arithmetic-tutorial tests. Requested Claude's test-only corrections; behavioral assertions must stay intact.
- Claude supplied `7cca2310fcced0a951270af6fbfb54064ed3b756`, cherry-picked as `b37a613`. All four previously failing tests then passed in the focused rerun (26.1 s), including their existing gameplay assertions. The other 53 tests were unchanged and were not repeated locally; Claude will run the complete integrated suite.
- Explicit `npm run build`: passed (50 modules).
- `git diff --check`: passed.
- Integrated commit `0ae99f1879d2079bb595c097d6a9634ae112c624`: 100 unit tests passed. Its first full browser run had one startup-splash failure; six focused splash runs passed, then a second complete run passed all 57 tests (3.4 min) at the same unchanged commit. A delayed-image experiment subsequently reproduced a race between the splash auto-close and the test's load wait. Claude added an explicit held-splash test mode and a regression test in a separate functional/test commit; no design source was changed.
- Final integrated commit `a710c20254dfbbe1d497d40620ef887f1d758bb9`: **100 unit tests passed; full e2e 58 passed, 0 failed (3.2 min); explicit build passed (935 ms)**, reported by Claude. The two splash tests also passed five repetitions each. The original intermittent failure's cause cannot be proven because its artifacts were overwritten; the reproduced timing race is now covered deterministically. The design worktree includes this commit. Its only changes after visual acceptance are the held-splash hook and tests; normal splash timing and visual source are unchanged.

## Shared files changed by design

All paths below are relative to this app:

- `scripts/generate-assets.mjs`, generated `public/assets/**`, `public/icon.svg`.
- `src/data/localization.js`.
- `src/game/assets.js`, `src/game/background/GraveyardBackdrop.js`, `src/game/effects/bursts.js`, `src/game/entities/CreatureView.js`.
- `src/game/scenes/CountingLayer.js`, `src/game/scenes/GameplayScene.js` (presentation only).
- `src/styles/base.css`, `layout.css`, `components.css`, `accessibility.css`.
- `src/ui/playerPanel.js`, `src/ui/screens.js`.
- `docs/design/design-spec.md`, `asset-spec.md`, `ui-contract.md`, this review and its screenshots.

## Remaining acceptance

Claude integrated the design as `0ae99f1879d2079bb595c097d6a9634ae112c624`. The design worktree was advanced to that exact integration commit for a second playable visual review. Its app tree matches the ready commit. The ten-object tray, deliberate hint, high contrast and 150% text passed at 1280×720. Two-player arithmetic passed at 915×412 and 150% text with readable equation mirrors, no clipped keys or page scroll, and independent real clicks producing entries `2` and `3`. No further visual corrections were required. See [integrated ten-object hint](review-integrated-ten-hc.png) and [integrated two-player phone](review-integrated-two-phone.png).

Physical simultaneous multi-touch, screen-reader speech and Safari/Firefox remain unverified; automated pointer coverage and Chrome checks do not replace those device checks. Four-player on 915×412 remains intentionally gated by the existing size requirement. English is the only supplied locale.

The collaborative preview returned “Preview automation evaluate timed out after 15000ms” and “No preview automation host is available”; final screenshots and pause/phone checks used a temporary Playwright script, removed after review.
