# Count & Bubble: functional contract (Claude, branch `feat/critter-core`)

Pure rules and wiring that presentation code can rely on. Presentation (Codex) must not decide correctness,
scoring or when a group clears; it only renders what these interfaces hand it.

## Question (kind `count`)

Made by `createCountingService({ seed, max })` in `src/math/countingService.js` (tiers `max` 5 or 10, data in `src/data/counting.js`).

```
{ kind: 'count', id, quantity, numericAnswer (= quantity), objectType, layout: 'scatter' | 'tenFrame',
  items: [{ id, col, row, x, y }], factKey: 'count:N', topic: 'counting', difficultyValue }
```

- `objectType` is one of `felt-star | fruit-token | paper-flower | floating-shape` (nonliving only; animals are never targets).
- `x`/`y` are normalized 0..1 inside a ten-frame tray (5 columns x 2 rows). Each item owns a distinct slot, so objects never overlap.
- Item ids are deterministic per service (`c<index>-<n>`); the same seed reproduces quantities, objects, ids and layout.
- No `op`, no `displayText`, no equation, nothing that reveals the answer. Validation: `validateAnswer(q, value)` in `src/math/answerValidation.js` (count answers must be the exact positive integer).

## Controller: `CountingRoundController` (`src/game/systems/countingController.js`)

Phases: `idle` -> `counting` -> `resolving` -> `idle` ... until `groups` are resolved; the result (`victory` for Play, `complete` for Practice) is deferred until the last resolve window ends.

- `round.group`: the group on the tray (null while idle/resolving). `round.resolution`: last committed `{ token, groupId, objectType, bubbleCount, itemIds, items, points, seconds }`.
- `submit(value)` returns `correct | wrong | ignored`. Ignored (not an attempt): empty input, or any phase other than `counting` (this is the repeated-submission guard).
- A correct count of N: N destinations (`resolution.itemIds`), but exactly one score update (+`BASE_POINTS`) and one `stats.correct`.
- Events (via `round.on`): `groupShown {group}`, `resolve {resolution, points, score, streak}`, `wrong {consecutive, hint}`, `end {result}`.
  `hint` is `{ groupId, itemIds }` only in practice after 2 consecutive wrong counts (and only if the teacher hints setting is on), otherwise `null`.
- HUD-compatible fields so the shared panel works unchanged: `score streak level hearts(=0) maxHearts(=0) enemies(=[]) isPractice destroyedTotal slowTime shield wavesEnabled wave`.
  There are no hearts in counting: `maxHearts` is 0, so the hearts strip renders empty (design should hide it for `data-kind="count"`).
- Counting never enters the arithmetic weak-fact queue (`stats.weakFacts` stays empty); `topicBreakdown.count` records shown/correct.

## Session / DOM hooks

- `setup.activity === 'count'` selects Count & Bubble (not persisted; arithmetic is the default). Persisted: `setup.countMax` (5|10). Solo and practice only.
- `session.kind` is `'count' | 'arithmetic'`; the shell root has `data-kind`. Test hooks kept: `?test=1`, `window.__mg.app`, `data-key="fire"`.
- Saved sessions carry `kind` (`count`), `mode` (`count-classic | count-practice`), `topic` (`counting-5 | counting-10`).
- Panel options added to `createPlayerPanel`: `allowNegative` (false hides the sign key) and `fireLabelKey` (`count.fire` = "Send bubbles").
- Screens added: title button `data-action="count"`, screen `countSetup` (`data-count-max`, `data-choice="count-play" | "count-practice"`).
- Accessible object list: `src/ui/countingA11y.js`, a plain group of spans (`[data-count-objects]`), deliberately not a list so the total is not announced.

## Scene hooks (placeholder presentation to replace)

`src/game/scenes/CountingLayer.js` is a placeholder drawn with Phaser primitives. Keep its public methods when replacing the art:

| Method | Called when |
| --- | --- |
| `sync(round)` | every frame; shows a new group when `round.group.id` changes |
| `onResolve(resolution)` | correct answer; one bubble per `itemIds` entry, then the items pop |
| `onHint(hint)` | practice counting hint; highlight objects one by one |
| `cancelAll()` / `destroy()` | new group, scene shutdown; must kill every pending tween and remove bubbles, labels and leftover items |

`layer.stats = { launched, popped, active, groupsShown }` is asserted by `tests/e2e/counting.spec.js`; keep it accurate.
`GameplayScene` edits are limited to constructing the layer, calling `sync`, and `drawCountingPlaceholderBackdrop` (replace with the garden backdrop). Reduced motion: no travel or stagger, static confirmation.

## Shared files touched by this slice (additive, one writer at a time)

`GameplayScene.js` (4 small hooks), `playerPanel.js` (2 options), `screens.js` (title button + `countSetup`), `localization.js` (one `count.*` block; copy is placeholder), `session.js`, `main.js`, `store.js`, `questionService.js`.

## Update: hints, tutorial, reporting, audio, motion (functional, no shared-file markup yet)

Requirements for the presentation pass (Codex implements markup/copy; Claude's behavior is already in place):

- **Manual hint.** `session.requestHint(0)` (also the `H` key) asks for a counting hint. Practice only, only when the teacher allows hints, ignored while a previous hint is still playing. Returns `{status:'hint'|'ignored'}`. Add a hint button (e.g. Tilly the turtle) that calls it, shown only when `session.kind === 'count' && round.isPractice`. The rules emit `hint {hint:{groupId,itemIds}}` (manual) or `wrong {hint}` (automatic after 2 wrong); both call `CountingLayer.onHint`. `stats.hintsUsed` and `summary.hints` count hints; show it in results/teacher view if desired.
- **Counting tutorial.** `app.startCountTutorial()` starts one fixed lesson (three objects, hints on, nothing saved except `tutorialComplete`). Needs a title/How-to entry point (markup) and these localization keys (the coach line stays blank until they exist): `count.tutorial.watch` (lesson start), `count.tutorial.count` (group on tray), `count.tutorial.send` (first digit typed), `count.tutorial.success` (answered). Result screen action stays `data-action="tutorial-done"`.
- **Teacher reports.** Saved sessions have `kind` (`count`|`arithmetic`), `mode` (`count-classic`|`count-practice`), `topic` (`counting-5`|`counting-10`), `correct` (= groups counted), `attempts`, `hints`. The `teacher.session` template should branch on `kind`; for counting show groups counted and hints, not points/accuracy of facts. Counting never enters weak-fact practice.
- **Audio** (done, in `audio.js`): soft sine/triangle only. `laser` is removed (`bubble` replaces it); a `pop` plays per bubble timed to arrival (0.26 s + k x 0.28 s, matching `COUNTING.resolvePerBubble`). Keep `CountingLayer` flight at 260 ms and stagger at `COUNTING.resolvePerBubble` so sounds line up.
- **Reduced motion.** `session.settings.reducedMotion` is now saved setting OR OS preference (live), and `html.reduced-motion` follows the same rule. Read `session.settings`, not `storage.settings`, in scene/layer code.

## Update: weak-quantity practice, pause audio (functional; markup requests for Codex below)

**Weak quantities** (Count & Bubble only; separate from the arithmetic weak-fact queue, which counting never enters):

- A group counts as *missed* if any wrong count was submitted for it (once, however many tries), *clean* if it was right first time with no hint, and neutral if a hint was shown. Each missed group adds one strength to its quantity and each clean group removes one. Resolved groups are saved when the round ends, when it is paused (which includes a hidden tab or a blur) and when the child leaves to the menu, each group exactly once; a group still being counted is not saved. The tutorial and multiplayer never save. Strength is 1..3 and a quantity leaves the list at 0.
- Saved as `storage.progress.weakQuantities`: `[{ quantity: 1..10, strength: 1..3 }]`, at most 6 entries (strongest, then smallest quantity), validated on load and on every write. Recorded in Play and Practice; it never affects `practiceQuestions`.
- Practice (not Play, not the tutorial) favours the saved quantities that fit the chosen tier: weight is `1 + strength` against `1` for every other quantity, so practice stays mixed and the same quantity still never repeats back to back. Seeded rounds stay reproducible; with no weak entries the sequence is identical to before.
- Hooks for presentation: `session.weakQuantities` (the entries in use this round, `[]` when none), shell attribute `data-weak-counts="<n>"`, `summary.quantityResults` (`{ [quantity]: { missed, clean } }` for this round), `storage.clearWeakQuantities()` (also cleared by the settings reset).

**Pause and sound.** Pausing silences bubble pops that were scheduled ahead (`audio.pauseSfx()`) and remembers the ones not yet heard with the time each still had to wait; `resume()` restarts them (`audio.resumeSfx()`) so they follow the bubbles, whose tweens are frozen while paused. Pops already heard are not repeated, and leaving the session drops anything carried over (`audio.silenceSfx()`). Bubble pops are played by the session, not by the layer; the layer should not play sounds itself.

**Markup requests (Codex)**, none of them blocking the behavior above:

1. Count setup, Practice choice: when `app.storage.progress.weakQuantities` has entries for the chosen tier, a short calm line (for example "Pip will mix in 3 and 4 a little more") listing `quantity` values from the filtered list, plus a small secondary button `data-action="clear-weak-counts"` that calls `app.storage.clearWeakQuantities()` and re-renders. Neutral wording: no "weak", "wrong" or "failed" in the copy.
2. Optional: a quiet one-line mention in the Practice HUD when `data-weak-counts` is above `0`.
3. Results and teacher view for `kind === 'count'`: optional line naming the quantities practiced again (`summary.quantityResults` entries with `missed > 0`).

## Open functional request: dispose the pause dialog when leaving for the menu

Found during the default-WebGL review after rebasing the UI onto merged main
`d7d4661` (2026-10-21). The protected session/audio/test files were not edited.

Reproduction: enter Count & Bubble practice, pause, then activate the pause
dialog's `[data-action="menu"]` button. The session ends and the title appears,
but `#dialogs .backdrop` and the Paused dialog remain above it. Count & Bubble
cannot be clicked because the backdrop intercepts pointer events. This was
reproduced twice; reloading makes the saved quantity note and clear control
reachable and both work correctly.

The pause menu action currently clears `this.pauseModal` before `app.exit('menu')`
and returns `false`. Teardown therefore has no modal reference to close, and
`openModal` skips its own close when the action returns `false`.

Claude request: close/dispose the modal when exiting to the menu, including its
focus trap and handlers. Add a browser regression using the real pause/menu
buttons, then click Count & Bubble and verify the setup screen is reachable
without a reload. Preserve the resolved-group flush and pause/resume audio
behavior. This remains an open functional follow-up. The owner subsequently
requested publication of the UI branch with this known failure disclosed in
the PR; the protected implementation was not changed by design.
