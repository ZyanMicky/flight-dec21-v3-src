// Synthesised WebAudio: engine hum pitched by throttle, refold hydraulics,
// ring chimes that climb with the combo, fault clang, camera shutter.
// No audio files, no network — oscillators and filtered noise only.
export class SoundDeck {
  constructor() { this.ctx = null; this.engine = null; this.gain = null; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.gain = this.ctx.createGain(); this.gain.gain.value = 0.16;
      this.gain.connect(this.ctx.destination);
      const osc = this.ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 62;
      const filt = this.ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
      const eg = this.ctx.createGain(); eg.gain.value = 0.0;
      osc.connect(filt); filt.connect(eg); eg.connect(this.gain); osc.start();
      this.engine = { osc, filt, eg };
    } catch (e) { this.ctx = null; }
  }
  setEngine(throttle, form, flying) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const base = form === 1 ? 34 : form === 2 ? 52 : 74; // glider nearly silent
    this.engine.osc.frequency.setTargetAtTime(base + throttle * 95, t, 0.08);
    this.engine.filt.frequency.setTargetAtTime(240 + throttle * 900, t, 0.1);
    this.engine.eg.gain.setTargetAtTime(flying ? 0.10 + throttle * 0.20 : 0.0, t, 0.12);
  }
  tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.gain); o.start(t); o.stop(t + dur + 0.02);
  }
  morph() { this.tone(180, 0.55, 'triangle', 0.55, 520); this.tone(90, 0.6, 'sine', 0.4, 240); }
  chime(combo) { const base = 523 * Math.pow(1.122, Math.min(combo, 8)); this.tone(base, 0.35, 'sine', 0.5); this.tone(base * 1.5, 0.4, 'sine', 0.3); }
  clang() { this.tone(140, 0.4, 'square', 0.35, 70); this.tone(920, 0.18, 'triangle', 0.25, 480); }
  shutter() { this.tone(1900, 0.05, 'square', 0.3); setTimeout(() => this.tone(1200, 0.06, 'square', 0.25), 70); }
  fanfare(win) {
    const notes = win ? [523, 659, 784, 1046] : [392, 330, 262, 196];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.5, 'triangle', 0.5), i * 160));
  }
}
