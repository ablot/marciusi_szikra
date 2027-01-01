import type { ThemeId } from './themes';
import { playThemeStep, THEMES } from './themes';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private currentTheme: ThemeId | null = null;
  private stepIdx = 0;
  private timerId: number | null = null;
  private unlocked = false;
  private listenersAttached = false;

  constructor() {
    this.attachBrowserListeners();
  }

  private attachBrowserListeners(): void {
    if (this.listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this.listenersAttached = true;

    const gestureEvents: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart'];
    const onFirstGesture = () => {
      this.unlock();
      if (this.unlocked) {
        for (const ev of gestureEvents) {
          window.removeEventListener(ev, onFirstGesture);
        }
      }
    };
    for (const ev of gestureEvents) {
      window.addEventListener(ev, onFirstGesture, { passive: true });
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
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const comp = this.ctx.createDynamicsCompressor();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.bgmGain.gain.value = 0.24;
      this.sfxGain.gain.value = 0.38;
      this.masterGain.gain.value = this.muted ? 0 : 0.9;

      this.bgmGain.connect(comp);
      this.sfxGain.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.unlocked = true;

      if (this.currentTheme && this.timerId === null) {
        this.startLoop();
      }
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.9, this.ctx.currentTime, 0.04);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setTheme(id: ThemeId): void {
    if (this.currentTheme === id) return;
    this.currentTheme = id;
    this.stepIdx = 0;
    this.stopLoop();
    if (this.unlocked) {
      this.startLoop();
    }
  }

  private startLoop(): void {
    this.stopLoop();
    if (!this.currentTheme || !this.ctx) return;
    const theme = THEMES[this.currentTheme];
    const stepMs = Math.round((60 / theme.bpm) * 1000 * 0.5); // 8th-note steps
    this.timerId = window.setInterval(() => {
      if (!this.ctx || !this.bgmGain || this.muted || this.ctx.state !== 'running') return;
      const t = this.currentTheme ? THEMES[this.currentTheme] : null;
      if (!t) return;
      playThemeStep(this.ctx, this.bgmGain, t, this.stepIdx);
      this.stepIdx = (this.stepIdx + 1) % t.lead.length;
    }, stepMs);
  }

  private stopLoop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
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
