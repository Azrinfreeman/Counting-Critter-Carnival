import { describe, it, expect, afterEach } from 'vitest';
import { createCountingService } from '../../src/math/countingService.js';
import {
  pickWeighted, quantityWeight, recordCountResults, sanitizeWeakQuantities, weakInRange,
} from '../../src/math/weakQuantities.js';
import { createRng } from '../../src/math/seededRandom.js';
import { CountingRoundController } from '../../src/game/systems/countingController.js';
import { buildSummary } from '../../src/game/systems/summary.js';
import { _defaultsForTests, _parseForTests, storage } from '../../src/storage/store.js';
import { WEAK_QUANTITIES } from '../../src/data/counting.js';

const quantities = (svc, n) => Array.from({ length: n }, () => svc.next().quantity);
const share = (list, q) => list.filter((x) => x === q).length / list.length;

describe('weak-quantity sanitizing', () => {
  it('keeps whole quantities 1-10 with strength 1-3 and drops everything else', () => {
    const out = sanitizeWeakQuantities([
      { quantity: 4, strength: 2 }, { quantity: 0, strength: 1 }, { quantity: 11, strength: 1 }, { quantity: 2.5, strength: 1 },
      { quantity: '3', strength: 1 }, { quantity: 6, strength: 0 }, { quantity: 7, strength: -2 }, { quantity: 8, strength: NaN },
      { quantity: 9, strength: Infinity }, null, 'x', 7, { quantity: 5 }, { strength: 2 },
    ]);
    expect(out).toEqual([{ quantity: 4, strength: 2 }]);
  });

  it('clamps strength, rounds it, strips unknown fields and deduplicates by the strongest entry', () => {
    const out = sanitizeWeakQuantities([
      { quantity: 3, strength: 99, extra: 'x', question: { displayText: 'no' } },
      { quantity: 3, strength: 1 }, { quantity: 5, strength: 1.6 }, { quantity: 6, strength: 1.4 },
    ]);
    expect(out).toEqual([{ quantity: 3, strength: 3 }, { quantity: 5, strength: 2 }, { quantity: 6, strength: 1 }]);
  });

  it('caps the list, keeping the strongest then the smallest quantities', () => {
    const all = Array.from({ length: 10 }, (_, k) => ({ quantity: k + 1, strength: k >= 8 ? 3 : 1 }));
    const out = sanitizeWeakQuantities(all);
    expect(out).toHaveLength(WEAK_QUANTITIES.maxEntries);
    expect(out.map((e) => e.quantity)).toEqual([9, 10, 1, 2, 3, 4]);
  });

  it('rejects non-arrays and bounds the amount of input it will walk', () => {
    for (const bad of [null, undefined, 'x', 5, {}, { length: 3 }]) expect(sanitizeWeakQuantities(bad)).toEqual([]);
    const huge = Array.from({ length: 100000 }, () => ({ quantity: 4, strength: 1 }));
    expect(sanitizeWeakQuantities(huge)).toEqual([{ quantity: 4, strength: 1 }]);
    const input = [{ quantity: 4, strength: 2 }];
    expect(sanitizeWeakQuantities(input)).not.toBe(input);
    expect(sanitizeWeakQuantities(input)[0]).not.toBe(input[0]);
  });

  it('weakInRange hides quantities that the current tier cannot show', () => {
    const list = [{ quantity: 8, strength: 3 }, { quantity: 2, strength: 1 }];
    expect(weakInRange(list, 5)).toEqual([{ quantity: 2, strength: 1 }]);
    expect(weakInRange(list, 10)).toHaveLength(2);
  });
});

describe('recording a finished round', () => {
  it('a missed group adds strength, a clean group removes it, and zero leaves the list', () => {
    let list = recordCountResults([], { 4: { missed: 1, clean: 0 } });
    expect(list).toEqual([{ quantity: 4, strength: 1 }]);
    list = recordCountResults(list, { 4: { missed: 1, clean: 0 } });
    expect(list).toEqual([{ quantity: 4, strength: 2 }]);
    list = recordCountResults(list, { 4: { missed: 0, clean: 1 } });
    expect(list).toEqual([{ quantity: 4, strength: 1 }]);
    list = recordCountResults(list, { 4: { missed: 0, clean: 5 } });
    expect(list).toEqual([]);
  });

  it('never exceeds the strength or entry caps, however many misses arrive', () => {
    const list = recordCountResults([], { 3: { missed: 50, clean: 0 } });
    expect(list).toEqual([{ quantity: 3, strength: WEAK_QUANTITIES.maxStrength }]);
    const many = Object.fromEntries(Array.from({ length: 10 }, (_, k) => [k + 1, { missed: 1, clean: 0 }]));
    expect(recordCountResults([], many)).toHaveLength(WEAK_QUANTITIES.maxEntries);
  });

  it('a quantity that was not shown this round keeps its strength', () => {
    const list = [{ quantity: 7, strength: 2 }];
    expect(recordCountResults(list, { 3: { missed: 0, clean: 2 } })).toEqual(list);
    expect(recordCountResults(list, {})).toEqual(list);
  });

  it('ignores malformed results instead of throwing', () => {
    const list = [{ quantity: 2, strength: 1 }];
    const bad = {
      0: { missed: 1 }, 11: { missed: 1 }, x: { missed: 1 }, 5: null, 6: 'no', 7: { missed: -3, clean: NaN }, 8: { missed: 'a', clean: {} },
    };
    expect(recordCountResults(list, bad)).toEqual(list);
    for (const results of [null, undefined, 'x', 4, []]) expect(recordCountResults(list, results)).toEqual(list);
    expect(recordCountResults('garbage', { 4: { missed: 1, clean: 0 } })).toEqual([{ quantity: 4, strength: 1 }]);
  });

  it('does not mutate its inputs', () => {
    const list = Object.freeze([Object.freeze({ quantity: 2, strength: 1 })]);
    const results = Object.freeze({ 2: Object.freeze({ missed: 1, clean: 0 }) });
    expect(recordCountResults(list, results)).toEqual([{ quantity: 2, strength: 2 }]);
  });
});

describe('weighted practice generation (seeded)', () => {
  const weak = [{ quantity: 4, strength: 3 }];

  it('without usable weak entries the sequence is exactly the unweighted one', () => {
    const base = quantities(createCountingService({ seed: 21, max: 10 }), 60);
    expect(quantities(createCountingService({ seed: 21, max: 10, weak: [] }), 60)).toEqual(base);
    expect(quantities(createCountingService({ seed: 21, max: 10, weak: undefined }), 60)).toEqual(base);
    expect(quantities(createCountingService({ seed: 21, max: 10, weak: 'junk' }), 60)).toEqual(base);
    // A weak 8 does not exist in the 1-5 tier, so it changes nothing there.
    const tier5 = quantities(createCountingService({ seed: 21, max: 5 }), 60);
    expect(quantities(createCountingService({ seed: 21, max: 5, weak: [{ quantity: 8, strength: 3 }] }), 60)).toEqual(tier5);
  });

  it('is reproducible for a seed and differs from the unweighted sequence', () => {
    const a = quantities(createCountingService({ seed: 5, max: 10, weak }), 80);
    expect(quantities(createCountingService({ seed: 5, max: 10, weak }), 80)).toEqual(a);
    expect(a).not.toEqual(quantities(createCountingService({ seed: 5, max: 10 }), 80));
  });

  it('brings the weak quantity back clearly more often while every quantity stays possible', () => {
    const plain = quantities(createCountingService({ seed: 8, max: 10 }), 3000);
    const boosted = quantities(createCountingService({ seed: 8, max: 10, weak }), 3000);
    expect(share(boosted, 4)).toBeGreaterThan(share(plain, 4) * 2);
    expect(share(boosted, 4)).toBeLessThan(0.5); // practice stays mixed, not a drill of one number
    expect(new Set(boosted).size).toBe(10);
  });

  it('a stronger weakness is favoured more, and the weighting never repeats a quantity back to back', () => {
    const at = (strength) => share(quantities(createCountingService({ seed: 8, max: 10, weak: [{ quantity: 4, strength }] }), 3000), 4);
    expect(at(1)).toBeLessThan(at(2));
    expect(at(2)).toBeLessThan(at(3));
    const seq = quantities(createCountingService({ seed: 2, max: 5, weak: [{ quantity: 3, strength: 3 }] }), 500);
    seq.slice(1).forEach((q, i) => expect(q).not.toBe(seq[i]));
  });

  it('keeps the guided tutorial sequence fixed even with weak entries', () => {
    const svc = createCountingService({ seed: 5, max: 5, sequence: [3], weak: [{ quantity: 1, strength: 3 }] });
    expect(quantities(svc, 5)).toEqual([3, 3, 3, 3, 3]);
  });

  it('pickWeighted consumes one random number and stays inside the choices', () => {
    const rng = createRng(1);
    let calls = 0;
    const counted = { next: () => { calls += 1; return rng.next(); } };
    const choices = [1, 2, 3];
    for (let i = 0; i < 50; i++) expect(choices).toContain(pickWeighted(counted, choices, weak));
    expect(calls).toBe(50);
    expect(quantityWeight(weak, 4)).toBe(1 + WEAK_QUANTITIES.weightPerStrength * 3);
    expect(quantityWeight(weak, 5)).toBe(1);
  });
});

describe('round statistics feed weak quantities', () => {
  const play = (steps, { mode = 'practice', hints = true } = {}) => {
    const r = new CountingRoundController({
      mode, hints, groups: steps.length, questionService: createCountingService({ seed: 11, max: 10 }),
    });
    const shown = [];
    for (const step of steps) {
      for (let i = 0; i < 40 && !r.group; i++) r.update(0.1);
      const q = r.group;
      shown.push(q.quantity);
      step(r, q);
      for (let i = 0; i < 100 && r.phase === 'resolving'; i++) r.update(0.1);
    }
    return { r, shown };
  };
  const right = (r, q) => r.submit(q.quantity);
  const wrongThenRight = (r, q) => { r.submit(q.quantity + 1); r.submit(q.quantity); };
  const wrongThreeTimes = (r, q) => {
    for (let i = 0; i < 3; i++) r.submit(q.quantity + 1);
    r.submit(q.quantity);
  };

  it('a group that needed several tries counts as one miss; a first-time answer is clean', () => {
    const { r, shown } = play([wrongThreeTimes, right, wrongThenRight, right]);
    const expected = {};
    ['missed', 'clean', 'missed', 'clean'].forEach((kind, i) => {
      expected[shown[i]] ??= { missed: 0, clean: 0 };
      expected[shown[i]][kind] += 1;
    });
    expect(buildSummary(r).quantityResults).toEqual(expected);
    expect(r.stats.attempts).toBe(4 + 1 + 2 + 1); // every submission still counts as an attempt
    expect(r.stats.weakFacts).toEqual({}); // never the arithmetic weak-fact queue
  });

  it('a hint-assisted group is neutral', () => {
    const { r, shown } = play([(round, q) => { round.requestHint(); round.submit(q.quantity); }]);
    expect(buildSummary(r).quantityResults[shown[0]]).toEqual({ missed: 0, clean: 0 });
  });

  it('the summary copies the results, and arithmetic summaries report none', () => {
    const { r } = play([right]);
    const summary = buildSummary(r);
    summary.quantityResults[99] = { missed: 9, clean: 9 };
    expect(r.stats.quantityResults[99]).toBeUndefined();
    const arithmetic = {
      stats: {
        weakFacts: {}, topicBreakdown: {}, factResults: {}, correct: 0, attempts: 0, responseSamples: 0, totalResponseTime: 0,
      },
    };
    expect(buildSummary(arithmetic).quantityResults).toEqual({});
  });

  it('a miscounted quantity returns more often in the next practice round, then fades once counted cleanly', () => {
    // Round 1: the child miscounts every group once.
    const first = play([wrongThenRight, wrongThenRight, wrongThenRight], { mode: 'classic' });
    let saved = recordCountResults([], buildSummary(first.r).quantityResults);
    expect(saved.map((e) => e.quantity).sort()).toEqual([...new Set(first.shown)].sort());
    const timesShown = (q) => first.shown.filter((x) => x === q).length;
    saved.forEach((e) => expect(e.strength).toBe(Math.min(WEAK_QUANTITIES.maxStrength, timesShown(e.quantity))));
    // Practice now favours them.
    const weakQs = saved.map((e) => e.quantity);
    const count = (weakList) => quantities(createCountingService({ seed: 4, max: 10, weak: weakList }), 2000)
      .filter((q) => weakQs.includes(q)).length;
    expect(count(saved)).toBeGreaterThan(count([]));
    // Counting them cleanly retires them.
    saved = recordCountResults(saved, Object.fromEntries(weakQs.map((q) => [q, { missed: 0, clean: timesShown(q) }])));
    expect(saved).toEqual([]);
  });
});

describe('weak-quantity persistence and reset', () => {
  const save = (progress) => _parseForTests(JSON.stringify({ v: 2, progress }));
  afterEach(() => storage.resetAll());

  it('is empty by default, also for older saves without the field', () => {
    expect(_defaultsForTests().progress.weakQuantities).toEqual([]);
    expect(save({ tutorialComplete: true }).progress.weakQuantities).toEqual([]);
    expect(_parseForTests(JSON.stringify({ v: 1 })).progress.weakQuantities).toEqual([]);
  });

  it('validates and caps what is loaded from a save', () => {
    const out = save({
      weakQuantities: [
        { quantity: 4, strength: 9, junk: 1 }, { quantity: 40, strength: 1 }, { quantity: 'a', strength: 1 }, null,
        ...Array.from({ length: 10 }, (_, k) => ({ quantity: k + 1, strength: 1 })),
      ],
    }).progress.weakQuantities;
    expect(out).toHaveLength(WEAK_QUANTITIES.maxEntries);
    expect(out[0]).toEqual({ quantity: 4, strength: 3 });
    expect(out.every((e) => Object.keys(e).sort().join() === 'quantity,strength')).toBe(true);
    for (const bad of ['x', 7, {}, [[]]]) expect(save({ weakQuantities: bad }).progress.weakQuantities).toEqual([]);
  });

  it('is kept apart from the arithmetic practice queue', () => {
    const out = save({
      practiceQuestions: [{ kind: 'count', quantity: 4, numericAnswer: 4, factKey: 'count:4', displayText: '4', op: 'add' }],
      weakQuantities: [{ quantity: 4, strength: 1 }],
    }).progress;
    expect(out.practiceQuestions).toEqual([]);
    expect(out.weakQuantities).toEqual([{ quantity: 4, strength: 1 }]);
  });

  it('survives a save/load round trip unchanged', () => {
    storage.setWeakQuantities([{ quantity: 6, strength: 2 }, { quantity: 3, strength: 1 }]);
    const reloaded = save(JSON.parse(JSON.stringify(storage.progress)));
    expect(reloaded.progress.weakQuantities).toEqual(storage.progress.weakQuantities);
  });

  it('setWeakQuantities sanitizes; clearWeakQuantities and resetAll empty it without touching other progress', () => {
    storage.setTutorialComplete(true);
    storage.setWeakQuantities([{ quantity: 6, strength: 7 }, { quantity: 99, strength: 1 }]);
    expect(storage.progress.weakQuantities).toEqual([{ quantity: 6, strength: 3 }]);
    storage.clearWeakQuantities();
    expect(storage.progress.weakQuantities).toEqual([]);
    expect(storage.progress.tutorialComplete).toBe(true);
    storage.setWeakQuantities([{ quantity: 2, strength: 1 }]);
    storage.resetAll();
    expect(storage.progress.weakQuantities).toEqual([]);
    expect(storage.progress.tutorialComplete).toBe(false);
  });
});
