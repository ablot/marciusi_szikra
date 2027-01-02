import { AUDIO_TRACKS, type ThemeId } from './themes';

const MUTE_STORAGE_KEY = 'marciusi_szikra_muted_v1';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private currentTheme: ThemeId | null = null;
  private unlocked = false;
  private listenersAttached = false;
  private buffers = new Map<ThemeId, AudioBuffer>();
  private loading = new Map<ThemeId, Promise<AudioBuffer | null>>();
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private activeThemePlaying: ThemeId | null = null;

  constructor() {
    this.muted = this.loadMuted();
    this.attachGlobalListeners();
  }

  private loadMuted(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const raw = window.localStorage.getItem(MUTE_STORAGE_KEY);
      return raw === '1' || raw === 'true';
    } catch {
      return false;
    }
  }

  private saveMuted(mute: boolean): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, mute ? '1' : '0');
    } catch {
      // Ignore storage errors on restricted environments
    }
  }

  private attachGlobalListeners(): void {
    if (this.listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this.listenersAttached = true;

    const gestureEvents = ['pointerdown', 'keydown', 'touchstart'] as const;
    const onFirstGesture = () => {
      this.unlock();
      for (const evt of gestureEvents) {
        window.removeEventListener(evt, onFirstGesture);
      }
    };
    for (const evt of gestureEvents) {
      window.addEventListener(evt, onFirstGesture, { passive: true });
    }

    document.addEventListener('visibilitychange', () => {
      if (!this.ctx || !this.unlocked) return;
      if (document.hidden) {
        if (this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      } else if (!this.muted && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    });
  }

  unlock(): void {
    this.attachGlobalListeners();
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended' && !this.muted && (typeof document === 'undefined' || !document.hidden)) {
        this.ctx.resume().catch(() => {});
      }
      if (this.currentTheme && this.activeThemePlaying !== this.currentTheme) {
        void this.playThemeBuffer(this.currentTheme);
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      const comp = this.ctx.createDynamicsCompressor();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.bgmGain.gain.value = 0.55;
      this.sfxGain.gain.value = 0.42;
      this.masterGain.gain.value = this.muted ? 0 : 0.92;

      this.bgmGain.connect(comp);
      this.sfxGain.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.unlocked = true;

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      if (this.currentTheme) {
        void this.playThemeBuffer(this.currentTheme);
      }
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    this.saveMuted(mute);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.92, this.ctx.currentTime, 0.04);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setTheme(id: ThemeId): void {
    if (this.currentTheme === id) return;
    this.currentTheme = id;
    if (this.unlocked) {
      void this.playThemeBuffer(id);
    }
  }

  private async loadBuffer(id: ThemeId): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(id);
    if (cached) return cached;
    const inflight = this.loading.get(id);
    if (inflight) return inflight;

    const ctx = this.ctx;
    if (!ctx) return null;
    const track = AUDIO_TRACKS[id];
    const p = fetch(track.url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((ab) => ctx.decodeAudioData(ab))
      .then((buf) => {
        this.buffers.set(id, buf);
        this.loading.delete(id);
        return buf;
      })
      .catch(() => {
        this.loading.delete(id);
        return null;
      });
    this.loading.set(id, p);
    return p;
  }

  private async playThemeBuffer(id: ThemeId): Promise<void> {
    const ctx = this.ctx;
    const bgmGain = this.bgmGain;
    if (!ctx || !bgmGain) return;

    const buf = await this.loadBuffer(id);
    if (!buf || this.currentTheme !== id || !this.ctx || !this.bgmGain) return;

    const now = this.ctx.currentTime;
    // Fade out previous track smoothly
    if (this.activeGain && this.activeSource) {
      const oldGain = this.activeGain;
      const oldSrc = this.activeSource;
      try {
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
        oldGain.gain.linearRampToValueAtTime(0.0001, now + 0.45);
        oldSrc.stop(now + 0.5);
      } catch {
        // Ignore already-stopped nodes
      }
      this.activeGain = null;
      this.activeSource = null;
    }

    const track = AUDIO_TRACKS[id];
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    // Trim MP3 encoder delay padding symmetrically for gapless loop transition
    const pad = Math.max(0, Math.min(0.035, (buf.duration - track.loopSec) * 0.5));
    src.loopStart = pad;
    src.loopEnd = Math.min(buf.duration, pad + track.loopSec);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(track.gain, now + 0.35);

    src.connect(g);
    g.connect(this.bgmGain);
    src.start(now, pad);

    this.activeSource = src;
    this.activeGain = g;
    this.activeThemePlaying = id;
  }

  playSfx(fn: (ctx: AudioContext, dest: AudioNode) => void): void {
    if (!this.unlocked || !this.ctx || !this.sfxGain || this.muted) return;
    if (this.ctx.state !== 'running') return;
    try {
      fn(this.ctx, this.sfxGain);
    } catch {
      // ignore
    }
  }
}

export const audioEngine = new AudioEngine();
