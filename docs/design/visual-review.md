# Design verification and integration handoff

## Publication verification — 2026-10-21

The owner explicitly requested finishing the checks and publishing the design
branch after the pause-menu failure below had been reported. Merged main is
still `d7d4661`; no functional fix has been incorporated. The PR must disclose
the failure and the open request in `docs/counting-core-contract.md`.

A fresh `npm ci` first failed with Windows `EPERM` unlinking the Rolldown native
binding while this worktree's own Vite server held it open. After verifying and
stopping that server, `npm ci` succeeded (58 s). It reported the same two existing
high-severity audit findings; the lockfile and dependencies were not changed.
`npm test` passed all 135 tests in 6 files (1.31 s). The targeted
`quantity|pause|setup` pass had 4 passed, 0 failed (1.1 min), and the single full
e2e run had 62 passed, 0 failed (5.4 min), on port 4174. The final
`npm run build` passed (51 modules, 17.53 s); Vite reported slow plugin callback
timings, not a build failure. `git diff --check` passed.

The collaborative preview again returned the same snapshot timeout twice.
Local Chrome review used the real dev server, the default WebGL renderer
(type 2, GL present, no override), seeded quantity 6, and ordinary keypad/menu
controls. Two pops preceded pause; four were held and scheduled once on resume.
The real SFX output contained four nonzero audio envelopes (peak RMS 0.041).
The six-object miscount persisted, the setup note named 6, clearing removed the
note and stored list, and the HUD indicator followed positive/zero weak counts.
The pause-to-menu dialog leak was reproduced twice. Reload was used only to
continue the independent note/clear/HUD checks. This is one distinct failing
manual check, not an all-passing browser review. There were no console warnings
or page errors.

The earlier publication hold below describes the previous request's condition;
the owner's latest instruction authorizes publishing with this issue disclosed.
No fix was made to protected files, and no main push, merge or deployment is
authorized.

## Rebase onto merged main and WebGL review — 2026-10-21

PR #1 merged as `d7d4661`. The design branch was rebased onto that main, replaying
only `d260d31` and `50bb647`; duplicate functional commit `17d978d` was dropped.
The requested `17d978d` cutoff would also have excluded its UI ancestor
`d260d31`, so the rebase todo explicitly selected both UI commits. Rebase had no
conflicts. Protected audio/session/config/math/storage/test/CI files match main.
The source of the functional hooks is now merged main, including `752b57f`.
Earlier local-integration records below are historical; their old pause-audio
silence behavior is superseded by main's remaining-pop resume behavior.

Validation after `npm ci`:

- `npm test`: 135 passed, 6 files (937 ms).
- `npx playwright test -g "quantity|pause|setup"`: 4 passed (48.1 s).
- `npm run test:e2e`: 62 passed, 0 failed (3.6 min), using port 4174.
- `npm run build`: passed, 51 modules (2.01 s).
- `git diff --check`: passed.
- `npm ci` completed; npm reported 2 existing high-severity dependency
  vulnerabilities. Dependencies and lockfile were not changed.

The collaborative browser twice returned “Preview automation snapshot timed out
after 15000ms”, so the dev-server UI review used local Chrome through Playwright
without importing the e2e helpers, without a canvas override, and without
altering generated questions. Seed 8 naturally produces six objects at tier 10.
The actual renderer reported type 2, a live WebGL context, no renderer override,
and reduced motion off.

Typing 5 then 6 for that six-object group persisted quantity 6 on pause. Two pops
had already played; pause held the other four, silenced active voices and froze
the bubbles. Resume scheduled exactly four voices and emptied the held queue.
An analyser on the real SFX output measured exactly four nonzero sound envelopes
after resume (peak RMS about 0.042), confirming neither silence nor repeated
pops. The normal audio output route stayed connected. This verifies browser
audio output, not physical speaker/listener testing.

**Manual-flow failure:** Pause → Main menu leaves the Paused modal/backdrop over
the title after `app.session` becomes null. It blocks the Count & Bubble button.
This is a functional lifecycle issue present in main's unchanged session code;
the request and exact reproduction are in `docs/counting-core-contract.md`.
No protected implementation or tests were edited. Reload is only a review
workaround, not a fix. Reproduced twice. After reloading, setup showed
“Practice will mix in 6 a little more.” and the clear button. Clearing produced
`storage.progress.weakQuantities === []`, hid the note and restored focus to the
Practice choice. The practice indicator showed with `data-weak-counts="1"` and
was hidden with `data-weak-counts="0"`. There were no page errors or console
warnings. The original unhandled pointer-interception timeout and the final
two explicit reproductions are the same single functional failure.

The isolated browser review recorded one failing check (the pause-menu flow);
the supplied automated suites all passed. Local evidence is in ignored
`tmp/webgl-review/report.json`, `saved-note.png` and `pause-menu-blocker.png`.

Because the requested browser flow did not pass, no branch push or PR creation
is authorized by the task's “if all of it passes” condition. No main push,
merge or deployment was performed.

## Connected quantity-practice review — 2026-10-21

Claude's functional commit `2d9c98b` was cherry-picked unchanged as `17d978d`
onto `feat/design-polish`. It provides saved quantities, weighted practice,
session attributes and the pause-audio correction. Only that functional commit
was integrated; unrelated CI/hosting work was outside this review.

Presentation now completes the markup requests in the functional contract:

- Count setup names quantities for the selected range, in ascending order, with
  neutral localized copy. Changing 1–5 / 1–10 immediately refreshes the note.
- The secondary reset control calls Claude's existing API, explains that both
  ranges return to an even mix, and restores focus to the Practice choice.
- The static practice indicator follows the supplied shell attributes. It shows
  in counting practice with saved quantities in range and remains absent from
  Play, the tutorial, arithmetic practice, empty practice and out-of-range-only
  practice. No current quantity or answer is shown in the indicator.

The optional result/teacher quantity lines were not added. Existing counting
summaries and teacher hint reports remain in place. Design changed only
`src/ui/screens.js`, `src/ui/playerPanel.js`, `src/data/localization.js`,
`src/styles/components.css`, `src/styles/accessibility.css`,
`docs/design/ui-contract.md` and this review. No functional or test file was
hand-edited; CountingLayer APIs/statistics and all preserved selectors are intact.

The collaborative browser worked for this review. All six ten-object layouts
passed at 915×412, 1280×720 and 1920×1080, each at 100% text and at 150% text with
high contrast and reduced motion. No offscreen keys or document scroll; minimum
button dimensions were 50/50, 52.93/50.70 and 91.59/87.73 px respectively. Setup
uses bounded card scrolling at small sizes and large text. Both tier notes,
reset, focus restoration and all five hidden states were exercised. A real
keypad submission of 10 in the connected practice mode produced one correct
answer, score 10, and layer stats `{ launched:10, popped:10, active:0,
groupsShown:1 }`, then results. The six cases use Claude's actual shell data;
the indicator was not manually enabled.

All 236 localized values passed the old-theme wording scan. New copy is neutral;
no artwork changes or generated asset edits were needed. Browser screenshots are
saved in the local T3 browser-artifacts directory. Screen-reader speech and
physical touch devices remain unverified.

Verification:

- `npm test`: 131 passed, 6 files (682 ms).
- `npx playwright test -g "weak quantities|pause cancels|Count & Bubble"`:
  16 passed (2.6 min).
- The first complete-suite command could not start because Claude's separate
  test run occupied port 4174. That process was left running; this is a startup
  conflict, not a test failure. After it released the port, the retry passed:
  `npm run test:e2e`: **60 passed, 0 failed (4.1 min)**.
- `npm run build`: passed, 51 modules (1.74 s).
- `git diff --check`: passed.

No push, PR or deployment. Main and the original game remain untouched. The
user's separate play-test fix list has not been supplied; this completes the
available integration/presentation requests.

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
