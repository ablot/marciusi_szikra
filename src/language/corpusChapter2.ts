import { buildSentence, gp, p, w } from './builder';
import type { HuSentence } from './types';

/**
 * Chapter 2 — A nép nevében! (Landerer & Heckenast Nyomda)
 * Target CEFR: A2 → B1
 * Grammar focus: directional triplets (-ba/-be, -ra/-re, -ból/-ből), accusative -t, imperatives (-j),
 * definite vs. indefinite conjugation, separable coverbs (igekötők) with negation.
 */
export const CORPUS_CHAPTER_2: Record<string, HuSentence> = {
  'dlg.ch2.enter_press': buildSentence({
    id: 'dlg.ch2.enter_press',
    cefr: 'A2',
    speakerId: 'petofi',
    register: 'tegezes',
    en: 'Go into the print shop! Bring paper and ink, don\'t stand in the rain!',
    tokens: [
      w('Menj', 'megy', 'verb', 'go! (imp.)'),
      w('a', 'a', 'det', 'the'),
      w('nyomdába', 'nyomda', 'noun', 'into the print shop', {
        m: [['nyomdá', 'stem', 'print shop', undefined, 'final a → á'], ['-ba', 'case', 'into (illative)', 'illativus']],
        harmony: ['back', 'Back vowels (o, a) → -ba.'],
      }),
      p('!'),
      w('Hozz', 'hoz', 'verb', 'bring! (imp.)'),
      w('papírt', 'papír', 'noun', 'paper (acc.)', { m: [['papír', 'stem', 'paper'], ['-t', 'case', 'accusative']] }),
      w('és', 'és', 'conj', 'and'),
      w('tintát', 'tinta', 'noun', 'ink (acc.)', { m: [['tintá', 'stem', 'ink', undefined, 'final a → á'], ['-t', 'case', 'accusative']] }),
      p(','),
      w('ne', 'ne', 'part', 'don\'t (imperative neg.)'),
      w('állj', 'áll', 'verb', 'stand (imp.)'),
      w('az', 'az', 'det', 'the'),
      w('esőben', 'eső', 'noun', 'in the rain', { m: [['eső', 'stem', 'rain'], ['-ben', 'case', 'in']] }),
      p('!'),
    ],
    grammar: [
      gp('g1', 'case-ending', 'Motion INTO vs. Static IN', 'A2', ['t3', 't13'], 'nyomdába (-ba = moving INTO) vs. esőben (-ben = standing IN). Every Hungarian location has a 3-way set: into / in / out of!', { pattern: '-ba/-be (into) | -ban/-ben (in) | -ból/-ből (out of)' }),
      gp('g2', 'imperative-subjunctive', '"ne" vs. "nem" in Commands', 'A2', ['t10', 't11'], 'Always use "ne" (never "nem") for negative commands: ne állj! (don\'t stand!).', { pattern: 'ne + imperative verb' }),
    ],
  }),

  'dlg.ch2.landerer_quote': buildSentence({
    id: 'dlg.ch2.landerer_quote',
    cefr: 'B1',
    speakerId: 'landerer',
    register: 'magazas',
    korhuBadge: true,
    en: 'Seize a printing press! Then the censor cannot blame me.',
    tokens: [
      w('Foglaljanak', 'lefoglal', 'verb', 'seize! (formal pl.)', {
        m: [['foglal', 'stem', 'occupy/seize'], ['-janak', 'person-agreement', '3pl imp. (magázás)']],
        linked: [1],
        linkNote: 'Detached coverb "le" completes lefoglal (seize/confiscate).',
        conj: { type: 'indefinite', person: '3pl', tenseMood: 'imperative-subjunctive', triggerNote: 'Indefinite because object "egy sajtót" is indefinite.' },
      }),
      w('le', 'lefoglal', 'coverb', 'down/seize', { linked: [0] }),
      w('egy', 'egy', 'det', 'a'),
      w('sajtót', 'sajtó', 'noun', 'printing press (acc.)', { m: [['sajtó', 'stem', 'press'], ['-t', 'case', 'acc.']] }),
      p('!'),
      w('Akkor', 'akkor', 'adv', 'then'),
      w('a', 'a', 'det', 'the'),
      w('cenzor', 'cenzor', 'noun', 'censor'),
      w('nem', 'nem', 'part', 'not'),
      w('hibáztathat', 'hibáztat', 'verb', 'can blame', { m: [['hibáztat', 'stem', 'blame'], ['-hat', 'derivational', 'can']] }),
      w('engem', 'én', 'pron', 'me (acc.)'),
      p('.'),
    ],
    grammar: [
      gp('g1', 'historical-style', 'Landerer\'s Real Famous Hint!', 'B1', ['t1', 't2', 't3', 't4'], 'When the youths lacked a censor\'s seal, printer Landerer Lajos famously whispered: "Foglaljanak le egy sajtót!" — giving himself legal cover to print Nemzeti dal.', { huTerm: '1848 Korhű idézet' }),
      gp('g2', 'definite-conjugation', 'Indefinite Formal Imperative: -janak', 'B1', ['t1', 't3', 't4'], 'Because he says "egy sajtót" (A press, not THE press), the formal command ends in -janak (indefinite) instead of -ják (definite).', { contrastExample: { hu: 'Foglalják le a sajtót!', en: 'Seize the press!', note: 'Definite object switches -janak → -ják.' } }),
    ],
    historicalNote: 'Landerer & Heckenast\'s print shop stood on Hatvani utca. Printer Lajos Landerer sympathized with the youths and cleverly staged a "forced seizure" of his own press.',
  }),

  'dlg.ch2.censor_blocked': buildSentence({
    id: 'dlg.ch2.censor_blocked',
    cefr: 'A2',
    speakerId: 'jokai',
    register: 'tegezes',
    en: 'The censor won\'t let the printed sheets out of the printing press!',
    tokens: [
      w('A', 'a', 'det', 'the'),
      w('cenzor', 'cenzor', 'noun', 'censor'),
      w('nem', 'nem', 'part', 'not'),
      w('engedi', 'kienged', 'verb', 'lets (out)', {
        m: [['enged', 'stem', 'allow'], ['-i', 'person-agreement', '3sg def.']],
        linked: [4],
        linkNote: 'Coverb "ki" jumped behind engedi because of "nem".',
        conj: { type: 'definite', person: '3sg', tenseMood: 'present', triggerNote: 'Definite (-i) targets "a lapokat".' },
      }),
      w('ki', 'kienged', 'coverb', 'out', { linked: [3] }),
      w('a', 'a', 'det', 'the'),
      w('lapokat', 'lap', 'noun', 'the sheets (pl. acc.)', { m: [['lap', 'stem', 'sheet'], ['-ok', 'plural', 'pl.'], ['-at', 'case', 'acc.']] }),
      w('a', 'a', 'det', 'the'),
      w('nyomdából', 'nyomda', 'noun', 'out of the press', { m: [['nyomdá', 'stem', 'press', undefined, 'a → á'], ['-ból', 'case', 'out of (elative)', 'elativus']] }),
      p('!'),
    ],
    grammar: [
      gp('g1', 'coverb', 'Negation Kicks Coverb Behind Verb', 'A2', ['t3', 't4', 't5'], 'Compare "kiengedi" (lets out) vs. "nem engedi ki" (does not let out).', { pattern: 'nem + [verb] + [coverb]' }),
      gp('g2', 'plural-accusative', 'Suffix Stacking: Stem + Plural + Case', 'A2', ['t7'], 'lap → lapok (sheets) → lapokat (sheets as direct object).', { pattern: 'lap + -ok + -at' }),
    ],
  }),

  'dlg.ch2.krenn_intro': buildSentence({
    id: 'dlg.ch2.krenn_intro',
    cefr: 'B1',
    speakerId: 'krenn',
    register: 'magazas',
    en: 'Gentlemen, step back from the press! I am only carrying out my orders.',
    tokens: [
      w('Uraim', 'úr', 'noun', 'gentlemen (my lords)', { m: [['ur-', 'stem', 'lord'], ['-aim', 'possessive', 'my (plural)']] }),
      p(','),
      w('lépjenek', 'lép', 'verb', 'step (formal pl.)', { m: [['lép', 'stem', 'step'], ['-jenek', 'person-agreement', '3pl imp.']] }),
      w('hátra', 'hátra', 'adv', 'back'),
      w('a', 'a', 'det', 'the'),
      w('sajtótól', 'sajtó', 'noun', 'from the press', { m: [['sajtó', 'stem', 'press'], ['-tól', 'case', 'away from (ablative)', 'ablativus']] }),
      p('!'),
      w('Csak', 'csak', 'adv', 'only'),
      w('a', 'a', 'det', 'the'),
      w('parancsot', 'parancs', 'noun', 'the order (acc.)', { m: [['parancs', 'stem', 'order'], ['-ot', 'case', 'acc.']] }),
      w('teljesítem', 'teljesít', 'verb', 'I fulfill/carry out', { m: [['teljesít', 'stem', 'fulfill'], ['-em', 'person-agreement', '1sg def.']], conj: { type: 'definite', person: '1sg', tenseMood: 'present', triggerNote: 'Definite (-em) because of "a parancsot".' } }),
      p('.'),
    ],
    grammar: [
      gp('g1', 'case-ending', 'Three "From" Cases: -tól vs. -ból vs. -ról', 'B1', ['t6'], 'Use -ból/-ből for "out of inside" (nyomdából), -ról/-ről for "off a surface", and -tól/-től for "away from beside" (a sajtótól).', { huTerm: 'Ablativus (-tól/-től)' }),
      gp('g2', 'register', 'Von Krenn Speaks Impeccable Magázás', 'B1', ['t1', 't3'], 'Our rival Captain von Krenn never uses slang or insults—his formal address (Uraim, lépjenek) makes him a courteous obstacle.'),
    ],
  }),

  'dlg.ch2.sq_leaflets': buildSentence({
    id: 'dlg.ch2.sq_leaflets',
    cefr: 'A2',
    speakerId: 'apprentice',
    register: 'tegezes',
    en: 'The wind blew the wet leaflets onto the street! Please pick them up!',
    tokens: [
      w('A', 'a', 'det', 'the'),
      w('szél', 'szél', 'noun', 'wind'),
      w('kifújta', 'kifúj', 'verb', 'blew out', { m: [['ki-', 'coverb', 'out'], ['fúj', 'stem', 'blow'], ['-t', 'tense-mood', 'past'], ['-a', 'person-agreement', '3sg def.']] }),
      w('a', 'a', 'det', 'the'),
      w('vizes', 'vizes', 'adj', 'wet', { m: [['víz', 'stem', 'water', undefined, 'í → i'], ['-es', 'derivational', 'having/with']] }),
      w('röplapokat', 'röplap', 'noun', 'leaflets (acc.)'),
      w('az', 'az', 'det', 'the'),
      w('utcára', 'utca', 'noun', 'onto the street', { m: [['utcá', 'stem', 'street', undefined, 'a → á'], ['-ra', 'case', 'onto (sublative)', 'sublativus']] }),
      p('!'),
      w('Szedjétek', 'felszed', 'verb', 'pick up! (2pl def. imp.)', { linked: [9] }),
      w('fel', 'felszed', 'coverb', 'up', { linked: [8] }),
      p('!'),
    ],
    grammar: [
      gp('g1', 'case-ending', 'Motion ONTO: -ra/-re', 'A2', ['t8'], 'Because streets use "on" (utcán), moving onto the street takes -ra: utca → utcára.', { pattern: '-ra/-re (onto) | -on/-en/-ön (on) | -ról/-ről (off)' }),
    ],
  }),

  'bark.ch2.press_push': buildSentence({
    id: 'bark.ch2.press_push',
    kind: 'battle-log',
    cefr: 'A2',
    speakerId: 'petofi',
    en: 'Stop! Step back out of the print shop!',
    tokens: [
      w('Állj', 'áll', 'verb', 'stop! (imp.)'),
      p('!'),
      w('Lépj', 'lép', 'verb', 'step! (imp.)'),
      w('hátra', 'hátra', 'adv', 'back'),
      w('a', 'a', 'det', 'the'),
      w('nyomdából', 'nyomda', 'noun', 'out of the press', { m: [['nyomdá', 'stem', 'press'], ['-ból', 'case', 'out of']] }),
      p('!'),
    ],
  }),
};
