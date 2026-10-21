import { COUNT_MAX_OPTIONS, WEAK_QUANTITIES } from '../data/counting.js';

/**
 * Pure weak-quantity bookkeeping for Count & Bubble. No Phaser, no DOM, no storage access.
 * Entries are `{ quantity, strength }`: quantity is a whole number from 1 to the largest count tier,
 * strength is 1..WEAK_QUANTITIES.maxStrength. This is deliberately separate from the arithmetic weak-fact
 * queue (`progress.practiceQuestions`): counting never enters that queue and these never enter practice facts.
 */
const MAX_QUANTITY = Math.max(...COUNT_MAX_OPTIONS);
const MAX_INPUT = 200; // never walk an unbounded saved list

/** Validates untrusted data (saved JSON, caller input). Always returns a fresh, deduplicated, capped list. */
export function sanitizeWeakQuantities(list) {
  if (!Array.isArray(list)) return [];
  const byQuantity = new Map();
  for (const entry of list.slice(0, MAX_INPUT)) {
    if (!entry || typeof entry !== 'object') continue;
    const { quantity, strength } = entry;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) continue;
    if (!Number.isFinite(strength)) continue;
    const s = Math.min(WEAK_QUANTITIES.maxStrength, Math.round(strength));
    if (s < 1) continue;
    byQuantity.set(quantity, Math.max(s, byQuantity.get(quantity) ?? 0));
  }
  return [...byQuantity]
    .map(([quantity, strength]) => ({ quantity, strength }))
    .sort((a, b) => b.strength - a.strength || a.quantity - b.quantity)
    .slice(0, WEAK_QUANTITIES.maxEntries);
}

/**
 * Folds one finished round into the saved list.
 * `results` is `{ [quantity]: { missed, clean } }` (group counts): a group is `missed` if any wrong count was
 * submitted for it, `clean` if it was counted right first time without a hint; assisted groups are neutral.
 * Each missed group adds one strength, each clean group removes one; strength 0 leaves the list.
 */
export function recordCountResults(list, results) {
  const strength = new Map(sanitizeWeakQuantities(list).map((e) => [e.quantity, e.strength]));
  for (const [key, r] of Object.entries(results && typeof results === 'object' ? results : {})) {
    const quantity = Number(key);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY || !r || typeof r !== 'object') continue;
    const missed = Math.max(0, Math.floor(Number(r.missed) || 0));
    const clean = Math.max(0, Math.floor(Number(r.clean) || 0));
    const next = Math.min(WEAK_QUANTITIES.maxStrength, Math.max(0, (strength.get(quantity) ?? 0) + missed - clean));
    if (next > 0) strength.set(quantity, next); else strength.delete(quantity);
  }
  return sanitizeWeakQuantities([...strength].map(([quantity, s]) => ({ quantity, strength: s })));
}

/** The saved quantities that can appear at this tier (`max` 5 or 10). */
export function weakInRange(list, max) {
  return sanitizeWeakQuantities(list).filter((e) => e.quantity <= max);
}

/** Relative practice weight of one quantity: 1 normally, higher while it is flagged weak. */
export function quantityWeight(weak, quantity) {
  const hit = weak.find((e) => e.quantity === quantity);
  return 1 + (hit ? WEAK_QUANTITIES.weightPerStrength * hit.strength : 0);
}

/** Picks one of `choices` with weak quantities favoured. Consumes exactly one `rng.next()`. */
export function pickWeighted(rng, choices, weak) {
  const weights = choices.map((q) => quantityWeight(weak, q));
  let r = rng.next() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < choices.length; i++) {
    r -= weights[i];
    if (r < 0) return choices[i];
  }
  return choices[choices.length - 1];
}
