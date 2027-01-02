export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'B2+';

export type HuTextKind =
  | 'dialogue'
  | 'narration'
  | 'rally-speech'
  | 'ui-label'
  | 'combat-term'
  | 'status-effect'
  | 'skill-desc'
  | 'item-desc'
  | 'battle-log'
  | 'quest'
  | 'sign';

export type HuPos =
  | 'noun'
  | 'verb'
  | 'adj'
  | 'adv'
  | 'pron'
  | 'det'
  | 'conj'
  | 'postp'
  | 'num'
  | 'interj'
  | 'part'
  | 'coverb';

export type HuVowelHarmonyClass =
  | 'back'
  | 'front-unrounded'
  | 'front-rounded'
  | 'mixed';

export type HuMorphemeRole =
  | 'coverb'
  | 'stem'
  | 'derivational'
  | 'plural'
  | 'possessive'
  | 'tense-mood'
  | 'person-agreement'
  | 'case'
  | 'linking-vowel'
  | 'enclitic';

export type HuGrammarCategory =
  | 'word-order-focus'
  | 'vowel-harmony'
  | 'case-ending'
  | 'definite-conjugation'
  | 'coverb'
  | 'possessive'
  | 'plural-accusative'
  | 'imperative-subjunctive'
  | 'derivation'
  | 'article'
  | 'zero-copula'
  | 'past-tense'
  | 'conditional-potential'
  | 'causative'
  | 'participle'
  | 'relative-clause'
  | 'register'
  | 'historical-style'
  | 'connector';

export interface HuMorpheme {
  form: string;
  canonical?: string;
  role: HuMorphemeRole;
  gloss: string;
  grammaticalLabel?: string;
  huTerm?: string;
  stemChangeNote?: string;
}

export interface HuVowelHarmonyInfo {
  class: HuVowelHarmonyClass;
  note: string;
}

export interface HuVerbConjugation {
  type: 'indefinite' | 'definite' | 'lak-lek';
  person: '1sg' | '2sg' | '3sg' | '1pl' | '2pl' | '3pl';
  tenseMood: 'present' | 'past' | 'conditional' | 'past-conditional' | 'imperative-subjunctive';
  triggerNote: string;
}

export interface HuCaseInfo {
  name: string;
  suffixPair: string;
  englishHint: string;
}

export interface HuToken {
  id: string;
  surface: string;
  isPunctuation?: boolean;
  spaceBefore?: boolean;
  lemma?: string;
  vocabId?: string;
  pos?: HuPos;
  gloss?: string;
  dictMeaning?: string;
  cefr?: CefrLevel;
  morphemes?: HuMorpheme[];
  vowelHarmony?: HuVowelHarmonyInfo;
  conjugation?: HuVerbConjugation;
  caseInfo?: HuCaseInfo;
  linkedTokenIds?: string[];
  linkNote?: string;
  literalSlot?: string;
  pronunciationHint?: string;
}

export interface HuGrammarPoint {
  id: string;
  category: HuGrammarCategory;
  title: string;
  huTerm?: string;
  cefr: CefrLevel;
  targetTokenIds: string[];
  explanation: string;
  pattern?: string;
  contrastExample?: {
    hu: string;
    en: string;
    note: string;
  };
}

export interface HuSentence {
  id: string;
  kind: HuTextKind;
  cefr: CefrLevel;
  speakerId?: string;
  register?: 'tegezes' | 'magazas' | 'archaic-1848' | 'neutral';
  text: string;
  naturalTranslation: string;
  literalGloss: string;
  tokens: HuToken[];
  grammarPoints: HuGrammarPoint[];
  exampleSentenceId?: string;
  historicalNote?: string;
  korhuBadge?: boolean;
}

export type MasteryLevel = 'new' | 'learning' | 'familiar' | 'mastered';
export type LearnerVisualMode = 'guided' | 'subtle' | 'immersive';

export interface SrsState {
  intervalDays: number;
  easeFactor: number;
  streak: number;
  nextReviewAt: number;
}

export interface SzotarEntry {
  lemma: string;
  vocabId: string;
  pos: HuPos;
  cefr: CefrLevel;
  primaryGloss: string;
  harmony?: HuVowelHarmonyClass;
  surfaceFormsSeen: string[];
  exampleSentenceIds: string[];
  encounterCount: number;
  lookupCount: number;
  grammarExpandedCount: number;
  saved: boolean;
  mastery: MasteryLevel;
  srs: SrsState;
  firstSeenAt: number;
  lastSeenAt: number;
  lastReviewedAt?: number;
}

export interface LearnerSettings {
  visualMode: LearnerVisualMode;
  showMorphemeColors: boolean;
  autoSpeakOnLookup: boolean;
  hapticsEnabled: boolean;
  uiLanguage: 'bilingual' | 'hu';
  srsIncludeLookups: boolean;
}

export interface LearnerStoreState {
  schemaVersion: 1;
  entries: Record<string, SzotarEntry>;
  seenSentenceIds: string[];
  settings: LearnerSettings;
}

export const CEFR_COLORS: Record<CefrLevel, { bg: string; fg: string; border: string }> = {
  A1: { bg: '#DCFCE7', fg: '#166534', border: '#436F4D' },
  A2: { bg: '#DBEAFE', fg: '#1E40AF', border: '#2563EB' },
  B1: { bg: '#FEF3C7', fg: '#92400E', border: '#D97706' },
  B2: { bg: '#FFEDD5', fg: '#9A3412', border: '#EA580C' },
  'B2+': { bg: '#FEE2E2', fg: '#991B1B', border: '#CD2A3E' },
};

export const POS_LABELS: Record<HuPos, { hu: string; en: string }> = {
  noun: { hu: 'főnév', en: 'noun' },
  verb: { hu: 'ige', en: 'verb' },
  adj: { hu: 'melléknév', en: 'adj' },
  adv: { hu: 'határozószó', en: 'adv' },
  pron: { hu: 'névmás', en: 'pron' },
  det: { hu: 'névelő', en: 'det' },
  conj: { hu: 'kötőszó', en: 'conj' },
  postp: { hu: 'névutó', en: 'postp' },
  num: { hu: 'számnév', en: 'num' },
  interj: { hu: 'indulatszó', en: 'interj' },
  part: { hu: 'partikula', en: 'part' },
  coverb: { hu: 'igekötő', en: 'coverb' },
};
