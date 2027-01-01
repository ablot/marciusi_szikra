export type ThemeId =
  | 'pilvax_cafe'
  | 'pest_march'
  | 'tactical_battle'
  | 'revolution_boss'
  | 'victory_fanfare';

export interface ThemeDef {
  bpm: number;
  leadType: OscillatorType;
  bassType: OscillatorType;
  lead: Array<number | null>; // MIDI notes
  bass: Array<number | null>;
}

// D Hungarian Minor (verbunkos): D(62) E(64) F(65) G#(68) A(69) Bb(70) C#(73)
// G Dorian: G(67) A(69) Bb(70) C(72) D(74) E(76) F(77)
export const THEMES: Record<ThemeId, ThemeDef> = {
  pilvax_cafe: {
    bpm: 88,
    leadType: 'triangle',
    bassType: 'sine',
    lead: [62, null, 65, 69, null, 67, 65, null, 64, null, 62, 69, 72, null, 69, null],
    bass: [50, null, null, null, 57, null, null, null, 48, null, null, null, 50, null, null, null],
  },
  pest_march: {
    bpm: 118,
    leadType: 'triangle',
    bassType: 'triangle',
    lead: [62, 62, 65, 68, 69, null, 70, 69, 68, null, 65, 64, 62, null, 69, null],
    bass: [50, null, 57, null, 50, null, 57, null, 46, null, 50, null, 49, null, 50, null],
  },
  tactical_battle: {
    bpm: 138,
    leadType: 'sawtooth',
    bassType: 'triangle',
    lead: [62, 65, 68, 69, 74, null, 73, 70, 69, 68, 65, 68, 69, null, 62, null],
    bass: [50, 50, 57, 50, 46, 46, 53, 46, 44, 44, 50, 44, 45, 45, 50, 57],
  },
  revolution_boss: {
    bpm: 152,
    leadType: 'sawtooth',
    bassType: 'square',
    lead: [64, 67, 70, 71, 76, 71, 70, 67, 64, 67, 70, 71, 75, 76, null, 71],
    bass: [40, 40, 47, 40, 40, 40, 46, 47, 40, 40, 47, 40, 43, 43, 47, 40],
  },
  victory_fanfare: {
    bpm: 126,
    leadType: 'triangle',
    bassType: 'sine',
    lead: [62, 66, 69, 74, null, 71, 74, null, 73, 74, 78, null, 74, null, null, null],
    bass: [50, null, 57, null, 55, null, 50, null, 57, null, 50, null, 50, null, null, null],
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function playThemeStep(
  ctx: AudioContext,
  dest: AudioNode,
  theme: ThemeDef,
  step: number
): void {
  const now = ctx.currentTime;
  const note = theme.lead[step];
  if (note !== null) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = theme.leadType;
    osc.frequency.setValueAtTime(midiToFreq(note), now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  const bass = theme.bass[step];
  if (bass !== null) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = theme.bassType;
    osc.frequency.setValueAtTime(midiToFreq(bass), now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.32);
  }
}
