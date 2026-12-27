import { RadioStationId, WeaponId } from './types';

export type VoicePersona = 'police' | 'civilian' | 'clerk' | 'driver' | 'swimmer' | 'rival' | 'medic';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPhase = 0;

  private screechNoise: AudioBufferSourceNode | null = null;
  private screechGain: GainNode | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private lastVoiceTime = 0;

  private muted = false;
  private voicesEnabled = true;
  private radioStation: RadioStationId = 'SOL';
  private unlocked = false;

  unlock(): void {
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

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 260;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();

      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 620;
      const sirenFilter = this.ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.value = 780;
      sirenFilter.Q.value = 2.0;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(sirenFilter);
      sirenFilter.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();

      const bufSize = this.ctx.sampleRate * 1.5;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.screechNoise = this.ctx.createBufferSource();
      this.screechNoise.buffer = noiseBuf;
      this.screechNoise.loop = true;
      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1450;
      screechFilter.Q.value = 4.2;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      this.screechNoise.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);
      this.screechNoise.start();

      this.unlocked = true;
      this.startRadioLoop();
    } catch {
      // Ignore Web Audio errors
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.44, this.ctx.currentTime, 0.04);
    }
  }

  setVoicesEnabled(enabled: boolean): void {
    this.voicesEnabled = enabled;
  }

  setRadioStation(station: RadioStationId): void {
    this.radioStation = station;
  }

  /**
   * Warm, punchy, clearly audible stylized vocal barks + walkie-talkie squelch (no robotic TTS!)
   */
  speak(_text: string, persona: VoicePersona = 'civilian', priority = false): void {
    if (this.muted || !this.voicesEnabled) return;
    if (!this.ctx || !this.masterGain) {
      this.unlock();
      if (!this.ctx || !this.masterGain) return;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = performance.now();
    if (!priority && now - this.lastVoiceTime < 320) return;
    this.lastVoiceTime = now;

    const t = this.ctx.currentTime;
    if (persona === 'police' || persona === 'medic') {
      // Crisp walkie-talkie double chirp + short filtered radio squelch
      const freqs = persona === 'police' ? [1180, 1480] : [920, 1180];
      freqs.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const chirp = this.ctx.createOscillator();
        chirp.type = 'triangle';
        const st = t + idx * 0.055;
        chirp.frequency.setValueAtTime(f, st);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.24, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.075);
        chirp.connect(g);
        g.connect(this.masterGain);
        chirp.start(st);
        chirp.stop(st + 0.085);
      });
      // Short filtered radio voice cadence blip after chirp
      const voice = this.ctx.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(persona === 'police' ? 185 : 225, t + 0.12);
      voice.frequency.exponentialRampToValueAtTime(persona === 'police' ? 145 : 255, t + 0.24);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150;
      bp.Q.value = 2.6;
      const vg = this.ctx.createGain();
      vg.gain.setValueAtTime(0.22, t + 0.12);
      vg.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
      voice.connect(bp);
      bp.connect(vg);
      vg.connect(this.masterGain);
      voice.start(t + 0.12);
      voice.stop(t + 0.29);
    } else if (persona === 'clerk') {
      // Audible panic double chirp / counter bell
      [0, 0.095].forEach((off) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(580, t + off);
        osc.frequency.exponentialRampToValueAtTime(890, t + off + 0.07);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.26, t + off);
        g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.095);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t + off);
        osc.stop(t + off + 0.11);
      });
    } else {
      // Warm two-syllable expressive game vocal bark ("Hey!", "Whoa!", gasp)
      const base =
        persona === 'driver' ? 205 : persona === 'rival' ? 142 : persona === 'swimmer' ? 315 : 245 + Math.random() * 55;
      const syllables = priority ? [0, 0.095] : [0];
      syllables.forEach((off, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        const sub = this.ctx.createOscillator();
        sub.type = 'sawtooth';
        const f0 = base * (idx === 0 ? 1.0 : 1.18);
        osc.frequency.setValueAtTime(f0, t + off);
        osc.frequency.exponentialRampToValueAtTime(f0 * (1.35 + Math.random() * 0.15), t + off + 0.055);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.82, t + off + 0.13);
        sub.frequency.setValueAtTime(f0 * 1.005, t + off);
        sub.frequency.exponentialRampToValueAtTime(f0 * 1.25, t + off + 0.06);

        const formant = this.ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.value = persona === 'rival' ? 680 : 980;
        formant.Q.value = 1.6;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.28, t + off);
        g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.155);
        osc.connect(formant);
        sub.connect(formant);
        formant.connect(g);
        g.connect(this.masterGain);
        osc.start(t + off);
        sub.start(t + off);
        osc.stop(t + off + 0.17);
        sub.stop(t + off + 0.17);
      });
    }
  }

  updateContinuous(
    dt: number,
    inVehicle: boolean,
    speedNorm: number,
    isDrifting: boolean,
    isBoat: boolean,
    hasSiren: boolean,
    ambulanceMode: boolean,
    active: boolean,
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineFilter || !this.screechGain || !this.sirenGain || !this.sirenOsc) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
      this.sirenGain.gain.setTargetAtTime(0, now, 0.1);
      return;
    }

    if (inVehicle) {
      const baseFreq = isBoat ? 42 : 52;
      const freqRange = isBoat ? 95 : 138;
      this.engineOsc.frequency.setTargetAtTime(baseFreq + speedNorm * freqRange, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(isBoat ? 220 + speedNorm * 240 : 280 + speedNorm * 580, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.055 + speedNorm * 0.065, now, 0.06);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    }

    const wantScreech = inVehicle && !isBoat && isDrifting && speedNorm > 0.25;
    this.screechGain.gain.setTargetAtTime(wantScreech ? 0.065 * Math.min(1, speedNorm) : 0, now, 0.04);

    if (hasSiren) {
      this.sirenPhase += dt * (ambulanceMode ? 4.8 : 3.0);
      const sweep = Math.sin(this.sirenPhase);
      this.sirenOsc.frequency.setTargetAtTime(ambulanceMode ? (sweep > 0 ? 780 : 580) : 640 + sweep * 195, now, 0.05);
      this.sirenGain.gain.setTargetAtTime(0.025, now, 0.14);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  playShot(weapon: WeaponId = 'pistol'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = weapon === 'shotgun' ? 'square' : 'sawtooth';
    const startFreq = weapon === 'shotgun' ? 165 : weapon === 'rifle' ? 420 : weapon === 'smg' ? 520 : 320;
    const dur = weapon === 'shotgun' ? 0.18 : weapon === 'smg' ? 0.06 : 0.1;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(weapon === 'shotgun' ? 0.32 : weapon === 'smg' ? 0.15 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.01);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playPunch(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playHorn(): void {
    if (this.muted) return;
    if (!this.ctx || !this.masterGain) {
      this.unlock();
      if (!this.ctx || !this.masterGain) return;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const now = this.ctx.currentTime;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.setValueAtTime(0.18, now + 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    f.connect(g);
    g.connect(this.masterGain);
    [410, 515].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(f);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  playFootstep(inWater = false): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(inWater ? 240 + Math.random() * 80 : 95 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(inWater ? 110 : 42, now + 0.05);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(inWater ? 0.05 : 0.032, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playCombo(count: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const pitch = Math.min(880, 340 + count * 75);
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.25, now + 0.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playSlide(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playGlassBreak(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [2400, 3150, 4200, 1850, 5100].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      const t = now + i * 0.015;
      osc.frequency.setValueAtTime(freq + Math.random() * 450, t);
      osc.frequency.exponentialRampToValueAtTime(750, t + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  playRobAlarm(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.22].forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      const t = now + offset;
      osc.frequency.setValueAtTime(980, t);
      osc.frequency.setValueAtTime(740, t + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.21);
    });
  }

  playCrash(intensity = 0.7): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const clamped = Math.min(1, Math.max(0.15, intensity));
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(115 + clamped * 45, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22 * clamped, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 520;
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [660, 990].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.17);
    });
  }

  playMissionComplete(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  playStunt(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  playCarDoor(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playRespray(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playWasted(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.85);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, now);
    f.frequency.exponentialRampToValueAtTime(160, now + 0.85);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.92);
  }

  playBusted(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [330, 293.66, 220].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.14;
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  private startRadioLoop(): void {
    if (this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.radioStation === 'OFF' || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      const step = this.musicStep % 16;
      this.musicStep++;

      if (this.radioStation === 'SOL') {
        const bassNotes = [110, 110, 110, 110, 87.31, 87.31, 87.31, 87.31, 130.81, 130.81, 130.81, 130.81, 98, 98, 98, 98];
        if (step % 2 === 0) this.playSynthNote(bassNotes[step], 'sawtooth', now, 0.21, 0.045, 420);
        const arpNotes = [440, 523.25, 659.25, 523.25, 349.23, 440, 523.25, 440, 523.25, 659.25, 783.99, 659.25, 392, 493.88, 587.33, 493.88];
        this.playSynthNote(arpNotes[step], 'triangle', now, 0.16, 0.025, 1600);
        if (step % 4 === 0) this.playKick(now, 0.08);
      } else if (this.radioStation === 'PALM') {
        if (step === 0) [261.63, 329.63, 392, 493.88].forEach((n) => this.playSynthNote(n, 'sine', now, 0.85, 0.022, 1200));
        else if (step === 8) [220, 261.63, 329.63, 392].forEach((n) => this.playSynthNote(n, 'sine', now, 0.85, 0.022, 1200));
        if (step === 0 || step === 6 || step === 10) this.playKick(now, 0.055);
      } else if (this.radioStation === 'HEAT') {
        const sub = [65.41, 0, 0, 65.41, 0, 0, 77.78, 0, 58.27, 0, 0, 58.27, 0, 73.42, 0, 0][step];
        if (sub > 0) this.playSynthNote(sub, 'triangle', now, 0.24, 0.085, 240);
        if (step === 0 || step === 8 || step === 10) this.playKick(now, 0.12);
        if (step === 4 || step === 12) this.playSynthNote(880, 'square', now, 0.05, 0.02, 2600);
      }
    }, 185);
  }

  private playSynthNote(
    freq: number,
    type: OscillatorType,
    startTime: number,
    dur: number,
    vol: number,
    cutoff: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  private playKick(startTime: number, vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, startTime);
    osc.frequency.exponentialRampToValueAtTime(36, startTime + 0.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + 0.15);
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
