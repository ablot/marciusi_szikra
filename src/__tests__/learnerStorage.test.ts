import { describe, expect, it } from 'vitest';
import { HU_CORPUS } from '@/language/corpus';
import {
  applySrsGrade,
  createDefaultLearnerState,
  exportLearnerJson,
  getDueFlashcards,
  importLearnerJson,
  recordEncounterInState,
  recordLookupInState,
  toggleSaveInState,
  updateLearnerSettings,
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

  it('stores clean dictionary base meanings instead of inflected surface glosses', () => {
    let s = createDefaultLearnerState();
    const s1 = HU_CORPUS['dlg.ch1.intro_01'];
    const s2 = HU_CORPUS['dlg.ch1.intro_02'];
    const s3 = HU_CORPUS['dlg.ch1.intro_03'];

    s = recordLookupInState(s, s1.tokens.find((t) => t.surface === 'szívemben')!, s1.id, 1000);
    s = recordLookupInState(s, s2.tokens.find((t) => t.surface === 'kabátodban')!, s2.id, 1100);
    s = recordLookupInState(s, s2.tokens.find((t) => t.surface === 'kalapod')!, s2.id, 1200);
    s = recordLookupInState(s, s3.tokens.find((t) => t.surface === 'várhat')!, s3.id, 1300);
    s = recordLookupInState(s, s3.tokens.find((t) => t.surface === 'percet')!, s3.id, 1400);

    expect(s.entries['szív'].primaryGloss).toBe('heart');
    expect(s.entries['kabát'].primaryGloss).toBe('coat');
    expect(s.entries['kalap'].primaryGloss).toBe('hat');
    expect(s.entries['vár'].primaryGloss).toBe('to wait / await');
    expect(s.entries['perc'].primaryGloss).toBe('minute');
    expect(s.entries['szív'].surfaceFormsSeen).toContain('szívemben');
  });

  it('keeps SRS due cards opt-in (saved only) unless srsIncludeLookups is enabled', () => {
    let s = createDefaultLearnerState();
    const s1 = HU_CORPUS['dlg.ch1.intro_01'];
    const sziv = s1.tokens.find((t) => t.surface === 'szívemben')!;

    s = recordLookupInState(s, sziv, s1.id, 1000);
    expect(getDueFlashcards(s, 2000)).toEqual([]);

    s = updateLearnerSettings(s, { srsIncludeLookups: true });
    expect(getDueFlashcards(s, 2000).map((e) => e.lemma)).toEqual(['szív']);

    s = updateLearnerSettings(s, { srsIncludeLookups: false });
    expect(getDueFlashcards(s, 2000)).toEqual([]);

    s = toggleSaveInState(s, sziv, s1.id, 2000);
    expect(getDueFlashcards(s, 3000).map((e) => e.lemma)).toEqual(['szív']);
  });
});
