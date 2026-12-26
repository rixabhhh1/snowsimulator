// Procedural Web Audio API synthesizer with 3D spatial panning (zero external assets).

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private scrapeSource: AudioBufferSourceNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private scrapeGain: GainNode | null = null;

  private driftSource: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;

  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  private rainSource: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  private oceanSource: AudioBufferSourceNode | null = null;
  private oceanFilter: BiquadFilterNode | null = null;
  private oceanPanner: PannerNode | null = null;
  private oceanGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.44, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.44;
      this.masterGain.connect(this.ctx.destination);

      // Shared 2.5s pink-ish noise buffer for realistic rain, ocean, wind, scrape, and tire spray
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * 2.5), sr);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.24) * 1.4));
      }
      this.noiseBuffer = buf;

      // Engine rumble (weighted low-mid harmonic blend)
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 210;
      this.engineFilter.Q.value = 1.4;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 54;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 27;

      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.65;

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(subGain);
      subGain.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start();
      this.engineSubOsc.start();

      // Snow/asphalt scrape loop
      this.scrapeSource = this.ctx.createBufferSource();
      this.scrapeSource.buffer = buf;
      this.scrapeSource.loop = true;
      this.scrapeFilter = this.ctx.createBiquadFilter();
      this.scrapeFilter.type = 'bandpass';
      this.scrapeFilter.frequency.value = 920;
      this.scrapeFilter.Q.value = 1.05;
      this.scrapeGain = this.ctx.createGain();
      this.scrapeGain.gain.value = 0;
      this.scrapeSource.connect(this.scrapeFilter);
      this.scrapeFilter.connect(this.scrapeGain);
      this.scrapeGain.connect(this.masterGain);
      this.scrapeSource.start();

      // Drift / wet tire spray hiss
      this.driftSource = this.ctx.createBufferSource();
      this.driftSource.buffer = buf;
      this.driftSource.loop = true;
      this.driftFilter = this.ctx.createBiquadFilter();
      this.driftFilter.type = 'bandpass';
      this.driftFilter.frequency.value = 2300;
      this.driftFilter.Q.value = 2.0;
      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.value = 0;
      this.driftSource.connect(this.driftFilter);
      this.driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.masterGain);
      this.driftSource.start();

      // Ambient alpine wind rush
      this.windSource = this.ctx.createBufferSource();
      this.windSource.buffer = buf;
      this.windSource.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 340;
      this.windFilter.Q.value = 0.85;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      this.windSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      this.windSource.start();

      // Subtle atmospheric sleet/rain shower texture
      this.rainSource = this.ctx.createBufferSource();
      this.rainSource.buffer = buf;
      this.rainSource.loop = true;
      this.rainFilter = this.ctx.createBiquadFilter();
      this.rainFilter.type = 'highpass';
      this.rainFilter.frequency.value = 3400;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      this.rainSource.connect(this.rainFilter);
      this.rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      this.rainSource.start();

      // 3D spatialized lagoon / shoreline wash anchored near South Harbor Bay
      this.oceanSource = this.ctx.createBufferSource();
      this.oceanSource.buffer = buf;
      this.oceanSource.loop = true;
      this.oceanFilter = this.ctx.createBiquadFilter();
      this.oceanFilter.type = 'lowpass';
      this.oceanFilter.frequency.value = 420;
      this.oceanGain = this.ctx.createGain();
      this.oceanGain.gain.value = 0;
      if (this.ctx.createPanner) {
        this.oceanPanner = this.ctx.createPanner();
        this.oceanPanner.panningModel = 'equalpower';
        this.oceanPanner.distanceModel = 'inverse';
        this.oceanPanner.refDistance = 16;
        this.oceanPanner.maxDistance = 140;
        this.oceanPanner.rolloffFactor = 1.1;
        this.oceanPanner.positionX.value = 8;
        this.oceanPanner.positionY.value = 0;
        this.oceanPanner.positionZ.value = 32;
        this.oceanSource.connect(this.oceanFilter);
        this.oceanFilter.connect(this.oceanPanner);
        this.oceanPanner.connect(this.oceanGain);
      } else {
        this.oceanSource.connect(this.oceanFilter);
        this.oceanFilter.connect(this.oceanGain);
      }
      this.oceanGain.connect(this.masterGain);
      this.oceanSource.start();

      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  public updateListener(
    x: number,
    y: number,
    z: number,
    fx: number,
    fy: number,
    fz: number,
  ): void {
    if (!this.ctx || !this.unlocked) return;
    const listener = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (listener.positionX) {
      listener.positionX.setTargetAtTime(x, t, 0.04);
      listener.positionY.setTargetAtTime(y, t, 0.04);
      listener.positionZ.setTargetAtTime(z, t, 0.04);
      listener.forwardX.setTargetAtTime(fx, t, 0.04);
      listener.forwardY.setTargetAtTime(fy, t, 0.04);
      listener.forwardZ.setTargetAtTime(fz, t, 0.04);
      listener.upX.value = 0;
      listener.upY.value = 1;
      listener.upZ.value = 0;
    } else if (typeof listener.setPosition === 'function') {
      listener.setPosition(x, y, z);
      listener.setOrientation(fx, fy, fz, 0, 1, 0);
    }
  }

  private connectSpatialOrDirect(node: AudioNode, wx?: number, wy?: number, wz?: number): AudioNode {
    if (!this.ctx || !this.masterGain) return node;
    if (wx !== undefined && wy !== undefined && wz !== undefined && this.ctx.createPanner) {
      const pan = this.ctx.createPanner();
      pan.panningModel = 'equalpower';
      pan.distanceModel = 'inverse';
      pan.refDistance = 10;
      pan.maxDistance = 120;
      pan.rolloffFactor = 1.05;
      pan.positionX.value = wx;
      pan.positionY.value = wy;
      pan.positionZ.value = wz;
      node.connect(pan);
      pan.connect(this.masterGain);
      return pan;
    }
    node.connect(this.masterGain);
    return node;
  }

  public updateContinuous(
    active: boolean,
    speedNorm: number,
    scrapeIntensity: number,
    driftIntensity: number,
    boosting: boolean,
    gear = 2,
    onWetRoad = false,
  ): void {
    if (!this.ctx || !this.unlocked) return;
    const t = this.ctx.currentTime;

    if (!active || this.muted) {
      this.engineGain?.gain.setTargetAtTime(0, t, 0.08);
      this.scrapeGain?.gain.setTargetAtTime(0, t, 0.08);
      this.driftGain?.gain.setTargetAtTime(0, t, 0.08);
      this.windGain?.gain.setTargetAtTime(this.muted ? 0 : 0.025, t, 0.14);
      this.rainGain?.gain.setTargetAtTime(this.muted ? 0 : 0.018, t, 0.16);
      this.oceanGain?.gain.setTargetAtTime(this.muted ? 0 : 0.05, t, 0.2);
      return;
    }

    // RPM curve shaped by manual gear ratio so upshifts drop pitch authentically!
    const gearRatio = gear < 0 ? 1.35 : Math.max(0.55, 1.48 - gear * 0.17);
    const rpmNorm = Math.min(1.25, speedNorm * gearRatio + (boosting ? 0.22 : 0));
    const freq = 46 + rpmNorm * 78;
    this.engineOsc?.frequency.setTargetAtTime(freq, t, 0.055);
    this.engineSubOsc?.frequency.setTargetAtTime(freq * 0.5, t, 0.055);
    this.engineFilter?.frequency.setTargetAtTime(165 + rpmNorm * 380 + (boosting ? 240 : 0), t, 0.06);
    this.engineGain?.gain.setTargetAtTime(0.05 + speedNorm * 0.072 + (boosting ? 0.036 : 0), t, 0.08);

    const sc = Math.min(1, scrapeIntensity);
    this.scrapeFilter?.frequency.setTargetAtTime(640 + speedNorm * 620 + sc * 360, t, 0.05);
    this.scrapeGain?.gain.setTargetAtTime(sc * 0.13, t, 0.05);

    const dr = Math.min(1, driftIntensity);
    const wetBoost = onWetRoad ? 1.25 : 0.9;
    this.driftFilter?.frequency.setTargetAtTime((onWetRoad ? 2550 : 1650) + dr * 900, t, 0.05);
    this.driftGain?.gain.setTargetAtTime(dr * 0.095 * wetBoost + (onWetRoad ? speedNorm * 0.025 : 0), t, 0.05);

    this.windFilter?.frequency.setTargetAtTime(280 + speedNorm * 580, t, 0.1);
    this.windGain?.gain.setTargetAtTime(0.026 + speedNorm * 0.068, t, 0.1);

    this.rainGain?.gain.setTargetAtTime(0.022 + speedNorm * 0.015, t, 0.12);
    this.oceanGain?.gain.setTargetAtTime(0.09 + Math.sin(t * 0.65) * 0.03, t, 0.2);
  }

  public playComboTick(step: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const note = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, step))];

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note, t);
    osc.frequency.exponentialRampToValueAtTime(note * 1.03, t + 0.09);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playComboBank(multiplier: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = multiplier >= 4 ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = t + idx * 0.05;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.15, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playFriendCheer(wx?: number, wy?: number, wz?: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const seq = [
      { f: 660, f2: 880, delay: 0, dur: 0.12 },
      { f: 880, f2: 1175, delay: 0.09, dur: 0.18 },
      { f: 1046, f2: 1318, delay: 0.18, dur: 0.26 },
    ];
    for (const s of seq) {
      const st = t + s.delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(s.f, st);
      osc.frequency.exponentialRampToValueAtTime(s.f2, st + s.dur * 0.8);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.22, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, st + s.dur);
      osc.connect(g);
      this.connectSpatialOrDirect(g, wx, wy, wz);
      osc.start(st);
      osc.stop(st + s.dur + 0.02);
    }
  }

  public playHorn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [0, 0.16].forEach((offset, i) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + offset;
      const dur = i === 0 ? 0.11 : 0.19;
      [330, 415].forEach((freq) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, st);
        filt.type = 'lowpass';
        filt.frequency.value = 1100;
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.09, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + dur);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.masterGain);
        osc.start(st);
        osc.stop(st + dur + 0.02);
      });
    });
  }

  public playBump(strength = 0.6, wx?: number, wy?: number, wz?: number, metallic = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;

    // Heavy low thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135 + strength * 65, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(Math.min(0.32, 0.11 + strength * 0.2), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    this.connectSpatialOrDirect(g, wx, wy, wz);
    osc.start(t);
    osc.stop(t + 0.18);

    // Metallic crunch / scrape burst on hard building/guardrail hits
    if (this.noiseBuffer && (metallic || strength > 0.35)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(metallic ? 2400 : 1100, t);
      filt.Q.value = metallic ? 3.2 : 1.5;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(Math.min(0.24, 0.06 + strength * 0.16), t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      src.connect(filt);
      filt.connect(ng);
      this.connectSpatialOrDirect(ng, wx, wy, wz);
      src.start(t);
      src.stop(t + 0.15);
    }
  }

  public playGearShift(gear: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = gear < 0 ? 150 : 185 + gear * 48;
    osc.frequency.setValueAtTime(baseFreq * 0.72, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, t + 0.055);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public playUpgrade(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.17, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.36);
    });
  }

  public playDayComplete(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const melody = [
      { f: 523.25, d: 0 },
      { f: 659.25, d: 0.1 },
      { f: 783.99, d: 0.2 },
      { f: 1046.5, d: 0.32 },
      { f: 987.77, d: 0.48 },
      { f: 1046.5, d: 0.62 },
    ];
    melody.forEach((m, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + m.d;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === melody.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(m.f, st);
      const len = idx === melody.length - 1 ? 0.6 : 0.28;
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.22, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, st + len);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + len + 0.05);
    });
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.scrapeSource?.stop();
      this.driftSource?.stop();
      this.windSource?.stop();
      this.rainSource?.stop();
      this.oceanSource?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.unlocked = false;
  }
}
