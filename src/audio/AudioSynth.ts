import type { ShellId } from '../types/fireworks';

const SOUND_FILES = [
  { id: 'shot_1', path: 'sounds/shots/shot_1.wav' },
  { id: 'shot_2', path: 'sounds/shots/shot_2.wav' },
  { id: 'shot_3', path: 'sounds/shots/shot_3.wav' },
  { id: 'shot_4', path: 'sounds/shots/shot_4.wav' },
  { id: 'exp_1', path: 'sounds/explosions/exp_1.wav' },
  { id: 'exp_2', path: 'sounds/explosions/exp_2.wav' }
] as const;

type SoundId = (typeof SOUND_FILES)[number]['id'];

const AUDIO_STORAGE_KEY = 'midnight-lights.audio';

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<SoundId, AudioBuffer>();
  private activeSources = new Set<AudioBufferSourceNode>();
  private loadingPromise: Promise<void> | null = null;
  private enabled = true;
  private volume = 0.85;

  constructor() {
    try {
      const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { enabled?: boolean; volume?: number };
        if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled;
        if (typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)) {
          this.volume = Math.max(0, Math.min(1, parsed.volume));
        }
      }
    } catch {
      // Игнорируем недоступность localStorage
    }
  }

  private ensure(): { ctx: AudioContext; out: AudioNode } {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-12, ctx.currentTime);
      compressor.knee.setValueAtTime(16, ctx.currentTime);
      compressor.ratio.setValueAtTime(5, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.22, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(this.enabled ? this.volume : 0, ctx.currentTime);
      master.connect(compressor);
      compressor.connect(ctx.destination);
      this.masterGain = master;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.loadingPromise) {
      this.loadingPromise = this.preloadAll();
    }
    return { ctx: this.ctx, out: this.masterGain! };
  }

  private persistState(): void {
    try {
      window.localStorage.setItem(
        AUDIO_STORAGE_KEY,
        JSON.stringify({ enabled: this.enabled, volume: this.volume })
      );
    } catch {
      // Игнорируем недоступность localStorage
    }
  }

  private syncMasterGain(): void {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime);
    }
  }

  isEnabled(): boolean {
    return this.enabled && this.volume > 0.001;
  }

  getVolume(): number {
    return this.volume;
  }

  setEnabled(flag: boolean): void {
    this.enabled = flag;
    if (flag && this.volume <= 0.001) {
      this.volume = 0.5;
    }
    this.syncMasterGain();
    this.persistState();
  }

  setVolume(val: number): void {
    this.volume = Math.max(0, Math.min(1, val));
    this.enabled = this.volume > 0.001;
    this.syncMasterGain();
    this.persistState();
  }

  initFromGesture(): void {
    this.ensure();
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const baseUrl = import.meta.env.BASE_URL || '/';
    const normBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;

    await Promise.all(
      SOUND_FILES.map(async ({ id, path }) => {
        if (this.buffers.has(id)) return;
        try {
          const res = await fetch(`${normBase}${path}`);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          this.buffers.set(id, decoded);
        } catch {
          // Игнорируем ошибку загрузки отдельного сэмпла
        }
      })
    );
  }

  private playSample(
    id: SoundId,
    options: { volume: number; delaySec: number; pan: number; playbackRate: number; airCutoffHz?: number }
  ): void {
    if (!this.enabled) return;
    const { ctx, out } = this.ensure();
    const buf = this.buffers.get(id);
    if (!buf) return;

    const startAt = ctx.currentTime + Math.max(0, options.delaySec);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(options.playbackRate, startAt);

    let tailNode: AudioNode = src;
    if (options.airCutoffHz && options.airCutoffHz < 16000) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(options.airCutoffHz, startAt);
      tailNode.connect(lp);
      tailNode = lp;
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0, Math.min(1.5, options.volume)), startAt);
    tailNode.connect(gain);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, options.pan)), startAt);
      gain.connect(panner);
      panner.connect(out);
    } else {
      gain.connect(out);
    }

    this.activeSources.add(src);
    src.onended = () => {
      this.activeSources.delete(src);
    };
    src.start(startAt);
  }

  stopAll(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Игнорируем уже завершённые источники
      }
    }
    this.activeSources.clear();
  }

  playLaunch(distance = 60, pan = 0, volumeScale = 1.0): void {
    const shotIndex = 1 + Math.floor(Math.random() * 4);
    const id = `shot_${shotIndex}` as SoundId;
    const soundDelay = Math.min(2.2, Math.max(0, distance) / 185);
    const distAtten = Math.max(0.2, Math.min(1.0, 95 / Math.max(55, distance)));
    this.playSample(id, {
      volume: 0.34 * distAtten * volumeScale,
      delaySec: soundDelay,
      pan,
      playbackRate: 0.94 + Math.random() * 0.12
    });
  }

  playExplosion(shellId: ShellId = 'spherical_burst', distance = 75, pan = 0): void {
    const soundDelay = Math.min(2.6, Math.max(0.05, distance / 185)) + Math.random() * 0.08;
    const distAtten = Math.max(0.24, Math.min(1.05, 115 / Math.max(65, distance)));
    const airFactor = Math.max(0.25, Math.min(1.0, 145 / Math.max(75, distance)));

    const isLightOrTrailing =
      shellId === 'weeping_willow' || shellId === 'strobe_finale' || shellId === 'palm_tree';
    const primaryId: SoundId = isLightOrTrailing ? 'exp_1' : 'exp_2';
    const baseVolume = isLightOrTrailing ? 0.42 : 0.56;

    this.playSample(primaryId, {
      volume: baseVolume * distAtten,
      delaySec: soundDelay,
      pan,
      playbackRate: 0.92 + Math.random() * 0.16,
      airCutoffHz: 2400 + airFactor * 14000
    });

    if (shellId === 'ring_bouquet') {
      for (let i = 0; i < 4; i++) {
        this.playSample('exp_2', {
          volume: 0.38 * distAtten,
          delaySec: soundDelay + 0.64 + i * 0.06 + Math.random() * 0.08,
          pan: Math.max(-1, Math.min(1, pan + (Math.random() - 0.5) * 0.7)),
          playbackRate: 0.94 + Math.random() * 0.14,
          airCutoffHz: 2200 + airFactor * 12000
        });
      }
    } else if (shellId === 'strobe_finale' || shellId === 'saturn_ring') {
      const subCount = shellId === 'strobe_finale' ? 3 : 1;
      for (let i = 0; i < subCount; i++) {
        this.playSample('exp_1', {
          volume: (0.24 - i * 0.04) * distAtten,
          delaySec: soundDelay + 0.16 + i * 0.18 + Math.random() * 0.12,
          pan: Math.max(-1, Math.min(1, pan + (Math.random() - 0.5) * 0.45)),
          playbackRate: 1.02 + Math.random() * 0.22,
          airCutoffHz: 2000 + airFactor * 11000
        });
      }
    }
  }
}
