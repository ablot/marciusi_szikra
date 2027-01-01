import { LEX, type LexEntry } from './lexicon';
import type {
  CefrLevel,
  HuGrammarPoint,
  HuMorpheme,
  HuMorphemeRole,
  HuPos,
  HuSentence,
  HuTextKind,
  HuToken,
  HuVowelHarmonyClass,
} from './types';

export interface TokenSpec {
  surface: string;
  lemma: string;
  pos: HuPos;
  gloss: string;
  dictMeaning?: string;
  cefr?: CefrLevel;
  spaceBefore?: boolean;
  /** Compact morphemes: [form, role, gloss, huTerm?, stemChangeNote?] */
  m?: Array<[string, HuMorphemeRole, string, string?, string?]>;
  harmony?: [HuVowelHarmonyClass, string];
  conj?: HuToken['conjugation'];
  caseInfo?: HuToken['caseInfo'];
  linked?: number[]; // 0-based word indices (excluding punctuation) OR token IDs passed via linkedIds
  linkedIds?: string[];
  linkNote?: string;
  lit?: string;
  pron?: string;
}

const PUNCT_RE = /^[.,!?;:„”"…—–()]+$/;

/** Quick morpheme builder tuple */
export function m(
  form: string,
  role: HuMorphemeRole,
  gloss: string,
  huTerm?: string,
  stemChangeNote?: string
): HuMorpheme {
  const seg: HuMorpheme = { form, role, gloss };
  if (huTerm) seg.huTerm = huTerm;
  if (stemChangeNote) seg.stemChangeNote = stemChangeNote;
  return seg;
}

/** Concise word token creator */
export function w(
  surface: string,
  lemma: string,
  pos: HuPos,
  gloss: string,
  opts?: Omit<TokenSpec, 'surface' | 'lemma' | 'pos' | 'gloss'>
): TokenSpec {
  return { surface, lemma, pos, gloss, ...opts };
}

/** Punctuation marker */
export function p(surface: string, spaceBefore = false): { __punct: true; surface: string; spaceBefore: boolean } {
  return { __punct: true, surface, spaceBefore };
}

export type TokenOrPunct = TokenSpec | { __punct: true; surface: string; spaceBefore: boolean };

function isPunct(item: TokenOrPunct): item is { __punct: true; surface: string; spaceBefore: boolean } {
  return '__punct' in item;
}

export function normalizeVocabKey(lemma: string): string {
  return `lex:${lemma.toLowerCase().trim()}`;
}

export interface SentenceOptions {
  id: string;
  kind?: HuTextKind;
  cefr: CefrLevel;
  speakerId?: string;
  register?: HuSentence['register'];
  en: string;
  lit?: string;
  tokens: TokenOrPunct[];
  grammar?: HuGrammarPoint[];
  exampleSentenceId?: string;
  historicalNote?: string;
  korhuBadge?: boolean;
}

export function isOpeningPunct(surface: string): boolean {
  return surface === '„' || surface === '(';
}

export function reconstructText(tokens: HuToken[]): string {
  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const addSpace =
      i > 0 &&
      tok.spaceBefore !== false &&
      (!tok.isPunctuation || (isOpeningPunct(tok.surface) && tok.spaceBefore === true));
    if (addSpace) out += ' ';
    out += tok.surface;
  }
  return out;
}

/**
 * Builds a validated HuSentence with stable token IDs ("t1", "t2", ...).
 * Automatically links tokens if `linkedIds` is omitted and builds default literal gloss.
 */
export function buildSentence(opts: SentenceOptions): HuSentence {
  const wordTokenIds: string[] = [];
  const tokens: HuToken[] = opts.tokens.map((item, idx) => {
    const id = `t${idx + 1}`;
    if (isPunct(item)) {
      return {
        id,
        surface: item.surface,
        isPunctuation: true,
        spaceBefore: item.spaceBefore,
      };
    }
    wordTokenIds.push(id);
    const tok: HuToken = {
      id,
      surface: item.surface,
      spaceBefore: idx === 0 ? false : item.spaceBefore ?? (PUNCT_RE.test(item.surface) ? false : true),
      lemma: item.lemma,
      vocabId: normalizeVocabKey(item.lemma),
      pos: item.pos,
      gloss: item.gloss,
      dictMeaning: item.dictMeaning,
      cefr: item.cefr ?? opts.cefr,
      literalSlot: item.lit ?? item.gloss,
      pronunciationHint: item.pron,
    };
    if (item.m && item.m.length > 0) {
      tok.morphemes = item.m.map(([form, role, gloss, huTerm, stemChangeNote]) =>
        m(form, role, gloss, huTerm, stemChangeNote)
      );
    } else {
      tok.morphemes = [{ form: item.surface.toLowerCase(), role: 'stem', gloss: item.gloss }];
    }
    if (item.harmony) {
      tok.vowelHarmony = { class: item.harmony[0], note: item.harmony[1] };
    }
    if (item.conj) {
      tok.conjugation = item.conj;
    }
    if (item.caseInfo) {
      tok.caseInfo = item.caseInfo;
    }
    if (item.linkedIds) {
      tok.linkedTokenIds = item.linkedIds;
    }
    if (item.linkNote) {
      tok.linkNote = item.linkNote;
    }
    return tok;
  });

  // Resolve numeric `linked` indices (relative to word tokens) into token IDs
  opts.tokens.forEach((item, idx) => {
    if (!isPunct(item) && item.linked && item.linked.length > 0) {
      const targetIds = item.linked.map((wi) => wordTokenIds[wi]).filter(Boolean);
      if (targetIds.length > 0) {
        tokens[idx].linkedTokenIds = targetIds;
      }
    }
  });

  const text = reconstructText(tokens);
  const literalGloss =
    opts.lit ??
    tokens
      .filter((t) => !t.isPunctuation)
      .map((t) => t.literalSlot ?? t.gloss ?? t.surface)
      .join(' ');

  const kind = opts.kind ?? 'dialogue';
  const defaultRegister: HuSentence['register'] =
    kind === 'sign' || kind === 'ui-label' || kind === 'combat-term' || kind === 'status-effect'
      ? 'neutral'
      : 'tegezes';

  return {
    id: opts.id,
    kind,
    cefr: opts.cefr,
    speakerId: opts.speakerId,
    register: opts.register ?? defaultRegister,
    text,
    naturalTranslation: opts.en,
    literalGloss,
    tokens,
    grammarPoints: opts.grammar ?? [],
    exampleSentenceId: opts.exampleSentenceId,
    historicalNote: opts.historicalNote,
    korhuBadge: opts.korhuBadge,
  };
}

/** Convenience helper for grammar points */
export function gp(
  id: string,
  category: HuGrammarPoint['category'],
  title: string,
  cefr: CefrLevel,
  targetTokenIds: string[],
  explanation: string,
  extra?: Partial<Pick<HuGrammarPoint, 'huTerm' | 'pattern' | 'contrastExample'>>
): HuGrammarPoint {
  return {
    id,
    category,
    title,
    cefr,
    targetTokenIds,
    explanation,
    ...extra,
  };
}

/** Helper to turn a plain single-word UI/combat label into a HuSentence */
export function uiTerm(
  id: string,
  surface: string,
  lemma: string,
  pos: HuPos,
  en: string,
  cefr: CefrLevel,
  morphemes: Array<[string, HuMorphemeRole, string, string?, string?]>,
  grammar?: HuGrammarPoint[],
  opts?: { kind?: HuTextKind; harmony?: [HuVowelHarmonyClass, string]; exampleSentenceId?: string; historicalNote?: string }
): HuSentence {
  return buildSentence({
    id,
    kind: opts?.kind ?? 'combat-term',
    cefr,
    register: 'neutral',
    en,
    tokens: [
      w(surface, lemma, pos, en, {
        m: morphemes,
        harmony: opts?.harmony,
      }),
    ],
    grammar,
    exampleSentenceId: opts?.exampleSentenceId,
    historicalNote: opts?.historicalNote,
  });
}

export type WordOverride = Partial<Omit<TokenSpec, 'surface'>> & {
  lemma: string;
  pos: HuPos;
  gloss: string;
};

const SPLIT_RE = /([„”"().,!?;:—–]+)|([^\s„”"().,!?;:—–]+)/g;

/**
 * Hungarian-first sentence builder! Automatically tokenizes natural Hungarian prose,
 * fills common words from `LEX`, and merges rich per-word `overrides` (morphemes,
 * harmony, conjugation, caseInfo, linked coverbs). Any word not in `LEX` must appear
 * in `overrides` (validated by `validateCorpus()`).
 */
export function hu(
  id: string,
  cefr: CefrLevel,
  text: string,
  en: string,
  overrides: Record<string, Partial<LexEntry> & { conj?: HuToken['conjugation']; caseInfo?: HuToken['caseInfo']; linkNote?: string; linkedIds?: string[] }> = {},
  extra?: {
    kind?: HuTextKind;
    speakerId?: string;
    register?: HuSentence['register'];
    grammar?: HuGrammarPoint[];
    historicalNote?: string;
    korhuBadge?: boolean;
  }
): HuSentence {
  const tokens: TokenOrPunct[] = [];
  let match: RegExpExecArray | null;
  let lastEnd = 0;

  while ((match = SPLIT_RE.exec(text)) !== null) {
    const [, punct, word] = match;
    const hadSpace = match.index > lastEnd;
    lastEnd = match.index + match[0].length;

    if (punct) {
      // Opening quotes/parens keep space before them (if preceded by space) and attach to the next word
      tokens.push(p(punct, isOpeningPunct(punct) ? (tokens.length === 0 ? false : hadSpace) : false));
      continue;
    }
    if (!word) continue;

    const key = word.toLowerCase();
    const base = LEX[key];
    const ov = overrides[word] ?? overrides[key];
    const lemma = ov?.lemma ?? base?.lemma ?? '';
    const pos = ov?.pos ?? base?.pos ?? 'noun';
    const gloss = ov?.gloss ?? base?.gloss ?? '';
    const mList = ov?.m ?? base?.m;
    const harmony = ov?.harmony ?? base?.harmony;
    const prevTok = tokens[tokens.length - 1];
    const prevWasOpenPunct = Boolean(prevTok && '__punct' in prevTok && isOpeningPunct(prevTok.surface));

    tokens.push(
      w(word, lemma, pos, gloss, {
        dictMeaning: ov?.dictMeaning ?? base?.dictMeaning,
        cefr: ov?.cefr ?? base?.cefr ?? cefr,
        spaceBefore: tokens.length === 0 ? false : prevWasOpenPunct ? false : hadSpace,
        m: mList,
        harmony,
        conj: ov?.conj,
        caseInfo: ov?.caseInfo,
        linkNote: ov?.linkNote,
        linkedIds: ov?.linkedIds,
        lit: ov?.lit ?? base?.lit,
      })
    );
  }

  return buildSentence({
    id,
    kind: extra?.kind ?? 'dialogue',
    cefr,
    speakerId: extra?.speakerId,
    register: extra?.register,
    en,
    tokens,
    grammar: extra?.grammar,
    historicalNote: extra?.historicalNote,
    korhuBadge: extra?.korhuBadge,
  });
}
