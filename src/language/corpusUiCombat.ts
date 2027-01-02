import { buildSentence, gp, p, uiTerm, w } from './builder';
import type { HuSentence } from './types';

export const CORPUS_UI_COMBAT: Record<string, HuSentence> = {
  // === Combat Command Buttons ===
  'ui.cmd.move': uiTerm(
    'ui.cmd.move',
    'Lépés',
    'lépés',
    'noun',
    'Move / Step',
    'A1',
    [
      ['lép', 'stem', 'step (verb)'],
      ['-és', 'derivational', 'action noun', 'főnévképző'],
    ],
    [
      gp(
        'gp1',
        'derivation',
        'Verbs Become Nouns with -ás/-és',
        'A1',
        ['t1'],
        'Add -és to a front-vowel verb (lép → lépés) or -ás to a back-vowel verb (támad → támadás) to name the action itself.',
        { huTerm: 'Főnévképző', pattern: 'lép (step) + -és → lépés (a step / move)' }
      ),
    ],
    { harmony: ['front-unrounded', 'Front vowel é → takes -és (not -ás).'] }
  ),

  'ui.cmd.attack': uiTerm(
    'ui.cmd.attack',
    'Támadás',
    'támadás',
    'noun',
    'Attack',
    'A1',
    [
      ['támad', 'stem', 'attack (verb)'],
      ['-ás', 'derivational', 'action noun', 'főnévképző'],
    ],
    [
      gp(
        'gp1',
        'derivation',
        'Back-Vowel Pair: -ás',
        'A1',
        ['t1'],
        'Because támad contains back vowels (á, a), the action-noun suffix harmonizes to -ás instead of -és.',
        { huTerm: 'Magánhangzó-harmónia', pattern: 'támad + -ás = támadás' }
      ),
    ],
    { harmony: ['back', 'Back vowels (á, a) → takes -ás.'] }
  ),

  'ui.cmd.craft': uiTerm(
    'ui.cmd.craft',
    'Képesség',
    'képesség',
    'noun',
    'Skill / Craft',
    'A2',
    [
      ['képes', 'stem', 'capable (adj)'],
      ['-ség', 'derivational', 'abstract noun (-ness/-ity)', 'főnévképző'],
    ],
    [
      gp(
        'gp1',
        'derivation',
        'Abstract Nouns with -ság/-ség',
        'A2',
        ['t1'],
        'The suffix -ság/-ség builds abstract nouns like szabadság (freedom) and képesség (ability/skill).',
        { huTerm: 'Elvont főnév képző', pattern: 'képes + -ség = képesség | szabad + -ság = szabadság' }
      ),
    ],
    { harmony: ['front-unrounded', 'Front vowels (é, e) → takes -ség.'] }
  ),

  'ui.cmd.art': uiTerm(
    'ui.cmd.art',
    'Eszme',
    'eszme',
    'noun',
    'Ideal / Stratagem (Art)',
    'B1',
    [['eszme', 'stem', 'idea, ideal, principle']],
    [
      gp(
        'gp1',
        'historical-style',
        '1848 Key Word: Eszme',
        'B1',
        ['t1'],
        'In 1848 Reform Era rhetoric, eszme means a guiding ideal (e.g., szabadságeszme — ideal of liberty). In battle, your Tervek/Eszmék take cast time like Arts in Trails in the Sky.',
        { huTerm: 'Reformkori kulcsszó' }
      ),
    ],
    { historicalNote: '1848 revolutionaries fought with rhetoric, chemistry, and ideas (eszmék) as much as courage.' }
  ),

  'ui.cmd.item': uiTerm(
    'ui.cmd.item',
    'Tárgy',
    'tárgy',
    'noun',
    'Item / Object',
    'A1',
    [['tárgy', 'stem', 'object, item, subject']],
    [
      gp(
        'gp1',
        'case-ending',
        'Double Meaning: Item & Direct Object',
        'A1',
        ['t1'],
        'Tárgy means a physical item, a school subject, AND the grammatical direct object (tárgyeset = accusative case)!',
        { huTerm: 'Többjelentésű szó' }
      ),
    ]
  ),

  'ui.cmd.wait': uiTerm(
    'ui.cmd.wait',
    'Várakozás',
    'várakozás',
    'noun',
    'Wait / Guard',
    'A2',
    [
      ['vár', 'stem', 'wait'],
      ['-akoz', 'derivational', 'wait around / expect'],
      ['-ás', 'derivational', 'action noun', 'főnévképző'],
    ],
    [
      gp(
        'gp1',
        'derivation',
        'Stacked Derivational Suffixes',
        'A2',
        ['t1'],
        'Hungarian stacks suffixes cleanly: vár (wait) → várakozik (waits patiently) → várakozás (waiting/standby).',
        { pattern: 'vár + -akoz + -ás = várakozás' }
      ),
    ],
    { harmony: ['back', 'Back vowels (á, a, o) → -ás.'] }
  ),

  'ui.cmd.sbreak': uiTerm(
    'ui.cmd.sbreak',
    'Közbeszólás',
    'közbeszólás',
    'noun',
    'S-Break / Interrupt',
    'B1',
    [
      ['közbe', 'coverb', 'in between, interrupting', 'igekötő'],
      ['szól', 'stem', 'speak, call out'],
      ['-ás', 'derivational', 'action noun', 'főnévképző'],
    ],
    [
      gp(
        'gp1',
        'coverb',
        'Coverb Inside a Noun!',
        'B1',
        ['t1'],
        'Közbe- means "interrupting / into the middle." Paired with szól (speak) + -ás, it means cutting into the turn order (S-Break) or interrupting a cast!',
        { huTerm: 'Igekötős főnév', pattern: 'közbe + szól + -ás' }
      ),
    ]
  ),

  'ui.cmd.scraft': uiTerm(
    'ui.cmd.scraft',
    'S-Képesség',
    'képesség',
    'noun',
    'S-Craft (Signature Move)',
    'A2',
    [
      ['S-', 'derivational', 'signature / super'],
      ['képes', 'stem', 'capable'],
      ['-ség', 'derivational', 'abstract noun'],
    ]
  ),

  'ui.cmd.confirm': uiTerm(
    'ui.cmd.confirm',
    'Mehet',
    'megy',
    'verb',
    'Go! / Confirm',
    'A2',
    [
      ['megy', 'stem', 'go (stem: meh-)'],
      ['-het', 'derivational', 'may / can (potential)', 'ható mód / képző'],
    ],
    [
      gp(
        'gp1',
        'conditional-potential',
        'Potential Suffix -hat/-het ("can / may")',
        'A2',
        ['t1'],
        'Hungarian expresses "can/may" by gluing -hat/-het right onto the verb: mehet literally means "it may go!"',
        { huTerm: 'Ható képző (-hat/-het)', pattern: 'mehet = may go / okay to proceed!' }
      ),
    ]
  ),

  'ui.cmd.cancel': uiTerm(
    'ui.cmd.cancel',
    'Mégse',
    'mégse',
    'adv',
    'Cancel / Never mind',
    'A2',
    [
      ['még', 'stem', 'still / yet'],
      ['-se', 'enclitic', 'not (short for sem)'],
    ],
    [
      gp(
        'gp1',
        'word-order-focus',
        'Everyday Hungarian: Mégse!',
        'A2',
        ['t1'],
        'Literally "still-not," mégse (or mégsem) is how Hungarians naturally say "actually, never mind!" or "cancel that."',
      ),
    ]
  ),

  // === AT Turn Bonuses ===
  'bonus.crit': uiTerm('bonus.crit', 'Kritikus', 'kritikus', 'adj', '100% Critical Hit', 'A2', [['kritikus', 'stem', 'critical']]),
  'bonus.hp_heal': uiTerm('bonus.hp_heal', 'Gyógyítás', 'gyógyítás', 'noun', 'Heal +25% Resolve', 'A2', [['gyógyít', 'stem', 'heal'], ['-ás', 'derivational', 'action noun']], [], { harmony: ['back', 'Mixed i/í with back ó/á → takes -ás.'] }),
  'bonus.ep_charge': uiTerm('bonus.ep_charge', 'EP-töltés', 'töltés', 'noun', 'Restore +30% EP', 'A2', [['tölt', 'stem', 'fill / charge'], ['-és', 'derivational', 'action noun']], [], { harmony: ['front-rounded', 'Front vowel ö → takes -és.'] }),
  'bonus.zero_cost': uiTerm('bonus.zero_cost', 'Díjmentes', 'díjmentes', 'adj', '0 Cost & Instant Art', 'B1', [['díj', 'stem', 'cost/fee'], ['-mentes', 'derivational', '-free']]),
  'bonus.atk_up': uiTerm('bonus.atk_up', 'Erő', 'erő', 'noun', '+25% Power', 'A1', [['erő', 'stem', 'strength / force']]),
  'bonus.cp_boost': uiTerm('bonus.cp_boost', 'Lelkesedés', 'lelkesedés', 'noun', '+25 CP Enthusiasm', 'B1', [['lélek', 'stem', 'soul, spirit', undefined, 'vowel drop: lélek → lelk-'], ['-es', 'derivational', 'full of'], ['-ed', 'derivational', 'become'], ['-és', 'derivational', 'noun suffix']], [gp('gp1', 'derivation', 'Building from lélek (Soul)', 'B1', ['t1'], 'Notice how Hungarian grows words from a tiny root: lélek (soul) → lelkes (enthusiastic) → lelkesedik (gets fired up) → lelkesedés (enthusiasm)!', { pattern: 'lélek → lelkes → lelkesedik → lelkesedés' })]),

  // === Status Effects ===
  'status.burn': uiTerm('status.burn', 'Égés', 'égés', 'noun', 'Burn (-8% HP/turn)', 'A2', [['ég', 'stem', 'burn'], ['-és', 'derivational', 'action noun']]),
  'status.bleed': uiTerm('status.bleed', 'Kimerülés', 'kimerülés', 'noun', 'Exhaustion / Drain (-6% HP)', 'B1', [['ki-', 'coverb', 'out/up'], ['merül', 'stem', 'exhaust/sink'], ['-és', 'derivational', 'action noun']]),
  'status.blind': uiTerm('status.blind', 'Vakság', 'vakság', 'noun', 'Blind (-35% ACC)', 'A2', [['vak', 'stem', 'blind'], ['-ság', 'derivational', 'abstract noun']]),
  'status.stun': uiTerm('status.stun', 'Kábultság', 'kábultság', 'noun', 'Stunned (Skip turn)', 'B1', [['kábult', 'stem', 'dazed/stunned'], ['-ság', 'derivational', 'state noun']]),
  'status.confuse': uiTerm('status.confuse', 'Zavarodottság', 'zavarodottság', 'noun', 'Confused (-20% DEF)', 'B2', [['zavar', 'stem', 'disturb/confuse'], ['-odott', 'derivational', 'past participle'], ['-ság', 'derivational', 'state noun']]),
  'status.atk_up': uiTerm('status.atk_up', 'Bátorság', 'bátorság', 'noun', 'ATK/ATS Up (+25%)', 'A2', [['bátor', 'stem', 'brave'], ['-ság', 'derivational', 'abstract noun']]),
  'status.def_down': uiTerm('status.def_down', 'Ingadozó', 'ingadozó', 'adj', 'DEF Down (-25%)', 'B2', [['ingadoz-', 'stem', 'waver'], ['-ó', 'derivational', 'present participle']]),
  'status.spd_up': uiTerm('status.spd_up', 'Lendület', 'lendület', 'noun', 'SPD Up (+25%)', 'B1', [['lendül', 'stem', 'swing into motion'], ['-et', 'derivational', 'noun suffix']]),

  // === Terrain Types ===
  'terrain.cobblestone': uiTerm('terrain.cobblestone', 'Macskakő', 'macskakő', 'noun', 'Cobblestone', 'A2', [['macska', 'stem', 'cat'], ['kő', 'stem', 'stone']], [gp('gp1', 'historical-style', 'Why "Cat Stone"?', 'A2', ['t1'], 'Just like German Katzenkopf, Hungarian calls rounded street cobblestones macskakő ("cat-stone").')]),
  'terrain.mud': uiTerm('terrain.mud', 'Latyak', 'latyak', 'noun', 'Slush / Mud (Move 2)', 'B1', [['latyak', 'stem', 'slush, watery mud']]),
  'terrain.cover': uiTerm('terrain.cover', 'Fedezék', 'fedezék', 'noun', 'Cover (-20% Ranged)', 'B1', [['fedez', 'stem', 'cover/shield'], ['-ék', 'derivational', 'noun suffix']]),
  'terrain.barricade': uiTerm('terrain.barricade', 'Barikád', 'barikád', 'noun', 'Barricade (Blocks)', 'B1', [['barikád', 'stem', 'barricade']]),
  'terrain.hazard': uiTerm('terrain.hazard', 'Parázs', 'parázs', 'noun', 'Embers (-8% HP)', 'B2', [['parázs', 'stem', 'glowing embers']]),

  // === Key Terms ===
  'ui.resolve': uiTerm('ui.resolve', 'Eltökéltség', 'eltökéltség', 'noun', 'Resolve / Morale (HP)', 'B2', [['el-', 'coverb', 'completely'], ['tökél', 'stem', 'resolve / determine'], ['-t', 'derivational', 'participle'], ['-ség', 'derivational', 'abstract noun']], [gp('gp1', 'historical-style', 'Bloodless March 15!', 'B2', ['t1'], 'March 15, 1848 in Pest-Buda was bloodless. In battle, you break your opponents\' Eltökéltség (resolve/morale) rather than killing them!')]),
  'ui.delay': uiTerm('ui.delay', 'Késleltetés', 'késleltetés', 'noun', 'AT Delay', 'B2', [['késleltet', 'stem', 'delay / make late'], ['-és', 'derivational', 'action noun']]),
  'ui.impede': uiTerm('ui.impede', 'Megszakítás', 'megszakítás', 'noun', 'Interrupt / Impede', 'B2', [['meg-', 'coverb', 'completion'], ['szakít', 'stem', 'break/tear'], ['-ás', 'derivational', 'action noun']]),

  // === Playable Hero Skills (Names & Short Annotated Descriptions) ===
  'skill.pilvax_roham.name': uiTerm('skill.pilvax_roham.name', 'Pilvax roham', 'roham', 'noun', 'Pilvax Charge', 'A2', [['Pilvax', 'stem', 'Pilvax Café'], ['roham', 'stem', 'charge/rush']]),
  'skill.pilvax_roham.desc': buildSentence({
    id: 'skill.pilvax_roham.desc', kind: 'skill-desc', cefr: 'A2', register: 'neutral',
    en: 'Pushes one opponent back along the turn bar.',
    tokens: [
      w('Hátralöki', 'hátralök', 'verb', 'pushes back', { m: [['hátra', 'coverb', 'back'], ['lök', 'stem', 'push'], ['-i', 'person-agreement', '3sg def.']] }),
      w('az', 'az', 'det', 'the'),
      w('egyik', 'egyik', 'pron', 'one (of them)'),
      w('ellenfelet', 'ellenfél', 'noun', 'opponent (object)', { m: [['ellenfél', 'stem', 'opponent', undefined, 'fél → fel-'], ['-et', 'case', 'accusative']] }),
      p('.'),
    ],
    grammar: [gp('g1', 'definite-conjugation', 'Definite -i on Hátralöki', 'A2', ['t1', 't2', 't4'], 'Because "az egyik ellenfelet" is definite, the verb takes -i.')],
  }),

  'skill.langszo.name': uiTerm('skill.langszo.name', 'Lángszó', 'lángszó', 'noun', 'Blazing Word', 'B1', [['láng', 'stem', 'flame'], ['szó', 'stem', 'word']]),
  'skill.langszo.desc': buildSentence({
    id: 'skill.langszo.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'Shakes enemies in a line with fiery speech.',
    tokens: [
      w('Egy', 'egy', 'det', 'a'),
      w('vonalban', 'vonal', 'noun', 'in a line', { m: [['vonal', 'stem', 'line'], ['-ban', 'case', 'inessive']] }),
      w('megrendíti', 'megrendít', 'verb', 'shakes (morale)', { m: [['meg-', 'coverb', 'perf.'], ['rendít', 'stem', 'shake'], ['-i', 'person-agreement', '3sg def.']] }),
      w('a', 'a', 'det', 'the'),
      w('sort', 'sor', 'noun', 'the row (object)', { m: [['sor', 'stem', 'row/line'], ['-t', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  'skill.talpra_magyar.name': uiTerm('skill.talpra_magyar.name', 'Talpra, magyar!', 'talpra', 'noun', 'Rise Up, Hungarian!', 'A2', [['talp', 'stem', 'sole of foot'], ['-ra', 'case', 'onto']], [], { historicalNote: 'Opening battle cry of Petőfi Sándor\'s Nemzeti dal (March 15, 1848).' }),
  'skill.talpra_magyar.desc': buildSentence({
    id: 'skill.talpra_magyar.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'A sweeping rally that lifts allies and shakes enemies.',
    tokens: [
      w('Minden', 'minden', 'det', 'every'),
      w('szövetségest', 'szövetséges', 'noun', 'ally (acc.)', { m: [['szövetséges', 'stem', 'ally'], ['-t', 'case', 'accusative']] }),
      w('felbátorít', 'felbátorít', 'verb', 'encourages', { m: [['fel-', 'coverb', 'up'], ['bátorít', 'stem', 'encourage']] }),
      w('és', 'és', 'conj', 'and'),
      w('erőt', 'erő', 'noun', 'strength (acc.)', { m: [['erő', 'stem', 'strength'], ['-t', 'case', 'accusative']] }),
      w('ad', 'ad', 'verb', 'gives'),
      p('.'),
    ],
  }),

  'skill.kokarda_jel.name': uiTerm('skill.kokarda_jel.name', 'Kokárda jel', 'kokárda', 'noun', 'Cockade Mark', 'A2', [['kokárda', 'stem', 'tricolor cockade'], ['jel', 'stem', 'sign/mark']]),
  'skill.kokarda_jel.desc': buildSentence({
    id: 'skill.kokarda_jel.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'Weakens an enemy\'s guard and encourages allies.',
    tokens: [
      w('Gyengíti', 'gyengít', 'verb', 'weakens', { m: [['gyengít', 'stem', 'weaken'], ['-i', 'person-agreement', '3sg def.']] }),
      w('az', 'az', 'det', 'the'),
      w('ellenfél', 'ellenfél', 'noun', 'enemy'),
      w('védekezését', 'védekezés', 'noun', 'defense (poss.+acc.)', { m: [['védekezés', 'stem', 'defense'], ['-é', 'possessive', 'its'], ['-t', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  'skill.gyors_kotes.name': uiTerm('skill.gyors_kotes.name', 'Gyors kötés', 'kötés', 'noun', 'Quick Bandage', 'A2', [['gyors', 'stem', 'quick'], ['kötés', 'stem', 'bandage/binding']]),
  'skill.gyors_kotes.desc': buildSentence({
    id: 'skill.gyors_kotes.desc', kind: 'skill-desc', cefr: 'A2', register: 'neutral',
    en: 'Restores allies\' resolve and clears negative statuses.',
    tokens: [
      w('Visszaadja', 'visszaad', 'verb', 'gives back / restores', { m: [['vissza', 'coverb', 'back'], ['ad', 'stem', 'give'], ['-ja', 'person-agreement', '3sg def.']] }),
      w('a', 'a', 'det', 'the'),
      w('társak', 'társ', 'noun', 'companions', { m: [['társ', 'stem', 'companion'], ['-ak', 'plural', 'plural']] }),
      w('eltökéltségét', 'eltökéltség', 'noun', 'resolve (poss.+acc.)', { m: [['eltökéltség', 'stem', 'resolve'], ['-é', 'possessive', 'their'], ['-t', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  'skill.szabadsag_szive.name': uiTerm('skill.szabadsag_szive.name', 'Szabadság szíve', 'szabadság', 'noun', 'Heart of Freedom', 'B1', [['szabadság', 'stem', 'freedom'], ['szív', 'stem', 'heart'], ['-e', 'possessive', 'of (3sg poss.)']]),
  'skill.szabadsag_szive.desc': buildSentence({
    id: 'skill.szabadsag_szive.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'Heals the entire party and strengthens morale.',
    tokens: [
      w('Minden', 'minden', 'det', 'every'),
      w('társat', 'társ', 'noun', 'ally (acc.)', { m: [['társ', 'stem', 'companion'], ['-at', 'case', 'accusative']] }),
      w('megnyugtat', 'megnyugtat', 'verb', 'calms/heals'),
      w('és', 'és', 'conj', 'and'),
      w('megerősít', 'megerősít', 'verb', 'strengthens'),
      p('.'),
    ],
  }),

  'skill.gunyos_szo.name': uiTerm('skill.gunyos_szo.name', 'Gúnyos szó', 'gúnyos', 'adj', 'Biting Wit', 'B1', [['gúny', 'stem', 'mockery/irony'], ['-os', 'derivational', 'full of'], ['szó', 'stem', 'word']]),
  'skill.gunyos_szo.desc': buildSentence({
    id: 'skill.gunyos_szo.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'Confuses the target with sharp irony.',
    tokens: [
      w('Összezavarja', 'összezavar', 'verb', 'confuses', { m: [['össze', 'coverb', 'together/up'], ['zavar', 'stem', 'confuse'], ['-ja', 'person-agreement', '3sg def.']] }),
      w('a', 'a', 'det', 'the'),
      w('célpontot', 'célpont', 'noun', 'target (acc.)', { m: [['célpont', 'stem', 'target'], ['-ot', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  'skill.kozbeszolas_craft.name': uiTerm('skill.kozbeszolas_craft.name', 'Közbeszólás!', 'közbeszólás', 'noun', 'Sharp Interjection', 'B1', [['közbe', 'coverb', 'interrupting'], ['szólás', 'stem', 'speaking']]),
  'skill.kozbeszolas_craft.desc': buildSentence({
    id: 'skill.kozbeszolas_craft.desc', kind: 'skill-desc', cefr: 'B2', register: 'neutral',
    en: 'Interrupts an enemy\'s prepared plan from afar.',
    tokens: [
      w('Megszakítja', 'megszakít', 'verb', 'interrupts', { m: [['meg-', 'coverb', 'perf.'], ['szakít', 'stem', 'break'], ['-ja', 'person-agreement', '3sg def.']] }),
      w('az', 'az', 'det', 'the'),
      w('ellenség', 'ellenség', 'noun', 'enemy'),
      w('készülő', 'készülő', 'adj', 'preparing (participle)', { m: [['készül', 'stem', 'prepare'], ['-ő', 'derivational', 'present part.']] }),
      w('tervét', 'terv', 'noun', 'plan (poss.+acc.)', { m: [['terv', 'stem', 'plan'], ['-é', 'possessive', 'its'], ['-t', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  'skill.aranykor_vizioja.name': uiTerm('skill.aranykor_vizioja.name', 'Aranykor víziója', 'aranykor', 'noun', 'Vision of a Golden Age', 'B2', [['aranykor', 'stem', 'golden age'], ['vízió', 'stem', 'vision'], ['-ja', 'possessive', 'its']]),
  'skill.aranykor_vizioja.desc': buildSentence({
    id: 'skill.aranykor_vizioja.desc', kind: 'skill-desc', cefr: 'B2', register: 'neutral',
    en: 'Dazzles foes across a wide area and breaks their rhythm.',
    tokens: [
      w('Elkápráztatja', 'elkápráztat', 'verb', 'dazzles', { m: [['el-', 'coverb', 'away'], ['kápráztat', 'stem', 'dazzle'], ['-ja', 'person-agreement', '3sg def.']] }),
      w('az', 'az', 'det', 'the'),
      w('ellenségeket', 'ellenség', 'noun', 'enemies (acc.)', { m: [['ellenség', 'stem', 'enemy'], ['-ek', 'plural', 'plural'], ['-et', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  'skill.tomegnyomas.name': uiTerm('skill.tomegnyomas.name', 'Tömegnyomás', 'tömegnyomás', 'noun', 'Crowd Surge', 'B1', [['tömeg', 'stem', 'crowd'], ['nyomás', 'stem', 'pressure/push']]),
  'skill.tomegnyomas.desc': buildSentence({
    id: 'skill.tomegnyomas.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'Pushes back a cone of foes and delays their turn.',
    tokens: [
      w('Visszaszorítja', 'visszaszorít', 'verb', 'pushes back', { m: [['vissza', 'coverb', 'back'], ['szorít', 'stem', 'press'], ['-ja', 'person-agreement', '3sg def.']] }),
      w('és', 'és', 'conj', 'and'),
      w('késlelteti', 'késleltet', 'verb', 'delays', { m: [['késleltet', 'stem', 'delay'], ['-i', 'person-agreement', '3sg def.']] }),
      w('őket', 'ők', 'pron', 'them (acc.)', { m: [['ők', 'stem', 'they'], ['-et', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  'skill.barikadtoro.name': uiTerm('skill.barikadtoro.name', 'Barikádtörő', 'barikádtörő', 'noun', 'Barricade Breaker', 'B2', [['barikád', 'stem', 'barricade'], ['tör', 'stem', 'break'], ['-ő', 'derivational', 'agent noun']]),
  'skill.barikadtoro.desc': buildSentence({
    id: 'skill.barikadtoro.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'Heavy banner strike that weakens defense.',
    tokens: [
      w('Erős', 'erős', 'adj', 'strong'),
      w('ütés', 'ütés', 'noun', 'strike'),
      p(','),
      w('amely', 'amely', 'pron', 'which'),
      w('áttöri', 'áttör', 'verb', 'breaks through', { m: [['át-', 'coverb', 'through'], ['tör', 'stem', 'break'], ['-i', 'person-agreement', '3sg def.']] }),
      w('a', 'a', 'det', 'the'),
      w('védelmet', 'védelem', 'noun', 'defense (acc.)', { m: [['védelm-', 'stem', 'defense', undefined, 'védelem → védelm-'], ['-et', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  'skill.ifjusag_rohama.name': uiTerm('skill.ifjusag_rohama.name', 'Ifjúság rohama', 'ifjúság', 'noun', 'Charge of the Youth', 'B1', [['ifjúság', 'stem', 'youth'], ['roham', 'stem', 'charge'], ['-a', 'possessive', 'its']]),
  'skill.ifjusag_rohama.desc': buildSentence({
    id: 'skill.ifjusag_rohama.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'Sweeps an entire line aside with massive delay.',
    tokens: [
      w('Elsöpri', 'elsöpör', 'verb', 'sweeps away', { m: [['el-', 'coverb', 'away'], ['söpr-', 'stem', 'sweep', undefined, 'söpör → söpr-'], ['-i', 'person-agreement', '3sg def.']] }),
      w('a', 'a', 'det', 'the'),
      w('teljes', 'teljes', 'adj', 'entire'),
      w('ellenséges', 'ellenséges', 'adj', 'enemy'),
      w('sort', 'sor', 'noun', 'line (acc.)', { m: [['sor', 'stem', 'line'], ['-t', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  // === Grounded 1848 Arts (Tervek) & Items ===
  'skill.kenkod.name': uiTerm('skill.kenkod.name', 'Kénköd', 'kénköd', 'noun', 'Sulfur Smoke', 'B1', [['kén', 'stem', 'sulfur'], ['köd', 'stem', 'fog/smoke']], [], { historicalNote: 'Inspired by Irinyi János\'s real 1836 invention of the noiseless phosphorus safety match.' }),
  'skill.kenkod.desc': buildSentence({
    id: 'skill.kenkod.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'Creates thick smoke that blinds foes.',
    tokens: [
      w('Sűrű', 'sűrű', 'adj', 'thick'),
      w('füstöt', 'füst', 'noun', 'smoke (acc.)', { m: [['füst', 'stem', 'smoke'], ['-öt', 'case', 'accusative']] }),
      w('képez', 'képez', 'verb', 'forms'),
      p(','),
      w('és', 'és', 'conj', 'and'),
      w('elhomályosítja', 'elhomályosít', 'verb', 'blurs/blinds'),
      w('a', 'a', 'det', 'the'),
      w('látást', 'látás', 'noun', 'vision (acc.)', { m: [['látás', 'stem', 'vision'], ['-t', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  'skill.szonoklat_art.name': uiTerm('skill.szonoklat_art.name', 'Szónoklat', 'szónoklat', 'noun', 'Rousing Oration', 'B2', [['szónok', 'stem', 'orator'], ['-lat', 'derivational', 'oration']]),
  'skill.szonoklat_art.desc': buildSentence({
    id: 'skill.szonoklat_art.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'Lifts allies\' speed and resolve after preparation.',
    tokens: [
      w('Felkészülés', 'felkészülés', 'noun', 'preparation'),
      w('után', 'után', 'postp', 'after'),
      w('minden', 'minden', 'det', 'every'),
      w('társat', 'társ', 'noun', 'ally (acc.)'),
      w('felgyorsít', 'felgyorsít', 'verb', 'speeds up'),
      p('.'),
    ],
  }),

  'skill.elsosegely.name': uiTerm('skill.elsosegely.name', 'Elsősegély', 'elsősegély', 'noun', 'First Aid', 'A2', [['első', 'stem', 'first'], ['segély', 'stem', 'aid']]),
  'skill.elsosegely.desc': buildSentence({
    id: 'skill.elsosegely.desc', kind: 'skill-desc', cefr: 'A2', register: 'neutral',
    en: "Strongly heals one ally's wounds.",
    tokens: [
      w('Erősen', 'erősen', 'adv', 'strongly'),
      w('gyógyítja', 'gyógyít', 'verb', 'heals'),
      w('egy', 'egy', 'det', 'one'),
      w('társunk', 'társ', 'noun', 'our ally', { m: [['társ', 'stem', 'ally'], ['-unk', 'possessive', 'our']] }),
      w('sebeit', 'seb', 'noun', 'wounds (poss.+pl.+acc.)', { m: [['seb', 'stem', 'wound'], ['-ei', 'possessive', 'their (pl.)'], ['-t', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  'skill.roplap_zapor.name': uiTerm('skill.roplap_zapor.name', 'Röplapzápor', 'röplapzápor', 'noun', 'Leaflet Volley', 'B1', [['röplap', 'stem', 'flyer/leaflet'], ['zápor', 'stem', 'downpour']]),
  'skill.roplap_zapor.desc': buildSentence({
    id: 'skill.roplap_zapor.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'Deluge of uncensored leaflets shakes and delays foes.',
    tokens: [
      w('Friss', 'friss', 'adj', 'fresh'),
      w('röplapokkal', 'röplap', 'noun', 'with leaflets', { m: [['röplap', 'stem', 'leaflet'], ['-ok', 'plural', 'pl.'], ['-kal', 'case', 'with (assimilated -val)']] }),
      w('zavarja', 'zavar', 'verb', 'rattles'),
      w('meg', 'meg', 'coverb', 'perf.'),
      w('az', 'az', 'det', 'the'),
      w('őrséget', 'őrség', 'noun', 'guard (acc.)', { m: [['őrség', 'stem', 'guard'], ['-et', 'case', 'accusative']] }),
      p('.'),
    ],
  }),

  // === Laborfalvi Róza (Secret Bonus Hero) ===
  'skill.szinpad_hangja.name': uiTerm('skill.szinpad_hangja.name', 'Színpadi hang', 'színpadi hang', 'noun', 'Voice of the Stage', 'B1', [['színpad', 'stem', 'stage'], ['-i', 'derivational', 'adj.'], ['hang', 'stem', 'voice']]),
  'skill.szinpad_hangja.desc': buildSentence({
    id: 'skill.szinpad_hangja.desc', kind: 'skill-desc', cefr: 'B1', register: 'neutral',
    en: 'A commanding theatrical voice interrupts and delays foes in a cone.',
    tokens: [
      w('Erős', 'erős', 'adj', 'strong'),
      w('színpadi', 'színpadi', 'adj', 'theatrical'),
      w('hangja', 'hang', 'noun', 'her voice', { m: [['hang', 'stem', 'voice'], ['-ja', 'possessive', 'her']] }),
      w('megszakítja', 'megszakít', 'verb', 'interrupts (def.)', { m: [['meg-', 'coverb', 'perf.'], ['szakít', 'stem', 'break/cut'], ['-ja', 'person-agreement', '3sg def.']] }),
      w('és', 'és', 'conj', 'and'),
      w('hátráltatja', 'hátráltat', 'verb', 'delays (def.)'),
      w('az', 'az', 'det', 'the'),
      w('ellenfeleket', 'ellenfél', 'noun', 'enemies (acc.)', { m: [['ellenfel-', 'stem', 'enemy', undefined, 'ellenfél → ellenfel- (vowel shortening)'], ['-ek', 'plural', 'pl.'], ['-et', 'case', 'acc.']] }),
      p('.'),
    ],
    grammar: [
      gp('g1', 'plural-accusative', 'Stem Shortening + Stacking: ellenfeleket', 'B1', ['t8'], 'Before plural -ek, long é shortens: ellenfél → ellenfel- + -ek + -et = ellenfeleket.', { pattern: 'ellenfél → ellenfel- + -ek + -et' }),
    ],
  }),

  'skill.lederer_sortuz.name': uiTerm(
    'skill.lederer_sortuz.name',
    'Császári sortűz',
    'sortűz',
    'noun',
    'Imperial Volley',
    'B1',
    [['császár', 'stem', 'emperor'], ['-i', 'derivational', 'adj.'], ['sor', 'stem', 'line/rank'], ['tűz', 'stem', 'fire']]
  ),
  'skill.lederer_sortuz.desc': buildSentence({
    id: 'skill.lederer_sortuz.desc',
    kind: 'skill-desc',
    cefr: 'B1',
    register: 'neutral',
    en: 'General Lederer\'s order drives every patriot further back.',
    tokens: [
      w('Lederer', 'Lederer', 'noun', 'Lederer'),
      w('tábornok', 'tábornok', 'noun', 'general'),
      w('parancsa', 'parancs', 'noun', 'his order', { m: [['parancs', 'stem', 'order'], ['-a', 'possessive', 'his']] }),
      w('minden', 'minden', 'det', 'every'),
      w('hazafit', 'hazafi', 'noun', 'patriot (acc.)', { m: [['haza', 'stem', 'homeland'], ['fi', 'stem', 'son'], ['-t', 'case', 'acc.']] }),
      w('hátrébb', 'hátrébb', 'adv', 'further back'),
      w('szorít', 'szorít', 'verb', 'drives / pushes'),
      p('.'),
    ],
    grammar: [
      gp('g1', 'possessive', 'Title + Possessed Noun: Lederer tábornok parancsa', 'B1', ['t1', 't2', 't3'], 'Hungarian places titles after surnames (Lederer tábornok) and marks possession on the noun (parancs + -a).'),
    ],
  }),

  'skill.szalag_ajandek.name': uiTerm('skill.szalag_ajandek.name', 'Kokárda ajándék', 'kokárda ajándék', 'noun', 'Ribbon Gift (Heal+CP)', 'A2', [['kokárda', 'stem', 'cockade'], ['ajándék', 'stem', 'gift']]),
  'skill.szalag_ajandek.desc': buildSentence({
    id: 'skill.szalag_ajandek.desc', kind: 'skill-desc', cefr: 'A2', register: 'neutral',
    en: 'A tricolor ribbon restores resolve, grants CP, and raises attack.',
    tokens: [
      w('A', 'a', 'det', 'the'),
      w('kokárda', 'kokárda', 'noun', 'cockade'),
      w('új', 'új', 'adj', 'new'),
      w('erőt', 'erő', 'noun', 'strength (acc.)', { m: [['erő', 'stem', 'strength'], ['-t', 'case', 'accusative']] }),
      w('és', 'és', 'conj', 'and'),
      w('bátorságot', 'bátorság', 'noun', 'courage (acc.)', { m: [['bátor', 'stem', 'brave'], ['-ság', 'derivational', 'abstract noun'], ['-ot', 'case', 'accusative']] }),
      w('ad', 'ad', 'verb', 'gives'),
      w('a', 'a', 'det', 'the'),
      w('csapatnak', 'csapat', 'noun', 'to the party', { m: [['csapat', 'stem', 'team/party'], ['-nak', 'case', 'dative']] }),
      p('.'),
    ],
  }),

  'skill.bank_ban_monolog.name': uiTerm('skill.bank_ban_monolog.name', 'Bánk bán monológ', 'Bánk bán monológ', 'noun', 'Bánk bán Monologue (S-Craft)', 'B2', [['Bánk bán', 'stem', 'patriotic drama'], ['monológ', 'stem', 'monologue']]),
  'skill.bank_ban_monolog.desc': buildSentence({
    id: 'skill.bank_ban_monolog.desc', kind: 'skill-desc', cefr: 'B2', register: 'archaic-1848',
    en: 'Her iconic tragedy monologue shakes every foe across the field.',
    tokens: [
      w('A', 'a', 'det', 'the'),
      w('drámai', 'drámai', 'adj', 'dramatic'),
      w('monológ', 'monológ', 'noun', 'monologue'),
      w('minden', 'minden', 'det', 'every'),
      w('ellenfelet', 'ellenfél', 'noun', 'opponent (acc.)', { m: [['ellenfél', 'stem', 'opponent'], ['-et', 'case', 'accusative']] }),
      w('megrendít', 'megrendít', 'verb', 'shakes deeply', { m: [['meg-', 'coverb', 'perf.'], ['rendít', 'stem', 'shake']] }),
      p('!'),
    ],
  }),

  'item.kave.name': uiTerm('item.kave.name', 'Pilvax kávé', 'kávé', 'noun', 'Pilvax Coffee (+45% HP)', 'A1', [['kávé', 'stem', 'coffee']]),
  'item.kave.desc': buildSentence({
    id: 'item.kave.desc',
    kind: 'skill-desc',
    cefr: 'A2',
    register: 'neutral',
    en: 'Heals one ally\'s resolve and restores strength.',
    tokens: [
      w('Egy', 'egy', 'det', 'one'),
      w('társ', 'társ', 'noun', 'ally / companion'),
      w('eltökéltségét', 'eltökéltség', 'noun', 'resolve (poss.+acc.)', {
        m: [
          ['eltökéltség', 'stem', 'resolve'],
          ['-é', 'possessive', 'their'],
          ['-t', 'case', 'accusative'],
        ],
      }),
      w('gyógyítja', 'gyógyít', 'verb', 'heals (def.)', {
        m: [
          ['gyógyít', 'stem', 'heal'],
          ['-ja', 'person-agreement', '3sg def.'],
        ],
      }),
      w('és', 'és', 'conj', 'and'),
      w('erőt', 'erő', 'noun', 'strength (acc.)', {
        m: [
          ['erő', 'stem', 'strength'],
          ['-t', 'case', 'accusative'],
        ],
      }),
      w('ad', 'ad', 'verb', 'gives'),
      p('.'),
    ],
  }),
  'item.kotszer.name': uiTerm('item.kotszer.name', 'Gyógyszer', 'gyógyszer', 'noun', 'Field Remedy (Heal+Cleanse)', 'A2', [['gyógy', 'stem', 'healing'], ['szer', 'stem', 'substance']]),
  'item.kotszer.desc': buildSentence({
    id: 'item.kotszer.desc',
    kind: 'skill-desc',
    cefr: 'A2',
    register: 'neutral',
    en: 'Heals a teammate and clears negative effects.',
    tokens: [
      w('Gyógyít', 'gyógyít', 'verb', 'heals'),
      w('egy', 'egy', 'det', 'a / one'),
      w('társat', 'társ', 'noun', 'teammate (acc.)', {
        m: [
          ['társ', 'stem', 'companion'],
          ['-at', 'case', 'accusative'],
        ],
      }),
      p(','),
      w('és', 'és', 'conj', 'and'),
      w('megszünteti', 'megszüntet', 'verb', 'clears / removes (def.)', {
        m: [
          ['meg-', 'coverb', 'perf.'],
          ['szüntet', 'stem', 'end / remove'],
          ['-i', 'person-agreement', '3sg def.'],
        ],
      }),
      w('a', 'a', 'det', 'the'),
      w('negatív', 'negatív', 'adj', 'negative'),
      w('hatásokat', 'hatás', 'noun', 'effects (pl.+acc.)', {
        m: [
          ['hatás', 'stem', 'effect'],
          ['-ok', 'plural', 'pl.'],
          ['-at', 'case', 'accusative'],
        ],
      }),
      p('.'),
    ],
  }),
  'item.gyufa.name': uiTerm('item.gyufa.name', 'Irinyi-gyufa', 'gyufa', 'noun', 'Irinyi Match (+35 EP/+25 CP)', 'A2', [['Irinyi', 'stem', 'János Irinyi'], ['gyufa', 'stem', 'match']]),
  'item.gyufa.desc': buildSentence({
    id: 'item.gyufa.desc',
    kind: 'skill-desc',
    cefr: 'A2',
    register: 'neutral',
    en: 'Restores EP and CP for a teammate.',
    tokens: [
      w('Egy', 'egy', 'det', 'a / one'),
      w('társ', 'társ', 'noun', 'teammate'),
      w('EP', 'EP', 'noun', 'EP (energy points)'),
      w('és', 'és', 'conj', 'and'),
      w('CP', 'CP', 'noun', 'CP (craft points)'),
      w('értékét', 'érték', 'noun', 'value (poss.+acc.)', {
        m: [
          ['érték', 'stem', 'value'],
          ['-é', 'possessive', 'their'],
          ['-t', 'case', 'accusative'],
        ],
      }),
      w('tölti', 'tölt', 'verb', 'restores / fills (def.)', {
        m: [
          ['tölt', 'stem', 'fill / charge'],
          ['-i', 'person-agreement', '3sg def.'],
        ],
        linked: [7],
      }),
      w('vissza', 'vissza', 'coverb', 'back', {
        linked: [6],
        linkNote: 'Coverb vissza- separates after the verb tölti because the object is focused!',
      }),
      p('.'),
    ],
    grammar: [
      gp(
        'g1',
        'coverb',
        'Split Coverb: tölti ... vissza',
        'A2',
        ['t7', 't8'],
        'When the object ("EP és CP értékét") sits right before the verb in focus position, the coverb vissza- hops right after the verb.',
        { huTerm: 'Elváló igekötő', pattern: 'visszatölti → [értékét] tölti vissza' }
      ),
    ],
  }),

  // === Enemy Skills ===
  'skill.enemy_parancs.name': uiTerm(
    'skill.enemy_parancs.name',
    'Császári parancs',
    'parancs',
    'noun',
    'Imperial Order',
    'B1',
    [
      ['császár', 'stem', 'emperor'],
      ['-i', 'derivational', 'adj.'],
      ['parancs', 'stem', 'order / command'],
    ]
  ),
  'skill.enemy_sorkordon.name': uiTerm(
    'skill.enemy_sorkordon.name',
    'Sorkordon',
    'sorkordon',
    'noun',
    'Rank Cordon',
    'B1',
    [
      ['sor', 'stem', 'rank / row'],
      ['kordon', 'stem', 'cordon / line'],
    ]
  ),

  // === Generic Battle Log Terms ===
  'log.battle_start': buildSentence({
    id: 'log.battle_start', kind: 'battle-log', cefr: 'A2', register: 'neutral',
    en: 'The standoff begins! Break their resolve!',
    tokens: [
      w('Kezdődik', 'kezdődik', 'verb', 'begins'),
      w('a', 'a', 'det', 'the'),
      w('szembenállás', 'szembenállás', 'noun', 'standoff'),
      p('!'),
      w('Törjétek', 'tör', 'verb', 'break (2pl imp.)', { m: [['tör', 'stem', 'break'], ['-jétek', 'person-agreement', '2pl def. imp.']], linked: [4] }),
      w('meg', 'meg', 'coverb', 'perf.', { linked: [3], linkNote: 'Coverb meg- moves after the imperative verb!' }),
      w('az', 'az', 'det', 'their'),
      w('eltökéltségüket', 'eltökéltség', 'noun', 'resolve (3pl poss.+acc.)'),
      p('!'),
    ],
  }),

  'log.impede': buildSentence({
    id: 'log.impede', kind: 'battle-log', cefr: 'B1', register: 'neutral',
    en: 'Interrupted! Their prepared plan fell apart!',
    tokens: [
      w('Megszakítás', 'megszakítás', 'noun', 'interruption'),
      p('!'),
      w('A', 'a', 'det', 'the'),
      w('készülő', 'készülő', 'adj', 'preparing'),
      w('terv', 'terv', 'noun', 'plan'),
      w('meghiúsult', 'meghiúsul', 'verb', 'failed/fell apart', { m: [['meg-', 'coverb', 'perf.'], ['hiúsul', 'stem', 'be thwarted'], ['-t', 'tense-mood', 'past']] }),
      p('!'),
    ],
  }),

  'log.delay': buildSentence({
    id: 'log.delay', kind: 'battle-log', cefr: 'B1', register: 'neutral',
    en: 'Delayed! The opponent slipped down the turn order.',
    tokens: [
      w('Késleltetés', 'késleltetés', 'noun', 'delay'),
      p('!'),
      w('Az', 'az', 'det', 'the'),
      w('ellenfél', 'ellenfél', 'noun', 'opponent'),
      w('hátrébb', 'hátrébb', 'adv', 'further back'),
      w('került', 'kerül', 'verb', 'ended up', { m: [['kerül', 'stem', 'get/end up'], ['-t', 'tense-mood', 'past']] }),
      p('.'),
    ],
  }),
};
