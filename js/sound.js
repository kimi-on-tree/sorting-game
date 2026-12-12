// Tiny auditory feedback with the Web Audio API (no audio files needed).
// Keep this identical across modes so it doesn't bias the modality comparison.

export class Sound {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
  }

  // Browsers only allow audio after a user gesture → call this from the Start click.
  unlock() {
    if (!this.enabled) return;
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) {
      console.warn('Web Audio not available', e);
      this.enabled = false;
    }
  }

  tone(freq, start, dur, type = 'sine', gain = 0.15) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const t0 = ctx.currentTime + start;
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  play(outcome) {
    if (!this.enabled || !this.ctx) return;
    if (outcome === 'correct') {
      this.tone(660, 0, 0.09);
      this.tone(990, 0.08, 0.12);
    } else if (outcome === 'wrong') {
      this.tone(180, 0, 0.25, 'square', 0.06);
    } else {
      this.tone(330, 0, 0.15, 'triangle');
      this.tone(247, 0.12, 0.2, 'triangle');
    }
  }
}
