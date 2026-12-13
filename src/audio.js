// Freeze-streak chime: each consecutive freeze within the window climbs one step up a
// major-pentatonic ladder (semitone offsets from C5) and resets once the streak pauses.
const FREEZE_SCALE = [0, 2, 4, 7, 9];
const FREEZE_BASE_HZ = 523.25;
const FREEZE_STREAK_WINDOW_MS = 1200;
const FREEZE_STREAK_MAX_STEP = 10; // two octaves above the base note

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.cheerBuffer = null;
    this.windBuffer = null;
    this.ambienceNodes = null;
    this.ambienceGain = null;
    this.ambienceDucked = false;
    this.bgmNodes = [];
    this.freezeStreakStep = 0;
    this.freezeStreakLastMs = -Infinity;
    this.autoUnlockInstalled = false;
    // True while the game is paused (pause card, guide, tab hidden...). Tracked separately from
    // `muted` so un-muting during a pause can never restart the audio behind the pause card.
    this.gamePaused = false;
  }

  stopMusic() {
    this.stopSnowAmbience();
    this.bgmNodes.forEach((n) => {
      try {
        n.stop?.();
        n.disconnect?.();
      } catch (_) {}
    });
    this.bgmNodes = [];
  }

  getWindBuffer(durationSec = 4.0) {
    if (this.windBuffer || !this.ctx) return this.windBuffer;
    const length = Math.floor(this.ctx.sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Pink-tinted arctic noise (Paul Kellet approximation) normalized for clear audibility
    let b0 = 0, b1 = 0, b2 = 0;
    let peak = 0.001;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      const sample = b0 + b1 + b2 + white * 0.1848;
      data[i] = sample;
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
    }
    const norm = 0.72 / peak;
    for (let i = 0; i < length; i++) {
      data[i] *= norm;
    }
    const fadeSamples = Math.min(2048, Math.floor(length * 0.05));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      data[i] = data[i] * t + data[length - fadeSamples + i] * (1 - t);
    }
    this.windBuffer = buffer;
    return buffer;
  }

  startSnowAmbience() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running' || this.ambienceNodes) return;
    const windBuf = this.getWindBuffer(4.0);
    if (!windBuf) return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = windBuf;
    src.loop = true;

    // Parallel Branch 1: Deep Arctic Gusts (lowpass sweeping 240Hz -> 620Hz at 0.15Hz)
    const gustFilter = this.ctx.createBiquadFilter();
    gustFilter.type = 'lowpass';
    gustFilter.frequency.setValueAtTime(430, now);
    gustFilter.Q.setValueAtTime(1.4, now);

    const gustLfo = this.ctx.createOscillator();
    gustLfo.type = 'sine';
    gustLfo.frequency.setValueAtTime(0.15, now);
    const gustDepth = this.ctx.createGain();
    gustDepth.gain.setValueAtTime(190, now);
    gustLfo.connect(gustDepth);
    gustDepth.connect(gustFilter.frequency);

    const gustGain = this.ctx.createGain();
    gustGain.gain.setValueAtTime(0.85, now);

    // Parallel Branch 2: Soft Frost Whistling (bandpass sweeping 950Hz -> 1450Hz at 0.09Hz, Q 3.5)
    const whistleFilter = this.ctx.createBiquadFilter();
    whistleFilter.type = 'bandpass';
    whistleFilter.frequency.setValueAtTime(1200, now);
    whistleFilter.Q.setValueAtTime(3.5, now);

    const whistleLfo = this.ctx.createOscillator();
    whistleLfo.type = 'sine';
    whistleLfo.frequency.setValueAtTime(0.09, now);
    const whistleDepth = this.ctx.createGain();
    whistleDepth.gain.setValueAtTime(250, now);
    whistleLfo.connect(whistleDepth);
    whistleDepth.connect(whistleFilter.frequency);

    const whistleGain = this.ctx.createGain();
    whistleGain.gain.setValueAtTime(0.42, now);

    // Master Ambience Gain (0.16 normal, 0.04 ducked)
    const masterGain = this.ctx.createGain();
    const targetGain = this.ambienceDucked ? 0.04 : 0.16;
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(targetGain, now + 0.45);

    src.connect(gustFilter);
    gustFilter.connect(gustGain);
    gustGain.connect(masterGain);

    src.connect(whistleFilter);
    whistleFilter.connect(whistleGain);
    whistleGain.connect(masterGain);

    masterGain.connect(this.ctx.destination);

    src.start(now);
    gustLfo.start(now);
    whistleLfo.start(now);

    this.ambienceGain = masterGain;
    this.ambienceNodes = { src, gustLfo, whistleLfo, masterGain };
  }

  stopSnowAmbience() {
    if (!this.ambienceNodes) return;
    const nodes = this.ambienceNodes;
    this.ambienceNodes = null;
    this.ambienceGain = null;
    try {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        nodes.masterGain.gain.cancelScheduledValues(now);
        nodes.masterGain.gain.setValueAtTime(Math.max(0.0001, nodes.masterGain.gain.value), now);
        nodes.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.22);
        nodes.src.stop(now + 0.25);
        nodes.gustLfo.stop(now + 0.25);
        nodes.whistleLfo.stop(now + 0.25);
      } else {
        nodes.src.stop();
        nodes.gustLfo.stop();
        nodes.whistleLfo.stop();
      }
    } catch (_) {}
  }

  setAmbienceDuck(ducked) {
    this.ambienceDucked = Boolean(ducked);
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    const target = this.ambienceDucked ? 0.04 : 0.16;
    this.ambienceGain.gain.cancelScheduledValues(now);
    this.ambienceGain.gain.setValueAtTime(Math.max(0.0001, this.ambienceGain.gain.value), now);
    this.ambienceGain.gain.linearRampToValueAtTime(target, now + 0.18);
  }

  playSnowStep(surfaceType = 'ice') {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const noiseBuf = this.getNoiseBuffer();
    if (!noiseBuf) return;

    const now = this.ctx.currentTime;

    if (surfaceType === 'snow') {
      // Crisp 55ms two-tap snow crunch (bandpass 1650Hz, Q 1.8, peak 0.22, 0.9x-1.15x pitch variation)
      const pitchMult = 0.9 + Math.random() * 0.25;
      [
        { offset: 0, dur: 0.032, peak: 0.22 },
        { offset: 0.023, dur: 0.032, peak: 0.17 },
      ].forEach(({ offset, dur, peak }) => {
        const t0 = now + offset;
        const src = this.ctx.createBufferSource();
        src.buffer = noiseBuf;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1650 * pitchMult, t0);
        filter.Q.setValueAtTime(1.8, t0);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(peak, t0 + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(t0);
        src.stop(t0 + dur + 0.004);
      });
    } else {
      // Brisk 60ms crystalline ice-skate glide (highpass 2800Hz, peak 0.12)
      const src = this.ctx.createBufferSource();
      src.buffer = noiseBuf;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800 * (0.95 + Math.random() * 0.12), now);
      hp.Q.setValueAtTime(1.1, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.065);
    }
  }

  unlock(onReady) {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch (_) {
          this.ctx = null;
        }
        this.primeSilently();
      }
    }
    // While paused the context is intentionally suspended; taps on the pause card must not wake it.
    if (!this.ctx || this.muted || this.gamePaused) return;
    if (this.ctx.state === 'running') {
      onReady?.();
      return;
    }
    // 'suspended' (autoplay policy) and iOS 'interrupted' both need an explicit resume().
    const done = () => {
      if (!this.muted && this.ctx?.state === 'running') {
        onReady?.();
      }
    };
    let pending;
    try {
      pending = this.ctx.resume();
    } catch (_) {
      return;
    }
    if (pending && typeof pending.then === 'function') {
      pending.then(done).catch(() => {});
    } else {
      setTimeout(done, 60);
    }
  }

  // Plays a one-sample silent buffer inside the user gesture; iOS Safari needs this to fully unlock output.
  primeSilently() {
    if (!this.ctx) return;
    try {
      const buffer = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch (_) {}
  }

  // Creates/resumes the AudioContext silently on the first pointer, touch, mouse or key interaction.
  // Listeners stay attached until the context is actually running, because on iOS only some of these
  // events (touchend / click) count as a user activation. Respects the HUD mute toggle.
  installAutoUnlock(onUnlocked) {
    if (this.autoUnlockInstalled || typeof window === 'undefined') return;
    this.autoUnlockInstalled = true;
    const events = ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'click', 'keydown'];
    const handler = () => {
      if (this.muted) return;
      this.unlock(() => {
        events.forEach((name) => window.removeEventListener(name, handler, true));
        onUnlocked?.();
      });
    };
    events.forEach((name) => window.addEventListener(name, handler, { capture: true, passive: true }));
  }

  // Shared guard: every effect below respects the HUD mute toggle and needs a running context.
  canPlay() {
    return !this.muted && Boolean(this.ctx) && this.ctx.state === 'running';
  }

  // Enveloped oscillator note scheduled on the audio clock.
  blip(type, freq, start, dur, peak, freqEnd = null, attack = 0.008) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  // Short filtered noise burst used for whooshes, glass sparkle and thuds.
  noiseBurst(start, dur, { type = 'bandpass', freq = 2000, freqEnd = null, q = 1, peak = 0.1, attack = 0.01 } = {}) {
    const buffer = this.getNoiseBuffer();
    if (!buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.setValueAtTime(q, start);
    filter.frequency.setValueAtTime(freq, start);
    if (freqEnd) filter.frequency.exponentialRampToValueAtTime(freqEnd, start + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  // Glassy bell: fundamental + inharmonic partial + soft octave.
  crystalChime(freq, start, peak = 0.11, dur = 0.42) {
    this.blip('sine', freq, start, dur, peak, null, 0.004);
    this.blip('sine', freq * 2.76, start, dur * 0.48, peak * 0.35, null, 0.002);
    this.blip('triangle', freq * 2, start, dur * 0.66, peak * 0.3, null, 0.003);
  }

  // Pitch-rising freeze chime. Larger captures play a short ascending run (up to 4 notes).
  playFreezeStreak(tileCount = 1) {
    if (!this.canPlay()) return;
    const nowMs = performance.now();
    if (nowMs - this.freezeStreakLastMs > FREEZE_STREAK_WINDOW_MS) {
      this.freezeStreakStep = 0;
    }
    this.freezeStreakLastMs = nowMs;
    const notes = Math.max(1, Math.min(4, 1 + Math.floor(tileCount / 6)));
    const start = this.ctx.currentTime;
    for (let i = 0; i < notes; i++) {
      const idx = Math.min(this.freezeStreakStep, FREEZE_STREAK_MAX_STEP);
      const semitones =
        FREEZE_SCALE[idx % FREEZE_SCALE.length] + 12 * Math.floor(idx / FREEZE_SCALE.length);
      const freq = FREEZE_BASE_HZ * Math.pow(2, semitones / 12);
      this.crystalChime(freq, start + i * 0.055);
      this.freezeStreakStep = Math.min(this.freezeStreakStep + 1, FREEZE_STREAK_MAX_STEP);
    }
  }

  // DASH: fast icy skate-slice whoosh (layered on top of the existing rising sweep).
  playDashSlice() {
    if (!this.canPlay()) return;
    const now = this.ctx.currentTime;
    this.noiseBurst(now, 0.24, { type: 'bandpass', freq: 1800, freqEnd: 7200, q: 3.2, peak: 0.13, attack: 0.03 });
    this.blip('sine', 2600, now, 0.12, 0.05, 4200, 0.004);
  }

  // CHRONO: deep, slowing time pulse.
  playChronoPulse() {
    if (!this.canPlay()) return;
    const now = this.ctx.currentTime;
    this.blip('sine', 196, now, 0.55, 0.2, 98, 0.02);
    this.blip('sine', 147, now + 0.22, 0.6, 0.16, 73, 0.02);
    this.blip('triangle', 392, now, 0.5, 0.05, 196, 0.02);
  }

  // ORB: FANG: sharp crystalline frost burst.
  playFangBurst() {
    if (!this.canPlay()) return;
    const now = this.ctx.currentTime;
    [3136, 2349, 1865, 1397].forEach((freq, i) => {
      this.blip('triangle', freq, now + i * 0.028, 0.22, 0.09, null, 0.002);
    });
    this.noiseBurst(now, 0.13, { type: 'highpass', freq: 5000, q: 0.7, peak: 0.12, attack: 0.004 });
  }

  // LIVES: low impact thud when a heart is lost.
  playHeartLoss() {
    if (!this.canPlay()) return;
    const now = this.ctx.currentTime;
    this.blip('sine', 150, now, 0.32, 0.3, 42, 0.004);
    // Mid layer so the hit is still audible on small phone speakers.
    this.blip('triangle', 220, now, 0.18, 0.12, 80, 0.004);
    this.noiseBurst(now, 0.12, { type: 'lowpass', freq: 240, q: 0.8, peak: 0.15, attack: 0.004 });
  }

  // Stage Clear: bright 4-note chime (an octave above the applause fanfare so they blend).
  playStageClearChime() {
    if (!this.canPlay()) return;
    const now = this.ctx.currentTime;
    [1046.5, 1318.51, 1567.98, 2093.0].forEach((freq, i) => {
      this.crystalChime(freq, now + i * 0.095, 0.09, i === 3 ? 0.7 : 0.4);
    });
  }

  // Stage 06 Grand Victory: fuller celebratory arpeggio with a warm pad and a final sparkle chord.
  playGrandVictoryArpeggio() {
    if (!this.canPlay()) return;
    const now = this.ctx.currentTime + 0.05;
    const ladder = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 1975.53, 2093.0];
    ladder.forEach((freq, i) => this.crystalChime(freq, now + i * 0.085, 0.085));
    [261.63, 329.63, 392.0].forEach((freq, i) => {
      this.blip('triangle', freq, now + i * 0.02, 1.9, 0.07, null, 0.08);
    });
    const chordAt = now + ladder.length * 0.085 + 0.05;
    [1046.5, 1318.51, 1567.98, 2093.0].forEach((freq, i) => {
      this.crystalChime(freq, chordAt + i * 0.018, 0.1, 0.9);
    });
  }

  // Pause / resume the whole audio graph (ambience, music, scheduled effects) together.
  setPaused(paused) {
    this.gamePaused = Boolean(paused);
    this.syncContextState();
  }

  // The context runs only when the player is neither muted nor paused. Suspending freezes every
  // oscillator and looping buffer in place, so resuming continues exactly where it stopped.
  syncContextState() {
    if (!this.ctx) return;
    const shouldRun = !this.muted && !this.gamePaused;
    let pending = null;
    try {
      if (!shouldRun) {
        if (this.ctx.state === 'running') pending = this.ctx.suspend();
      } else if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
        pending = this.ctx.resume();
      }
    } catch (_) {}
    if (pending && typeof pending.catch === 'function') pending.catch(() => {});
  }

  toggleMute() {
    this.muted = !this.muted;
    this.syncContextState();
    return this.muted;
  }

  tone(freq, duration = 0.09, type = 'sine', gainVal = 0.12) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playStep() {
    this.tone(540, 0.04, 'triangle', 0.05);
  }

  playCapture(size, chainCombo = 1) {
    const pitch = Math.min(1180, 440 + size * 8 + (chainCombo - 1) * 95);
    this.tone(pitch, 0.18, 'sine', 0.16);
    setTimeout(() => this.tone(pitch * 1.25, 0.22, 'triangle', 0.14), 60);
  }

  playFlashFreeze() {
    [660, 880, 1180].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.2, 'sine', 0.16), i * 50);
    });
  }

  playHit() {
    this.tone(140, 0.28, 'sawtooth', 0.18);
  }

  getNoiseBuffer() {
    if (this.noiseBuffer || !this.ctx) return this.noiseBuffer;
    const length = Math.floor(this.ctx.sampleRate * 0.12);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  playStageClear() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, 'triangle', 0.16), i * 85);
    });
  }

  playStageClearApplause() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 4-note ascending victory fanfare (523Hz, 659Hz, 784Hz, 1046Hz)
    const notes = [523, 659, 784, 1046];
    notes.forEach((freq, i) => {
      const start = now + i * 0.095;
      const dur = i === notes.length - 1 ? 0.42 : 0.22;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.01);
    });

    // 22 staggered bandpass-filtered white-noise clap bursts (1100-1800Hz, 65-95ms over 1.6s)
    const noiseBuf = this.getNoiseBuffer();
    if (!noiseBuf) return;

    for (let i = 0; i < 22; i++) {
      const start = now + 0.06 + (i / 22) * 1.46 + Math.random() * 0.12;
      const dur = 0.065 + Math.random() * 0.03;

      const src = this.ctx.createBufferSource();
      src.buffer = noiseBuf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100 + Math.random() * 700, start);
      filter.Q.setValueAtTime(2.2, start);

      const gain = this.ctx.createGain();
      const peak = 0.08 + Math.random() * 0.07;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(start);
      src.stop(start + dur + 0.01);
    }
  }

  playDash() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.17);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playNearMiss() {
    this.tone(880, 0.11, 'sine', 0.14);
    setTimeout(() => this.tone(1320, 0.15, 'triangle', 0.14), 55);
  }

  playPowerUpTransform() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 2-oscillator rising power-up charge sweep (220Hz -> 960Hz)
    const sweepPairs = [
      { type: 'sawtooth', startFreq: 220, endFreq: 960, peak: 0.08 },
      { type: 'triangle', startFreq: 330, endFreq: 1440, peak: 0.11 },
    ];
    sweepPairs.forEach(({ type, startFreq, endFreq, peak }) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.85);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.94);
    });

    // Shimmering major triad burst at apex
    const triad = [523, 659, 784, 1046];
    triad.forEach((freq, idx) => {
      const start = now + 0.82 + idx * 0.035;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.56);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  playEnemyShatter() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Punchy low impact drop
    const impactOsc = this.ctx.createOscillator();
    const impactGain = this.ctx.createGain();
    impactOsc.type = 'sawtooth';
    impactOsc.frequency.setValueAtTime(155, now);
    impactOsc.frequency.exponentialRampToValueAtTime(48, now + 0.15);
    impactGain.gain.setValueAtTime(0.18, now);
    impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    impactOsc.connect(impactGain);
    impactGain.connect(this.ctx.destination);
    impactOsc.start(now);
    impactOsc.stop(now + 0.18);

    // High crystalline chime
    [1180, 1680].forEach((freq, i) => {
      const start = now + 0.02 + i * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.22);
    });
  }

  playExtraLife() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [659, 784, 1318, 1046, 1175, 1568];
    notes.forEach((freq, i) => {
      const start = now + i * 0.072;
      const dur = i === notes.length - 1 ? 0.24 : 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.15, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.01);
    });
  }

  getLongNoiseBuffer(durationSec = 3.6) {
    if (this.cheerBuffer || !this.ctx) return this.cheerBuffer;
    const length = Math.floor(this.ctx.sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.cheerBuffer = buffer;
    return buffer;
  }

  playGrandVictoryAnthem() {
    this.stopMusic();
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Multi-Voice Brass/Synth Fanfare (C4-E4-G4 -> F4-A4-C5 -> G4-B4-D5 -> C5-E5-G5-C6)
    const brassFilter = this.ctx.createBiquadFilter();
    brassFilter.type = 'lowpass';
    brassFilter.frequency.setValueAtTime(1600, now);
    brassFilter.frequency.linearRampToValueAtTime(2900, now + 1.8);
    brassFilter.Q.setValueAtTime(1.2, now);
    brassFilter.connect(this.ctx.destination);

    const chords = [
      { start: 0.0, dur: 0.58, notes: [261.63, 329.63, 392.0] },
      { start: 0.58, dur: 0.58, notes: [349.23, 440.0, 523.25] },
      { start: 1.16, dur: 0.58, notes: [392.0, 493.88, 587.33] },
      { start: 1.74, dur: 1.55, notes: [523.25, 659.25, 783.99, 1046.5] },
    ];

    chords.forEach(({ start, dur, notes }, cIdx) => {
      const t0 = now + start;
      const voiceGainScale = cIdx === chords.length - 1 ? 0.058 : 0.048;
      notes.forEach((freq) => {
        [
          { type: 'sawtooth', detune: -6, mult: 0.65 },
          { type: 'triangle', detune: 6, mult: 1.0 },
        ].forEach(({ type, detune, mult }) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, t0);
          osc.detune.setValueAtTime(detune, t0);
          gain.gain.setValueAtTime(0.001, t0);
          gain.gain.linearRampToValueAtTime(voiceGainScale * mult, t0 + 0.045);
          gain.gain.setValueAtTime(voiceGainScale * mult * 0.85, t0 + dur * 0.72);
          gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
          osc.connect(gain);
          gain.connect(brassFilter);
          osc.start(t0);
          osc.stop(t0 + dur + 0.02);
        });
      });
    });

    // 2. Sparkling Chime Arpeggios (1046Hz -> 2093Hz cascading like shimmering ice dust)
    const chimes = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 1975.53, 2093.0];
    [0.2, 1.78].forEach((waveOffset, wIdx) => {
      chimes.forEach((freq, i) => {
        const t0 = now + waveOffset + i * 0.09;
        const dur = i === chimes.length - 1 ? 0.65 : 0.3;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        const peak = wIdx === 1 ? 0.075 : 0.052;
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(peak, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      });
    });

    // 3. Crowd Cheers & Applause (48 staggered claps + 3.5s cheering swell)
    const clapBuf = this.getNoiseBuffer();
    if (clapBuf) {
      for (let i = 0; i < 48; i++) {
        const t0 = now + 0.08 + (i / 48) * 3.25 + Math.random() * 0.14;
        const dur = 0.065 + Math.random() * 0.04;

        const src = this.ctx.createBufferSource();
        src.buffer = clapBuf;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1050 + Math.random() * 900, t0);
        filter.Q.setValueAtTime(2.1, t0);

        const gain = this.ctx.createGain();
        const peak = 0.055 + Math.random() * 0.055;
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(peak, t0 + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(t0);
        src.stop(t0 + dur + 0.01);
      }
    }

    const cheerBuf = this.getLongNoiseBuffer(3.6);
    if (cheerBuf) {
      const cheerSrc = this.ctx.createBufferSource();
      cheerSrc.buffer = cheerBuf;

      const cheerFilter = this.ctx.createBiquadFilter();
      cheerFilter.type = 'bandpass';
      cheerFilter.frequency.setValueAtTime(680, now + 0.1);
      cheerFilter.frequency.linearRampToValueAtTime(1150, now + 1.8);
      cheerFilter.frequency.linearRampToValueAtTime(860, now + 3.5);
      cheerFilter.Q.setValueAtTime(1.4, now + 0.1);

      const cheerGain = this.ctx.createGain();
      cheerGain.gain.setValueAtTime(0.001, now + 0.08);
      cheerGain.gain.linearRampToValueAtTime(0.085, now + 0.9);
      cheerGain.gain.setValueAtTime(0.08, now + 2.45);
      cheerGain.gain.exponentialRampToValueAtTime(0.001, now + 3.6);

      cheerSrc.connect(cheerFilter);
      cheerFilter.connect(cheerGain);
      cheerGain.connect(this.ctx.destination);
      cheerSrc.start(now + 0.08);
      cheerSrc.stop(now + 3.62);
    }
  }

  playChronoBonus() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [784, 1175, 1568];
    notes.forEach((freq, i) => {
      const start = now + i * 0.065;
      const dur = i === notes.length - 1 ? 0.24 : 0.13;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.01);
    });
  }
}
