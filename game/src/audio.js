// All sound is synthesized with WebAudio — no audio files, nothing to load.
// A slow pentatonic harp follows the time of day; effects are tiny envelopes.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.step = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    return true;
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol = 0.15, freq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  swing() { this.noise(0.14, 0.1, 1600); }
  hit() { this.tone(180, 0.12, 'square', 0.08, 70); this.noise(0.08, 0.12, 700); }
  hurt() { this.tone(320, 0.2, 'sawtooth', 0.07, 140); }
  bow() { this.tone(700, 0.16, 'triangle', 0.1, 1500); }
  dash() { this.noise(0.22, 0.08, 1100); }
  pickup() { this.tone(880, 0.14, 'sine', 0.14); this.tone(1318, 0.22, 'sine', 0.12, null, 0.07); }
  shard() { [1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.1, null, i * 0.06)); }
  chest() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.14, null, i * 0.09)); }
  levelUp() { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.13, null, i * 0.08)); }
  quest() { [659, 784, 1046].forEach((f, i) => this.tone(f, 0.45, 'sine', 0.13, null, i * 0.11)); }
  beacon() { this.tone(196, 1.4, 'sine', 0.16); this.tone(392, 1.2, 'sine', 0.1, null, 0.1); this.noise(0.8, 0.05, 500); }
  death() { [440, 349, 262, 196].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.12, null, i * 0.22)); }
  victory() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.13, null, i * 0.16)); }
  talk() { this.tone(520 + Math.random() * 160, 0.09, 'sine', 0.06); }
  buy() { this.tone(1568, 0.12, 'square', 0.05); this.tone(2093, 0.2, 'square', 0.05, null, 0.07); }
  wolf() { this.tone(660, 0.5, 'sawtooth', 0.035, 440); }
  boss() { this.tone(98, 1.2, 'sawtooth', 0.14, 65); this.tone(147, 1.0, 'square', 0.06, 98, 0.1); }

  updateMusic(dt, night, danger) {
    if (!this.ctx || this.muted) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = danger ? 0.42 : 0.85;
    const dayScale = [262, 294, 330, 392, 440, 523, 587];
    const nightScale = [220, 262, 311, 349, 392, 466];
    const scale = night ? nightScale : dayScale;
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 3, 4, 6, 4, 2, 1, 2];
    const idx = pattern[this.step % pattern.length] % scale.length;
    this.step++;
    this.tone(scale[idx], danger ? 0.5 : 1.1, 'triangle', danger ? 0.07 : 0.05);
    if (this.step % 8 === 0) this.tone(scale[0] / 2, 2.4, 'sine', 0.06);
    if (danger && this.step % 2 === 0) this.noise(0.1, 0.05, 240);
  }
}
