import { describe, it, expect } from 'vitest';
import { AudioEngine } from '../../src/game/audio.js';
import { effectiveSettings } from '../../src/game/motion.js';
import { DEFAULT_SETTINGS } from '../../src/data/defaults.js';

/** Minimal Web Audio double that records every oscillator it is asked to play and when it is stopped. */
function fakeEngine(settings = {}) {
  const played = [];
  const param = () => ({
    setValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, linearRampToValueAtTime() {}, value: 1,
  });
  const engine = new AudioEngine(() => ({ ...DEFAULT_SETTINGS, ...settings }));
  engine.ctx = {
    state: 'running', currentTime: 0,
    createOscillator() {
      const rec = { stopAt: null };
      const osc = {
        type: 'sine', frequency: param(), connect() {},
        start(t) { rec.type = osc.type; rec.start = t; played.push(rec); },
        stop(t) { rec.stopAt = rec.stopAt === null ? t : Math.min(rec.stopAt, t); },
      };
      return osc;
    },
    createGain() { return { gain: param(), connect() {} }; },
  };
  engine.sfxGain = {}; engine.musicGain = {};
  return { engine, played };
}

const SOUNDS = ['click', 'correct', 'bubble', 'pop', 'wrong', 'escape', 'levelUp', 'power', 'victory', 'defeat', 'tick'];

describe('audio character', () => {
  it('uses only soft waveforms: no square or sawtooth tones for any sound', () => {
    const { engine, played } = fakeEngine();
    SOUNDS.forEach((s) => engine.play(s));
    expect(played.length).toBeGreaterThan(SOUNDS.length);
    expect(played.every((p) => p.type === 'sine' || p.type === 'triangle')).toBe(true);
  });

  it('plays one pop per bubble, staggered from the arrival time', () => {
    const { engine, played } = fakeEngine();
    engine.playRepeated('pop', 6, 0.28, 0.26);
    expect(played).toHaveLength(6);
    expect(played.map((p) => Number(p.start.toFixed(2)))).toEqual([0.26, 0.54, 0.82, 1.1, 1.38, 1.66]);
  });

  it('respects the sound-effects setting', () => {
    const { engine, played } = fakeEngine({ sfxOn: false });
    SOUNDS.forEach((s) => engine.play(s));
    expect(played).toHaveLength(0);
  });

  it('ignores unknown sound names, including the removed weapon sound', () => {
    const { engine, played } = fakeEngine();
    engine.play('laser');
    expect(played).toHaveLength(0);
  });
});

describe('pause silences scheduled sounds', () => {
  const live = (played, at) => played.filter((p) => p.stopAt > at);

  it('stops pops that are scheduled but have not sounded yet, and keeps none queued', () => {
    const { engine, played } = fakeEngine();
    engine.playRepeated('pop', 6, 0.28, 0.26); // pops at 0.26 ... 1.66 s
    engine.ctx.currentTime = 0.5; // paused after the first pop has sounded
    engine.silenceSfx();
    const stillScheduled = played.filter((p) => p.start > 0.5);
    expect(stillScheduled).toHaveLength(5);
    stillScheduled.forEach((p) => expect(p.stopAt).toBeLessThanOrEqual(0.5)); // cancelled before they ever start
    expect(engine.voices.size).toBe(0);
  });

  it('fades out a pop that is sounding instead of leaving it to finish', () => {
    const { engine, played } = fakeEngine();
    engine.play('pop');
    engine.ctx.currentTime = 0.02; // mid-pop (it lasts 0.09 s)
    engine.silenceSfx();
    expect(played[0].stopAt).toBeLessThan(0.02 + 0.05);
  });

  it('does not replay anything on resume: later sounds are only what is played afterwards', () => {
    const { engine, played } = fakeEngine();
    engine.playRepeated('pop', 4, 0.28, 0.26);
    engine.ctx.currentTime = 0.3;
    engine.silenceSfx();
    const before = played.length;
    engine.ctx.currentTime = 10; // a long pause, then resume
    engine.silenceSfx(); // nothing left to silence or restart
    expect(played).toHaveLength(before);
    expect(live(played, 10)).toHaveLength(0);
    engine.play('click'); // new sounds still work after a pause
    expect(played).toHaveLength(before + 1);
    expect(engine.voices.size).toBe(1);
  });

  it('pendingOnly cancels queued pops but lets a sounding tone finish (leaving the round)', () => {
    const { engine, played } = fakeEngine();
    engine.play('click');
    engine.playRepeated('pop', 3, 0.28, 0.26);
    engine.ctx.currentTime = 0.02;
    engine.silenceSfx({ pendingOnly: true });
    expect(played[0].stopAt).toBeGreaterThan(0.05); // the click is untouched
    played.slice(1).forEach((p) => expect(p.stopAt).toBeLessThanOrEqual(0.02));
  });

  it('forgets tones that already finished, so the tracker cannot grow without bound', () => {
    const { engine } = fakeEngine();
    for (let i = 0; i < 200; i++) { engine.ctx.currentTime = i; engine.play('click'); }
    expect(engine.voices.size).toBeLessThanOrEqual(2);
  });

  it('is safe before the audio context exists and never tracks music tones', () => {
    expect(() => new AudioEngine(() => DEFAULT_SETTINGS).silenceSfx()).not.toThrow();
    const { engine } = fakeEngine();
    engine.tone(440, 0.3, { bus: 'music' });
    expect(engine.voices.size).toBe(0);
  });
});

describe('reduced motion', () => {
  it('turns on from the OS preference without modifying the saved setting', () => {
    const saved = { ...DEFAULT_SETTINGS, reducedMotion: false };
    const effective = effectiveSettings(saved, true);
    expect(effective.reducedMotion).toBe(true);
    expect(saved.reducedMotion).toBe(false);
    expect(effective).not.toBe(saved);
  });

  it('returns the stored settings object when the OS does not ask, or the setting is already on', () => {
    const saved = { ...DEFAULT_SETTINGS };
    expect(effectiveSettings(saved, false)).toBe(saved);
    const on = { ...DEFAULT_SETTINGS, reducedMotion: true };
    expect(effectiveSettings(on, true)).toBe(on);
    expect(effectiveSettings(on, false).reducedMotion).toBe(true);
  });
});
