import { LEMMA_MEANINGS, resolveBaseMeaning } from './lexicon';
import type {
  HuSentence,
  HuToken,
  LearnerSettings,
  LearnerStoreState,
  MasteryLevel,
  SzotarEntry,
} from './types';

export const LEARNER_STORAGE_KEY = 'magyar1848_learner_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

export function createDefaultLearnerState(): LearnerStoreState {
  return {
    schemaVersion: 1,
    entries: {},
    seenSentenceIds: [],
    settings: {
      visualMode: 'guided',
      showMorphemeColors: true,
      autoSpeakOnLookup: false,
      hapticsEnabled: true,
      uiLanguage: 'bilingual',
      srsIncludeLookups: false,
    },
  };
}

let memoryFallback: LearnerStoreState | null = null;

function hasStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadLearnerState(): LearnerStoreState {
  if (!hasStorage()) return memoryFallback ?? createDefaultLearnerState();
  try {
    const raw = window.localStorage.getItem(LEARNER_STORAGE_KEY);
    if (!raw) return createDefaultLearnerState();
    const parsed = JSON.parse(raw) as Partial<LearnerStoreState>;
    if (parsed.schemaVersion !== 1 || typeof parsed.entries !== 'object') {
      return createDefaultLearnerState();
    }
    const defaults = createDefaultLearnerState();
    const migratedEntries: Record<string, SzotarEntry> = {};
    for (const [k, e] of Object.entries(parsed.entries ?? {})) {
      const clean = LEMMA_MEANINGS[e.lemma] ?? LEMMA_MEANINGS[k];
      migratedEntries[k] = clean ? { ...e, primaryGloss: clean } : e;
    }
    return {
      schemaVersion: 1,
      entries: migratedEntries,
      seenSentenceIds: Array.isArray(parsed.seenSentenceIds) ? parsed.seenSentenceIds : [],
      settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return memoryFallback ?? createDefaultLearnerState();
  }
}

export function saveLearnerState(state: LearnerStoreState): void {
  memoryFallback = state;
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(LEARNER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function ensureEntry(
  entries: Record<string, SzotarEntry>,
  token: HuToken,
  sentenceId: string,
  now: number
): SzotarEntry | null {
  if (token.isPunctuation || !token.lemma || !token.pos || !token.gloss) return null;
  const key = token.lemma.toLowerCase().trim();
  const existing = entries[key];
  const baseMeaning = resolveBaseMeaning(token);
  if (existing) {
    const forms = existing.surfaceFormsSeen.includes(token.surface)
      ? existing.surfaceFormsSeen
      : [...existing.surfaceFormsSeen.slice(-6), token.surface];
    const exIds = existing.exampleSentenceIds.includes(sentenceId)
      ? existing.exampleSentenceIds
      : [...existing.exampleSentenceIds.slice(-2), sentenceId];
    return {
      ...existing,
      primaryGloss: LEMMA_MEANINGS[key] ?? token.dictMeaning ?? (existing.primaryGloss || baseMeaning),
      surfaceFormsSeen: forms,
      exampleSentenceIds: exIds,
      lastSeenAt: now,
    };
  }
  return {
    lemma: key,
    vocabId: token.vocabId ?? `lex:${key}`,
    pos: token.pos,
    cefr: token.cefr ?? 'A1',
    primaryGloss: baseMeaning,
    harmony: token.vowelHarmony?.class,
    surfaceFormsSeen: [token.surface],
    exampleSentenceIds: [sentenceId],
    encounterCount: 0,
    lookupCount: 0,
    grammarExpandedCount: 0,
    saved: false,
    mastery: 'new',
    srs: {
      intervalDays: 0,
      easeFactor: 2.5,
      streak: 0,
      nextReviewAt: now,
    },
    firstSeenAt: now,
    lastSeenAt: now,
  };
}

export function recordEncounterInState(
  state: LearnerStoreState,
  sentence: HuSentence,
  now = Date.now()
): LearnerStoreState {
  if (state.seenSentenceIds.includes(sentence.id)) return state;
  const nextEntries = { ...state.entries };
  let changed = false;

  for (const token of sentence.tokens) {
    const entry = ensureEntry(nextEntries, token, sentence.id, now);
    if (!entry) continue;
    entry.encounterCount += 1;
    nextEntries[entry.lemma] = entry;
    changed = true;
  }

  return {
    ...state,
    entries: changed ? nextEntries : state.entries,
    seenSentenceIds: [...state.seenSentenceIds.slice(-500), sentence.id],
  };
}

export function recordLookupInState(
  state: LearnerStoreState,
  token: HuToken,
  sentenceId: string,
  now = Date.now()
): LearnerStoreState {
  const nextEntries = { ...state.entries };
  const entry = ensureEntry(nextEntries, token, sentenceId, now);
  if (!entry) return state;
  entry.lookupCount += 1;
  if (entry.mastery === 'new') {
    entry.mastery = 'learning';
  }
  if (!entry.srs.nextReviewAt) {
    entry.srs.nextReviewAt = now;
  }
  nextEntries[entry.lemma] = entry;
  return { ...state, entries: nextEntries };
}

export function recordGrammarExpandInState(
  state: LearnerStoreState,
  token: HuToken | undefined,
  sentenceId: string,
  now = Date.now()
): LearnerStoreState {
  if (!token) return state;
  const nextEntries = { ...state.entries };
  const entry = ensureEntry(nextEntries, token, sentenceId, now);
  if (!entry) return state;
  entry.grammarExpandedCount += 1;
  nextEntries[entry.lemma] = entry;
  return { ...state, entries: nextEntries };
}

export function toggleSaveInState(
  state: LearnerStoreState,
  token: HuToken,
  sentenceId: string,
  now = Date.now()
): LearnerStoreState {
  const nextEntries = { ...state.entries };
  const entry = ensureEntry(nextEntries, token, sentenceId, now);
  if (!entry) return state;
  entry.saved = !entry.saved;
  if (entry.saved && entry.mastery === 'new') {
    entry.mastery = 'learning';
  }
  nextEntries[entry.lemma] = entry;
  return { ...state, entries: nextEntries };
}

export function applySrsGrade(
  state: LearnerStoreState,
  lemma: string,
  grade: 'again' | 'hard' | 'good',
  now = Date.now()
): LearnerStoreState {
  const key = lemma.toLowerCase().trim();
  const existing = state.entries[key];
  if (!existing) return state;

  let { intervalDays, easeFactor, streak } = existing.srs;
  let mastery: MasteryLevel = existing.mastery;

  if (grade === 'again') {
    streak = 0;
    intervalDays = 0.25; // 6 hours
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    mastery = 'learning';
  } else if (grade === 'hard') {
    intervalDays = Math.max(1, Number((Math.max(1, intervalDays) * 1.2).toFixed(1)));
    easeFactor = Math.max(1.3, easeFactor - 0.15);
    if (mastery === 'new') mastery = 'learning';
  } else {
    streak += 1;
    if (streak === 1) intervalDays = 1;
    else if (streak === 2) intervalDays = 3;
    else intervalDays = Math.max(7, Math.round(intervalDays * easeFactor));
    easeFactor = Math.min(3.0, easeFactor + 0.05);
    if (streak >= 4) mastery = 'mastered';
    else if (streak >= 2) mastery = 'familiar';
    else mastery = 'learning';
  }

  return {
    ...state,
    entries: {
      ...state.entries,
      [key]: {
        ...existing,
        mastery,
        lastReviewedAt: now,
        srs: {
          intervalDays,
          easeFactor,
          streak,
          nextReviewAt: now + intervalDays * DAY_MS,
        },
      },
    },
  };
}

export function getDueFlashcards(state: LearnerStoreState, now = Date.now(), limit = 5): SzotarEntry[] {
  const includeLookups = Boolean(state.settings.srsIncludeLookups);
  return Object.values(state.entries)
    .filter((e) => (e.saved || (includeLookups && e.lookupCount > 0)) && e.srs.nextReviewAt <= now)
    .sort((a, b) => Number(b.saved) - Number(a.saved) || a.srs.nextReviewAt - b.srs.nextReviewAt)
    .slice(0, limit);
}

export function updateLearnerSettings(
  state: LearnerStoreState,
  patch: Partial<LearnerSettings>
): LearnerStoreState {
  return {
    ...state,
    settings: { ...state.settings, ...patch },
  };
}

export function exportLearnerJson(state: LearnerStoreState): string {
  return JSON.stringify(state, null, 2);
}

export function importLearnerJson(raw: string): { ok: true; state: LearnerStoreState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<LearnerStoreState>;
    if (parsed.schemaVersion !== 1 || typeof parsed.entries !== 'object' || parsed.entries === null) {
      return { ok: false, error: 'Érvénytelen Szótár mentés (hibás verzió).' };
    }
    const defaults = createDefaultLearnerState();
    return {
      ok: true,
      state: {
        schemaVersion: 1,
        entries: parsed.entries,
        seenSentenceIds: Array.isArray(parsed.seenSentenceIds) ? parsed.seenSentenceIds : [],
        settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
      },
    };
  } catch {
    return { ok: false, error: 'Hibás JSON formátum.' };
  }
}
