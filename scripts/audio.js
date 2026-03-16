/**
 * ============================================================
 * audio.js - AudioManager
 * All sounds are generated procedurally using the Web Audio API.
 * No external sound files required.
 * ============================================================
 */

class AudioManager {
  constructor() {
    this.ctx = null;       // AudioContext
    this.master = null;    // Master gain node
    this.enabled = true;
    this._lastFootstep = 0;
    this._init();
  }

  /** Create the AudioContext and master gain node */
  _init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.6;
      this.master.connect(this.ctx.destination);
    } catch (e) {
      this.enabled = false;
      console.warn('[Audio] Web Audio API not available:', e.message);
    }
  }

  /** Resume context (required after user interaction in some browsers) */
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /** Create a buffer filled with white noise */
  _noiseBuffer(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** Helper: connect chain source → [...nodes] → master */
  _chain(source, ...nodes) {
    let prev = source;
    for (const node of nodes) {
      prev.connect(node);
      prev = node;
    }
    prev.connect(this.master);
  }

  // ----------------------------------------------------------
  // PUBLIC SOUND METHODS
  // ----------------------------------------------------------

  /** Player gunshot – sharp crack + low thump */
  playGunshot() {
    if (!this.enabled) return;
    this.resume();
    const t = this.ctx.currentTime;

    // ---- Noise crack ----
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this._noiseBuffer(0.12);

    const nFilter = this.ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = 900;
    nFilter.Q.value = 0.8;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(1.0, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    this._chain(nSrc, nFilter, nGain);
    nSrc.start(t);
    nSrc.stop(t + 0.12);

    // ---- Low thump ----
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.09);

    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(0.7, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    this._chain(osc, oGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  /** Enemy gunshot – slightly different pitch/mix for distinctiveness */
  playEnemyShot() {
    if (!this.enabled) return;
    this.resume();
    const t = this.ctx.currentTime;

    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this._noiseBuffer(0.1);

    const nFilter = this.ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = 650;
    nFilter.Q.value = 1.0;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.45, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

    this._chain(nSrc, nFilter, nGain);
    nSrc.start(t);
    nSrc.stop(t + 0.1);
  }

  /** Two-tone pickup chime */
  playPickup() {
    if (!this.enabled) return;
    this.resume();
    const t = this.ctx.currentTime;
    const freqs = [660, 880];
    freqs.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t + i * 0.08);
      g.gain.linearRampToValueAtTime(0.25, t + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.25);
      this._chain(osc, g);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.3);
    });
  }

  /** Dull thud when bullet hits something */
  playHit() {
    if (!this.enabled) return;
    this.resume();
    const t = this.ctx.currentTime;

    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this._noiseBuffer(0.07);

    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 450;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

    this._chain(nSrc, f, g);
    nSrc.start(t);
    nSrc.stop(t + 0.07);
  }

  /** Mechanical clicks for reload */
  playReload() {
    if (!this.enabled) return;
    this.resume();
    const t = this.ctx.currentTime;
    const offsets = [0, 0.25, 0.75]; // three click sounds
    offsets.forEach(off => {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this._noiseBuffer(0.04);
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 1200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.35, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.04);
      this._chain(nSrc, f, g);
      nSrc.start(t + off);
      nSrc.stop(t + off + 0.05);
    });
  }

  /** Quiet footstep thump (rate-limited) */
  playFootstep() {
    if (!this.enabled) return;
    const now = this.ctx.currentTime;
    if (now - this._lastFootstep < 0.32) return;
    this._lastFootstep = now;
    this.resume();

    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this._noiseBuffer(0.05);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 280;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    this._chain(nSrc, f, g);
    nSrc.start(now);
    nSrc.stop(now + 0.06);
  }

  /** Ambient wind loop – returns the source so caller can stop it */
  playAmbient() {
    if (!this.enabled) return null;
    this.resume();

    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this._noiseBuffer(3);
    nSrc.loop = true;

    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 180;
    f.Q.value = 0.4;

    const g = this.ctx.createGain();
    g.gain.value = 0.07;

    this._chain(nSrc, f, g);
    nSrc.start();
    return nSrc; // caller can call .stop() on this
  }

  /** Short empty-gun click when out of ammo */
  playDryFire() {
    if (!this.enabled) return;
    this.resume();
    const t = this.ctx.currentTime;
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this._noiseBuffer(0.03);
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 2000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    this._chain(nSrc, f, g);
    nSrc.start(t);
    nSrc.stop(t + 0.04);
  }
}