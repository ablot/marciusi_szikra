export type ThemeId =
  | 'pilvax_cafe'
  | 'pest_march'
  | 'tactical_battle'
  | 'revolution_boss'
  | 'victory_fanfare';

export interface AudioTrackDef {
  url: string;
  loopSec: number;
  gain: number;
}

/**
 * Sampled 1848 Hungarian soundtrack loops (rendered offline via FluidSynth +
 * GeneralUser GS SoundFont by S. Christian Collins from original multi-track
 * arrangements of public-domain traditional melodies).
 *
 * See scripts/audio/build_soundtrack.py and public/CREDITS.md.
 */
export const AUDIO_TRACKS: Record<ThemeId, AudioTrackDef> = {
  pilvax_cafe: {
    url: './assets/audio/pilvax_cafe.mp3',
    loopSec: 65.455,
    gain: 0.88,
  },
  pest_march: {
    url: './assets/audio/pest_march.mp3',
    loopSec: 66.207,
    gain: 0.92,
  },
  tactical_battle: {
    url: './assets/audio/tactical_battle.mp3',
    loopSec: 43.636,
    gain: 0.94,
  },
  revolution_boss: {
    url: './assets/audio/revolution_boss.mp3',
    loopSec: 40.0,
    gain: 0.96,
  },
  victory_fanfare: {
    url: './assets/audio/victory_fanfare.mp3',
    loopSec: 32.0,
    gain: 0.92,
  },
};
