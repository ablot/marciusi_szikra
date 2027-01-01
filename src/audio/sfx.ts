import { audioEngine } from './audioEngine';

function blip(freq1: number, freq2: number, dur: number, type: OscillatorType = 'triangle', vol = 0.25): void {
  audioEngine.playSfx((ctx, dest) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq1, now);
    osc.frequency.exponentialRampToValueAtTime(freq2, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  });
}

export const sfx = {
  move: () => blip(580, 380, 0.04, 'triangle', 0.14),
  confirm: () => blip(523, 784, 0.08, 'triangle', 0.2),
  cancel: () => blip(440, 293, 0.09, 'triangle', 0.16),
  hit: () => blip(180, 52, 0.14, 'sawtooth', 0.3),
  crit: () => {
    blip(220, 62, 0.18, 'sawtooth', 0.35);
    blip(880, 1320, 0.15, 'triangle', 0.22);
  },
  heal: () => {
    blip(440, 660, 0.18, 'sine', 0.22);
    setTimeout(() => blip(554, 880, 0.2, 'sine', 0.18), 80);
  },
  sBreak: () => {
    blip(196, 587, 0.32, 'sawtooth', 0.3);
    setTimeout(() => blip(110, 82, 0.4, 'square', 0.28), 160);
  },
  impede: () => blip(920, 260, 0.22, 'square', 0.2),
};
