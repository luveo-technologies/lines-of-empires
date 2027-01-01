class SoundEngine {
  private ctx: AudioContext | null = null;
  private out: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = true;
  private stepParity = false;
  private masterGain: GainNode | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.92, this.ctx!.currentTime, 0.03);
    }
    return this.muted;
  }

  public getVolume(): number {
    return this.masterGain ? this.masterGain.gain.value / 0.92 : 1;
  }

  public setVolume(v: number): void {
    const clamped = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(clamped * 0.92, this.ctx.currentTime, 0.03);
      // Auto-unmute when user raises volume above zero
      if (clamped > 0 && this.muted) {
        this.muted = false;
      }
    }
  }

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      // Soft dynamics compressor master bus keeps footsteps, reload foley & cannon blasts balanced without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;
      const master = this.ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.92;
      this.masterGain = master;
      comp.connect(master).connect(this.ctx.destination);
      this.out = comp;

      // Pre-build reusable 1.2s white noise buffer for muskets/cannons/drums/foley
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 1.2);
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      this.ctx = null;
      this.out = null;
    }
  }

  private get dest(): AudioNode | null {
    return this.out ?? this.ctx?.destination ?? null;
  }

  public playVolley(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    // 1. THUNDEROUS bass cannon-boom underlayer (chest punch)
    const bassOsc = ctx.createOscillator();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(95, now);
    bassOsc.frequency.exponentialRampToValueAtTime(22, now + 0.38);
    const bassG = ctx.createGain();
    bassG.gain.setValueAtTime(0.38, now);
    bassG.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    bassOsc.connect(bassG).connect(dest);
    bassOsc.start(now);
    bassOsc.stop(now + 0.5);

    // 2. Rolling crackle — 8 staggered musket pops for authentic battalion ripple
    for (let i = 0; i < 8; i++) {
      const t = now + i * 0.018 + Math.random() * 0.015;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.85 + Math.random() * 0.3;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 980 + Math.random() * 900;
      filter.Q.value = 0.8 + Math.random() * 1.2;

      const gain = ctx.createGain();
      const vol = 0.18 - i * 0.012;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18 + Math.random() * 0.12);

      src.connect(filter).connect(gain).connect(dest);
      src.start(t);
      src.stop(t + 0.35);
    }

    // 3. Supersonic snap — sharp transient that cuts through the mix
    const snap = ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    const snapG = ctx.createGain();
    snapG.gain.setValueAtTime(0.001, now);
    snapG.gain.exponentialRampToValueAtTime(0.22, now + 0.003);
    snapG.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    snap.connect(hp).connect(snapG).connect(dest);
    snap.start(now);
    snap.stop(now + 0.08);

    // 4. Outdoor reverb tail — distant rolling echo
    const tail = ctx.createBufferSource();
    tail.buffer = this.noiseBuffer;
    tail.playbackRate.value = 0.45;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(650, now + 0.1);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.9);
    const tailG = ctx.createGain();
    tailG.gain.setValueAtTime(0.001, now + 0.08);
    tailG.gain.linearRampToValueAtTime(0.14, now + 0.18);
    tailG.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    tail.connect(lp).connect(tailG).connect(dest);
    tail.start(now + 0.06);
    tail.stop(now + 1.2);

    // 5. Mid-frequency powder roar body
    const roar = ctx.createBufferSource();
    roar.buffer = this.noiseBuffer;
    const bpRoar = ctx.createBiquadFilter();
    bpRoar.type = 'bandpass';
    bpRoar.frequency.setValueAtTime(420, now);
    bpRoar.frequency.exponentialRampToValueAtTime(140, now + 0.5);
    bpRoar.Q.value = 1.8;
    const roarG = ctx.createGain();
    roarG.gain.setValueAtTime(0.001, now);
    roarG.gain.exponentialRampToValueAtTime(0.2, now + 0.01);
    roarG.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    roar.connect(bpRoar).connect(roarG).connect(dest);
    roar.start(now);
    roar.stop(now + 0.6);
  }

  public playCannon(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;

    // Low chest thump
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115 + Math.random() * 14, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.32, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(og).connect(dest);
    osc.start(now);
    osc.stop(now + 0.58);

    // Filtered blackpowder roar
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 0.72);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.28, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(lp).connect(ng).connect(dest);
    src.start(now);
    src.stop(now + 0.9);
  }

  public playDrumRoll(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const ctx = this.ctx;
    const noiseBuffer = this.noiseBuffer;
    const now = ctx.currentTime;
    const hits = [0, 0.08, 0.16, 0.24, 0.36, 0.44];
    hits.forEach((offset, idx) => {
      const t = now + offset;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = idx === 0 || idx === 4 ? 540 : 420;
      bp.Q.value = 2.1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      src.connect(bp).connect(g).connect(dest);
      src.start(t);
      src.stop(t + 0.09);
    });
  }

  public playBugleCharge(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const notes: Array<[number, number, number]> = [
      [392.0, 0, 0.11],
      [523.25, 0.12, 0.11],
      [659.25, 0.24, 0.14],
      [783.99, 0.4, 0.34],
    ];
    for (const [freq, start, dur] of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + start);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + start);
      g.gain.linearRampToValueAtTime(0.08, now + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(filter).connect(g).connect(dest);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.03);
    }
  }

  public playRally(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const freqs = [440, 554.37, 659.25];
    freqs.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.11, now + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.35);
      osc.connect(g).connect(dest);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.38);
    });
  }

  public playClick(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g).connect(dest);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /**
   * Spaceship-style reload: capacitor whine charge-up + energy hum + power lock-in click.
   * Sounds like a laser battery cycling its power cells between shots.
   */
  public playReload(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    // 1. Rising capacitor whine — the classic sci-fi power-up sweep
    const whine = ctx.createOscillator();
    whine.type = 'sawtooth';
    whine.frequency.setValueAtTime(180 + Math.random() * 40, now);
    whine.frequency.exponentialRampToValueAtTime(2400 + Math.random() * 600, now + 0.65);
    const whineFilter = ctx.createBiquadFilter();
    whineFilter.type = 'bandpass';
    whineFilter.frequency.setValueAtTime(600, now);
    whineFilter.frequency.exponentialRampToValueAtTime(3800, now + 0.65);
    whineFilter.Q.value = 4.5;
    const whineG = ctx.createGain();
    whineG.gain.setValueAtTime(0.001, now);
    whineG.gain.linearRampToValueAtTime(0.065, now + 0.12);
    whineG.gain.linearRampToValueAtTime(0.09, now + 0.5);
    whineG.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    whine.connect(whineFilter).connect(whineG).connect(dest);
    whine.start(now);
    whine.stop(now + 0.78);

    // 2. Energy hum undertone — deep resonant drone building tension
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.setValueAtTime(62, now);
    hum.frequency.linearRampToValueAtTime(110, now + 0.55);
    const humG = ctx.createGain();
    humG.gain.setValueAtTime(0.001, now);
    humG.gain.linearRampToValueAtTime(0.1, now + 0.2);
    humG.gain.linearRampToValueAtTime(0.14, now + 0.55);
    humG.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    hum.connect(humG).connect(dest);
    hum.start(now);
    hum.stop(now + 0.78);

    // 3. High-frequency shimmer — plasma containment field effect
    const shimmer = ctx.createOscillator();
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(3200, now + 0.08);
    shimmer.frequency.exponentialRampToValueAtTime(5800, now + 0.58);
    const shimG = ctx.createGain();
    shimG.gain.setValueAtTime(0.001, now + 0.08);
    shimG.gain.linearRampToValueAtTime(0.028, now + 0.28);
    shimG.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    shimmer.connect(shimG).connect(dest);
    shimmer.start(now + 0.08);
    shimmer.stop(now + 0.74);

    // 4. Power lock-in click at the end — satisfying "ready" thunk
    const lockT = now + 0.62;
    const lock = ctx.createOscillator();
    lock.type = 'square';
    lock.frequency.setValueAtTime(1200, lockT);
    lock.frequency.exponentialRampToValueAtTime(320, lockT + 0.04);
    const lockG = ctx.createGain();
    lockG.gain.setValueAtTime(0.12, lockT);
    lockG.gain.exponentialRampToValueAtTime(0.001, lockT + 0.06);
    lock.connect(lockG).connect(dest);
    lock.start(lockT);
    lock.stop(lockT + 0.08);

    // 5. Metallic resonance ping — energy cell seating into battery
    const pingT = now + 0.64;
    const ping = ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1840, pingT);
    ping.frequency.exponentialRampToValueAtTime(920, pingT + 0.18);
    const pingG = ctx.createGain();
    pingG.gain.setValueAtTime(0.08, pingT);
    pingG.gain.exponentialRampToValueAtTime(0.001, pingT + 0.22);
    ping.connect(pingG).connect(dest);
    ping.start(pingT);
    ping.stop(pingT + 0.25);
  }

  /**
   * Distinct firing report for Line Musket, heavy Grenadier Musket, and sharp Skirmisher Rifle.
   */
  public playMusketShot(subtype: 'line' | 'grenadier' | 'skirmisher' = 'line'): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    // 1. Crisp flintlock hammer click
    const clickOsc = ctx.createOscillator();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(subtype === 'skirmisher' ? 1900 : 1450, now);
    clickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.018);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.08, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    clickOsc.connect(cg).connect(dest);
    clickOsc.start(now);
    clickOsc.stop(now + 0.025);

    // 2. Barrel crack + low black-powder punch
    const shotAt = now + 0.018;
    const freqCenter = subtype === 'grenadier' ? 920 : subtype === 'skirmisher' ? 1850 : 1250;
    const bassStart = subtype === 'grenadier' ? 140 : subtype === 'skirmisher' ? 210 : 165;
    const echoDur = subtype === 'grenadier' ? 0.56 : subtype === 'skirmisher' ? 0.34 : 0.44;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(bassStart, shotAt);
    osc.frequency.exponentialRampToValueAtTime(34, shotAt + 0.14);
    const og = ctx.createGain();
    og.gain.setValueAtTime(subtype === 'grenadier' ? 0.28 : 0.22, shotAt);
    og.gain.exponentialRampToValueAtTime(0.001, shotAt + 0.18);
    osc.connect(og).connect(dest);
    osc.start(shotAt);
    osc.stop(shotAt + 0.2);

    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freqCenter, shotAt);
    bp.Q.value = subtype === 'skirmisher' ? 1.5 : 0.85;
    const kg = ctx.createGain();
    kg.gain.setValueAtTime(0.001, shotAt);
    kg.gain.exponentialRampToValueAtTime(subtype === 'grenadier' ? 0.3 : 0.24, shotAt + 0.005);
    kg.gain.exponentialRampToValueAtTime(0.001, shotAt + 0.22);
    crack.connect(bp).connect(kg).connect(dest);
    crack.start(shotAt);
    crack.stop(shotAt + 0.24);

    // 3. Rolling outdoor echo tail
    const tail = ctx.createBufferSource();
    tail.buffer = this.noiseBuffer;
    tail.playbackRate.value = 0.65;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(780, shotAt + 0.06);
    lp.frequency.exponentialRampToValueAtTime(160, shotAt + echoDur);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.11, shotAt + 0.06);
    tg.gain.exponentialRampToValueAtTime(0.001, shotAt + echoDur);
    tail.connect(lp).connect(tg).connect(dest);
    tail.start(shotAt + 0.05);
    tail.stop(shotAt + echoDur + 0.04);
  }

  /**
   * Subtle foley cues synced to infantry reload steps (paper cartridge, powder pour, ramrod scrape, pan click).
   */
  public playReloadStep(step: 'bite' | 'pour' | 'ramrod' | 'pan' | 'shoulder'): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;
    if (step === 'ramrod') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1420 + Math.random() * 180, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.17);

      const thump = ctx.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(210, now + 0.06);
      thump.frequency.exponentialRampToValueAtTime(88, now + 0.16);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.22, now + 0.06);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      thump.connect(tg).connect(dest);
      thump.start(now + 0.06);
      thump.stop(now + 0.19);
    } else if (step === 'pan') {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.032);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.15, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.045);

      const fizz = ctx.createBufferSource();
      fizz.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2600;
      const fg = ctx.createGain();
      fg.gain.setValueAtTime(0.11, now + 0.015);
      fg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      fizz.connect(hp).connect(fg).connect(dest);
      fizz.start(now + 0.015);
      fizz.stop(now + 0.13);
    } else if (step === 'shoulder') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.12);
    } else {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(step === 'bite' ? 2100 : 3400, now);
      bp.frequency.exponentialRampToValueAtTime(step === 'bite' ? 1200 : 1850, now + (step === 'bite' ? 0.14 : 0.28));
      bp.Q.value = step === 'bite' ? 1.5 : 1.1;
      const g = ctx.createGain();
      const dur = step === 'bite' ? 0.16 : 0.3;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(step === 'bite' ? 0.2 : 0.18, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp).connect(g).connect(dest);
      src.start(now);
      src.stop(now + dur + 0.02);
    }
  }

  /**
   * Audible marching or charging leather boot step on turf with alternating left/right pitch & kit rattle.
   */
  public playFootstep(mode: 'walk' | 'charge' = 'walk'): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;
    this.stepParity = !this.stepParity;
    const isCharge = mode === 'charge';

    // 1. Leather boot heel thud
    const heel = ctx.createOscillator();
    heel.type = 'triangle';
    const base = (this.stepParity ? 118 : 132) + (isCharge ? 18 : 0) + (Math.random() - 0.5) * 14;
    heel.frequency.setValueAtTime(base, now);
    heel.frequency.exponentialRampToValueAtTime(42, now + (isCharge ? 0.065 : 0.08));
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(isCharge ? 0.28 : 0.22, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + (isCharge ? 0.075 : 0.095));
    heel.connect(hg).connect(dest);
    heel.start(now);
    heel.stop(now + 0.11);

    // 2. Crisp turf / dirt crunch under sole
    const crunch = ctx.createBufferSource();
    crunch.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((isCharge ? 980 : 760) + (this.stepParity ? -70 : 70) + (Math.random() - 0.5) * 120, now);
    bp.Q.value = 1.3;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(isCharge ? 0.2 : 0.14, now + 0.012);
    cg.gain.exponentialRampToValueAtTime(0.001, now + (isCharge ? 0.095 : 0.115));
    crunch.connect(bp).connect(cg).connect(dest);
    crunch.start(now);
    crunch.stop(now + 0.13);

    // 3. Subtle brass buckle / cartridge box rattle when running at a charge
    if (isCharge) {
      this.playGearJingle(0.065);
    } else if (Math.random() < 0.45) {
      this.playGearJingle(0.032);
    }
  }

  /**
   * Subtle metallic bridle/buckle/bayonet clink synced to motion.
   */
  public playGearJingle(volume = 0.08): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;
    const freqs = [3100 + Math.random() * 600, 4450 + Math.random() * 800];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.022;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, t + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(volume * (idx === 0 ? 0.6 : 0.42), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  /**
   * Uniform wool & leather gear rustle plus knee-on-turf thud when taking a crouching firing stance.
   */
  public playCrouchRustle(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    // 1. Cloth & leather fold swoosh
    const rustle = ctx.createBufferSource();
    rustle.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    bp.Q.value = 1.05;
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.001, now);
    rg.gain.linearRampToValueAtTime(0.2, now + 0.045);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    rustle.connect(bp).connect(rg).connect(dest);
    rustle.start(now);
    rustle.stop(now + 0.32);

    // 2. Knee planting firmly on ground
    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(108, now + 0.07);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.2, now + 0.07);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thud.connect(tg).connect(dest);
    thud.start(now + 0.07);
    thud.stop(now + 0.21);

    this.playGearJingle(0.05);
  }

  /**
   * Organic horse hoof clip-clop synced to trot/gallop/charge gait impacts.
   */
  public playHoofStep(gait: 'trot' | 'gallop' = 'trot'): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;
    const pair = gait === 'gallop' ? [0, 0.072] : [0];
    for (const off of pair) {
      const t = now + off;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const base = (gait === 'gallop' ? 310 : 370) + (Math.random() - 0.5) * 90;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.4, t + 0.06);
      const og = ctx.createGain();
      og.gain.setValueAtTime(gait === 'gallop' ? 0.24 : 0.19, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.068);
      osc.connect(og).connect(dest);
      osc.start(t);
      osc.stop(t + 0.074);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 920 + Math.random() * 280;
      bp.Q.value = 2.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(gait === 'gallop' ? 0.16 : 0.12, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(bp).connect(ng).connect(dest);
      src.start(t);
      src.stop(t + 0.052);
    }
    this.playGearJingle(gait === 'gallop' ? 0.055 : 0.04);
  }

  /**
   * Fierce high-velocity saber air whoosh + faint metallic ring.
   */
  public playSwordSwing(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + 0.11);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.26);
    bp.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(bp).connect(g).connect(dest);
    src.start(now);
    src.stop(now + 0.3);

    const ring = ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(2520, now + 0.07);
    ring.frequency.exponentialRampToValueAtTime(1920, now + 0.36);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.085, now + 0.07);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    ring.connect(rg).connect(dest);
    ring.start(now + 0.07);
    ring.stop(now + 0.4);
  }

  public playLanceThrust(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(260, now);
    bp.frequency.exponentialRampToValueAtTime(1250, now + 0.09);
    bp.frequency.exponentialRampToValueAtTime(320, now + 0.22);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(bp).connect(g).connect(dest);
    src.start(now);
    src.stop(now + 0.26);
  }

  /**
   * Breathy warhorse snort and spirited whinny call when rearing up.
   */
  public playHorseSnort(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(760, now);
    bp.frequency.linearRampToValueAtTime(420, now + 0.28);
    bp.Q.value = 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.045);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(bp).connect(g).connect(dest);
    src.start(now);
    src.stop(now + 0.36);

    // Subtle spirited whinny harmonic
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now + 0.02);
    osc.frequency.linearRampToValueAtTime(980, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.42);
    const wbp = ctx.createBiquadFilter();
    wbp.type = 'bandpass';
    wbp.frequency.setValueAtTime(1100, now + 0.02);
    wbp.Q.value = 3.5;
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, now + 0.02);
    wg.gain.linearRampToValueAtTime(0.11, now + 0.08);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(wbp).connect(wg).connect(dest);
    osc.start(now + 0.02);
    osc.stop(now + 0.46);
  }

  /**
   * Hollow bronze-bore thump + damp sheepskin sponge swoosh when swabbing/ramming a 12-pdr cannon.
   */
  public playRammerSponge(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.15);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g).connect(dest);
    osc.start(now);
    osc.stop(now + 0.18);

    const swab = ctx.createBufferSource();
    swab.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(1350, now + 0.12);
    bp.Q.value = 1.4;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.14, now + 0.03);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    swab.connect(bp).connect(sg).connect(dest);
    swab.start(now);
    swab.stop(now + 0.2);
  }

  /**
   * Oak carriage creak & brass elevating-screw ratchet click during artillery aiming.
   */
  public playAimMechanism(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    // 1. Metallic elevating-screw ratchet ticks
    [0, 0.11].forEach((off, idx) => {
      const t = now + off;
      const tick = ctx.createOscillator();
      tick.type = 'square';
      tick.frequency.setValueAtTime(idx === 0 ? 780 : 690, t);
      tick.frequency.exponentialRampToValueAtTime(240, t + 0.028);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.12, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.034);
      tick.connect(tg).connect(dest);
      tick.start(t);
      tick.stop(t + 0.04);
    });

    // 2. Low oak wood creak
    const creak = ctx.createOscillator();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(145 + Math.random() * 25, now + 0.02);
    creak.frequency.linearRampToValueAtTime(108, now + 0.22);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 340;
    lp.Q.value = 4.2;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now + 0.02);
    cg.gain.linearRampToValueAtTime(0.11, now + 0.07);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    creak.connect(lp).connect(cg).connect(dest);
    creak.start(now + 0.02);
    creak.stop(now + 0.26);
  }

  /**
   * Sizzling black-powder fuse / flintlock pan flash spark.
   */
  public playFuseSpark(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2400, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(hp).connect(g).connect(dest);
    src.start(now);
    src.stop(now + 0.18);
  }

  /**
   * Heavy roundshot ground impact thud & turf/debris scatter.
   */
  public playCannonImpact(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(102, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.34);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.28, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(og).connect(dest);
    osc.start(now);
    osc.stop(now + 0.38);

    const debris = ctx.createBufferSource();
    debris.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(740, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.32);
    const dg = ctx.createGain();
    dg.gain.setValueAtTime(0.18, now);
    dg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    debris.connect(lp).connect(dg).connect(dest);
    debris.start(now);
    debris.stop(now + 0.38);
  }

  /**
   * Battle charge shock impact: steel clash + thunderous hoof/boot collision.
   */
  public playChargeClash(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    this.playSwordSwing();
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(g).connect(dest);
    osc.start(now);
    osc.stop(now + 0.34);
    this.playGearJingle(0.12);
  }

  /**
   * Massive 12-pdr artillery blast with chest punch, roaring powder wave, Doppler cannonball whistle & distant thud!
   */
  public playCannonBlast(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;

    this.playCannon();

    // Extra sharp muzzle supersonic crack
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1100;
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.22, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    crack.connect(hp).connect(hg).connect(dest);
    crack.start(now);
    crack.stop(now + 0.16);

    // Doppler falling roundshot whistle
    const wh = ctx.createOscillator();
    wh.type = 'sine';
    wh.frequency.setValueAtTime(1180, now + 0.08);
    wh.frequency.exponentialRampToValueAtTime(340, now + 0.92);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, now + 0.08);
    wg.gain.linearRampToValueAtTime(0.06, now + 0.24);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    wh.connect(wg).connect(dest);
    wh.start(now + 0.08);
    wh.stop(now + 0.98);

    // Distant earth impact thud
    const imp = ctx.createOscillator();
    imp.type = 'sine';
    imp.frequency.setValueAtTime(92, now + 0.92);
    imp.frequency.exponentialRampToValueAtTime(28, now + 1.24);
    const ig = ctx.createGain();
    ig.gain.setValueAtTime(0.2, now + 0.92);
    ig.gain.exponentialRampToValueAtTime(0.001, now + 1.28);
    imp.connect(ig).connect(dest);
    imp.start(now + 0.92);
    imp.stop(now + 1.3);
  }

  public playOutcome(victory: boolean): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.dest;
    if (!dest) return;
    const now = this.ctx.currentTime;
    const seq = victory
      ? [
          [392.0, 0, 0.22],
          [523.25, 0.2, 0.22],
          [659.25, 0.4, 0.22],
          [783.99, 0.6, 0.65],
        ]
      : [
          [329.63, 0, 0.3],
          [293.66, 0.28, 0.3],
          [261.63, 0.56, 0.6],
        ];
    for (const [freq, start, dur] of seq) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + start);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = victory ? 1500 : 800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + start);
      g.gain.linearRampToValueAtTime(0.08, now + start + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(lp).connect(g).connect(dest);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.04);
    }
  }
}

export const soundEngine = new SoundEngine();
