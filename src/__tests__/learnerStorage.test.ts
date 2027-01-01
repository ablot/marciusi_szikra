import { describe, expect, it } from 'vitest';
import { HU_CORPUS } from '@/language/corpus';
import {
  applySrsGrade,
  createDefaultLearnerState,
  exportLearnerJson,
  importLearnerJson,
  recordEncounterInState,
  recordLookupInState,
  toggleSaveInState,
} from '@/language/learnerStorage';

describe('Learner Storage & SRS Flashcards', () => {
  it('tracks encounters, lookups, saves, and upgrades mastery with SM-2-lite grading', () => {
    let s = createDefaultLearnerState();
    const sentence = HU_CORPUS['dlg.ch1.intro_01'];
    const tok = sentence.tokens.find((t) => t.surface === 'szívemben')!;

    s = recordEncounterInState(s, sentence, 1000);
    expect(s.entries['szív'].encounterCount).toBe(1);

    // Duplicate sentence encounter is not double-counted
    s = recordEncounterInState(s, sentence, 2000);
    expect(s.entries['szív'].encounterCount).toBe(1);

    s = recordLookupInState(s, tok, sentence.id, 3000);
    expect(s.entries['szív'].lookupCount).toBe(1);
    expect(s.entries['szív'].mastery).toBe('learning');

    s = toggleSaveInState(s, tok, sentence.id, 4000);
    expect(s.entries['szív'].saved).toBe(true);

    s = applySrsGrade(s, 'szív', 'good', 5000);
    s = applySrsGrade(s, 'szív', 'good', 6000);
    expect(s.entries['szív'].mastery).toBe('familiar');

    s = applySrsGrade(s, 'szív', 'good', 7000);
    s = applySrsGrade(s, 'szív', 'good', 8000);
    expect(s.entries['szív'].mastery).toBe('mastered');

    s = applySrsGrade(s, 'szív', 'again', 9000);
    expect(s.entries['szív'].srs.streak).toBe(0);
    expect(s.entries['szív'].mastery).toBe('learning');
  });

  it('round-trips JSON export and import safely', () => {
    let s = createDefaultLearnerState();
    const sentence = HU_CORPUS['dlg.ch3.nemzeti_dal'];
    s = toggleSaveInState(s, sentence.tokens[0], sentence.id, 1000);

    const exported = exportLearnerJson(s);
    const imported = importLearnerJson(exported);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.entries['talp'].saved).toBe(true);
    }
    expect(importLearnerJson('{bad json').ok).toBe(false);
  });
});
