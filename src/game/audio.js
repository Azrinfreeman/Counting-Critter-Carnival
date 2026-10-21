/**
 * Web Audio routing with generated sounds (no audio files, so nothing to license).
 * The context is created only after the first user gesture; autoplay rejection is never fatal.
 */
const NOTE = (n) => 440 * 2 ** ((n - 9) / 12); // n = semitones above C4
// Major pentatonic: a bright, gentle garden-carnival loop.
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14];
const SILENCE_FADE = 0.02; // seconds: sounding tones fade out instead of clicking off

export class AudioEngine {
  constructor(getSettings) {
    this.getSettings = getSettings;
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.wantMusic = false;
    this.voices = new Set(); // sound-effect tones that are scheduled or still sounding, so pause can silence them
    this.queued = []; // delayed sounds { name, at } not yet due, so pause can carry them over
    this.held = []; // sounds { name, remaining } carried across a pause, restarted by resumeSfx()
  }

  /** Call from any pointer/key handler. Safe to call repeatedly. */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain.connect(this.master);
        this.musicGain.connect(this.master);
        this.master.connect(this.ctx.destination);
        this.applySettings();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.wantMusic) this.startMusic();
    } catch { /* audio unavailable: play silently */ }
  }

  /** The app went to the background: freeze the audio clock so nothing scheduled is heard late. unlock() resumes it. */
  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  get ready() { return !!this.ctx && this.ctx.state === 'running'; }

  applySettings() {
    if (!this.ctx) return;
    const s = this.getSettings();
    this.sfxGain.gain.value = s.sfxOn ? s.sfxVolume : 0;
    this.musicGain.gain.value = s.musicOn ? s.musicVolume * 0.35 : 0;
  }

  tone(freq, dur, { type = 'sine', vol = 0.3, slideTo = null, delay = 0, bus = 'sfx' } = {}) {
    if (!this.ready) return;
    const s = this.getSettings();
    if (bus === 'sfx' && !s.sfxOn) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(bus === 'music' ? this.musicGain : this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
    if (bus === 'sfx') {
      for (const v of this.voices) if (v.end <= this.ctx.currentTime) this.voices.delete(v);
      this.voices.add({ osc, gain: g, start: t0, end: t0 + dur + 0.05 });
    }
  }

  /**
   * Silences sound effects that are still sounding or scheduled for later (pop sounds are scheduled up to a few
   * seconds ahead) and forgets them. Nothing is rescheduled afterwards.
   * `pendingOnly` cancels only tones that have not started yet and leaves sounding ones to finish.
   */
  silenceSfx({ pendingOnly = false } = {}) {
    this.queued = [];
    this.held = [];
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const v of [...this.voices]) {
      const pending = v.start > now;
      if (v.end <= now || (pendingOnly && !pending)) { if (v.end <= now) this.voices.delete(v); continue; }
      this.voices.delete(v);
      try {
        if (pending) v.osc.stop(now);
        else {
          v.gain.gain.cancelScheduledValues(now);
          v.gain.gain.setValueAtTime(v.gain.gain.value, now);
          v.gain.gain.linearRampToValueAtTime(0, now + SILENCE_FADE);
          v.osc.stop(now + SILENCE_FADE + 0.01);
        }
      } catch { /* already stopped */ }
    }
  }

  /**
   * Pause: everything audible stops now, but pops that had not sounded yet are remembered with the time they still
   * had to wait. The bubbles they belong to are frozen too, so resumeSfx() restarts them in step. Sounds that had
   * already played are not repeated.
   */
  pauseSfx() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const carry = this.queued.filter((q) => q.at > now).map((q) => ({ name: q.name, remaining: q.at - now }));
    this.silenceSfx();
    this.held = carry;
  }

  resumeSfx() {
    const carry = this.held;
    this.held = [];
    for (const c of carry) this.schedule(c.name, c.remaining);
  }

  /** Plays `name` after `delay` seconds and remembers it until it is due, so pauseSfx() can carry it over. */
  schedule(name, delay) {
    if (this.ready) {
      const now = this.ctx.currentTime;
      this.queued = this.queued.filter((q) => q.at > now);
      if (delay > 0) this.queued.push({ name, at: now + delay });
    }
    this.play(name, { delay });
  }

  play(name, opts = {}) {
    switch (name) {
      case 'click': this.tone(520, 0.05, { type: 'triangle', vol: 0.12 }); break;
      case 'correct':
        this.tone(660, 0.12, { type: 'sine', vol: 0.3 });
        this.tone(990, 0.2, { type: 'sine', vol: 0.3, delay: 0.09 });
        break;
      case 'bubble': this.tone(380, 0.14, { type: 'sine', vol: 0.12, slideTo: 760 }); break; // a soft rising blip
      case 'pop': this.tone(900, 0.09, { type: 'sine', vol: 0.14, slideTo: 1500, delay: opts.delay ?? 0 }); break;
      case 'wrong': this.tone(330, 0.2, { type: 'sine', vol: 0.12, slideTo: 280 }); break; // a gentle "hmm", never a buzzer
      case 'escape': this.tone(520, 0.3, { type: 'sine', vol: 0.12, slideTo: 400 }); break; // ribbon floats past
      case 'levelUp':
        [0, 4, 7, 12].forEach((n, i) => this.tone(NOTE(n + 3), 0.16, { vol: 0.25, delay: i * 0.09 }));
        break;
      case 'power': this.tone(500, 0.3, { type: 'sine', vol: 0.22, slideTo: 1000 }); break;
      case 'victory':
        [0, 4, 7, 12, 16, 19].forEach((n, i) => this.tone(NOTE(n + 3), 0.22, { vol: 0.28, delay: i * 0.11 }));
        break;
      case 'defeat': [0, 4, 7].forEach((n, i) => this.tone(NOTE(n + 3), 0.28, { vol: 0.14, delay: i * 0.16 })); break; // encouraging, not sad
      case 'tick': this.tone(660, 0.08, { type: 'sine', vol: 0.08 }); break;
      default: break;
    }
  }

  /** `count` soft sounds, one per bubble: play(name) delayed by arrival + k * spacing seconds. */
  playRepeated(name, count, spacing, offset = 0) {
    for (let k = 0; k < count; k++) this.schedule(name, offset + k * spacing);
  }

  startMusic() {
    this.wantMusic = true;
    if (this.musicTimer || !this.ready) return;
    this.musicTimer = setInterval(() => {
      if (!this.getSettings().musicOn) return;
      const n = PENTATONIC[(this.musicStep * 3 + (this.musicStep >> 2)) % PENTATONIC.length];
      this.tone(NOTE(n - 12), 0.38, { type: 'triangle', vol: 0.5, bus: 'music' });
      if (this.musicStep % 4 === 0) this.tone(NOTE(PENTATONIC[0] - 24), 0.7, { type: 'sine', vol: 0.5, bus: 'music' });
      this.musicStep++;
    }, 480);
  }

  stopMusic() {
    this.wantMusic = false;
    clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  buzz(ms) {
    const s = this.getSettings();
    if (s.haptics && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  }
}
