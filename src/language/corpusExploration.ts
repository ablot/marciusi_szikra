import { gp, hu } from './builder';
import type { HuSentence } from './types';

/**
 * Open-world Pest-Buda NPCs, multi-step Side Quests (Mellékküldetések),
 * Hidden Treasures & Secrets (Rejtett kincsek), Bulletin Boards & Signs.
 * Curve: easy warm-up A1–A2 in Pilvax & Belváros -> B1–B2 in Egyetem/Nyomda/Hajóhíd -> B2+ in Buda & Színház.
 */
export const CORPUS_EXPLORATION: Record<string, HuSentence> = {
  // === PILVAX (A1 — easy warm-up + side quest 3 start + 2 secrets) ===
  'exp.pilvax.menu_sign': hu(
    'exp.pilvax.menu_sign',
    'A1',
    'Pilvax étlap: kávé, kifli, víz. Ma forró kávé van, tea nincs.',
    'Pilvax menu: coffee, crescent roll, water. Today there is hot coffee, no tea.',
    {
      étlap: { lemma: 'étlap', pos: 'noun', gloss: 'menu', m: [['ét-', 'stem', 'food'], ['lap', 'stem', 'sheet']] },
      tea: { lemma: 'tea', pos: 'noun', gloss: 'tea' },
    },
    {
      kind: 'sign',
      register: 'neutral',
      grammar: [gp('g1', 'zero-copula', 'van vs. nincs', 'A1', ['t13', 't16'], 'Positive existence uses van; negative always uses nincs (never *nem van).')],
    }
  ),

  'exp.pilvax.reader': hu(
    'exp.pilvax.reader',
    'A1',
    'Szervusz! A tegnapi bécsi újságot olvasom. Bécsben nagy hírek vannak!',
    "Hello! I am reading yesterday's Viennese newspaper. There is big news in Vienna!",
    {
      Szervusz: { lemma: 'szervusz', pos: 'interj', gloss: 'hello (warm/period)' },
      tegnapi: { lemma: 'tegnapi', pos: 'adj', gloss: "yesterday's", m: [['tegnap', 'stem', 'yesterday'], ['-i', 'derivational', 'adj.']] },
      bécsi: { lemma: 'bécsi', pos: 'adj', gloss: 'Viennese', m: [['Bécs', 'stem', 'Vienna'], ['-i', 'derivational', 'adj.']] },
      újságot: { lemma: 'újság', pos: 'noun', gloss: 'newspaper (acc.)', m: [['újság', 'stem', 'newspaper'], ['-ot', 'case', 'acc.']] },
      olvasom: { lemma: 'olvas', pos: 'verb', gloss: 'I read (def.)', m: [['olvas', 'stem', 'read'], ['-om', 'person-agreement', '1sg def.']], conj: { type: 'definite', person: '1sg', tenseMood: 'present', triggerNote: 'Definite -om matches "a tegnapi bécsi újságot".' } },
      Bécsben: { lemma: 'Bécs', pos: 'noun', gloss: 'in Vienna', m: [['Bécs', 'stem', 'Vienna'], ['-ben', 'case', 'in']], harmony: ['front-unrounded', 'Front vowel é → -ben.'] },
    },
    {
      historicalNote: 'News of the March 13 revolution in Vienna reached Pest late on March 14, sparking the Pilvax meeting the next morning.',
      grammar: [gp('g1', 'definite-conjugation', 'Definite -om with "a tegnapi bécsi újságot"', 'A1', ['t3', 't6', 't7'], 'Because the newspaper is specific (a tegnapi bécsi), olvas takes -om.')],
    }
  ),

  'exp.pilvax.spy_quest_start': hu(
    'exp.pilvax.spy_quest_start',
    'A2',
    'Vigyázz, barátom! A városban három titkos tábla van. Olvasd el őket, és megtaláljuk a spiclit!',
    'Watch out, my friend! There are three secret notice boards in the city. Read them, and we will find the spy!',
    {
      barátom: { lemma: 'barát', pos: 'noun', gloss: 'my friend', m: [['barát', 'stem', 'friend'], ['-om', 'possessive', 'my']] },
      városban: { lemma: 'város', pos: 'noun', gloss: 'in the city', m: [['város', 'stem', 'city'], ['-ban', 'case', 'in']] },
      Olvasd: { lemma: 'elolvas', pos: 'verb', gloss: 'read! (def. imp.)', m: [['olvas', 'stem', 'read'], ['-d', 'person-agreement', '2sg def. imp.']], linkedIds: ['t13'], linkNote: 'Pairs with detached coverb "el" → elolvas.' },
      el: { lemma: 'elolvas', pos: 'coverb', gloss: 'through / completely', linkedIds: ['t12'] },
      őket: { lemma: 'ők', pos: 'pron', gloss: 'them (acc.)', m: [['ők', 'stem', 'they'], ['-et', 'case', 'acc.']] },
      megtaláljuk: { lemma: 'megtalál', pos: 'verb', gloss: 'we will find (def.)', m: [['meg-', 'coverb', 'perf.'], ['talál', 'stem', 'find'], ['-juk', 'person-agreement', '1pl def.']] },
      spiclit: { lemma: 'spicli', pos: 'noun', gloss: 'spy (acc.)', m: [['spicli', 'stem', 'spy'], ['-t', 'case', 'acc.']] },
    },
    {
      grammar: [gp('g1', 'coverb', 'Split Coverb in Command: Olvasd el!', 'A2', ['t12', 't13'], 'Imperatives kick the coverb el- behind the verb: elolvas → Olvasd el!')],
    }
  ),

  'exp.pilvax.secret_manifesto': hu(
    'exp.pilvax.secret_manifesto',
    'A2',
    'Találtam egy titkos lapot az asztal alatt! Az egyik régi versem!',
    "I found a secret sheet under the table! One of my old poems!",
    {
      lapot: { lemma: 'lap', pos: 'noun', gloss: 'sheet / page (acc.)', m: [['lap', 'stem', 'sheet'], ['-ot', 'case', 'acc.']] },
      asztal: { lemma: 'asztal', pos: 'noun', gloss: 'table' },
      versem: { lemma: 'vers', pos: 'noun', gloss: 'my poem', m: [['vers', 'stem', 'poem'], ['-em', 'possessive', 'my']] },
    },
    {
      kind: 'sign',
      grammar: [gp('g1', 'possessive', 'Possession: versem (my poem)', 'A2', ['t12'], 'Attach -em to front-vowel nouns for "my": vers → versem ("my poem").')],
    }
  ),

  'exp.pilvax.secret_tin': hu(
    'exp.pilvax.secret_tin',
    'A1',
    'Egy régi kávésdoboz van itt! Két forró kávé volt bent.',
    'There is an old coffee tin here! Two hot coffees were inside.',
    {
      kávésdoboz: { lemma: 'kávésdoboz', pos: 'noun', gloss: 'coffee tin', m: [['kávés', 'stem', 'coffee-'], ['doboz', 'stem', 'box/tin']] },
      volt: { lemma: 'van', pos: 'verb', gloss: 'was' },
    },
    { kind: 'sign' }
  ),

  // === PEST BELVÁROSA HUB (A1–A2 — lively open town, market, shops, Irinyi János, Secret Battle) ===
  'exp.belvaros.kofa': hu(
    'exp.belvaros.kofa',
    'A1',
    'Szervusz! Friss kenyér és piros szalag van a piacon. Kérsz egy szalagot?',
    'Hello! There is fresh bread and red ribbon at the market. Would you like a ribbon?',
    {
      piros: { lemma: 'piros', pos: 'adj', gloss: 'red' },
      szalag: { lemma: 'szalag', pos: 'noun', gloss: 'ribbon' },
      piacon: { lemma: 'piac', pos: 'noun', gloss: 'at the market', m: [['piac', 'stem', 'market'], ['-on', 'case', 'on/at']] },
      Kérsz: { lemma: 'kér', pos: 'verb', gloss: 'do you want? (inf.)', m: [['kér', 'stem', 'ask'], ['-sz', 'person-agreement', '2sg indef.']] },
      szalagot: { lemma: 'szalag', pos: 'noun', gloss: 'ribbon (acc.)', m: [['szalag', 'stem', 'ribbon'], ['-ot', 'case', 'acc.']] },
    },
    {
      grammar: [gp('g1', 'case-ending', 'At the Market = piacon (-on)', 'A1', ['t10'], 'Markets and squares use -on/-en/-ön ("on") rather than -ban/-ben ("in").')],
    }
  ),

  'exp.belvaros.konyvarus': hu(
    'exp.belvaros.konyvarus',
    'A2',
    'Sok szép könyv van a boltban. A cenzor sokszor kérdezi, mit árulok.',
    'There are many nice books in the shop. The censor often asks what I sell.',
    {
      Sok: { lemma: 'sok', pos: 'det', gloss: 'many / much' },
      boltban: { lemma: 'bolt', pos: 'noun', gloss: 'in the shop', m: [['bolt', 'stem', 'shop'], ['-ban', 'case', 'in']] },
      sokszor: { lemma: 'sokszor', pos: 'adv', gloss: 'often', m: [['sok', 'stem', 'many'], ['-szor', 'derivational', 'times']] },
      kérdezi: { lemma: 'kérdez', pos: 'verb', gloss: 'asks (def.)', m: [['kérdez', 'stem', 'ask'], ['-i', 'person-agreement', '3sg def.']] },
      mit: { lemma: 'mi', pos: 'pron', gloss: 'what (acc.)', m: [['mi', 'stem', 'what'], ['-t', 'case', 'acc.']] },
      árulok: { lemma: 'árul', pos: 'verb', gloss: 'I sell (indef.)', m: [['árul', 'stem', 'sell'], ['-ok', 'person-agreement', '1sg indef.']] },
    }
  ),

  'exp.belvaros.pek': hu(
    'exp.belvaros.pek',
    'A1',
    'Jó reggelt! A kifli még meleg. Mindig jó kenyér kell egy forradalomhoz!',
    'Good morning! The crescent roll is still warm. You always need good bread for a revolution!',
    {
      reggelt: { lemma: 'reggel', pos: 'noun', gloss: 'morning (acc.)', m: [['reggel', 'stem', 'morning'], ['-t', 'case', 'acc.']] },
      forradalomhoz: { lemma: 'forradalom', pos: 'noun', gloss: 'for/to a revolution', m: [['forradalom', 'stem', 'revolution'], ['-hoz', 'case', 'to (allative)']] },
    }
  ),

  'exp.belvaros.polgarasszony': hu(
    'exp.belvaros.polgarasszony',
    'A1',
    'Esik az eső, de sok ember van az utcán! Hallottam, hogy a Pilvaxnál nagy gyűlés lesz.',
    'It is raining, yet many people are on the street! I heard there will be a big gathering at Pilvax.',
    {
      sok: { lemma: 'sok', pos: 'det', gloss: 'many' },
      utcán: { lemma: 'utca', pos: 'noun', gloss: 'on the street', m: [['utcá', 'stem', 'street', undefined, 'a → á'], ['-n', 'case', 'on']] },
      Pilvaxnál: { lemma: 'Pilvax', pos: 'noun', gloss: 'at Pilvax', m: [['Pilvax', 'stem', 'Pilvax'], ['-nál', 'case', 'at/near (adessive)']] },
      gyűlés: { lemma: 'gyűlés', pos: 'noun', gloss: 'gathering / assembly', m: [['gyűl', 'stem', 'gather'], ['-és', 'derivational', 'action noun']] },
    }
  ),

  'exp.belvaros.irinyi_janos_start': hu(
    'exp.belvaros.irinyi_janos_start',
    'B1',
    'Én vagyok Irinyi János, a vegyész. Hozz nekem egy üvegcsövet az egyetemről és kénport a Duna-partról!',
    'I am János Irinyi, the chemist. Bring me a glass tube from the university and sulfur powder from the Danube bank!',
    {
      János: { lemma: 'János', pos: 'noun', gloss: 'János (John)' },
      vegyész: { lemma: 'vegyész', pos: 'noun', gloss: 'chemist' },
      Hozz: { lemma: 'hoz', pos: 'verb', gloss: 'bring! (imp.)' },
      nekem: { lemma: 'én', pos: 'pron', gloss: 'for me (dative)' },
      üvegcsövet: { lemma: 'üvegcső', pos: 'noun', gloss: 'glass tube (acc.)', m: [['üvegcsöv-', 'stem', 'glass tube', undefined, 'ő → öv'], ['-et', 'case', 'acc.']] },
      egyetemről: { lemma: 'egyetem', pos: 'noun', gloss: 'from the university', m: [['egyetem', 'stem', 'university'], ['-ről', 'case', 'from (delative)']] },
      kénport: { lemma: 'kénpor', pos: 'noun', gloss: 'sulfur powder (acc.)', m: [['kénpor', 'stem', 'sulfur powder'], ['-t', 'case', 'acc.']] },
      'Duna-partról': { lemma: 'Duna-part', pos: 'noun', gloss: 'from the Danube bank', m: [['Duna-part', 'stem', 'Danube bank'], ['-ról', 'case', 'from']] },
    },
    {
      historicalNote: 'Irinyi János (brother of 12 Points author József) really invented the noiseless phosphorus safety match in 1836 and later ran Hungary\'s gunpowder works in 1848!',
      grammar: [gp('g1', 'case-ending', 'Matching -ról/-ről ("from")', 'B1', ['t14', 't18'], 'Back-vowel Duna-part takes -ról; front-vowel egyetem takes -ről.')],
    }
  ),

  'exp.belvaros.irinyi_janos_done': hu(
    'exp.belvaros.irinyi_janos_done',
    'B1',
    'Nagyszerű! Ezzel a keverékkel erősebb és tisztább füstgyufát készítek nektek. Vigyázzatok magatokra!',
    'Splendid! With this mixture I can make stronger, cleaner smoke-matches for you. Take care of yourselves!',
    {
      Nagyszerű: { lemma: 'nagyszerű', pos: 'adj', gloss: 'splendid / great' },
      Ezzel: { lemma: 'ez', pos: 'pron', gloss: 'with this', m: [['ez', 'stem', 'this'], ['-zel', 'case', 'with (assimilated -vel)', undefined, 'v → z assimilation']] },
      keverékkel: { lemma: 'keverék', pos: 'noun', gloss: 'with mixture', m: [['keverék', 'stem', 'mixture'], ['-kel', 'case', 'with']] },
      erősebb: { lemma: 'erős', pos: 'adj', gloss: 'stronger', m: [['erős', 'stem', 'strong'], ['-ebb', 'derivational', 'comp.']] },
      tisztább: { lemma: 'tiszta', pos: 'adj', gloss: 'cleaner', m: [['tisztá', 'stem', 'clean'], ['-bb', 'derivational', 'comp.']] },
      füstgyufát: { lemma: 'füstgyufa', pos: 'noun', gloss: 'smoke-match (acc.)', m: [['füst', 'stem', 'smoke'], ['gyufá', 'stem', 'match'], ['-t', 'case', 'acc.']] },
      készítek: { lemma: 'készít', pos: 'verb', gloss: 'I make' },
      nektek: { lemma: 'ti', pos: 'pron', gloss: 'for you (pl.)' },
      Vigyázzatok: { lemma: 'vigyáz', pos: 'verb', gloss: 'watch out! (2pl imp.)' },
      magatokra: { lemma: 'maga', pos: 'pron', gloss: 'yourselves (sublative)' },
    }
  ),

  'exp.belvaros.student1_kokarda': hu(
    'exp.belvaros.student1_kokarda',
    'A1',
    'Köszönöm a kokárdát! Most már én is bátor vagyok!',
    'Thank you for the cockade! Now I am brave too!',
    {
      kokárdát: { lemma: 'kokárda', pos: 'noun', gloss: 'cockade (acc.)', m: [['kokárdá', 'stem', 'cockade'], ['-t', 'case', 'acc.']] },
    }
  ),

  'exp.belvaros.board1': hu(
    'exp.belvaros.board1',
    'A2',
    'Titkos üzenet az első táblán: „Találkozó a sikátorban, a piac mögött.”',
    'Secret message on the first board: "Meeting in the alley behind the market."',
    {
      első: { lemma: 'első', pos: 'num', gloss: 'first' },
      táblán: { lemma: 'tábla', pos: 'noun', gloss: 'on the board', m: [['táblá', 'stem', 'board'], ['-n', 'case', 'on']] },
      Találkozó: { lemma: 'találkozó', pos: 'noun', gloss: 'meeting / rendezvous' },
      sikátorban: { lemma: 'sikátor', pos: 'noun', gloss: 'in the alley', m: [['sikátor', 'stem', 'alley'], ['-ban', 'case', 'in']] },
    },
    { kind: 'sign' }
  ),

  'exp.belvaros.alley_spy_locked': hu(
    'exp.belvaros.alley_spy_locked',
    'A2',
    'Egy gyanús ember áll a sikátorban. Még nem tudod, mit keres itt. Nézd meg a táblákat!',
    'A suspicious man stands in the alley. You do not yet know what he seeks here. Check the boards!',
    {
      gyanús: { lemma: 'gyanús', pos: 'adj', gloss: 'suspicious' },
      áll: { lemma: 'áll', pos: 'verb', gloss: 'stands' },
      sikátorban: { lemma: 'sikátor', pos: 'noun', gloss: 'in the alley' },
      tudod: { lemma: 'tud', pos: 'verb', gloss: 'you know (def.)' },
      keres: { lemma: 'keres', pos: 'verb', gloss: 'looks for' },
      táblákat: { lemma: 'tábla', pos: 'noun', gloss: 'boards (pl. acc.)', m: [['táblá', 'stem', 'board'], ['-k', 'plural', 'pl.'], ['-at', 'case', 'acc.']] },
    }
  ),

  'exp.belvaros.alley_spy_ready': hu(
    'exp.belvaros.alley_spy_ready',
    'B1',
    'Tehát megtalálták mindhárom üzenetet! Nem engedem, hogy továbbvigyék a listát!',
    'So you found all three messages! I will not let you carry the list further!',
    {
      Tehát: { lemma: 'tehát', pos: 'conj', gloss: 'so / therefore' },
      megtalálták: { lemma: 'megtalál', pos: 'verb', gloss: 'you (formal) found (def.)', m: [['meg-', 'coverb', 'perf.'], ['talál', 'stem', 'find'], ['-t', 'tense-mood', 'past'], ['-ák', 'person-agreement', '3pl def.']] },
      mindhárom: { lemma: 'mindhárom', pos: 'num', gloss: 'all three' },
      üzenetet: { lemma: 'üzenet', pos: 'noun', gloss: 'message (acc.)' },
      engedem: { lemma: 'enged', pos: 'verb', gloss: 'I allow (def.)' },
      továbbvigyék: { lemma: 'továbbvisz', pos: 'verb', gloss: 'carry onward (subj. def.)', m: [['tovább', 'coverb', 'onward'], ['vigy-', 'stem', 'carry (subj.)'], ['-ék', 'person-agreement', '3pl def.']] },
      listát: { lemma: 'lista', pos: 'noun', gloss: 'list (acc.)' },
    },
    { register: 'magazas' }
  ),

  'exp.belvaros.secret_alley_chest': hu(
    'exp.belvaros.secret_alley_chest',
    'A2',
    'Egy rejtett láda van a piac mögött! Erősebb fegyver és meleg kávé van benne!',
    'A hidden chest sits behind the market! Stronger gear and warm coffee are inside!',
    {
      rejtett: { lemma: 'rejtett', pos: 'adj', gloss: 'hidden' },
      fegyver: { lemma: 'fegyver', pos: 'noun', gloss: 'weapon / cane' },
      benne: { lemma: 'benne', pos: 'adv', gloss: 'inside it' },
    },
    { kind: 'sign' }
  ),

  // === EGYETEM TÉR (A2–B1) ===
  'exp.egyetem.prof': hu(
    'exp.egyetem.prof',
    'B1',
    'A jogászok ma nem vitatkoznak a könyvtárban: ma a téren írják a történelmet!',
    'Today the lawyers are not debating in the library: today they write history in the square!',
    {
      jogászok: { lemma: 'jogász', pos: 'noun', gloss: 'lawyers', m: [['jogász', 'stem', 'lawyer'], ['-ok', 'plural', 'pl.']] },
      vitatkoznak: { lemma: 'vitatkozik', pos: 'verb', gloss: 'debate / argue' },
      könyvtárban: { lemma: 'könyvtár', pos: 'noun', gloss: 'in the library', m: [['könyvtár', 'stem', 'library'], ['-ban', 'case', 'in']] },
      téren: { lemma: 'tér', pos: 'noun', gloss: 'in/on the square', m: [['tér', 'stem', 'square'], ['-en', 'case', 'on']] },
      írják: { lemma: 'ír', pos: 'verb', gloss: 'they write (def.)' },
      történelmet: { lemma: 'történelem', pos: 'noun', gloss: 'history (acc.)', m: [['történelm-', 'stem', 'history', undefined, 'vowel drop'], ['-et', 'case', 'acc.']] },
    }
  ),

  'exp.egyetem.med_student': hu(
    'exp.egyetem.med_student',
    'A2',
    'Irinyi János küldött? Itt van egy tiszta üvegcső a laborból!',
    'Did János Irinyi send you? Here is a clean glass tube from the laboratory!',
    {
      János: { lemma: 'János', pos: 'noun', gloss: 'János' },
      küldött: { lemma: 'küld', pos: 'verb', gloss: 'sent' },
      tiszta: { lemma: 'tiszta', pos: 'adj', gloss: 'clean' },
      laborból: { lemma: 'labor', pos: 'noun', gloss: 'from the lab', m: [['labor', 'stem', 'lab'], ['-ból', 'case', 'out of']] },
    }
  ),

  'exp.egyetem.student_law_kokarda': hu(
    'exp.egyetem.student_law_kokarda',
    'A1',
    'Ez a kokárda gyönyörű! A joghallgatók is veletek tartanak!',
    'This cockade is beautiful! The law students are standing with you too!',
    {
      gyönyörű: { lemma: 'gyönyörű', pos: 'adj', gloss: 'beautiful' },
      joghallgatók: { lemma: 'joghallgató', pos: 'noun', gloss: 'law students', m: [['jog', 'stem', 'law'], ['hallgató', 'stem', 'student'], ['-k', 'plural', 'pl.']] },
      veletek: { lemma: 'ti', pos: 'pron', gloss: 'with you (pl.)', m: [['vel-', 'stem', 'with'], ['-etek', 'person-agreement', '2pl']] },
      tartanak: { lemma: 'tart', pos: 'verb', gloss: 'stand / go (with)', m: [['tart', 'stem', 'hold/go'], ['-anak', 'person-agreement', '3pl']] },
    }
  ),

  'exp.egyetem.student3_kokarda': hu(
    'exp.egyetem.student3_kokarda',
    'A2',
    'Mindhárom diák kapott kokárdát! Köszönjük, ez a nap felejthetetlen lesz!',
    'All three students received a cockade! Thank you, this day will be unforgettable!',
    {
      Mindhárom: { lemma: 'mindhárom', pos: 'num', gloss: 'all three' },
      kapott: { lemma: 'kap', pos: 'verb', gloss: 'received (past)' },
      kokárdát: { lemma: 'kokárda', pos: 'noun', gloss: 'cockade (acc.)' },
      Köszönjük: { lemma: 'köszön', pos: 'verb', gloss: 'we thank you' },
      felejthetetlen: { lemma: 'felejthetetlen', pos: 'adj', gloss: 'unforgettable', m: [['felejt', 'stem', 'forget'], ['-hetetlen', 'derivational', 'impossible to']] },
    }
  ),

  'exp.egyetem.board2': hu(
    'exp.egyetem.board2',
    'A2',
    'Második nyom a táblán: „A spicli figyeli a kávéházat és a nyomdát.”',
    'Second clue on the board: "The spy is watching the coffeehouse and the printing press."',
    {
      Második: { lemma: 'második', pos: 'num', gloss: 'second' },
      nyom: { lemma: 'nyom', pos: 'noun', gloss: 'clue / trace' },
      táblán: { lemma: 'tábla', pos: 'noun', gloss: 'on the board' },
      figyeli: { lemma: 'figyel', pos: 'verb', gloss: 'watches (def.)' },
      kávéházat: { lemma: 'kávéház', pos: 'noun', gloss: 'coffeehouse (acc.)' },
      nyomdát: { lemma: 'nyomda', pos: 'noun', gloss: 'press (acc.)' },
    },
    { kind: 'sign' }
  ),

  'exp.egyetem.secret_bench': hu(
    'exp.egyetem.secret_bench',
    'B1',
    'A pad alatt egy kézzel írott kiáltványt találtál! A lelkesedés nő (+15 EP)!',
    'You found a hand-written manifesto under the bench! Enthusiasm grows (+15 EP)!',
    {
      pad: { lemma: 'pad', pos: 'noun', gloss: 'bench' },
      kézzel: { lemma: 'kéz', pos: 'noun', gloss: 'by hand', m: [['kéz', 'stem', 'hand'], ['-zel', 'case', 'with']] },
      írott: { lemma: 'írott', pos: 'adj', gloss: 'written (part.)' },
      kiáltványt: { lemma: 'kiáltvány', pos: 'noun', gloss: 'manifesto (acc.)' },
      találtál: { lemma: 'talál', pos: 'verb', gloss: 'you found' },
      lelkesedés: { lemma: 'lelkesedés', pos: 'noun', gloss: 'enthusiasm' },
      nő: { lemma: 'nő', pos: 'verb', gloss: 'grows' },
    },
    { kind: 'sign' }
  ),

  // === LANDERER-NYOMDA (A2–B1) ===
  'exp.nyomda.enter_press': hu(
    'exp.nyomda.enter_press',
    'B1',
    'Landerer úr, a nép nevében kinyomtatjuk a tizenkét pontot és a Nemzeti dalt!',
    'Mr. Landerer, in the name of the people we will print the Twelve Points and the National Song!',
    {
      Landerer: { lemma: 'Landerer', pos: 'noun', gloss: 'Landerer (printer)' },
      úr: { lemma: 'úr', pos: 'noun', gloss: 'Mr. / sir' },
      nép: { lemma: 'nép', pos: 'noun', gloss: 'people / nation' },
      nevében: { lemma: 'név', pos: 'noun', gloss: 'in the name of', m: [['nev-', 'stem', 'name', undefined, 'név → nev-'], ['-é', 'possessive', 'its'], ['-ben', 'case', 'in']], harmony: ['front-unrounded', 'Front vowels e/é → -ben.'] },
      kinyomtatjuk: { lemma: 'kinyomtat', pos: 'verb', gloss: 'we print (def.)', m: [['ki-', 'coverb', 'out / perf.'], ['nyomtat', 'stem', 'print'], ['-juk', 'person-agreement', '1pl def.']], conj: { type: 'definite', person: '1pl', tenseMood: 'present', triggerNote: 'Definite -juk matches "a tizenkét pontot és a Nemzeti dalt".' } },
      tizenkét: { lemma: 'tizenkettő', pos: 'num', gloss: 'twelve' },
      pontot: { lemma: 'pont', pos: 'noun', gloss: 'point (acc.)', m: [['pont', 'stem', 'point'], ['-ot', 'case', 'acc.']] },
      Nemzeti: { lemma: 'nemzeti', pos: 'adj', gloss: 'National', m: [['nemzet', 'stem', 'nation'], ['-i', 'derivational', 'adj.']] },
      dalt: { lemma: 'dal', pos: 'noun', gloss: 'song (acc.)', m: [['dal', 'stem', 'song'], ['-t', 'case', 'acc.']] },
    },
    {
      register: 'magazas',
      historicalNote: 'Inside Landerer & Heckenast\'s printing shop on Hatvani Street, the revolutionaries famously invoked the name of the people before seizing the press to print the uncensored Twelve Points and National Song.',
      grammar: [
        gp('g1', 'possessive', 'Possessive + Case: a nép nevében', 'B1', ['t4', 't5', 't6'], 'Hungarian stacks -é (its) + -ben (in) on the shortened stem nev-: "in the name of the people."'),
        gp('g2', 'definite-conjugation', 'Definite 1pl: kinyomtatjuk', 'B1', ['t7', 't8', 't10'], 'Because the objects are specific ("a tizenkét pontot és a Nemzeti dalt"), kinyomtat takes definite -juk.'),
      ],
    }
  ),

  'exp.nyomda.landerer_wait': hu(
    'exp.nyomda.landerer_wait',
    'A2',
    'Még korán van! Előbb gyűjtsétek össze a diákokat az Egyetem téren!',
    'It is still early! First gather the students at University Square!',
    {
      korán: { lemma: 'korán', pos: 'adv', gloss: 'early' },
      Előbb: { lemma: 'előbb', pos: 'adv', gloss: 'first / earlier' },
      gyűjtsétek: { lemma: 'összegyűjt', pos: 'verb', gloss: 'gather! (2pl def. imp.)', m: [['gyűjt', 'stem', 'collect'], ['-s', 'tense-mood', 'imp.'], ['-étek', 'person-agreement', '2pl def.']], linkedIds: ['t7'] },
      össze: { lemma: 'összegyűjt', pos: 'coverb', gloss: 'together', linkedIds: ['t6'] },
      diákokat: { lemma: 'diák', pos: 'noun', gloss: 'students (pl. acc.)', m: [['diák', 'stem', 'student'], ['-ok', 'plural', 'pl.'], ['-at', 'case', 'acc.']] },
      Egyetem: { lemma: 'egyetem', pos: 'noun', gloss: 'University' },
      téren: { lemma: 'tér', pos: 'noun', gloss: 'at the square', m: [['tér', 'stem', 'square'], ['-en', 'case', 'on/at']] },
    }
  ),

  'exp.nyomda.typesetter': hu(
    'exp.nyomda.typesetter',
    'B1',
    'Ötven éve szedem a betűket, de ilyen szabad napot még soha nem láttam!',
    'I have set type for fifty years, yet I have never seen a free day like this!',
    {
      Ötven: { lemma: 'ötven', pos: 'num', gloss: 'fifty' },
      éve: { lemma: 'év', pos: 'noun', gloss: 'years (for)', m: [['év', 'stem', 'year'], ['-e', 'possessive', 'for (duration)']] },
      szedem: { lemma: 'szed', pos: 'verb', gloss: 'I collect/set (def.)' },
      betűket: { lemma: 'betű', pos: 'noun', gloss: 'letters/type (pl. acc.)', m: [['betű', 'stem', 'letter'], ['-k', 'plural', 'pl.'], ['-et', 'case', 'acc.']] },
      ilyen: { lemma: 'ilyen', pos: 'pron', gloss: 'such / like this' },
      napot: { lemma: 'nap', pos: 'noun', gloss: 'day (acc.)' },
      láttam: { lemma: 'lát', pos: 'verb', gloss: 'I saw' },
    }
  ),

  'exp.nyomda.tray_found': hu(
    'exp.nyomda.tray_found',
    'A2',
    'Megtaláltad a nyomdászinas egyik elveszett betűládáját!',
    'You found one of the apprentice printer\'s lost type trays!',
    {
      Megtaláltad: { lemma: 'megtalál', pos: 'verb', gloss: 'you found (def.)', m: [['meg-', 'coverb', 'perf.'], ['talál', 'stem', 'find'], ['-t', 'tense-mood', 'past'], ['-ad', 'person-agreement', '2sg def.']] },
      nyomdászinas: { lemma: 'nyomdászinas', pos: 'noun', gloss: 'printer\'s apprentice' },
      elveszett: { lemma: 'elveszett', pos: 'adj', gloss: 'lost' },
      betűládáját: { lemma: 'betűláda', pos: 'noun', gloss: 'type tray (poss.+acc.)', m: [['betűládá', 'stem', 'type tray'], ['-já', 'possessive', 'his'], ['-t', 'case', 'acc.']] },
    },
    { kind: 'sign' }
  ),

  'exp.nyomda.apprentice_done': hu(
    'exp.nyomda.apprentice_done',
    'A2',
    'Mindhárom betűláda megvan! Nagyon köszönöm, már indulhat is a sajtó!',
    'All three type trays are here! Thank you so much, the press can start right away!',
    {
      Mindhárom: { lemma: 'mindhárom', pos: 'num', gloss: 'all three' },
      betűláda: { lemma: 'betűláda', pos: 'noun', gloss: 'type tray' },
      megvan: { lemma: 'megvan', pos: 'verb', gloss: 'is found / accounted for' },
      indulhat: { lemma: 'indul', pos: 'verb', gloss: 'can start' },
      sajtó: { lemma: 'sajtó', pos: 'noun', gloss: 'printing press' },
    }
  ),

  'exp.nyomda.secret_ink': hu(
    'exp.nyomda.secret_ink',
    'B1',
    'Egy régi tintatartó lapult a sarokban! A szavaid most még erősebben hatnak (+4 ATS)!',
    'An old inkwell lay hidden in the corner! Your words now hit even harder (+4 ATS)!',
    {
      tintatartó: { lemma: 'tintatartó', pos: 'noun', gloss: 'inkwell' },
      lapult: { lemma: 'lapul', pos: 'verb', gloss: 'lay hidden (past)' },
      sarokban: { lemma: 'sarok', pos: 'noun', gloss: 'in the corner', m: [['sarok', 'stem', 'corner'], ['-ban', 'case', 'in']] },
      szavaid: { lemma: 'szó', pos: 'noun', gloss: 'your words', m: [['szav-', 'stem', 'word', undefined, 'szó → szav-'], ['-ai', 'possessive', 'pl.'], ['-d', 'possessive', 'your']] },
      erősebben: { lemma: 'erős', pos: 'adv', gloss: 'more strongly' },
      hatnak: { lemma: 'hat', pos: 'verb', gloss: 'take effect / strike' },
    },
    { kind: 'sign' }
  ),

  // === MÚZEUMKERT & DUNA-PART / HAJÓHÍD (B1–B2) ===
  'exp.muzeum.irinyi_wait': hu(
    'exp.muzeum.irinyi_wait',
    'A2',
    'A tömeg még a nyomdánál van! Előbb nyomtassuk ki a tizenkét pontot!',
    'The crowd is still at the press! First let us print the Twelve Points!',
    {
      tömeg: { lemma: 'tömeg', pos: 'noun', gloss: 'crowd' },
      nyomdánál: { lemma: 'nyomda', pos: 'noun', gloss: 'at the press', m: [['nyomdá', 'stem', 'press'], ['-nál', 'case', 'at/by']] },
      Előbb: { lemma: 'előbb', pos: 'adv', gloss: 'first / before' },
      nyomtassuk: { lemma: 'kinyomtat', pos: 'verb', gloss: 'let us print (1pl def. imp.)', m: [['nyomtat', 'stem', 'print'], ['-s', 'tense-mood', 'imp.'], ['-uk', 'person-agreement', '1pl def.']], linkedIds: ['t10'] },
      ki: { lemma: 'kinyomtat', pos: 'coverb', gloss: 'out / completely', linkedIds: ['t9'] },
      tizenkét: { lemma: 'tizenkettő', pos: 'num', gloss: 'twelve' },
      pontot: { lemma: 'pont', pos: 'noun', gloss: 'point (acc.)', m: [['pont', 'stem', 'point'], ['-ot', 'case', 'acc.']] },
    }
  ),

  'exp.hajohid.bridge_closed': hu(
    'exp.hajohid.bridge_closed',
    'A2',
    'Állj! A hajóhíd zárva van. Még nem kelhettek át Budára!',
    'Halt! The pontoon bridge is closed. You may not cross to Buda yet!',
    {
      Állj: { lemma: 'áll', pos: 'verb', gloss: 'halt / stop! (imp.)' },
      hajóhíd: { lemma: 'hajóhíd', pos: 'noun', gloss: 'pontoon bridge' },
      zárva: { lemma: 'bezár', pos: 'adv', gloss: 'closed', m: [['zár', 'stem', 'close'], ['-va', 'derivational', 'participle']] },
      kelhettek: { lemma: 'átkel', pos: 'verb', gloss: 'you (pl.) may cross', m: [['kel', 'stem', 'cross'], ['-het', 'derivational', 'may/can'], ['-tek', 'person-agreement', '2pl']], linkedIds: ['t11'] },
      át: { lemma: 'átkel', pos: 'coverb', gloss: 'across', linkedIds: ['t10'] },
      Budára: { lemma: 'Buda', pos: 'noun', gloss: 'to Buda', m: [['Budá', 'stem', 'Buda'], ['-ra', 'case', 'onto/to']] },
    }
  ),

  'exp.hajohid.boatman': hu(
    'exp.hajohid.boatman',
    'B1',
    'Jó szél fúj ma a Dunán! Ha kénport keresel, nézd meg a láda mellett a mólón!',
    'A good wind blows on the Danube today! If you seek sulfur powder, look beside the crate on the pier!',
    {
      szél: { lemma: 'szél', pos: 'noun', gloss: 'wind' },
      fúj: { lemma: 'fúj', pos: 'verb', gloss: 'blows' },
      Dunán: { lemma: 'Duna', pos: 'noun', gloss: 'on the Danube', m: [['Duná', 'stem', 'Danube'], ['-n', 'case', 'on']] },
      kénport: { lemma: 'kénpor', pos: 'noun', gloss: 'sulfur powder (acc.)' },
      keresel: { lemma: 'keres', pos: 'verb', gloss: 'you seek' },
      mólón: { lemma: 'móló', pos: 'noun', gloss: 'on the pier', m: [['móló', 'stem', 'pier'], ['-n', 'case', 'on']] },
    }
  ),

  'exp.hajohid.board3': hu(
    'exp.hajohid.board3',
    'B1',
    'Harmadik nyom: „A spicli a pesti piaci sikátorban várja a cenzor embereit.”',
    'Third clue: "The spy waits for the censor\'s men in the Pest market alley."',
    {
      Harmadik: { lemma: 'harmadik', pos: 'num', gloss: 'third' },
      nyom: { lemma: 'nyom', pos: 'noun', gloss: 'clue' },
      pesti: { lemma: 'pesti', pos: 'adj', gloss: 'of Pest' },
      piaci: { lemma: 'piaci', pos: 'adj', gloss: 'market (adj.)' },
      sikátorban: { lemma: 'sikátor', pos: 'noun', gloss: 'in the alley' },
      várja: { lemma: 'vár', pos: 'verb', gloss: 'waits for (def.)' },
      embereit: { lemma: 'ember', pos: 'noun', gloss: 'his men (poss. pl. acc.)', m: [['ember', 'stem', 'man'], ['-ei', 'possessive', 'his (pl.)'], ['-t', 'case', 'acc.']] },
    },
    { kind: 'sign' }
  ),

  'exp.hajohid.secret_lantern': hu(
    'exp.hajohid.secret_lantern',
    'B1',
    'A folyóparton egy rézlámpás rejlik! A csapatod gyorsabban halad (+2 SPD)!',
    'A brass lantern lies hidden along the riverbank! Your party moves faster (+2 SPD)!',
    {
      folyóparton: { lemma: 'folyópart', pos: 'noun', gloss: 'on the riverbank' },
      rézlámpás: { lemma: 'rézlámpás', pos: 'noun', gloss: 'brass lantern' },
      rejlik: { lemma: 'rejlik', pos: 'verb', gloss: 'lies hidden' },
      csapatod: { lemma: 'csapat', pos: 'noun', gloss: 'your party/team', m: [['csapat', 'stem', 'team'], ['-od', 'possessive', 'your']] },
      gyorsabban: { lemma: 'gyors', pos: 'adv', gloss: 'faster' },
      halad: { lemma: 'halad', pos: 'verb', gloss: 'moves / advances' },
    },
    { kind: 'sign' }
  ),

  'exp.hajohid.sulfur_pickup': hu(
    'exp.hajohid.sulfur_pickup',
    'A2',
    'Megvan a tiszta kénpor! Vidd vissza Irinyi Jánoshoz Pest belvárosába!',
    'You got the pure sulfur powder! Take it back to János Irinyi in downtown Pest!',
    {
      Megvan: { lemma: 'megvan', pos: 'verb', gloss: 'obtained / found' },
      tiszta: { lemma: 'tiszta', pos: 'adj', gloss: 'pure / clean' },
      Vidd: { lemma: 'visszavisz', pos: 'verb', gloss: 'take! (def. imp.)' },
      vissza: { lemma: 'visszavisz', pos: 'coverb', gloss: 'back' },
      Jánoshoz: { lemma: 'János', pos: 'noun', gloss: 'to János' },
      belvárosába: { lemma: 'belváros', pos: 'noun', gloss: 'into downtown', m: [['belváros', 'stem', 'downtown'], ['-á', 'possessive', 'its'], ['-ba', 'case', 'into']] },
    },
    { kind: 'sign' }
  ),

  // === BUDAI VÁR (B2–B2+) ===
  'exp.buda.baker_key_start': hu(
    'exp.buda.baker_key_start',
    'B2',
    'Hallgasd meg: egy rézkulcs esett le az északi fal mögé. Azzal kinyithatod az őrség elrejtett ládáját!',
    'Listen: a brass key fell behind the north wall. With it you can open the guard\'s hidden chest!',
    {
      Hallgasd: { lemma: 'meghallgat', pos: 'verb', gloss: 'listen! (def. imp.)' },
      rézkulcs: { lemma: 'rézkulcs', pos: 'noun', gloss: 'brass key' },
      esett: { lemma: 'leesik', pos: 'verb', gloss: 'fell (past)' },
      le: { lemma: 'leesik', pos: 'coverb', gloss: 'down' },
      északi: { lemma: 'északi', pos: 'adj', gloss: 'northern' },
      fal: { lemma: 'fal', pos: 'noun', gloss: 'wall' },
      mögé: { lemma: 'mögé', pos: 'postp', gloss: 'to behind' },
      Azzal: { lemma: 'az', pos: 'pron', gloss: 'with that' },
      kinyithatod: { lemma: 'kinyit', pos: 'verb', gloss: 'you can open (def.)', m: [['ki-', 'coverb', 'out/open'], ['nyit', 'stem', 'open'], ['-hat', 'derivational', 'can'], ['-od', 'person-agreement', '2sg def.']] },
      őrség: { lemma: 'őrség', pos: 'noun', gloss: 'guard' },
      elrejtett: { lemma: 'elrejtett', pos: 'adj', gloss: 'hidden (part.)' },
      ládáját: { lemma: 'láda', pos: 'noun', gloss: 'chest (poss.+acc.)' },
    }
  ),

  'exp.buda.hungarian_guard': hu(
    'exp.buda.hungarian_guard',
    'B2',
    'Halkan szólok: sok magyar katona szíve is veletek van ma, ám a parancs még köt minket.',
    'Speaking softly: the hearts of many Hungarian soldiers are with you today too, yet orders still bind us.',
    {
      Halkan: { lemma: 'halk', pos: 'adv', gloss: 'softly' },
      szólok: { lemma: 'szól', pos: 'verb', gloss: 'I speak' },
      sok: { lemma: 'sok', pos: 'det', gloss: 'many' },
      katona: { lemma: 'katona', pos: 'noun', gloss: 'soldier' },
      szíve: { lemma: 'szív', pos: 'noun', gloss: 'heart of' },
      veletek: { lemma: 'ti', pos: 'pron', gloss: 'with you (pl.)' },
      ám: { lemma: 'ám', pos: 'conj', gloss: 'yet / however' },
      parancs: { lemma: 'parancs', pos: 'noun', gloss: 'order' },
      köt: { lemma: 'köt', pos: 'verb', gloss: 'binds' },
      minket: { lemma: 'mi', pos: 'pron', gloss: 'us (acc.)' },
    }
  ),

  'exp.buda.key_found': hu(
    'exp.buda.key_found',
    'B1',
    'Megtaláltad a régi rézkulcsot a várfal mögött!',
    'You found the old brass key behind the castle wall!',
    {
      Megtaláltad: { lemma: 'megtalál', pos: 'verb', gloss: 'you found (def.)' },
      rézkulcsot: { lemma: 'rézkulcs', pos: 'noun', gloss: 'brass key (acc.)' },
      várfal: { lemma: 'várfal', pos: 'noun', gloss: 'castle wall' },
    },
    { kind: 'sign' }
  ),

  'exp.buda.locked_chest_need_key': hu(
    'exp.buda.locked_chest_need_key',
    'A2',
    'Ez a láda be van zárva. Talán egy rézkulcs kell hozzá!',
    'This chest is locked. Perhaps a brass key is needed for it!',
    {
      be: { lemma: 'bezár', pos: 'coverb', gloss: 'shut / locked' },
      zárva: { lemma: 'bezár', pos: 'adv', gloss: 'locked (part.)', m: [['zár', 'stem', 'lock'], ['-va', 'derivational', 'adverbial part.']] },
      Talán: { lemma: 'talán', pos: 'adv', gloss: 'perhaps' },
      hozzá: { lemma: 'ő', pos: 'pron', gloss: 'for it / to it' },
    },
    { kind: 'sign' }
  ),

  'exp.buda.locked_chest_open': hu(
    'exp.buda.locked_chest_open',
    'B2',
    'A rézkulcs kinyitotta a ládát! A csapat rendíthetetlen lelkesedéssel indul harcba (+15 kezdő CP)!',
    'The brass key opened the chest! Your party enters battle with unshakable spirit (+15 starting CP)!',
    {
      rézkulcs: { lemma: 'rézkulcs', pos: 'noun', gloss: 'brass key' },
      kinyitotta: { lemma: 'kinyit', pos: 'verb', gloss: 'opened (def.)' },
      ládát: { lemma: 'láda', pos: 'noun', gloss: 'chest (acc.)' },
      csapat: { lemma: 'csapat', pos: 'noun', gloss: 'party' },
      rendíthetetlen: { lemma: 'rendíthetetlen', pos: 'adj', gloss: 'unshakable' },
      lelkesedéssel: { lemma: 'lelkesedés', pos: 'noun', gloss: 'with enthusiasm' },
      indul: { lemma: 'indul', pos: 'verb', gloss: 'sets out' },
      harcba: { lemma: 'harc', pos: 'noun', gloss: 'into battle' },
      kezdő: { lemma: 'kezdő', pos: 'adj', gloss: 'starting' },
      CP: { lemma: 'CP', pos: 'noun', gloss: 'Craft Points' },
    },
    { kind: 'sign' }
  ),

  'exp.buda.poster': hu(
    'exp.buda.poster',
    'B2+',
    'Kiáltvány Budán: „Az igazság és a szabadság szava áttöri a legerősebb kőfalat is.”',
    'Proclamation in Buda: "The word of justice and freedom breaks through even the strongest stone wall."',
    {
      Kiáltvány: { lemma: 'kiáltvány', pos: 'noun', gloss: 'proclamation' },
      Budán: { lemma: 'Buda', pos: 'noun', gloss: 'in Buda' },
      igazság: { lemma: 'igazság', pos: 'noun', gloss: 'justice / truth' },
      szava: { lemma: 'szó', pos: 'noun', gloss: 'word of (poss.)' },
      áttöri: { lemma: 'áttör', pos: 'verb', gloss: 'breaks through (def.)' },
      legerősebb: { lemma: 'erős', pos: 'adj', gloss: 'strongest', m: [['leg-', 'derivational', 'superlative'], ['erős', 'stem', 'strong'], ['-ebb', 'derivational', 'comp.']] },
      kőfalat: { lemma: 'kőfal', pos: 'noun', gloss: 'stone wall (acc.)' },
    },
    { kind: 'sign', korhuBadge: true }
  ),

  'exp.szinhaz.playbill': hu(
    'exp.szinhaz.playbill',
    'B2',
    'Bánk bán műsorfüzet: ezen az estén a Nemzeti Színház ingyen fogadta a lelkes népet.',
    'Bánk bán playbill: on this evening the National Theater welcomed the joyful people for free.',
    {
      Bánk: { lemma: 'Bánk', pos: 'noun', gloss: 'Bánk (opera/drama hero)' },
      bán: { lemma: 'bán', pos: 'noun', gloss: 'ban (governor title)' },
      műsorfüzet: { lemma: 'műsorfüzet', pos: 'noun', gloss: 'playbill / program booklet' },
      ezen: { lemma: 'ez', pos: 'pron', gloss: 'on this' },
      estén: { lemma: 'este', pos: 'noun', gloss: 'evening (superessive)' },
      Nemzeti: { lemma: 'nemzeti', pos: 'adj', gloss: 'National' },
      Színház: { lemma: 'színház', pos: 'noun', gloss: 'Theater' },
      ingyen: { lemma: 'ingyen', pos: 'adv', gloss: 'for free' },
      fogadta: { lemma: 'fogad', pos: 'verb', gloss: 'welcomed (past def.)' },
      lelkes: { lemma: 'lelkes', pos: 'adj', gloss: 'enthusiastic' },
      népet: { lemma: 'nép', pos: 'noun', gloss: 'people (acc.)' },
    },
    { kind: 'sign' }
  ),

  // === HIDDEN RECRUIT: LABORFALVI RÓZA (A2–B1) ===
  'exp.roza.intro': hu(
    'exp.roza.intro',
    'A2',
    'Csitt, barátom! A reggeli sietségben az Egyetem tér közelében elejtettem a Bánk bán szerepkönyvemet. Hozd el nekem, és veletek tartok!',
    'Hush, my friend! In the morning rush I dropped my Bánk bán script near University Square. Bring it to me, and I will join you!',
    {
      Csitt: { lemma: 'csitt', pos: 'interj', gloss: 'hush / quiet' },
      Egyetem: { lemma: 'egyetem', pos: 'noun', gloss: 'University' },
      Bánk: { lemma: 'Bánk', pos: 'noun', gloss: 'Bánk (drama hero)' },
      bán: { lemma: 'bán', pos: 'noun', gloss: 'ban (governor title)' },
      barátom: { lemma: 'barát', pos: 'noun', gloss: 'my friend', m: [['barát', 'stem', 'friend'], ['-om', 'possessive', 'my']] },
      reggeli: { lemma: 'reggeli', pos: 'adj', gloss: 'morning' },
      sietségben: { lemma: 'sietség', pos: 'noun', gloss: 'in the rush', m: [['siet', 'stem', 'hurry'], ['-ség', 'derivational', 'noun'], ['-ben', 'case', 'in']] },
      közelében: { lemma: 'közel', pos: 'noun', gloss: 'near / in the vicinity of', m: [['közel', 'stem', 'near'], ['-é', 'possessive', 'its'], ['-ben', 'case', 'in']] },
      elejtettem: { lemma: 'elejt', pos: 'verb', gloss: 'I dropped (def.)', m: [['el-', 'coverb', 'away'], ['ejt', 'stem', 'drop'], ['-ett', 'tense-mood', 'past'], ['-em', 'person-agreement', '1sg def.']] },
      szerepkönyvemet: { lemma: 'szerepkönyv', pos: 'noun', gloss: 'my script / role-book (acc.)', m: [['szerep', 'stem', 'role'], ['könyv', 'stem', 'book'], ['-em', 'possessive', 'my'], ['-et', 'case', 'acc.']] },
      Hozd: { lemma: 'elhoz', pos: 'verb', gloss: 'bring! (def. imp.)', m: [['hoz', 'stem', 'bring'], ['-d', 'person-agreement', '2sg def. imp.']], linkedIds: ['t19'], linkNote: 'Pairs with detached coverb "el" → elhoz.' },
      el: { lemma: 'elhoz', pos: 'coverb', gloss: 'here / over', linkedIds: ['t18'] },
      nekem: { lemma: 'én', pos: 'pron', gloss: 'to me' },
      veletek: { lemma: 'ti', pos: 'pron', gloss: 'with you (pl.)' },
      tartok: { lemma: 'tart', pos: 'verb', gloss: 'I come along / join' },
    },
    {
      historicalNote: 'In 1848, Laborfalvi Róza was Hungary\'s most celebrated dramatic actress at the National Theater; her role as Queen Gertrude in Katona\'s Bánk bán was legendary.',
      grammar: [gp('g1', 'coverb', 'Split Coverb in Command: Hozd el!', 'A2', ['t18', 't19'], 'Just like Olvasd el!, the imperative pushes the coverb el- right behind the verb: elhoz → Hozd el!')],
    }
  ),

  'exp.roza.script_found': hu(
    'exp.roza.script_found',
    'A2',
    'Egy bársonykötésű Bánk bán szerepkönyv! Belül piros-fehér-zöld szalag van. Vigyük vissza Rózának!',
    'A velvet-bound Bánk bán script! There is a red-white-green ribbon inside. Let us bring it back to Róza!',
    {
      bársonykötésű: { lemma: 'bársonykötésű', pos: 'adj', gloss: 'velvet-bound', m: [['bársony', 'stem', 'velvet'], ['kötés', 'stem', 'binding'], ['-ű', 'derivational', 'having']] },
      Bánk: { lemma: 'Bánk', pos: 'noun', gloss: 'Bánk (drama hero)' },
      bán: { lemma: 'bán', pos: 'noun', gloss: 'ban (governor title)' },
      'piros-fehér-zöld': { lemma: 'piros-fehér-zöld', pos: 'adj', gloss: 'red-white-green (tricolor)' },
      szerepkönyv: { lemma: 'szerepkönyv', pos: 'noun', gloss: 'script / role-book', m: [['szerep', 'stem', 'role'], ['könyv', 'stem', 'book']] },
      Belül: { lemma: 'belül', pos: 'adv', gloss: 'inside' },
      szalag: { lemma: 'szalag', pos: 'noun', gloss: 'ribbon' },
      Vigyük: { lemma: 'visszavisz', pos: 'verb', gloss: 'let us carry (def. imp.)', m: [['vigy-', 'stem', 'carry (imp./subj.)'], ['-ük', 'person-agreement', '1pl def. imp.']], linkedIds: ['t13'] },
      vissza: { lemma: 'visszavisz', pos: 'coverb', gloss: 'back', linkedIds: ['t12'] },
      Rózának: { lemma: 'Róza', pos: 'noun', gloss: 'to Róza', m: [['Rózá', 'stem', 'Róza', undefined, 'final a → á'], ['-nak', 'case', 'dative']] },
    },
    {
      kind: 'sign',
      grammar: [
        gp('g1', 'case-ending', 'Final Vowel Lengthening: Róza + -nak → Rózának', 'A2', ['t14'], 'Nouns ending in short -a/-e always lengthen to -á/-é before suffixes: Róza + -nak → Rózának.'),
        gp('g2', 'coverb', 'Split Coverb in "Let\'s": Vigyük vissza!', 'A2', ['t12', 't13'], 'Just like singular commands, 1pl "let us" imperatives place the coverb after the verb: visszavisz → Vigyük vissza!'),
      ],
    }
  ),

  'exp.roza.recruit': hu(
    'exp.roza.recruit',
    'B1',
    'Köszönöm, hős barátaim! Ezt a kokárdát Jókai kabátjára tűzöm. A színpadon királynő vagyok, az utcán pedig a szabadság hangja!',
    'Thank you, brave friends! I pin this cockade onto Jókai\'s coat. On the stage I am a queen, and on the street the voice of freedom!',
    {
      Köszönöm: { lemma: 'köszön', pos: 'verb', gloss: 'thank you (def.)' },
      hős: { lemma: 'hős', pos: 'adj', gloss: 'heroic / brave' },
      barátaim: { lemma: 'barát', pos: 'noun', gloss: 'my friends', m: [['barát', 'stem', 'friend'], ['-ai', 'plural', 'pl. poss.'], ['-m', 'possessive', 'my']] },
      kokárdát: { lemma: 'kokárda', pos: 'noun', gloss: 'cockade (acc.)', m: [['kokárdá', 'stem', 'cockade', undefined, 'final a → á'], ['-t', 'case', 'acc.']] },
      kabátjára: { lemma: 'kabát', pos: 'noun', gloss: 'onto his coat', m: [['kabát', 'stem', 'coat'], ['-já', 'possessive', 'his'], ['-ra', 'case', 'onto']] },
      tűzöm: { lemma: 'tűz', pos: 'verb', gloss: 'I pin (def.)' },
      színpadon: { lemma: 'színpad', pos: 'noun', gloss: 'on the stage', m: [['színpad', 'stem', 'stage'], ['-on', 'case', 'on']] },
      királynő: { lemma: 'királynő', pos: 'noun', gloss: 'queen' },
      utcán: { lemma: 'utca', pos: 'noun', gloss: 'on the street', m: [['utcá', 'stem', 'street', undefined, 'final a → á'], ['-n', 'case', 'on']] },
      pedig: { lemma: 'pedig', pos: 'conj', gloss: 'while / whereas' },
      hangja: { lemma: 'hang', pos: 'noun', gloss: 'voice of (poss.)', m: [['hang', 'stem', 'voice'], ['-ja', 'possessive', 'of']] },
    },
    {
      korhuBadge: true,
      historicalNote: 'On the evening of March 15, 1848, Laborfalvi Róza famously pinned her own tricolor cockade onto young Mór Jókai\'s coat at the National Theater; they married later that year.',
      grammar: [gp('g1', 'possessive', 'Possession + Case: Jókai kabátjára', 'B1', ['t9', 't10'], 'Hungarian stacks suffixes cleanly: kabát (coat) + -já (his) + -ra (onto) = kabátjára.')],
    }
  ),

  // === PESTI VÁROSHÁZA FLAVOR BEAT ===
  'exp.belvaros.varoshaza': hu(
    'exp.belvaros.varoshaza',
    'A2',
    'Pesti Városháza: Rottenbiller Lipót alpolgármester támogatja a tizenkét pontot!',
    'Pest City Hall: Deputy Mayor Lipót Rottenbiller supports the Twelve Points!',
    {
      Pesti: { lemma: 'pesti', pos: 'adj', gloss: 'Pest (adj.)', m: [['Pest', 'stem', 'Pest'], ['-i', 'derivational', 'adj.']] },
      Városháza: { lemma: 'városháza', pos: 'noun', gloss: 'city hall', m: [['város', 'stem', 'city'], ['háza', 'stem', 'house (its)']] },
      Rottenbiller: { lemma: 'Rottenbiller', pos: 'noun', gloss: 'Rottenbiller (family name)' },
      Lipót: { lemma: 'Lipót', pos: 'noun', gloss: 'Leopold' },
      alpolgármester: { lemma: 'alpolgármester', pos: 'noun', gloss: 'deputy mayor', m: [['al-', 'derivational', 'deputy'], ['polgár', 'stem', 'citizen'], ['mester', 'stem', 'master']] },
      támogatja: { lemma: 'támogat', pos: 'verb', gloss: 'supports (def.)', m: [['támogat', 'stem', 'support'], ['-ja', 'person-agreement', '3sg def.']] },
      tizenkét: { lemma: 'tizenkettő', pos: 'num', gloss: 'twelve' },
      pontot: { lemma: 'pont', pos: 'noun', gloss: 'point (acc.)', m: [['pont', 'stem', 'point'], ['-ot', 'case', 'acc.']] },
    },
    {
      kind: 'sign',
      korhuBadge: true,
      historicalNote: 'Deputy Mayor Rottenbiller Lipót warmly received the crowd at Pest City Hall on March 15, 1848, signed the Twelve Points, and helped keep order during the bloodless day.',
      grammar: [
        gp('g1', 'definite-conjugation', 'Definite -ja Targeting "a tizenkét pontot"', 'A2', ['t7', 't10'], 'Because the Twelve Points are specific ("a"), támogat takes the definite 3sg ending -ja.'),
        gp('g2', 'plural-accusative', 'Singular After Numbers: tizenkét pontot', 'A1', ['t9', 't10'], 'After numbers, nouns stay singular before taking case endings: tizenkét pont + -ot.'),
      ],
    }
  ),

  // === 1848 PEST-BUDA CITY MAP DESCRIPTIONS (8 maps — learn urban/geographical vocab!) ===
  'map.desc.pilvax': hu(
    'map.desc.pilvax',
    'A1',
    'A Pilvax kávéház Pest szívében van. Itt kezdődött a forradalom reggelén.',
    'The Pilvax café is in the heart of Pest. Here the revolution began on that morning.',
    {
      kávéház: { lemma: 'kávéház', pos: 'noun', gloss: 'café', m: [['kávé', 'stem', 'coffee'], ['ház', 'stem', 'house']] },
      szívében: { lemma: 'szív', pos: 'noun', gloss: 'in the heart of', m: [['szív', 'stem', 'heart'], ['-é', 'possessive', 'its'], ['-ben', 'case', 'in']] },
      kezdődött: { lemma: 'kezdődik', pos: 'verb', gloss: 'began', m: [['kezd', 'stem', 'begin'], ['-őd', 'derivational', 'medial/intrans.'], ['-ött', 'tense-mood', 'past']] },
      forradalom: { lemma: 'forradalom', pos: 'noun', gloss: 'revolution' },
      reggelén: { lemma: 'reggel', pos: 'noun', gloss: 'on the morning of', m: [['reggel', 'stem', 'morning'], ['-é', 'possessive', 'its'], ['-n', 'case', 'on']] },
    },
    {
      kind: 'sign',
      grammar: [
        gp('g1', 'possessive', 'Possessive + Inessive: Pest szívében', 'A1', ['t4', 't5'], 'Hungarian stacks -é (its) and -ben (in) right onto szív: "in the heart of Pest."'),
      ],
    }
  ),

  'map.desc.belvaros': hu(
    'map.desc.belvaros',
    'A1',
    'A Belváros és a Váci utca forgalmas központ a Duna keleti partján.',
    'The Inner City and Váci Street form a busy hub on the eastern bank of the Danube.',
    {
      Belváros: { lemma: 'belváros', pos: 'noun', gloss: 'inner city / downtown', m: [['bel-', 'stem', 'inner'], ['város', 'stem', 'city']] },
      Váci: { lemma: 'Váci', pos: 'adj', gloss: 'Váci (street name)' },
      utca: { lemma: 'utca', pos: 'noun', gloss: 'street' },
      forgalmas: { lemma: 'forgalmas', pos: 'adj', gloss: 'busy', m: [['forgalom', 'stem', 'traffic'], ['-as', 'derivational', 'having']] },
      központ: { lemma: 'központ', pos: 'noun', gloss: 'center / hub', m: [['közép', 'stem', 'middle'], ['pont', 'stem', 'point']] },
      keleti: { lemma: 'keleti', pos: 'adj', gloss: 'eastern', m: [['kelet', 'stem', 'east'], ['-i', 'derivational', 'adj.']] },
      partján: { lemma: 'part', pos: 'noun', gloss: 'on its bank', m: [['part', 'stem', 'bank/shore'], ['-já', 'possessive', 'its'], ['-n', 'case', 'on']] },
    },
    {
      kind: 'sign',
      grammar: [
        gp('g1', 'zero-copula', 'Zero Copula in Descriptions', 'A1', ['t2', 't8'], 'No "is/are" needed in present-tense 3rd-person equative sentences: A Belváros ... forgalmas központ.'),
        gp('g2', 'possessive', 'Stacked Suffixes: a Duna keleti partján', 'A2', ['t10', 't11', 't12'], 'part (bank) + -já (its) + -n (on) expresses "on the bank of the Danube."'),
      ],
    }
  ),

  'map.desc.egyetem': hu(
    'map.desc.egyetem',
    'A2',
    'Az Egyetem tér a Belvárostól délre fekszik. A fiatal diákok itt gyűltek össze.',
    'University Square lies south of the Inner City. Young students gathered here.',
    {
      Egyetem: { lemma: 'egyetem', pos: 'noun', gloss: 'university' },
      tér: { lemma: 'tér', pos: 'noun', gloss: 'square' },
      Belvárostól: { lemma: 'belváros', pos: 'noun', gloss: 'from the inner city', m: [['belváros', 'stem', 'inner city'], ['-tól', 'case', 'from']] },
      délre: { lemma: 'dél', pos: 'noun', gloss: 'to the south', m: [['dél', 'stem', 'south'], ['-re', 'case', 'onto/toward']] },
      fekszik: { lemma: 'fekszik', pos: 'verb', gloss: 'lies / is located' },
      fiatal: { lemma: 'fiatal', pos: 'adj', gloss: 'young' },
      diákok: { lemma: 'diák', pos: 'noun', gloss: 'students', m: [['diák', 'stem', 'student'], ['-ok', 'plural', 'pl.']] },
      gyűltek: { lemma: 'gyűlik', pos: 'verb', gloss: 'gathered', m: [['gyűl', 'stem', 'gather'], ['-t', 'tense-mood', 'past'], ['-ek', 'person-agreement', '3pl']] },
      össze: { lemma: 'összegyűlik', pos: 'coverb', gloss: 'together', linkedIds: ['t13'] },
    },
    {
      kind: 'sign',
      grammar: [
        gp('g1', 'case-ending', 'Geography Pair: [Place]-tól délre', 'A2', ['t5', 't6'], 'To say "south of X," mark X with -tól/-től (from) and add délre (to the south).'),
        gp('g2', 'coverb', 'Focus Splits Coverb: itt gyűltek össze', 'A2', ['t12', 't13', 't14'], 'When "itt" (here) takes focus before the verb, coverb össze- jumps behind it: összegyűltek → itt gyűltek össze.'),
      ],
    }
  ),

  'map.desc.nyomda': hu(
    'map.desc.nyomda',
    'A2',
    'Landerer nyomdája a Hatvani utcában áll. Itt nyomtatták az első szabad újságot.',
    'Landerer\'s printing press stands on Hatvani Street. Here they printed the first free sheet.',
    {
      Landerer: { lemma: 'Landerer', pos: 'noun', gloss: 'Landerer (printer)' },
      nyomdája: { lemma: 'nyomda', pos: 'noun', gloss: 'printing press (poss.)', m: [['nyomdá', 'stem', 'press', undefined, 'final a → á'], ['-ja', 'possessive', 'his']] },
      Hatvani: { lemma: 'Hatvani', pos: 'adj', gloss: 'Hatvani (street name)' },
      utcában: { lemma: 'utca', pos: 'noun', gloss: 'in the street', m: [['utcá', 'stem', 'street', undefined, 'final a → á'], ['-ban', 'case', 'in']] },
      áll: { lemma: 'áll', pos: 'verb', gloss: 'stands' },
      első: { lemma: 'első', pos: 'adj', gloss: 'first' },
      nyomtatták: { lemma: 'nyomtat', pos: 'verb', gloss: 'they printed (def.)', m: [['nyomtat', 'stem', 'print'], ['-t', 'tense-mood', 'past'], ['-ák', 'person-agreement', '3pl def.']] },
      újságot: { lemma: 'újság', pos: 'noun', gloss: 'newspaper (acc.)', m: [['újság', 'stem', 'newspaper'], ['-ot', 'case', 'acc.']] },
    },
    {
      kind: 'sign',
      grammar: [
        gp('g1', 'possessive', 'Possessed Noun: Landerer nyomdája', 'A2', ['t1', 't2'], 'With a name + -ja/-je, Hungarian marks the owned thing: Landerer nyomdája ("Landerer\'s press").'),
        gp('g2', 'definite-conjugation', 'Definite 3pl Past: nyomtatták', 'A2', ['t9', 't13'], 'The definite -ák ending matches the specific object "az első szabad újságot."'),
      ],
    }
  ),

  'map.desc.muzeum': hu(
    'map.desc.muzeum',
    'B1',
    'A Nemzeti Múzeum nagy kertjében hatalmas tömeg hallgatta a Nemzeti dalt délután.',
    'In the large garden of the National Museum, a huge crowd listened to the National Song in the afternoon.',
    {
      Múzeum: { lemma: 'múzeum', pos: 'noun', gloss: 'museum' },
      Nemzeti: { lemma: 'nemzeti', pos: 'adj', gloss: 'National', m: [['nemzet', 'stem', 'nation'], ['-i', 'derivational', 'adj.']] },
      dalt: { lemma: 'dal', pos: 'noun', gloss: 'song (acc.)', m: [['dal', 'stem', 'song'], ['-t', 'case', 'acc.']] },
      kertjében: { lemma: 'kert', pos: 'noun', gloss: 'in its garden', m: [['kert', 'stem', 'garden'], ['-jé', 'possessive', 'its'], ['-ben', 'case', 'in']] },
      hatalmas: { lemma: 'hatalmas', pos: 'adj', gloss: 'enormous', m: [['hatalm-', 'stem', 'power', undefined, 'hatalom → hatalm-'], ['-as', 'derivational', 'having']] },
      tömeg: { lemma: 'tömeg', pos: 'noun', gloss: 'crowd' },
      hallgatta: { lemma: 'hallgat', pos: 'verb', gloss: 'listened to (past def.)', m: [['hallgat', 'stem', 'listen to'], ['-t', 'tense-mood', 'past'], ['-a', 'person-agreement', '3sg def.']] },
      délután: { lemma: 'délután', pos: 'adv', gloss: 'in the afternoon', m: [['dél', 'stem', 'noon'], ['után', 'stem', 'after']] },
    },
    {
      kind: 'sign',
      grammar: [
        gp('g1', 'definite-conjugation', 'Past Definite -ta: hallgatta a ... dalt', 'B1', ['t8', 't11'], 'Because "a Nemzeti dalt" is a specific poem/song, the 3sg past takes definite -ta.'),
        gp('g2', 'possessive', 'Vowel-Lengthening Before Case: kertjében', 'A2', ['t5'], 'kert + -je (its) + -ben (in) lengthens e → é: kertjében.'),
      ],
    }
  ),

  'map.desc.hajohid': hu(
    'map.desc.hajohid',
    'B1',
    'A fa hajóhíd nyugat felé vezet Budára. Északra már épül a kő Lánchíd.',
    'The wooden pontoon bridge leads west to Buda. To the north the stone Chain Bridge is under construction.',
    {
      hajóhíd: { lemma: 'hajóhíd', pos: 'noun', gloss: 'pontoon bridge', m: [['hajó', 'stem', 'boat'], ['híd', 'stem', 'bridge']] },
      fa: { lemma: 'fa', pos: 'noun', gloss: 'wood / wooden' },
      kő: { lemma: 'kő', pos: 'noun', gloss: 'stone' },
      nyugat: { lemma: 'nyugat', pos: 'noun', gloss: 'west' },
      felé: { lemma: 'felé', pos: 'postp', gloss: 'toward' },
      vezet: { lemma: 'vezet', pos: 'verb', gloss: 'leads' },
      Budára: { lemma: 'Buda', pos: 'noun', gloss: 'to Buda', m: [['Budá', 'stem', 'Buda', undefined, 'final a → á'], ['-ra', 'case', 'to/onto']] },
      Északra: { lemma: 'észak', pos: 'noun', gloss: 'to the north', m: [['észak', 'stem', 'north'], ['-ra', 'case', 'to/toward']] },
      épül: { lemma: 'épül', pos: 'verb', gloss: 'is being built', m: [['ép', 'stem', 'whole/build'], ['-ül', 'derivational', 'become (intrans.)']] },
      Lánchíd: { lemma: 'Lánchíd', pos: 'noun', gloss: 'Chain Bridge', m: [['lánc', 'stem', 'chain'], ['híd', 'stem', 'bridge']] },
    },
    {
      kind: 'sign',
      grammar: [
        gp('g1', 'case-ending', 'Direction & Goal: nyugat felé, Budára', 'B1', ['t4', 't5', 't7'], 'Use postposition "felé" for "toward" and -ra/-re for towns like Buda: Budára (to Buda).'),
        gp('g2', 'word-order-focus', 'Material Nouns as Modifiers: fa / kő', 'A2', ['t2', 't3', 't13', 't14'], 'Hungarian often stacks bare nouns as modifiers: fa hajóhíd (wooden pontoon bridge), kő Lánchíd (stone Chain Bridge).'),
      ],
    }
  ),

  'map.desc.buda_var': hu(
    'map.desc.buda_var',
    'B2',
    'A Budai Vár a Duna nyugati partján, a Várhegyen magasodik. Itt raboskodott Táncsics Mihály.',
    'Buda Castle rises on the western bank of the Danube, on Castle Hill. Mihály Táncsics was imprisoned here.',
    {
      Vár: { lemma: 'vár', pos: 'noun', gloss: 'castle / fortress' },
      Budai: { lemma: 'budai', pos: 'adj', gloss: 'Buda (adj.)', m: [['Buda', 'stem', 'Buda'], ['-i', 'derivational', 'adj.']] },
      nyugati: { lemma: 'nyugati', pos: 'adj', gloss: 'western', m: [['nyugat', 'stem', 'west'], ['-i', 'derivational', 'adj.']] },
      partján: { lemma: 'part', pos: 'noun', gloss: 'on its bank', m: [['part', 'stem', 'bank/shore'], ['-já', 'possessive', 'its'], ['-n', 'case', 'on']] },
      Várhegyen: { lemma: 'Várhegy', pos: 'noun', gloss: 'on Castle Hill', m: [['Vár', 'stem', 'castle'], ['hegy', 'stem', 'hill'], ['-en', 'case', 'on']] },
      magasodik: { lemma: 'magasodik', pos: 'verb', gloss: 'rises / towers', m: [['magas', 'stem', 'tall/high'], ['-odik', 'derivational', 'become/rise']] },
      raboskodott: { lemma: 'raboskodik', pos: 'verb', gloss: 'was imprisoned', m: [['rab', 'stem', 'prisoner'], ['-oskod', 'derivational', 'live as'], ['-ott', 'tense-mood', 'past']] },
      Táncsics: { lemma: 'Táncsics', pos: 'noun', gloss: 'Táncsics (writer)' },
      Mihály: { lemma: 'Mihály', pos: 'noun', gloss: 'Michael' },
    },
    {
      kind: 'sign',
      grammar: [
        gp('g1', 'derivation', 'Adjective Suffix -i From Places: Budai, nyugati', 'B1', ['t2', 't6'], 'Attach -i to places or compass points to form adjectives: Buda → Budai, nyugat → nyugati.'),
        gp('g2', 'case-ending', 'Appositive Location: partján, a Várhegyen', 'B2', ['t7', 't10'], 'Both location phrases agree in superessive case (-n / -en): "on the bank, on Castle Hill."'),
      ],
    }
  ),

  'map.desc.szinhaz': hu(
    'map.desc.szinhaz',
    'B2',
    'A Nemzeti Színház a Kerepesi úton várja a győztes pesti népet este.',
    'The National Theater on Kerepesi Road awaits the victorious people of Pest in the evening.',
    {
      Színház: { lemma: 'színház', pos: 'noun', gloss: 'theater', m: [['szín', 'stem', 'stage/scene'], ['ház', 'stem', 'house']] },
      Nemzeti: { lemma: 'nemzeti', pos: 'adj', gloss: 'National', m: [['nemzet', 'stem', 'nation'], ['-i', 'derivational', 'adj.']] },
      pesti: { lemma: 'pesti', pos: 'adj', gloss: 'of Pest', m: [['Pest', 'stem', 'Pest'], ['-i', 'derivational', 'adj.']] },
      Kerepesi: { lemma: 'Kerepesi', pos: 'adj', gloss: 'Kerepesi (road name)' },
      úton: { lemma: 'út', pos: 'noun', gloss: 'on the road', m: [['út', 'stem', 'road'], ['-on', 'case', 'on']] },
      várja: { lemma: 'vár', pos: 'verb', gloss: 'awaits (def.)', m: [['vár', 'stem', 'await'], ['-ja', 'person-agreement', '3sg def.']] },
      győztes: { lemma: 'győztes', pos: 'adj', gloss: 'victorious', m: [['győz', 'stem', 'win'], ['-tes', 'derivational', 'adj.']] },
      népet: { lemma: 'nép', pos: 'noun', gloss: 'people (acc.)', m: [['nép', 'stem', 'people'], ['-et', 'case', 'acc.']] },
      este: { lemma: 'este', pos: 'adv', gloss: 'in the evening' },
    },
    {
      kind: 'sign',
      grammar: [
        gp('g1', 'definite-conjugation', 'Definite -ja Targeting "a győztes pesti népet"', 'B1', ['t7', 't11'], 'Because the object is definite ("a ... népet"), vár takes definite 3sg -ja.'),
        gp('g2', 'derivation', 'Street & City Suffix -i: Kerepesi, pesti', 'A2', ['t5', 't10'], 'Both street names (Kerepesi út) and city adjectives (pesti nép) use the -i suffix.'),
      ],
    }
  ),

  // === Post-battle fallback dialogue lines (unique per defeated encounter) ===
  'exp.egyetem.censor_defeated': hu(
    'exp.egyetem.censor_defeated',
    'A2',
    'A cenzor emberei meghátráltak — az Egyetem tér a diákoké!',
    "The censor's men have pulled back — University Square belongs to the students!",
    {
      cenzor: { lemma: 'cenzor', pos: 'noun', gloss: 'censor' },
      emberei: { lemma: 'ember', pos: 'noun', gloss: 'his men', m: [['ember', 'stem', 'person/man'], ['-ei', 'possessive', 'his (pl.)']] },
      meghátráltak: { lemma: 'meghátrál', pos: 'verb', gloss: 'they retreated', m: [['meg-', 'coverb', 'perf.'], ['hátrál', 'stem', 'step back'], ['-t', 'tense-mood', 'past'], ['-ak', 'person-agreement', '3pl']] },
      Egyetem: { lemma: 'egyetem', pos: 'noun', gloss: 'university' },
      diákoké: { lemma: 'diák', pos: 'noun', gloss: "the students'", m: [['diák', 'stem', 'student'], ['-ok', 'plural', 'pl.'], ['-é', 'derivational', 'belonging to']] },
    },
    {
      grammar: [gp('g1', 'possessive', 'Standalone Possessive -é: a diákoké', 'A2', ['t10'], 'Adding -é turns a noun into "belongs to X": a diákoké = "the students\'".')],
    }
  ),

  'exp.nyomda.krenn_defeated': hu(
    'exp.nyomda.krenn_defeated',
    'B1',
    'A nyomda szabad! A friss röplapok már a tömeg kezében vannak.',
    'The printing press is free! Fresh leaflets are already in the hands of the crowd.',
    {
      nyomda: { lemma: 'nyomda', pos: 'noun', gloss: 'printing press' },
      röplapok: { lemma: 'röplap', pos: 'noun', gloss: 'leaflets', m: [['röplap', 'stem', 'leaflet'], ['-ok', 'plural', 'pl.']] },
      tömeg: { lemma: 'tömeg', pos: 'noun', gloss: 'crowd' },
      kezében: { lemma: 'kéz', pos: 'noun', gloss: 'in the hand of', m: [['kez-', 'stem', 'hand'], ['-é', 'possessive', 'its'], ['-ben', 'case', 'in']] },
    },
    {
      grammar: [gp('g1', 'possessive', 'Vowel Shortening: kéz → kezében', 'B1', ['t11'], 'Like víz → vízben / kéz → kezében, several nouns shorten their long vowel before suffixes.')],
    }
  ),

  'exp.hajohid.guard_defeated': hu(
    'exp.hajohid.guard_defeated',
    'B1',
    'A hídi őrség félreállt; szabad az út át a Dunán Budára!',
    'The bridge guard stepped aside; the road across the Danube to Buda is open!',
    {
      hídi: { lemma: 'hídi', pos: 'adj', gloss: 'bridge (adj.)', m: [['híd', 'stem', 'bridge'], ['-i', 'derivational', 'adj.']] },
      őrség: { lemma: 'őrség', pos: 'noun', gloss: 'guard' },
      félreállt: { lemma: 'félreáll', pos: 'verb', gloss: 'stepped aside', m: [['félre-', 'coverb', 'aside'], ['áll', 'stem', 'stand'], ['-t', 'tense-mood', 'past']] },
      út: { lemma: 'út', pos: 'noun', gloss: 'road / way' },
      át: { lemma: 'át', pos: 'coverb', gloss: 'across / through' },
      Dunán: { lemma: 'Duna', pos: 'noun', gloss: 'on/across the Danube', m: [['Duná-', 'stem', 'Danube'], ['-n', 'case', 'on']] },
      Budára: { lemma: 'Buda', pos: 'noun', gloss: 'to Buda', m: [['Budá-', 'stem', 'Buda'], ['-ra', 'case', 'onto/to']] },
    },
    {
      grammar: [gp('g1', 'case-ending', 'Final Vowel Lengthening: Duna → Dunán, Buda → Budára', 'A2', ['t11', 't12'], 'Nouns ending in -a or -e lengthen it to -á/-é before case endings.')],
    }
  ),

  'exp.buda.krenn_defeated': hu(
    'exp.buda.krenn_defeated',
    'B2',
    'Krenn kapitány tisztelegve félreállt — előre a József-kaszárnyához!',
    'Captain Krenn saluted and stepped aside — onward to the Joseph Barracks!',
    {
      Krenn: { lemma: 'Krenn', pos: 'noun', gloss: 'Krenn' },
      kapitány: { lemma: 'kapitány', pos: 'noun', gloss: 'captain' },
      tisztelegve: { lemma: 'tiszteleg', pos: 'adv', gloss: 'saluting', m: [['tiszteleg', 'stem', 'salute'], ['-ve', 'derivational', 'while -ing']] },
      félreállt: { lemma: 'félreáll', pos: 'verb', gloss: 'stepped aside', m: [['félre-', 'coverb', 'aside'], ['áll', 'stem', 'stand'], ['-t', 'tense-mood', 'past']] },
      előre: { lemma: 'előre', pos: 'adv', gloss: 'forward / onward' },
      'József-kaszárnyához': { lemma: 'József-kaszárnya', pos: 'noun', gloss: 'to the Joseph Barracks', m: [['József', 'stem', 'Joseph'], ['kaszárnyá-', 'stem', 'barracks'], ['-hoz', 'case', 'to (allative)']] },
    },
    {
      grammar: [gp('g1', 'derivation', 'Adverbial Participle -va/-ve: tisztelegve', 'B2', ['t3'], 'Attaching -va/-ve turns a verb into "while doing X" — very common in narrative descriptions.')],
    }
  ),
};
