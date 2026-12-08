// Warm, rounded retro RPG Web Audio API SFX & Cozy BGM engine
// Designed with filtered voices, soft curved envelopes, subtle room reverb,
// and gentle dynamics compression so every sound feels plush rather than pointy.

type SceneKind = 'free_market' | 'dungeon';

interface WarmToneOptions {
  freq: number;
  duration: number;
  type?: 'sine' | 'triangle';
  volume?: number;
  attack?: number;
  hold?: number;
  release?: number;
  slideTo?: number;
  slideTime?: number;
  delay?: number;
  filterStart?: number;
  filterEnd?: number;
  filterQ?: number;
  harmonicRatio?: number;
  harmonicGain?: number;
  detuneCents?: number;
  vibratoHz?: number;
  vibratoCents?: number;
  bus?: 'bgm' | 'sfx';
  reverbSend?: number;
}

interface VelvetNoiseOptions {
  duration: number;
  volume?: number;
  attack?: number;
  delay?: number;
  filterType?: 'bandpass' | 'lowpass';
  freqStart: number;
  freqEnd?: number;
  q?: number;
  bus?: 'bgm' | 'sfx';
  reverbSend?: number;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public muted = true;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmPhrase = 0;
  private nextStepTime = 0;
  private currentScene: SceneKind = 'free_market';

  // Gentle anti-stacking / musical combo state for rapid coin pickups
  private lastCoinTime = 0;
  private coinStreak = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        try {
          this.ctx = new AC();
          this.buildAudioGraph(this.ctx);
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildAudioGraph(ctx: AudioContext) {
    // Master output chain: HighPass (clean low end) -> Warm LowPass -> Soft Compressor -> Master Gain -> Destination
    const highPass = ctx.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = 45;
    highPass.Q.value = 0.7;

    const warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.value = 2850;
    warmthFilter.Q.value = 0.55;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 24;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.2;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0.0001 : 0.88;

    highPass.connect(warmthFilter);
    warmthFilter.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    // Cozy velvet room reverb (warm low-passed stereo impulse)
    const reverb = ctx.createConvolver();
    reverb.buffer = this.createWarmImpulse(ctx, 1.25);
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.34;
    reverb.connect(reverbReturn);
    reverbReturn.connect(highPass);
    this.reverbNode = reverb;

    // Dedicated BGM bus (extra warm & tucked neatly behind SFX)
    const bgmBus = ctx.createGain();
    bgmBus.gain.value = 0.9;
    const bgmFilter = ctx.createBiquadFilter();
    bgmFilter.type = 'lowpass';
    bgmFilter.frequency.value = 1750;
    bgmFilter.Q.value = 0.5;
    const bgmReverbSend = ctx.createGain();
    bgmReverbSend.gain.value = 0.38;

    bgmBus.connect(bgmFilter);
    bgmFilter.connect(highPass);
    bgmFilter.connect(bgmReverbSend);
    bgmReverbSend.connect(reverb);
    this.bgmBus = bgmBus;

    // Dedicated SFX bus (clear & tactile, never brittle)
    const sfxBus = ctx.createGain();
    sfxBus.gain.value = 1.0;
    const sfxFilter = ctx.createBiquadFilter();
    sfxFilter.type = 'lowpass';
    sfxFilter.frequency.value = 3200;
    sfxFilter.Q.value = 0.5;
    const sfxReverbSend = ctx.createGain();
    sfxReverbSend.gain.value = 0.2;

    sfxBus.connect(sfxFilter);
    sfxFilter.connect(highPass);
    sfxFilter.connect(sfxReverbSend);
    sfxReverbSend.connect(reverb);
    this.sfxBus = sfxBus;

    // Pre-generate smooth pink noise for airy whooshes and soft brush textures
    this.noiseBuffer = this.createPinkNoiseBuffer(ctx, 2.0);
  }

  private createWarmImpulse(ctx: AudioContext, durationSec: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const buffer = ctx.createBuffer(2, length, rate);
    const preDelaySamples = Math.floor(rate * 0.014);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp1 = 0;
      let lp2 = 0;
      for (let i = 0; i < length; i++) {
        if (i < preDelaySamples) {
          data[i] = 0;
          continue;
        }
        const t = (i - preDelaySamples) / (length - preDelaySamples);
        // Smooth velvet fade-in then exponential tail
        const fadeIn = Math.min(1, (i - preDelaySamples) / (rate * 0.035));
        const decay = Math.pow(1 - t, 2.8);
        const white = Math.random() * 2 - 1;
        // Two-pole smoothing removes metallic sparkle from the reverb tail
        lp1 = lp1 * 0.82 + white * 0.18;
        lp2 = lp2 * 0.72 + lp1 * 0.28;
        data[i] = lp2 * decay * fadeIn * 0.75;
      }
    }
    return buffer;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    // Paul Kellet pink noise filter
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && !this.bgmTimer) {
      this.startBgmLoop();
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(
        this.muted ? 0.0001 : 0.88,
        now + (this.muted ? 0.06 : 0.12)
      );
    }
    if (this.muted && this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    } else if (!this.muted) {
      this.unlock();
    }
    return this.muted;
  }

  public setScene(scene: SceneKind) {
    if (this.currentScene === scene) return;
    this.currentScene = scene;
    this.bgmStep = 0;
    this.bgmPhrase = 0;
    if (this.ctx && this.ctx.state === 'running') {
      // Brief breath after portal chime before the new scene's music blooms in
      this.nextStepTime = Math.max(this.nextStepTime, this.ctx.currentTime + 0.32);
    }
  }

  private jitter(ratio = 0.025): number {
    return 1 + (Math.random() * 2 - 1) * ratio;
  }

  /**
   * Core rounded tonal voice: filtered sine/triangle with soft curved attack,
   * gentle dynamic filter bloom, optional harmonic layer, and smooth tail.
   */
  private warmTone(opts: WarmToneOptions, atTime?: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmBus || !this.sfxBus) return;

    const {
      freq,
      duration,
      type = 'sine',
      volume = 0.08,
      attack = 0.022,
      hold = 0.01,
      release,
      slideTo,
      slideTime,
      delay = 0,
      filterStart,
      filterEnd,
      filterQ = 0.7,
      harmonicRatio,
      harmonicGain = 0.22,
      detuneCents = 0,
      vibratoHz,
      vibratoCents = 8,
      bus = 'sfx',
      reverbSend = 0,
    } = opts;

    const start = Math.max(ctx.currentTime, atTime ?? ctx.currentTime) + delay;
    const rel = release ?? Math.max(0.08, duration - attack - hold);
    const tau = Math.max(0.02, rel / 3.6);
    const end = start + attack + hold + tau * 5.8;

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, start);
    voiceGain.gain.linearRampToValueAtTime(volume, start + attack);
    if (hold > 0.002) {
      voiceGain.gain.setValueAtTime(volume, start + attack + hold);
    }
    voiceGain.gain.setTargetAtTime(0.0001, start + attack + hold, tau);

    // Per-voice dynamic low-pass filter softens transients and adds mallet/felt warmth
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = filterQ;
    const fPeak = filterStart ?? Math.min(3400, Math.max(650, freq * 3.0));
    const fBase = filterEnd ?? Math.min(1800, Math.max(380, freq * 1.45));
    filter.frequency.setValueAtTime(fPeak, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, fBase), start + attack + rel * 0.85);

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (detuneCents) {
      osc.detune.setValueAtTime(detuneCents, start);
    }
    if (slideTo) {
      const sDur = slideTime ?? Math.max(0.04, duration * 0.82);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), start + sDur);
    }

    // Optional soft vibrato (great for cozy flute/pad leads)
    let lfo: OscillatorNode | null = null;
    if (vibratoHz) {
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = vibratoHz;
      lfoGain.gain.setValueAtTime(0, start);
      lfoGain.gain.linearRampToValueAtTime(vibratoCents, start + attack + 0.14);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.detune);
      lfo.start(start);
      lfo.stop(end + 0.04);
    }

    osc.connect(filter);

    // Optional warm overtone / chorus harmonic
    let harmOsc: OscillatorNode | null = null;
    if (harmonicRatio) {
      harmOsc = ctx.createOscillator();
      harmOsc.type = 'sine';
      harmOsc.frequency.setValueAtTime(freq * harmonicRatio, start);
      if (slideTo) {
        const sDur = slideTime ?? Math.max(0.04, duration * 0.82);
        harmOsc.frequency.exponentialRampToValueAtTime(
          Math.max(40, slideTo * harmonicRatio),
          start + sDur
        );
      }
      const harmGainNode = ctx.createGain();
      harmGainNode.gain.value = harmonicGain;
      harmOsc.connect(harmGainNode);
      harmGainNode.connect(filter);
      harmOsc.start(start);
      harmOsc.stop(end + 0.04);
    }

    filter.connect(voiceGain);

    const dest = bus === 'bgm' ? this.bgmBus : this.sfxBus;
    voiceGain.connect(dest);

    if (reverbSend > 0 && this.reverbNode) {
      const sendGain = ctx.createGain();
      sendGain.gain.value = reverbSend;
      voiceGain.connect(sendGain);
      sendGain.connect(this.reverbNode);
    }

    osc.start(start);
    osc.stop(end + 0.04);
  }

  /**
   * Soft pink-noise whoosh / sparkle layer (replaces harsh sawtooth zaps).
   */
  private velvetNoise(opts: VelvetNoiseOptions, atTime?: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.bgmBus || !this.sfxBus) return;

    const {
      duration,
      volume = 0.06,
      attack = 0.025,
      delay = 0,
      filterType = 'bandpass',
      freqStart,
      freqEnd,
      q = 1.4,
      bus = 'sfx',
      reverbSend = 0,
    } = opts;

    const start = Math.max(ctx.currentTime, atTime ?? ctx.currentTime) + delay;
    const rel = Math.max(0.04, duration - attack);
    const tau = rel / 3.2;
    const end = start + attack + tau * 5.2;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, start);
    if (freqEnd) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), start + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + attack);
    gain.gain.setTargetAtTime(0.0001, start + attack, tau);

    src.connect(filter);
    filter.connect(gain);

    const dest = bus === 'bgm' ? this.bgmBus : this.sfxBus;
    gain.connect(dest);

    if (reverbSend > 0 && this.reverbNode) {
      const send = ctx.createGain();
      send.gain.value = reverbSend;
      gain.connect(send);
      send.connect(this.reverbNode);
    }

    const randomOffset = Math.random() * 1.2;
    src.start(start, randomOffset);
    src.stop(end + 0.04);
  }

  /**
   * Lush warm chord pad swell for cozy BGM atmosphere.
   */
  private warmPadChord(notes: number[], duration: number, volume: number, cutoff: number, atTime: number) {
    notes.forEach((freq, i) => {
      this.warmTone(
        {
          freq,
          duration,
          type: i === 0 ? 'sine' : 'triangle',
          volume: volume / Math.sqrt(notes.length),
          attack: 0.36 + i * 0.04,
          hold: Math.max(0.2, duration * 0.35),
          release: duration * 0.55,
          filterStart: cutoff,
          filterEnd: cutoff * 0.65,
          detuneCents: (i % 2 === 0 ? 1 : -1) * 4,
          bus: 'bgm',
          reverbSend: 0.22,
        },
        atTime
      );
    });
  }

  /**
   * Subtle low-register sub-bass foundation (adds cozy weight without muddying the mix).
   */
  private subtleSubBass(freq: number, duration: number, volume: number, atTime: number) {
    this.warmTone(
      {
        freq,
        duration,
        type: 'sine',
        volume,
        attack: Math.min(0.24, duration * 0.16),
        hold: duration * 0.42,
        release: duration * 0.48,
        harmonicRatio: 2,
        harmonicGain: 0.18,
        filterStart: 220,
        filterEnd: 130,
        bus: 'bgm',
      },
      atTime
    );
  }

  /**
   * Soft inner-voice harmony (velvety thirds/sixths tucked gently beneath the lead).
   */
  private subtleHarmonyVoice(
    freq: number,
    duration: number,
    volume: number,
    cutoff: number,
    atTime: number,
    vibrato = false
  ) {
    this.warmTone(
      {
        freq,
        duration,
        type: 'triangle',
        volume,
        attack: vibrato ? 0.12 : 0.055,
        hold: Math.max(0.06, duration * 0.28),
        release: duration * 0.68,
        detuneCents: 3,
        vibratoHz: vibrato ? 4.2 : undefined,
        vibratoCents: vibrato ? 6 : undefined,
        filterStart: cutoff,
        filterEnd: cutoff * 0.56,
        bus: 'bgm',
        reverbSend: 0.3,
      },
      atTime
    );
  }

  private startBgmLoop() {
    if (this.bgmTimer !== null || !this.ctx) return;

    this.nextStepTime = this.ctx.currentTime + 0.12;

    // Lookahead scheduler keeps timing silky smooth and avoids tab-sleep bursts
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      if (typeof document !== 'undefined' && document.hidden) {
        this.nextStepTime = this.ctx.currentTime + 0.15;
        return;
      }

      const stepDur = this.currentScene === 'free_market' ? 0.315 : 0.30;
      const now = this.ctx.currentTime;

      // Recover cleanly if timer lagged
      if (this.nextStepTime < now - 0.1) {
        this.nextStepTime = now + 0.05;
      }

      while (this.nextStepTime < now + 0.18) {
        const step = this.bgmStep % 32;
        if (this.currentScene === 'free_market') {
          this.scheduleFreeMarketStep(step, this.nextStepTime, stepDur, this.bgmPhrase);
        } else {
          this.scheduleDungeonStep(step, this.nextStepTime, stepDur, this.bgmPhrase);
        }
        this.bgmStep = (this.bgmStep + 1) % 32;
        if (this.bgmStep === 0) {
          this.bgmPhrase = (this.bgmPhrase + 1) % 2;
        }
        this.nextStepTime += stepDur;
      }
    }, 70);
  }

  /**
   * Free Market BGM — Sunny, cozy felt-Rhodes & kalimba lounge in F Major
   * Progression: Fmaj9 -> Dm9 -> Bbmaj7 -> C9sus4 (4 bars, 32 eighth-note steps)
   */
  private scheduleFreeMarketStep(step: number, time: number, stepDur: number, phrase: number) {
    // Bar-level warm pad chords (gentle room bed)
    const chords: Record<number, number[]> = {
      0: [174.61, 220.0, 261.63, 329.63], // Fmaj7
      8: [146.83, 220.0, 261.63, 329.63], // Dm9
      16: [116.54, 174.61, 220.0, 293.66], // Bbmaj7
      24: [130.81, 196.0, 233.08, 293.66], // C9sus4
    };
    if (chords[step]) {
      this.warmPadChord(chords[step], stepDur * 8.2, 0.036, 920, time);
    }

    // Subtle sub-bass bar anchors (velvety low-octave lounge foundation)
    const subAnchors: Record<number, number> = {
      0: 87.31, // F2
      8: 73.42, // D2
      16: 58.27, // Bb1
      24: 65.41, // C2
    };
    if (subAnchors[step]) {
      this.subtleSubBass(subAnchors[step], stepDur * 7.6, 0.03, time);
    }

    // Soft rounded sine bass on beats 1 & 3 (with gentle passing notes)
    const bass: Record<number, number> = {
      0: 87.31, // F2
      4: 130.81, // C3
      8: 146.83, // D3
      12: 110.0, // A2
      16: 116.54, // Bb2
      20: 146.83, // D3
      24: 130.81, // C3
      28: 98.0, // G2
    };
    if (bass[step]) {
      this.warmTone(
        {
          freq: bass[step],
          duration: stepDur * 3.4,
          type: 'sine',
          volume: 0.052,
          attack: 0.035,
          hold: stepDur * 0.8,
          release: stepDur * 2.2,
          harmonicRatio: 2,
          harmonicGain: 0.14,
          filterStart: 420,
          filterEnd: 240,
          bus: 'bgm',
        },
        time
      );
    }

    // Gentle walking-bass ghost approach pickups leading cleanly into each chord change
    const bassWalk: Record<number, number> = {
      7: 82.41, // E2 -> D2/D3
      15: 130.81, // C3 -> Bb2
      23: 98.0, // G2 -> C3
      31: 65.41, // C2 -> F2
    };
    if (bassWalk[step]) {
      this.warmTone(
        {
          freq: bassWalk[step],
          duration: stepDur * 1.15,
          type: 'sine',
          volume: 0.025,
          attack: 0.024,
          hold: stepDur * 0.22,
          release: stepDur * 0.8,
          harmonicRatio: 2,
          harmonicGain: 0.12,
          filterStart: 310,
          filterEnd: 180,
          bus: 'bgm',
        },
        time
      );
    }

    // Gentle felt-piano / kalimba melody (spacious, warm mid-register, never piercing)
    const melody: Record<number, { f: number; len: number; v?: number }> = {
      0: { f: 523.25, len: 2.2, v: 0.038 }, // C5
      3: { f: 587.33, len: 1.8, v: 0.034 }, // D5
      5: { f: 440.0, len: 2.6, v: 0.036 }, // A4
      8: { f: 523.25, len: 2.0, v: 0.036 }, // C5
      10: { f: 440.0, len: 1.8, v: 0.032 }, // A4
      12: { f: 392.0, len: 3.0, v: 0.034 }, // G4
      16: { f: 440.0, len: 2.2, v: 0.036 }, // A4
      19: { f: 523.25, len: 1.8, v: 0.036 }, // C5
      21: { f: 587.33, len: 2.6, v: 0.038 }, // D5
      24: { f: 659.25, len: 2.2, v: 0.034 }, // E5 (softly tucked)
      27: { f: 587.33, len: 1.8, v: 0.032 }, // D5
      29: { f: 523.25, len: 2.6, v: 0.034 }, // C5
    };
    const m = melody[step];
    if (m) {
      this.warmTone(
        {
          freq: m.f,
          duration: stepDur * m.len,
          type: 'sine',
          volume: m.v ?? 0.035,
          attack: 0.026,
          hold: 0.04,
          release: stepDur * m.len * 0.9,
          harmonicRatio: 2,
          harmonicGain: 0.16,
          filterStart: 1350,
          filterEnd: 680,
          bus: 'bgm',
          reverbSend: 0.25,
        },
        time
      );
    }

    // Subtle inner-voice harmony shadowing the melody in warm thirds & sixths
    const innerHarmony: Record<number, { f: number; len: number }> = {
      0: { f: 440.0, len: 2.4 }, // A4 (3rd under C5)
      3: { f: 349.23, len: 2.0 }, // F4 (6th under D5)
      5: { f: 349.23, len: 2.6 }, // F4 (3rd under A4)
      8: { f: 440.0, len: 2.2 }, // A4 (3rd under C5)
      10: { f: 349.23, len: 2.0 }, // F4 (3rd under A4)
      12: { f: 329.63, len: 3.0 }, // E4 (3rd under G4, Dm9 color)
      16: { f: 349.23, len: 2.4 }, // F4 (3rd under A4)
      19: { f: 440.0, len: 2.0 }, // A4 (3rd under C5)
      21: { f: 466.16, len: 2.6 }, // Bb4 (3rd under D5)
      24: { f: 392.0, len: 2.4 }, // G4 (6th under E5)
      27: { f: 466.16, len: 2.0 }, // Bb4 (3rd under D5)
      29: { f: 392.0, len: 2.8 }, // G4 (4th under C5, resolves to A4)
    };
    const ih = innerHarmony[step];
    if (ih) {
      this.subtleHarmonyVoice(ih.f, stepDur * ih.len, 0.015, 760, time);
    }

    // Alternating B-phrase warm 9th/6th bell-pad dyad on beat 3 so the 8-bar loop breathes
    if (phrase === 1) {
      const bPhraseSparkle: Record<number, [number, number]> = {
        4: [329.63, 392.0], // E4 + G4 (Fmaj9 shimmer)
        12: [261.63, 329.63], // C4 + E4 (Dm9 shimmer)
        20: [293.66, 349.23], // D4 + F4 (Bbmaj7 shimmer)
        28: [293.66, 392.0], // D4 + G4 (C9sus4 shimmer)
      };
      const dyad = bPhraseSparkle[step];
      if (dyad) {
        dyad.forEach((f) => this.subtleHarmonyVoice(f, stepDur * 3.4, 0.011, 820, time));
      }
    }

    // Subtle cozy off-beat harp accompaniment
    const harp: Record<number, number> = {
      2: 329.63,
      6: 349.23,
      11: 329.63,
      14: 261.63,
      18: 293.66,
      22: 349.23,
      26: 392.0,
      30: 349.23,
    };
    if (harp[step]) {
      this.warmTone(
        {
          freq: harp[step],
          duration: stepDur * 2.2,
          type: 'triangle',
          volume: 0.017,
          attack: 0.022,
          release: stepDur * 2.0,
          filterStart: 950,
          filterEnd: 460,
          bus: 'bgm',
          reverbSend: 0.2,
        },
        time
      );
    }
  }

  /**
   * Dungeon BGM — Mysterious, velvety Sleepywood-style harp, dark pad & breathy flute in D Minor
   * Progression: Dm9 -> Bbmaj7 -> Gm7 -> Asus4 (zero harsh sawtooth!)
   */
  private scheduleDungeonStep(step: number, time: number, stepDur: number, phrase: number) {
    const pads: Record<number, number[]> = {
      0: [146.83, 220.0, 261.63, 329.63], // Dm9
      8: [116.54, 174.61, 220.0, 293.66], // Bbmaj7
      16: [98.0, 174.61, 233.08, 293.66], // Gm7
      24: [110.0, 164.81, 220.0, 293.66], // Asus4
    };
    if (pads[step]) {
      this.warmPadChord(pads[step], stepDur * 8.4, 0.04, 720, time);
    }

    // Subtle deep sub-bass drone pedal anchoring each bar
    const subDrone: Record<number, number> = {
      0: 73.42, // D2
      8: 58.27, // Bb1
      16: 49.0, // G1
      24: 55.0, // A1
    };
    if (subDrone[step]) {
      this.subtleSubBass(subDrone[step], stepDur * 7.8, 0.034, time);
    }

    // Deep pillowy sub-pulse on beats 1 and 3
    const bass: Record<number, number> = {
      0: 73.42, // D2
      4: 110.0, // A2
      8: 116.54, // Bb2
      12: 87.31, // F2
      16: 98.0, // G2
      20: 116.54, // Bb2
      24: 110.0, // A2
      28: 82.41, // E2
    };
    if (bass[step]) {
      this.warmTone(
        {
          freq: bass[step],
          duration: stepDur * 3.2,
          type: 'sine',
          volume: 0.056,
          attack: 0.04,
          hold: stepDur * 0.7,
          release: stepDur * 2.1,
          harmonicRatio: 2,
          harmonicGain: 0.12,
          filterStart: 320,
          filterEnd: 180,
          bus: 'bgm',
        },
        time
      );
    }

    // Subtle syncopated low bass passing notes leading into the next bar
    const bassLead: Record<number, number> = {
      6: 65.41, // C2 -> Bb1
      14: 55.0, // A1 -> G1
      22: 87.31, // F2 -> A2/A1
      30: 82.41, // E2 -> D2
    };
    if (bassLead[step]) {
      this.warmTone(
        {
          freq: bassLead[step],
          duration: stepDur * 1.45,
          type: 'sine',
          volume: 0.026,
          attack: 0.03,
          hold: stepDur * 0.25,
          release: stepDur * 0.95,
          harmonicRatio: 2,
          harmonicGain: 0.14,
          filterStart: 260,
          filterEnd: 150,
          bus: 'bgm',
        },
        time
      );
    }

    // Warm nylon-harp arpeggio (gentle, atmospheric, softly low-passed)
    const harpPattern: (number | null)[] = [
      220.0, null, 293.66, 329.63, 261.63, null, 220.0, null,
      174.61, null, 220.0, 293.66, 261.63, null, 220.0, null,
      196.0, null, 233.08, 293.66, 261.63, null, 233.08, null,
      220.0, null, 293.66, 329.63, 293.66, null, 261.63, null,
    ];
    const h = harpPattern[step];
    if (h) {
      this.warmTone(
        {
          freq: h,
          duration: stepDur * 2.4,
          type: 'triangle',
          volume: 0.022,
          attack: 0.02,
          release: stepDur * 2.1,
          filterStart: 980,
          filterEnd: 420,
          bus: 'bgm',
          reverbSend: 0.3,
        },
        time
      );
    }

    // Sparse, breathy ocarina / flute motif with soft vibrato
    const flute: Record<number, { f: number; len: number }> = {
      0: { f: 440.0, len: 3.4 }, // A4
      4: { f: 523.25, len: 2.6 }, // C5
      8: { f: 440.0, len: 3.8 }, // A4
      16: { f: 392.0, len: 2.6 }, // G4
      19: { f: 440.0, len: 2.2 }, // A4
      22: { f: 466.16, len: 2.2 }, // Bb4
      24: { f: 440.0, len: 4.5 }, // A4
    };
    const fl = flute[step];
    if (fl) {
      this.warmTone(
        {
          freq: fl.f,
          duration: stepDur * fl.len,
          type: 'sine',
          volume: 0.03,
          attack: 0.075,
          hold: stepDur * fl.len * 0.3,
          release: stepDur * fl.len * 0.65,
          vibratoHz: 4.6,
          vibratoCents: 9,
          filterStart: 1200,
          filterEnd: 850,
          bus: 'bgm',
          reverbSend: 0.35,
        },
        time
      );
    }

    // Subtle velvety chamber-string harmony counter-voice beneath the flute
    const chamberHarmony: Record<number, { f: number; len: number }> = {
      0: { f: 349.23, len: 3.6 }, // F4 (minor 3rd below A4)
      4: { f: 329.63, len: 3.0 }, // E4 (6th below C5, Dm9)
      8: { f: 293.66, len: 3.8 }, // D4 (5th below A4, Bbmaj7)
      12: { f: 349.23, len: 3.2 }, // F4 (soft echo in the flute rest)
      16: { f: 233.08, len: 3.0 }, // Bb3 (6th below G4, Gm7)
      19: { f: 293.66, len: 2.6 }, // D4 (5th below A4)
      24: { f: 329.63, len: 4.4 }, // E4 (5th of Asus4)
    };
    const ch = chamberHarmony[step];
    if (ch) {
      this.subtleHarmonyVoice(ch.f, stepDur * ch.len, 0.017, 680, time, true);
    }

    // B-phrase subtle Aeolian turnaround swell on bar 4 beat 3
    if (phrase === 1 && step === 28) {
      this.subtleHarmonyVoice(261.63, stepDur * 3.6, 0.015, 640, time, true); // C4 -> D4/F4
    }
  }

  // ==================== SFX (Warm, Rounded & Tactile) ====================

  /** Soft pillowy bouncy hop */
  public jump() {
    const j = this.jitter(0.03);
    // Warm rising sine core
    this.warmTone({
      freq: 205 * j,
      slideTo: 390 * j,
      slideTime: 0.14,
      duration: 0.18,
      type: 'sine',
      volume: 0.11,
      attack: 0.016,
      release: 0.13,
      filterStart: 1200,
      filterEnd: 700,
    });
    // Cushioned sub-body gives bounce without sharpness
    this.warmTone({
      freq: 115 * j,
      slideTo: 210 * j,
      slideTime: 0.12,
      duration: 0.15,
      type: 'triangle',
      volume: 0.055,
      attack: 0.018,
      release: 0.1,
      filterStart: 500,
      filterEnd: 300,
    });
  }

  /** Airy, silky ribbon/wand whoosh (no harsh sawtooth zap) */
  public slash() {
    const j = this.jitter(0.04);
    // Velvety wind swish
    this.velvetNoise({
      duration: 0.16,
      volume: 0.13,
      attack: 0.022,
      filterType: 'bandpass',
      freqStart: 1350 * j,
      freqEnd: 420 * j,
      q: 1.25,
      reverbSend: 0.15,
    });
    // Soft warm mid-low swirl body
    this.warmTone({
      freq: 310 * j,
      slideTo: 145 * j,
      slideTime: 0.12,
      duration: 0.15,
      type: 'triangle',
      volume: 0.075,
      attack: 0.014,
      release: 0.11,
      filterStart: 850,
      filterEnd: 320,
    });
  }

  /** Shimmery warm starlight celesta cast */
  public starBeam() {
    const j = this.jitter(0.025);
    // Soft sparkling air shimmer
    this.velvetNoise({
      duration: 0.18,
      volume: 0.065,
      attack: 0.03,
      filterType: 'bandpass',
      freqStart: 1500 * j,
      freqEnd: 2200 * j,
      q: 2.0,
      reverbSend: 0.3,
    });
    // Warm rising dual-chime
    this.warmTone({
      freq: 440 * j,
      slideTo: 587.33 * j,
      slideTime: 0.15,
      duration: 0.24,
      type: 'sine',
      volume: 0.095,
      attack: 0.022,
      release: 0.2,
      harmonicRatio: 2,
      harmonicGain: 0.18,
      filterStart: 1900,
      filterEnd: 1000,
      reverbSend: 0.35,
    });
    this.warmTone({
      freq: 659.25 * j,
      slideTo: 880 * j,
      slideTime: 0.16,
      duration: 0.26,
      delay: 0.045,
      type: 'sine',
      volume: 0.072,
      attack: 0.024,
      release: 0.22,
      filterStart: 2100,
      filterEnd: 1100,
      reverbSend: 0.4,
    });
  }

  /** Lush blooming magical wand nova chord + soft cushion boom */
  public flexNova() {
    // Soft cushioned magical bloom thump
    this.warmTone({
      freq: 145,
      slideTo: 62,
      slideTime: 0.26,
      duration: 0.34,
      type: 'sine',
      volume: 0.14,
      attack: 0.02,
      release: 0.28,
      filterStart: 360,
      filterEnd: 160,
    });
    // Ethereal airy burst
    this.velvetNoise({
      duration: 0.34,
      volume: 0.09,
      attack: 0.04,
      filterType: 'bandpass',
      freqStart: 700,
      freqEnd: 1850,
      q: 1.1,
      reverbSend: 0.42,
    });
    // Rolling warm Fmaj9 celesta/harp cascade
    const notes = [349.23, 440.0, 523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      this.warmTone({
        freq: f,
        slideTo: f * 1.03,
        slideTime: 0.22,
        duration: 0.42,
        delay: i * 0.042,
        type: 'sine',
        volume: 0.075,
        attack: 0.024,
        release: 0.36,
        harmonicRatio: 2,
        harmonicGain: 0.15,
        filterStart: 2000,
        filterEnd: 950,
        reverbSend: 0.45,
      });
    });
  }

  /** Satisfying cushioned woody/bouncy impact pop (zero harsh square buzz) */
  public hit(crit = false) {
    const j = this.jitter(0.04);
    // Warm tactile thump
    this.warmTone({
      freq: (crit ? 200 : 168) * j,
      slideTo: (crit ? 76 : 68) * j,
      slideTime: 0.095,
      duration: 0.13,
      type: 'sine',
      volume: crit ? 0.14 : 0.115,
      attack: 0.008,
      release: 0.1,
      harmonicRatio: 1.5,
      harmonicGain: 0.14,
      filterStart: 750,
      filterEnd: 240,
    });
    // Soft muted contact tap (filtered pink noise, rounded & organic)
    this.velvetNoise({
      duration: 0.075,
      volume: crit ? 0.095 : 0.075,
      attack: 0.007,
      filterType: 'bandpass',
      freqStart: (crit ? 820 : 620) * j,
      freqEnd: 340,
      q: 1.4,
    });

    if (crit) {
      // Joyful rounded marimba/bell crit bloom
      this.warmTone({
        freq: 523.25 * j,
        duration: 0.22,
        delay: 0.022,
        type: 'sine',
        volume: 0.088,
        attack: 0.015,
        release: 0.19,
        harmonicRatio: 2,
        harmonicGain: 0.16,
        filterStart: 2100,
        filterEnd: 1000,
        reverbSend: 0.3,
      });
      this.warmTone({
        freq: 783.99 * j,
        duration: 0.28,
        delay: 0.055,
        type: 'sine',
        volume: 0.078,
        attack: 0.018,
        release: 0.24,
        filterStart: 2200,
        filterEnd: 1100,
        reverbSend: 0.36,
      });
    }
  }

  /** Soft cushioned low bonk / wobble (clear feedback, never grating) */
  public playerHurt() {
    const j = this.jitter(0.03);
    this.warmTone({
      freq: 185 * j,
      slideTo: 86 * j,
      slideTime: 0.2,
      duration: 0.25,
      type: 'triangle',
      volume: 0.115,
      attack: 0.018,
      release: 0.21,
      filterStart: 420,
      filterEnd: 170,
      filterQ: 0.8,
    });
    this.warmTone({
      freq: 138 * j,
      slideTo: 72 * j,
      slideTime: 0.22,
      duration: 0.26,
      type: 'sine',
      volume: 0.09,
      attack: 0.022,
      release: 0.21,
    });
  }

  /** Adorable jelly bubble bloop-squish */
  public slimeSquish() {
    const j = this.jitter(0.05);
    this.warmTone({
      freq: 255 * j,
      slideTo: 455 * j,
      slideTime: 0.095,
      duration: 0.13,
      type: 'sine',
      volume: 0.1,
      attack: 0.014,
      release: 0.09,
      harmonicRatio: 2,
      harmonicGain: 0.1,
      filterStart: 1300,
      filterEnd: 850,
    });
    this.warmTone({
      freq: 420 * j,
      slideTo: 305 * j,
      slideTime: 0.11,
      duration: 0.15,
      delay: 0.068,
      type: 'sine',
      volume: 0.078,
      attack: 0.016,
      release: 0.11,
      reverbSend: 0.18,
    });
  }

  /** Dreamy, velvety ethereal warp shimmer */
  public portal() {
    this.velvetNoise({
      duration: 0.44,
      volume: 0.09,
      attack: 0.09,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 1350,
      q: 1.5,
      reverbSend: 0.45,
    });
    const notes = [329.63, 440.0, 493.88, 659.25, 783.99];
    notes.forEach((f, i) => {
      this.warmTone({
        freq: f,
        slideTo: f * 1.04,
        slideTime: 0.26,
        duration: 0.44,
        delay: i * 0.052,
        type: 'sine',
        volume: 0.068,
        attack: 0.036,
        release: 0.36,
        harmonicRatio: 2,
        harmonicGain: 0.14,
        filterStart: 1850,
        filterEnd: 900,
        reverbSend: 0.5,
      });
    });
  }

  /** Cozy bubbly sip + soothing warm bell chime */
  public potion() {
    // Two cute soft bubble pops
    this.warmTone({
      freq: 295,
      slideTo: 440,
      slideTime: 0.085,
      duration: 0.11,
      type: 'sine',
      volume: 0.085,
      attack: 0.014,
      release: 0.08,
    });
    this.warmTone({
      freq: 380,
      slideTo: 540,
      slideTime: 0.09,
      duration: 0.12,
      delay: 0.075,
      type: 'sine',
      volume: 0.082,
      attack: 0.014,
      release: 0.09,
    });
    // Warm refreshing bloom chime
    this.warmTone({
      freq: 523.25,
      duration: 0.28,
      delay: 0.13,
      type: 'sine',
      volume: 0.078,
      attack: 0.025,
      release: 0.24,
      harmonicRatio: 2,
      harmonicGain: 0.12,
      reverbSend: 0.32,
    });
    this.warmTone({
      freq: 659.25,
      duration: 0.34,
      delay: 0.17,
      type: 'sine',
      volume: 0.068,
      attack: 0.028,
      release: 0.29,
      reverbSend: 0.38,
    });
  }

  /** Warm soft marimba/chime jeso pickup (gentle ascending sparkle on streaks) */
  public coin() {
    const nowMs = performance.now();
    if (nowMs - this.lastCoinTime < 42) return;
    if (nowMs - this.lastCoinTime < 680) {
      this.coinStreak = Math.min(6, this.coinStreak + 1);
    } else {
      this.coinStreak = 0;
    }
    this.lastCoinTime = nowMs;

    // Gentle pentatonic lift when scooping up a shower of jesos
    const pentatonicScale = [440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0];
    const base = pentatonicScale[this.coinStreak % pentatonicScale.length];

    this.warmTone({
      freq: base,
      duration: 0.14,
      type: 'sine',
      volume: 0.072,
      attack: 0.012,
      release: 0.11,
      harmonicRatio: 2,
      harmonicGain: 0.14,
      filterStart: 1900,
      filterEnd: 1000,
      reverbSend: 0.2,
    });
    this.warmTone({
      freq: base * 1.25,
      duration: 0.22,
      delay: 0.058,
      type: 'sine',
      volume: 0.064,
      attack: 0.014,
      release: 0.18,
      harmonicRatio: 2,
      harmonicGain: 0.1,
      filterStart: 2000,
      filterEnd: 1050,
      reverbSend: 0.28,
    });
  }

  /** Heartwarming celebratory marimba & Rhodes fanfare */
  public victory() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm backing Fmaj7 chord bloom
    [261.63, 329.63, 349.23, 440.0].forEach((f, i) => {
      this.warmTone(
        {
          freq: f,
          duration: 1.1,
          type: 'triangle',
          volume: 0.042,
          attack: 0.14 + i * 0.03,
          hold: 0.32,
          release: 0.65,
          filterStart: 1050,
          filterEnd: 580,
          reverbSend: 0.42,
        },
        now + 0.05
      );
    });

    // Joyful rounded arpeggio melody
    const fanfare = [349.23, 440.0, 523.25, 659.25, 698.46, 880.0];
    fanfare.forEach((f, i) => {
      const isLast = i === fanfare.length - 1;
      this.warmTone(
        {
          freq: f,
          duration: isLast ? 0.72 : 0.32,
          delay: i * 0.088,
          type: 'sine',
          volume: isLast ? 0.095 : 0.08,
          attack: 0.02,
          hold: isLast ? 0.14 : 0.02,
          release: isLast ? 0.54 : 0.26,
          harmonicRatio: 2,
          harmonicGain: 0.16,
          filterStart: 2100,
          filterEnd: 1050,
          reverbSend: 0.42,
        },
        now
      );
    });
  }

  /** Cozy wooden-chime shop bell when opening the Potion Shop */
  public shopOpen() {
    const notes = [440.0, 554.37, 659.25];
    notes.forEach((f, i) => {
      this.warmTone({
        freq: f,
        duration: 0.24,
        delay: i * 0.045,
        type: 'sine',
        volume: 0.075,
        attack: 0.015,
        release: 0.2,
        harmonicRatio: 2,
        harmonicGain: 0.14,
        filterStart: 2000,
        filterEnd: 950,
        reverbSend: 0.28,
      });
    });
  }

  /** Crisp celebratory purchase chime (coin + sparkle) */
  public buyItem() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.warmTone({
        freq: f,
        duration: i === notes.length - 1 ? 0.36 : 0.16,
        delay: i * 0.045,
        type: 'sine',
        volume: i === notes.length - 1 ? 0.088 : 0.072,
        attack: 0.012,
        release: i === notes.length - 1 ? 0.3 : 0.13,
        harmonicRatio: 2,
        harmonicGain: 0.16,
        filterStart: 2200,
        filterEnd: 1100,
        reverbSend: 0.32,
      });
    });
  }

  /** Warm ascending combo milestone sparkle chime (5, 10, 15, 20+ hits) */
  public comboMilestone(combo: number) {
    const tier = combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1;
    // Gentle ascending D-minor / F-major pentatonic chords that brighten with tier
    const chords: Record<number, number[]> = {
      1: [523.25, 659.25], // C5 -> E5
      2: [523.25, 659.25, 783.99], // C5 -> E5 -> G5
      3: [587.33, 783.99, 880.0], // D5 -> G5 -> A5
      4: [659.25, 783.99, 1046.5], // E5 -> G5 -> C6
    };
    const notes = chords[tier] ?? chords[1];
    notes.forEach((freq, i) => {
      const isTop = i === notes.length - 1;
      this.warmTone({
        freq,
        duration: isTop ? 0.34 : 0.2,
        delay: i * 0.042,
        type: 'sine',
        volume: isTop ? 0.075 : 0.06,
        attack: 0.014,
        release: isTop ? 0.28 : 0.16,
        harmonicRatio: 2,
        harmonicGain: 0.14,
        filterStart: 2200,
        filterEnd: 1050,
        reverbSend: 0.34,
      });
    });
  }

  /** Soft cushioned double-bloop when out of potions, bag full, or short on Jesos */
  public denied() {
    this.warmTone({
      freq: 220,
      slideTo: 180,
      slideTime: 0.08,
      duration: 0.11,
      type: 'triangle',
      volume: 0.085,
      attack: 0.012,
      release: 0.08,
      filterStart: 520,
      filterEnd: 260,
    });
    this.warmTone({
      freq: 175,
      slideTo: 140,
      slideTime: 0.1,
      duration: 0.14,
      delay: 0.085,
      type: 'triangle',
      volume: 0.085,
      attack: 0.012,
      release: 0.1,
      filterStart: 460,
      filterEnd: 220,
    });
  }
}

export const sound = new SoundEngine();
