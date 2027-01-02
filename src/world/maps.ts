import type { DialogueOutcome, MapDef } from './types';

function kokardaReward(
  f: Record<string, boolean>,
  thisFlag: 'sq_kokarda_student1' | 'sq_kokarda_student2' | 'sq_kokarda_student3'
): Pick<DialogueOutcome, 'setFlag' | 'setFlags' | 'grantItem' | 'grantPartyBonus' | 'toastHu'> & { completed: boolean } {
  const otherFlags = (['sq_kokarda_student1', 'sq_kokarda_student2', 'sq_kokarda_student3'] as const).filter(
    (k) => k !== thisFlag
  );
  const others = otherFlags.reduce((acc, k) => acc + (f[k] ? 1 : 0), 0);
  if (others === 2 && !f.sq_kokarda_rewarded) {
    return {
      completed: true,
      setFlags: [thisFlag, 'sq_kokarda_rewarded'],
      grantItem: { id: 'kotszer', qty: 2 },
      grantPartyBonus: { maxHp: 10 },
      toastHu: 'Küldetés kész! +10 max HP, +2 Gyógyszer',
    };
  }
  return {
    completed: false,
    setFlag: thisFlag,
    toastHu: f[thisFlag] ? undefined : `Kokárda átadva! (${others + 1}/3)`,
  };
}

export const MAPS: Record<string, MapDef> = {
  // === 1. PILVAX KÁVÉHÁZ (A1 — Cozy warm hub, 7 NPCs, 2 secrets) ===
  pilvax: {
    id: 'pilvax',
    nameHu: 'Pilvax Kávéház',
    chapterLabel: 'I. Fejezet · Eső a Pilvaxban',
    cefrBadge: 'A1',
    theme: 'pilvax_cafe',
    isRainy: false,
    isInterior: true,
    width: 14,
    height: 10,
    layout: [
      '##############',
      '#..t......t..#',
      '#............#',
      '#.....t......#',
      '#............#',
      '#..t......t..#',
      '#............#',
      '#..t......t..#',
      '######..######',
      '######..######',
    ],
    spawn: { x: 6, y: 7 },
    npcs: [
      {
        id: 'jokai_pilvax',
        nameHu: 'Jókai Mór',
        portraitId: 'jokai',
        color: '#2F7282',
        x: 6,
        y: 2,
        markerColor: 'gold',
        hasMarker: (f) => !f.ch1_intro_done,
        dialogue: (f) => {
          if (f.ch1_intro_done) {
            return {
              lines: [
                { sentenceId: 'dlg.ch1.intro_03', speaker: 'Jókai Mór', portraitId: 'jokai', emotion: 'happy' },
              ],
            };
          }
          return {
            setFlag: 'ch1_intro_done',
            toastHu: 'Csapat: Petőfi és Júlia · Irány az Egyetem tér!',
            lines: [
              { sentenceId: 'dlg.ch1.intro_01', speaker: 'Petőfi Sándor', portraitId: 'petofi', emotion: 'confident' },
              { sentenceId: 'dlg.ch1.intro_02', speaker: 'Szendrey Júlia', portraitId: 'julia', emotion: 'neutral' },
              { sentenceId: 'dlg.ch1.intro_03', speaker: 'Jókai Mór', portraitId: 'jokai', emotion: 'happy' },
            ],
          };
        },
      },
      {
        id: 'irinyi_pilvax',
        nameHu: 'Irinyi József',
        portraitId: 'irinyi',
        color: '#6D28D9',
        x: 9,
        y: 2,
        visible: (f) => !f.won_nyomda_krenn,
        markerColor: 'gold',
        hasMarker: (f) => Boolean(f.ch1_intro_done && !f.got_matchkit),
        dialogue: (f) => ({
          setFlag: 'got_matchkit',
          grantItem: f.got_matchkit ? undefined : { id: 'gyufa', qty: 2 },
          toastHu: f.got_matchkit ? undefined : '+2 Irinyi-gyufa',
          lines: [
            { sentenceId: 'dlg.ch1.irinyi_jozsef', speaker: 'Irinyi József', portraitId: 'irinyi', emotion: 'determined' },
          ],
        }),
      },
      {
        id: 'waiter_pilvax',
        nameHu: 'Pincér',
        portraitId: 'waiter',
        color: '#70422D',
        x: 2,
        y: 2,
        dialogue: (f) => ({
          setFlag: 'got_waiter_coffee',
          grantItem: f.got_waiter_coffee ? undefined : { id: 'kave', qty: 1 },
          toastHu: f.got_waiter_coffee ? undefined : '+1 Pilvax kávé',
          lines: [
            { sentenceId: 'dlg.ch1.pilvax_order', speaker: 'Pincér', portraitId: 'waiter', emotion: 'neutral' },
          ],
        }),
      },
      {
        id: 'julia_kokarda',
        nameHu: 'Szendrey Júlia',
        portraitId: 'julia',
        color: '#436F4D',
        x: 3,
        y: 4,
        visible: (f) => !f.nemzeti_dal_heard,
        markerColor: 'cyan',
        hasMarker: (f) => Boolean(f.ch1_intro_done && !f.sq_kokarda_started),
        dialogue: () => ({
          setFlag: 'sq_kokarda_started',
          toastHu: 'Új küldetés: A három kokárda',
          lines: [
            { sentenceId: 'dlg.ch1.sq_kokarda_start', speaker: 'Szendrey Júlia', portraitId: 'julia', emotion: 'happy' },
          ],
        }),
      },
      {
        id: 'patron_pilvax',
        nameHu: 'Vendég',
        portraitId: 'citizen',
        color: '#5C4838',
        x: 11,
        y: 4,
        markerColor: 'cyan',
        hasMarker: (f) => Boolean(f.won_egyetem_tutorial && !f.sq_spy_started),
        dialogue: (f) => {
          if (f.won_nyomda_krenn) {
            return {
              lines: [
                { sentenceId: 'exp.nyomda.krenn_defeated', speaker: 'Landerer Lajos', portraitId: 'landerer', emotion: 'happy' },
              ],
            };
          }
          if (!f.won_egyetem_tutorial) {
            return {
              lines: [
                { sentenceId: 'dlg.ch1.npc_pilvax_patron', speaker: 'Vendég', portraitId: 'citizen', emotion: 'alarmed' },
              ],
            };
          }
          return {
            setFlag: 'sq_spy_started',
            toastHu: f.sq_spy_started ? undefined : 'Új küldetés: A pilvaxi üzenet',
            lines: [
              { sentenceId: 'dlg.ch1.npc_pilvax_patron', speaker: 'Vendég', portraitId: 'citizen', emotion: 'alarmed' },
              { sentenceId: 'exp.pilvax.spy_quest_start', speaker: 'Vendég', portraitId: 'citizen', emotion: 'determined' },
            ],
          };
        },
      },
      {
        id: 'reader_pilvax',
        nameHu: 'Újságolvasó',
        portraitId: 'citizen',
        color: '#4B5563',
        x: 10,
        y: 6,
        dialogue: () => ({
          lines: [
            { sentenceId: 'exp.pilvax.reader', speaker: 'Újságolvasó', portraitId: 'citizen', emotion: 'happy' },
          ],
        }),
      },
    ],
    interactables: [
      {
        id: 'pilvax_menu',
        kind: 'board',
        labelHu: 'Étlap',
        x: 1,
        y: 1,
        onInspect: () => ({
          lines: [{ sentenceId: 'exp.pilvax.menu_sign', speaker: 'Pilvax étlap', portraitId: 'waiter', emotion: 'neutral' }],
        }),
      },
      {
        id: 'secret_pilvax_manifesto',
        kind: 'sparkle',
        labelHu: 'Régi vers',
        x: 5,
        y: 4,
        visible: (f) => !f.secret_pilvax_manifesto,
        alreadyFound: (f) => Boolean(f.secret_pilvax_manifesto),
        onInspect: (f) => ({
          setFlag: 'secret_pilvax_manifesto',
          discoverSecretId: f.secret_pilvax_manifesto ? undefined : 'secret_pilvax_manifesto',
          grantPartyBonus: f.secret_pilvax_manifesto ? undefined : { maxEp: 10 },
          toastHu: f.secret_pilvax_manifesto ? undefined : 'Rejtett kincs! +10 max EP',
          lines: [{ sentenceId: 'exp.pilvax.secret_manifesto', speaker: 'Titkos lap', portraitId: 'petofi', emotion: 'happy' }],
        }),
      },
      {
        id: 'secret_pilvax_tin',
        kind: 'chest',
        labelHu: 'Kávésdoboz',
        x: 12,
        y: 1,
        alreadyFound: (f) => Boolean(f.secret_pilvax_tin),
        onInspect: (f) => ({
          setFlag: 'secret_pilvax_tin',
          discoverSecretId: f.secret_pilvax_tin ? undefined : 'secret_pilvax_tin',
          grantItem: f.secret_pilvax_tin ? undefined : { id: 'kave', qty: 2 },
          toastHu: f.secret_pilvax_tin ? undefined : 'Rejtett láda! +2 Pilvax kávé',
          lines: [{ sentenceId: 'exp.pilvax.secret_tin', speaker: 'Kávésdoboz', portraitId: 'waiter', emotion: 'happy' }],
        }),
      },
    ],
    warps: [
      { x: 6, y: 9, targetMap: 'belvaros', targetX: 7, targetY: 2, labelHu: 'Pest Belvárosa' },
      { x: 7, y: 9, targetMap: 'belvaros', targetX: 8, targetY: 2, labelHu: 'Pest Belvárosa' },
    ],
  },

  // === 2. PEST BELVÁROSA — VÁCI UTCA ÉS PIAC (A1–A2 Open Central Hub!) ===
  belvaros: {
    id: 'belvaros',
    nameHu: 'Pest Belvárosa — Piac',
    chapterLabel: 'Nyílt központ · Váci utca',
    cefrBadge: 'A2',
    theme: 'pest_march',
    isRainy: true,
    isInterior: false,
    width: 16,
    height: 12,
    layout: [
      '######..########',
      '#..............#',
      '#..t..t...t.....',
      '#...............',
      '#..t........t..#',
      '................',
      '................',
      '#..t...t....t..#',
      '#..............#',
      '#..t........#..#',
      '#...........#..#',
      '######..########',
    ],
    spawn: { x: 7, y: 2 },
    npcs: [
      {
        id: 'kofa_belvaros',
        nameHu: 'Kofa',
        portraitId: 'kofa',
        spriteKey: 'kofa',
        color: '#9F1239',
        x: 4,
        y: 3,
        dialogue: (f) => ({
          setFlag: 'got_kofa_coffee',
          grantItem: f.got_kofa_coffee ? undefined : { id: 'kave', qty: 1 },
          toastHu: f.got_kofa_coffee ? undefined : '+1 Pilvax kávé',
          lines: [
            { sentenceId: 'exp.belvaros.kofa', speaker: 'Piaci kofa', portraitId: 'kofa', emotion: 'happy' },
          ],
        }),
      },
      {
        id: 'konyvarus_belvaros',
        nameHu: 'Könyvárus',
        portraitId: 'landerer',
        color: '#78350F',
        x: 11,
        y: 3,
        dialogue: () => ({
          lines: [
            { sentenceId: 'exp.belvaros.konyvarus', speaker: 'Könyvárus', portraitId: 'landerer', emotion: 'neutral' },
          ],
        }),
      },
      {
        id: 'pek_belvaros',
        nameHu: 'Pék',
        portraitId: 'waiter',
        color: '#92400E',
        x: 4,
        y: 8,
        dialogue: () => ({
          lines: [
            { sentenceId: 'exp.belvaros.pek', speaker: 'Pékmester', portraitId: 'waiter', emotion: 'happy' },
          ],
        }),
      },
      {
        id: 'polgar_belvaros',
        nameHu: 'Polgárasszony',
        portraitId: 'kofa',
        spriteKey: 'kofa',
        color: '#6B7280',
        x: 9,
        y: 5,
        dialogue: () => ({
          lines: [
            { sentenceId: 'exp.belvaros.polgarasszony', speaker: 'Polgárasszony', portraitId: 'kofa', emotion: 'happy' },
          ],
        }),
      },
      {
        id: 'irinyi_janos',
        nameHu: 'Irinyi János',
        portraitId: 'irinyi_janos',
        spriteKey: 'irinyi_janos',
        color: '#0F766E',
        x: 13,
        y: 3,
        markerColor: 'cyan',
        hasMarker: (f) => !f.sq_irinyi_done,
        dialogue: (f) => {
          if (f.sq_irinyi_done) {
            return {
              lines: [{ sentenceId: 'exp.belvaros.irinyi_janos_done', speaker: 'Irinyi János', portraitId: 'irinyi_janos', emotion: 'happy' }],
            };
          }
          if (f.got_tube && f.got_sulfur) {
            return {
              setFlag: 'sq_irinyi_done',
              grantItem: { id: 'gyufa', qty: 3 },
              grantPartyBonus: { maxEp: 20 },
              toastHu: 'Küldetés kész! +20 max EP, +3 Gyufa',
              lines: [{ sentenceId: 'exp.belvaros.irinyi_janos_done', speaker: 'Irinyi János', portraitId: 'irinyi_janos', emotion: 'happy' }],
            };
          }
          return {
            setFlag: 'sq_irinyi_started',
            toastHu: 'Új küldetés: Irinyi János kísérlete',
            lines: [{ sentenceId: 'exp.belvaros.irinyi_janos_start', speaker: 'Irinyi János', portraitId: 'irinyi_janos', emotion: 'determined' }],
          };
        },
      },
      {
        id: 'student1_belvaros',
        nameHu: 'Fiatal diák',
        portraitId: 'student',
        color: '#436F4D',
        x: 6,
        y: 6,
        markerColor: 'cyan',
        hasMarker: (f) => Boolean(f.sq_kokarda_started && !f.sq_kokarda_student1),
        dialogue: (f) => {
          const r = kokardaReward(f, 'sq_kokarda_student1');
          return {
            setFlag: r.setFlag,
            setFlags: r.setFlags,
            grantItem: r.grantItem,
            grantPartyBonus: r.grantPartyBonus,
            toastHu: r.toastHu,
            lines: [{ sentenceId: r.completed ? 'exp.egyetem.student3_kokarda' : 'exp.belvaros.student1_kokarda', speaker: 'Fiatal diák', portraitId: 'student', emotion: 'happy' }],
          };
        },
      },
      {
        id: 'roza_secret',
        nameHu: 'Laborfalvi Róza',
        portraitId: 'roza',
        spriteKey: 'roza',
        color: '#7A2034',
        x: 10,
        y: 10,
        visible: (f) => !f.recruited_roza && !f.won_lederer_final,
        markerColor: 'cyan',
        hasMarker: (f) => !f.recruited_roza,
        dialogue: (f) => {
          if (f.got_roza_script) {
            return {
              setFlag: 'recruited_roza',
              grantPartyBonus: { maxEp: 15 },
              toastHu: 'Titkos társ csatlakozott: Laborfalvi Róza! (+15 max EP)',
              lines: [{ sentenceId: 'exp.roza.recruit', speaker: 'Laborfalvi Róza', portraitId: 'roza', emotion: 'happy' }],
            };
          }
          return {
            setFlag: 'sq_roza_started',
            toastHu: 'Titkos küldetés: A színésznő szerepkönyve',
            lines: [{ sentenceId: 'exp.roza.intro', speaker: 'Laborfalvi Róza', portraitId: 'roza', emotion: 'neutral' }],
          };
        },
      },
      {
        id: 'alley_spy',
        nameHu: 'Gyanús spicli',
        portraitId: 'spicli',
        spriteKey: 'spicli',
        color: '#374151',
        x: 13,
        y: 9,
        visible: (f) => !f.won_belvaros_spicli_csapda,
        markerColor: 'cyan',
        hasMarker: (f) => Boolean(f.board1 && f.board2 && f.board3 && !f.won_belvaros_spicli_csapda),
        dialogue: (f) => {
          if (f.board1 && f.board2 && f.board3) {
            return {
              triggerBattle: 'belvaros_spicli_csapda',
              lines: [{ sentenceId: 'exp.belvaros.alley_spy_ready', speaker: 'Metternich-spicli', portraitId: 'spicli', emotion: 'alarmed' }],
            };
          }
          return {
            lines: [{ sentenceId: 'exp.belvaros.alley_spy_locked', speaker: 'Sikátor', portraitId: 'placard', emotion: 'neutral' }],
          };
        },
      },
    ],
    interactables: [
      {
        id: 'board1',
        kind: 'board',
        labelHu: 'Titkos tábla (1/3)',
        x: 8,
        y: 7,
        alreadyFound: (f) => Boolean(f.board1),
        onInspect: (f) => ({
          setFlag: 'board1',
          toastHu: f.board1 ? undefined : 'Titkos nyom (1/3)',
          lines: [{ sentenceId: 'exp.belvaros.board1', speaker: 'Hirdetőtábla', portraitId: 'placard', emotion: 'neutral' }],
        }),
      },
      {
        id: 'tray1',
        kind: 'sparkle',
        labelHu: 'Betűláda (1/3)',
        x: 2,
        y: 9,
        visible: (f) => !f.tray1,
        onInspect: () => ({
          setFlag: 'tray1',
          toastHu: 'Betűláda megtalálva! (1/3)',
          lines: [{ sentenceId: 'exp.nyomda.tray_found', speaker: 'Betűláda', portraitId: 'apprentice', emotion: 'happy' }],
        }),
      },
      {
        id: 'varoshaza_plaque',
        kind: 'poster',
        labelHu: 'Pesti Városháza',
        x: 9,
        y: 9,
        onInspect: () => ({
          lines: [{ sentenceId: 'exp.belvaros.varoshaza', speaker: 'Pesti Városháza', portraitId: 'placard', emotion: 'happy' }],
        }),
      },
      {
        id: 'secret_belvaros_chest',
        kind: 'chest',
        labelHu: 'Rejtett láda',
        x: 1,
        y: 1,
        alreadyFound: (f) => Boolean(f.secret_belvaros_chest),
        onInspect: (f) => ({
          setFlag: 'secret_belvaros_chest',
          discoverSecretId: f.secret_belvaros_chest ? undefined : 'secret_belvaros_chest',
          grantPartyBonus: f.secret_belvaros_chest ? undefined : { atk: 3 },
          grantItem: f.secret_belvaros_chest ? undefined : { id: 'kave', qty: 1 },
          toastHu: f.secret_belvaros_chest ? undefined : 'Rejtett láda! +3 ATK',
          lines: [{ sentenceId: 'exp.belvaros.secret_alley_chest', speaker: 'Rejtett láda', portraitId: 'petofi', emotion: 'happy' }],
        }),
      },
    ],
    warps: [
      { x: 6, y: 0, targetMap: 'pilvax', targetX: 6, targetY: 8, labelHu: 'Pilvax Kávéház' },
      { x: 7, y: 0, targetMap: 'pilvax', targetX: 7, targetY: 8, labelHu: 'Pilvax Kávéház' },
      { x: 15, y: 2, targetMap: 'szinhaz', targetX: 6, targetY: 8, labelHu: 'Nemzeti Színház', requiresFlag: 'won_lederer_final', requiresFlagToastHu: 'Előbb szabadítsd ki Táncsics Mihályt a Budai Várban!' },
      { x: 15, y: 3, targetMap: 'szinhaz', targetX: 7, targetY: 8, labelHu: 'Nemzeti Színház', requiresFlag: 'won_lederer_final', requiresFlagToastHu: 'Előbb szabadítsd ki Táncsics Mihályt a Budai Várban!' },
      { x: 15, y: 5, targetMap: 'nyomda', targetX: 1, targetY: 5, labelHu: 'Hatvani utca — Nyomda' },
      { x: 15, y: 6, targetMap: 'nyomda', targetX: 1, targetY: 6, labelHu: 'Hatvani utca — Nyomda' },
      { x: 6, y: 11, targetMap: 'egyetem', targetX: 6, targetY: 1, labelHu: 'Egyetem tér' },
      { x: 7, y: 11, targetMap: 'egyetem', targetX: 7, targetY: 1, labelHu: 'Egyetem tér' },
      { x: 0, y: 5, targetMap: 'hajohid', targetX: 14, targetY: 5, labelHu: 'Duna-part és Hajóhíd' },
      { x: 0, y: 6, targetMap: 'hajohid', targetX: 14, targetY: 6, labelHu: 'Duna-part és Hajóhíd' },
    ],
  },

  // === 3. EGYETEM TÉR (A2–B1) ===
  egyetem: {
    id: 'egyetem',
    nameHu: 'Egyetem tér',
    chapterLabel: 'I. Fejezet · Diákok',
    cefrBadge: 'A2',
    theme: 'pest_march',
    isRainy: true,
    isInterior: false,
    width: 15,
    height: 11,
    layout: [
      '######..#######',
      '#..t.......t..#',
      '#.............#',
      '#...t.....t...#',
      '#.............#',
      '#..............',
      '#..............',
      '#...t.....t...#',
      '#.............#',
      '#.............#',
      '###############',
    ],
    spawn: { x: 7, y: 1 },
    npcs: [
      {
        id: 'vasvari_egyetem',
        nameHu: 'Vasvári Pál',
        portraitId: 'vasvari',
        color: '#C89A42',
        x: 6,
        y: 4,
        visible: (f) => !f.nemzeti_dal_heard,
        markerColor: 'gold',
        hasMarker: (f) => !f.won_egyetem_tutorial,
        dialogue: () => ({
          setFlag: 'vasvari_met',
          lines: [{ sentenceId: 'dlg.ch1.vasvari_join', speaker: 'Vasvári Pál', portraitId: 'vasvari', emotion: 'determined' }],
        }),
      },
      {
        id: 'student2_egyetem',
        nameHu: 'Joghallgató',
        portraitId: 'student',
        color: '#436F4D',
        x: 3,
        y: 2,
        markerColor: 'cyan',
        hasMarker: (f) => Boolean(f.sq_kokarda_started && !f.sq_kokarda_student2),
        dialogue: (f) => {
          const r = kokardaReward(f, 'sq_kokarda_student2');
          return {
            setFlag: r.setFlag,
            setFlags: r.setFlags,
            grantItem: r.grantItem,
            grantPartyBonus: r.grantPartyBonus,
            toastHu: r.toastHu,
            lines: [{ sentenceId: r.completed ? 'exp.egyetem.student3_kokarda' : 'exp.egyetem.student_law_kokarda', speaker: 'Joghallgató', portraitId: 'student', emotion: 'happy' }],
          };
        },
      },
      {
        id: 'student3_egyetem',
        nameHu: 'Orvostanhallgató',
        portraitId: 'student',
        color: '#2F7282',
        x: 12,
        y: 2,
        markerColor: 'cyan',
        hasMarker: (f) => Boolean(f.sq_kokarda_started && !f.sq_kokarda_student3),
        dialogue: (f) => {
          const r = kokardaReward(f, 'sq_kokarda_student3');
          return {
            setFlag: r.setFlag,
            setFlags: r.setFlags,
            grantItem: r.grantItem,
            grantPartyBonus: r.grantPartyBonus,
            toastHu: r.toastHu,
            lines: [{ sentenceId: r.completed ? 'exp.egyetem.student3_kokarda' : 'dlg.ch1.sq_kokarda_student', speaker: 'Orvostanhallgató', portraitId: 'student', emotion: 'happy' }],
          };
        },
      },
      {
        id: 'prof_egyetem',
        nameHu: 'Jogászprofesszor',
        portraitId: 'landerer',
        color: '#5B21B6',
        x: 10,
        y: 5,
        dialogue: () => ({
          lines: [{ sentenceId: 'exp.egyetem.prof', speaker: 'Professzor', portraitId: 'landerer', emotion: 'happy' }],
        }),
      },
      {
        id: 'med_egyetem',
        nameHu: 'Gyógyszerész-diák',
        portraitId: 'student',
        spriteKey: 'student',
        color: '#0F766E',
        x: 12,
        y: 8,
        markerColor: 'cyan',
        hasMarker: (f) => !f.got_tube,
        dialogue: (f) => ({
          setFlag: 'got_tube',
          toastHu: f.got_tube ? undefined : 'Üvegcső megszerezve! (1/2)',
          lines: [{ sentenceId: 'exp.egyetem.med_student', speaker: 'Gyógyszerész-diák', portraitId: 'student', emotion: 'happy' }],
        }),
      },
      {
        id: 'censor_egyetem',
        nameHu: 'Cenzor & Spiclik',
        portraitId: 'censor',
        color: '#7C2D12',
        x: 7,
        y: 8,
        visible: (f) => !f.won_egyetem_tutorial,
        markerColor: 'gold',
        hasMarker: (f) => !f.won_egyetem_tutorial,
        dialogue: (f) =>
          f.won_egyetem_tutorial
            ? { lines: [{ sentenceId: 'exp.egyetem.censor_defeated', speaker: 'Városi polgár', portraitId: 'citizen', emotion: 'happy' }] }
            : {
                triggerBattle: 'egyetem_tutorial',
                lines: [{ sentenceId: 'dlg.ch1.egyetem_police', speaker: 'Császári cenzor', portraitId: 'censor', emotion: 'angry' }],
              },
      },
    ],
    interactables: [
      {
        id: 'board2',
        kind: 'board',
        labelHu: 'Titkos tábla (2/3)',
        x: 1,
        y: 9,
        alreadyFound: (f) => Boolean(f.board2),
        onInspect: (f) => ({
          setFlag: 'board2',
          toastHu: f.board2 ? undefined : 'Titkos nyom (2/3)',
          lines: [{ sentenceId: 'exp.egyetem.board2', speaker: 'Hirdetőtábla', portraitId: 'placard', emotion: 'neutral' }],
        }),
      },
      {
        id: 'roza_script',
        kind: 'sparkle',
        labelHu: 'Bánk bán szerepkönyv',
        x: 13,
        y: 9,
        visible: (f) => !f.got_roza_script,
        onInspect: () => ({
          setFlags: ['got_roza_script', 'sq_roza_started'],
          toastHu: 'Megtaláltad Laborfalvi Róza szerepkönyvét!',
          lines: [{ sentenceId: 'exp.roza.script_found', speaker: 'Bánk bán szerepkönyv', portraitId: 'roza', emotion: 'neutral' }],
        }),
      },
      {
        id: 'secret_egyetem_bench',
        kind: 'sparkle',
        labelHu: 'Kiáltvány',
        x: 13,
        y: 1,
        alreadyFound: (f) => Boolean(f.secret_egyetem_bench),
        onInspect: (f) => ({
          setFlag: 'secret_egyetem_bench',
          discoverSecretId: f.secret_egyetem_bench ? undefined : 'secret_egyetem_bench',
          grantPartyBonus: f.secret_egyetem_bench ? undefined : { maxEp: 15 },
          toastHu: f.secret_egyetem_bench ? undefined : 'Rejtett kincs! +15 max EP',
          lines: [{ sentenceId: 'exp.egyetem.secret_bench', speaker: 'Kiáltvány', portraitId: 'vasvari', emotion: 'happy' }],
        }),
      },
    ],
    warps: [
      { x: 6, y: 0, targetMap: 'belvaros', targetX: 6, targetY: 10, labelHu: 'Pest Belvárosa' },
      { x: 7, y: 0, targetMap: 'belvaros', targetX: 7, targetY: 10, labelHu: 'Pest Belvárosa' },
      { x: 14, y: 5, targetMap: 'muzeum', targetX: 1, targetY: 5, labelHu: 'Múzeumkert' },
      { x: 14, y: 6, targetMap: 'muzeum', targetX: 1, targetY: 6, labelHu: 'Múzeumkert' },
    ],
  },

  // === 4. LANDERER-NYOMDA (A2–B1) ===
  nyomda: {
    id: 'nyomda',
    nameHu: 'Landerer-nyomda',
    chapterLabel: 'II. Fejezet · A nép nevében!',
    cefrBadge: 'B1',
    theme: 'pest_march',
    isRainy: false,
    isInterior: true,
    width: 15,
    height: 11,
    layout: [
      '###############',
      '#..t......t...#',
      '#.............#',
      '#..t...t...t..#',
      '#.............#',
      '...............',
      '...............',
      '#..t......t...#',
      '#...#.....#...#',
      '#.............#',
      '######..#######',
    ],
    spawn: { x: 1, y: 5 },
    npcs: [
      {
        id: 'landerer_npc',
        nameHu: 'Landerer Lajos',
        portraitId: 'landerer',
        color: '#70422D',
        x: 7,
        y: 4,
        markerColor: 'gold',
        hasMarker: (f) => Boolean(f.won_egyetem_tutorial && !f.landerer_done),
        dialogue: (f) => {
          if (f.won_nyomda_krenn) {
            return {
              lines: [
                { sentenceId: 'exp.nyomda.krenn_defeated', speaker: 'Landerer Lajos', portraitId: 'landerer', emotion: 'happy' },
              ],
            };
          }
          if (!f.won_egyetem_tutorial) {
            return {
              lines: [
                { sentenceId: 'exp.nyomda.landerer_wait', speaker: 'Landerer Lajos', portraitId: 'landerer', emotion: 'neutral' },
              ],
            };
          }
          return {
            setFlag: 'landerer_done',
            toastHu: f.landerer_done ? undefined : 'Jókai Mór csatlakozott a csapathoz!',
            lines: [
              { sentenceId: 'exp.nyomda.enter_press', speaker: 'Petőfi Sándor', portraitId: 'petofi', emotion: 'confident' },
              { sentenceId: 'dlg.ch2.landerer_quote', speaker: 'Landerer Lajos', portraitId: 'landerer', emotion: 'confident' },
              { sentenceId: 'dlg.ch2.censor_blocked', speaker: 'Jókai Mór', portraitId: 'jokai', emotion: 'alarmed' },
            ],
          };
        },
      },
      {
        id: 'apprentice_npc',
        nameHu: 'Nyomdászinas',
        portraitId: 'apprentice',
        color: '#A16207',
        x: 3,
        y: 5,
        markerColor: 'cyan',
        hasMarker: (f) => !f.sq_letters_done,
        dialogue: (f) => {
          if (f.sq_letters_done) {
            return { lines: [{ sentenceId: 'exp.nyomda.apprentice_done', speaker: 'Nyomdászinas', portraitId: 'apprentice', emotion: 'happy' }] };
          }
          if (f.tray1 && f.tray2 && f.tray3) {
            return {
              setFlag: 'sq_letters_done',
              grantItem: { id: 'gyufa', qty: 2 },
              grantPartyBonus: { ats: 3 },
              toastHu: 'Küldetés kész! +3 ATS, +2 Gyufa',
              lines: [{ sentenceId: 'exp.nyomda.apprentice_done', speaker: 'Nyomdászinas', portraitId: 'apprentice', emotion: 'happy' }],
            };
          }
          return {
            setFlag: 'sq_letters_started',
            toastHu: 'Új küldetés: A nyomdász elveszett betűi',
            lines: [{ sentenceId: 'dlg.ch2.sq_leaflets', speaker: 'Nyomdászinas', portraitId: 'apprentice', emotion: 'alarmed' }],
          };
        },
      },
      {
        id: 'typesetter_nyomda',
        nameHu: 'Öreg betűszedő',
        portraitId: 'landerer',
        color: '#5C4838',
        x: 11,
        y: 5,
        dialogue: () => ({
          lines: [{ sentenceId: 'exp.nyomda.typesetter', speaker: 'Betűszedő', portraitId: 'landerer', emotion: 'happy' }],
        }),
      },
      {
        id: 'krenn_nyomda',
        nameHu: 'Hauptmann von Krenn',
        portraitId: 'krenn',
        color: '#9B1C26',
        x: 7,
        y: 8,
        visible: (f) => Boolean(f.won_egyetem_tutorial && f.landerer_done && !f.won_nyomda_krenn),
        markerColor: 'gold',
        hasMarker: (f) => Boolean(f.won_egyetem_tutorial && f.landerer_done && !f.won_nyomda_krenn),
        dialogue: (f) =>
          f.won_nyomda_krenn
            ? { lines: [{ sentenceId: 'exp.nyomda.krenn_defeated', speaker: 'Landerer Lajos', portraitId: 'landerer', emotion: 'happy' }] }
            : {
                triggerBattle: 'nyomda_krenn',
                lines: [{ sentenceId: 'dlg.ch2.krenn_intro', speaker: 'Hauptmann von Krenn', portraitId: 'krenn', emotion: 'angry' }],
              },
      },
    ],
    interactables: [
      {
        id: 'tray2',
        kind: 'sparkle',
        labelHu: 'Betűláda (2/3)',
        x: 2,
        y: 9,
        visible: (f) => !f.tray2,
        onInspect: () => ({
          setFlag: 'tray2',
          toastHu: 'Betűláda megtalálva! (2/3)',
          lines: [{ sentenceId: 'exp.nyomda.tray_found', speaker: 'Betűláda', portraitId: 'apprentice', emotion: 'happy' }],
        }),
      },
      {
        id: 'tray3',
        kind: 'sparkle',
        labelHu: 'Betűláda (3/3)',
        x: 13,
        y: 7,
        visible: (f) => !f.tray3,
        onInspect: () => ({
          setFlag: 'tray3',
          toastHu: 'Betűláda megtalálva! (3/3)',
          lines: [{ sentenceId: 'exp.nyomda.tray_found', speaker: 'Betűláda', portraitId: 'apprentice', emotion: 'happy' }],
        }),
      },
      {
        id: 'secret_nyomda_ink',
        kind: 'chest',
        labelHu: 'Régi tintatartó',
        x: 13,
        y: 1,
        alreadyFound: (f) => Boolean(f.secret_nyomda_ink),
        onInspect: (f) => ({
          setFlag: 'secret_nyomda_ink',
          discoverSecretId: f.secret_nyomda_ink ? undefined : 'secret_nyomda_ink',
          grantPartyBonus: f.secret_nyomda_ink ? undefined : { ats: 4 },
          toastHu: f.secret_nyomda_ink ? undefined : 'Rejtett kincs! +4 ATS',
          lines: [{ sentenceId: 'exp.nyomda.secret_ink', speaker: 'Tintatartó', portraitId: 'placard', emotion: 'happy' }],
        }),
      },
    ],
    warps: [
      { x: 0, y: 5, targetMap: 'belvaros', targetX: 14, targetY: 5, labelHu: 'Pest Belvárosa' },
      { x: 0, y: 6, targetMap: 'belvaros', targetX: 14, targetY: 6, labelHu: 'Pest Belvárosa' },
      {
        x: 6,
        y: 10,
        targetMap: 'muzeum',
        targetX: 6,
        targetY: 1,
        labelHu: 'Múzeumkert',
        requiresFlag: 'won_nyomda_krenn',
        requiresFlagToastHu: 'Előbb védd meg a Landerer-nyomdát Krenn kapitánytól!',
      },
      {
        x: 7,
        y: 10,
        targetMap: 'muzeum',
        targetX: 7,
        targetY: 1,
        labelHu: 'Múzeumkert',
        requiresFlag: 'won_nyomda_krenn',
        requiresFlagToastHu: 'Előbb védd meg a Landerer-nyomdát Krenn kapitánytól!',
      },
      {
        x: 14,
        y: 5,
        targetMap: 'szinhaz',
        targetX: 1,
        targetY: 5,
        labelHu: 'Nemzeti Színház',
        requiresFlag: 'won_lederer_final',
        requiresFlagToastHu: 'A Nemzeti Színház este nyit ki — előbb szabadítsd ki Táncsicsot Budán!',
      },
      {
        x: 14,
        y: 6,
        targetMap: 'szinhaz',
        targetX: 1,
        targetY: 5,
        labelHu: 'Nemzeti Színház',
        requiresFlag: 'won_lederer_final',
        requiresFlagToastHu: 'A Nemzeti Színház este nyit ki — előbb szabadítsd ki Táncsicsot Budán!',
      },
    ],
  },

  // === 5. NEMZETI MÚZEUM ÉS MÚZEUMKERT (B1 — Split cleanly from Hajóhíd!) ===
  muzeum: {
    id: 'muzeum',
    nameHu: 'Nemzeti Múzeum — Múzeumkert',
    chapterLabel: 'III. Fejezet · Nemzeti dal',
    cefrBadge: 'B1',
    theme: 'pest_march',
    isRainy: true,
    isInterior: false,
    width: 15,
    height: 11,
    layout: [
      '######..#######',
      '##..#.....#..##',
      '#..t.......t..#',
      '#.............#',
      '#..t.......t..#',
      '..............#',
      '..............#',
      '#..t.......t..#',
      '#.............#',
      '#..t.......t..#',
      '###############',
    ],
    spawn: { x: 7, y: 2 },
    npcs: [
      {
        id: 'irinyi_museum',
        nameHu: 'Irinyi József',
        portraitId: 'irinyi',
        color: '#6D28D9',
        x: 7,
        y: 4,
        visible: (f) => Boolean(f.won_nyomda_krenn),
        markerColor: 'gold',
        hasMarker: (f) => Boolean(f.won_nyomda_krenn && !f.nemzeti_dal_heard),
        dialogue: (f) => {
          if (!f.won_nyomda_krenn) {
            return {
              lines: [
                { sentenceId: 'exp.muzeum.irinyi_wait', speaker: 'Irinyi József', portraitId: 'irinyi', emotion: 'neutral' },
              ],
            };
          }
          return {
            setFlag: 'nemzeti_dal_heard',
            toastHu: f.nemzeti_dal_heard ? undefined : 'Vasvári Pál csatlakozott a csapathoz!',
            lines: [
              { sentenceId: 'dlg.ch3.nemzeti_dal', speaker: 'Petőfi Sándor', portraitId: 'petofi', emotion: 'confident' },
              { sentenceId: 'dlg.ch3.tizenket_pont', speaker: 'Irinyi József', portraitId: 'irinyi', emotion: 'determined' },
              { sentenceId: 'dlg.ch3.bridge_status', speaker: 'Vasvári Pál', portraitId: 'vasvari', emotion: 'confident' },
            ],
          };
        },
      },
    ],
    interactables: [
      {
        id: 'board3',
        kind: 'board',
        labelHu: 'Titkos tábla (3/3)',
        x: 12,
        y: 2,
        alreadyFound: (f) => Boolean(f.board3),
        onInspect: (f) => ({
          setFlag: 'board3',
          toastHu: f.board3 ? undefined : 'Titkos nyom (3/3)! Menj a belvárosi sikátorba!',
          lines: [{ sentenceId: 'exp.hajohid.board3', speaker: 'Hirdetőtábla', portraitId: 'placard', emotion: 'neutral' }],
        }),
      },
    ],
    warps: [
      { x: 6, y: 0, targetMap: 'nyomda', targetX: 6, targetY: 9, labelHu: 'Hatvani utca — Nyomda' },
      { x: 7, y: 0, targetMap: 'nyomda', targetX: 7, targetY: 9, labelHu: 'Hatvani utca — Nyomda' },
      { x: 0, y: 5, targetMap: 'egyetem', targetX: 13, targetY: 5, labelHu: 'Egyetem tér' },
      { x: 0, y: 6, targetMap: 'egyetem', targetX: 13, targetY: 6, labelHu: 'Egyetem tér' },
    ],
  },

  // === 6. DUNA-PART & HAJÓHÍD (B2 — True East→West crossing to Buda + unfinished Lánchíd piers!) ===
  hajohid: {
    id: 'hajohid',
    nameHu: 'Duna-part és Hajóhíd',
    chapterLabel: 'III. Fejezet · Át a hajóhídon',
    cefrBadge: 'B2',
    theme: 'pest_march',
    isRainy: true,
    isInterior: false,
    width: 16,
    height: 11,
    layout: [
      'wwwwwwwww##..###',
      'wwwpwwpww......#',
      'wwwwwwwww...t..#',
      'wwwwwwwww......#',
      'bbbbbbbbb......#',
      'bbbbbbbbb.......',
      'bbbbbbbbb.......',
      'wwwwwwwww...t..#',
      'wwwwwwwww......#',
      'wwwwwwwww......#',
      'wwwwwwwww#######',
    ],
    spawn: { x: 13, y: 5 },
    npcs: [
      {
        id: 'julia_bridge',
        nameHu: 'Szendrey Júlia',
        portraitId: 'julia',
        color: '#436F4D',
        x: 11,
        y: 7,
        visible: (f) => !f.ch1_intro_done,
        dialogue: () => ({
          lines: [{ sentenceId: 'dlg.ch3.bridge_relative', speaker: 'Szendrey Júlia', portraitId: 'julia', emotion: 'sad' }],
        }),
      },
      {
        id: 'boatman_hajohid',
        nameHu: 'Dunai hajós',
        portraitId: 'citizen',
        spriteKey: 'boatman',
        color: '#1F4E5F',
        x: 13,
        y: 8,
        markerColor: 'cyan',
        hasMarker: (f) => Boolean(f.sq_irinyi_started && !f.got_sulfur),
        dialogue: () => ({
          lines: [{ sentenceId: 'exp.hajohid.boatman', speaker: 'Dunai hajós', portraitId: 'citizen', emotion: 'happy' }],
        }),
      },
      {
        id: 'guard_bridge',
        nameHu: 'Hídi őrség',
        portraitId: 'officer',
        spriteKey: 'grenadier',
        color: '#374151',
        x: 4,
        y: 5,
        visible: (f) => !f.won_hajohid_crossing,
        markerColor: 'gold',
        hasMarker: (f) => Boolean(f.nemzeti_dal_heard && !f.won_hajohid_crossing),
        dialogue: (f) =>
          !f.nemzeti_dal_heard
            ? {
                lines: [{ sentenceId: 'exp.hajohid.bridge_closed', speaker: 'Hídi tiszt', portraitId: 'officer', emotion: 'angry' }],
              }
            : f.won_hajohid_crossing
            ? { lines: [{ sentenceId: 'exp.hajohid.guard_defeated', speaker: 'Vasvári Pál', portraitId: 'vasvari', emotion: 'happy' }] }
            : {
                triggerBattle: 'hajohid_crossing',
                lines: [{ sentenceId: 'dlg.ch3.bridge_guard', speaker: 'Hídi tiszt', portraitId: 'officer', emotion: 'angry' }],
              },
      },
    ],
    interactables: [
      {
        id: 'sulfur_crate',
        kind: 'sparkle',
        labelHu: 'Kénpor',
        x: 10,
        y: 9,
        visible: (f) => !f.got_sulfur,
        onInspect: () => ({
          setFlag: 'got_sulfur',
          toastHu: 'Kénpor megszerezve! (2/2)',
          lines: [{ sentenceId: 'exp.hajohid.sulfur_pickup', speaker: 'Kénporos láda', portraitId: 'irinyi', emotion: 'happy' }],
        }),
      },
      {
        id: 'secret_hajohid_lantern',
        kind: 'chest',
        labelHu: 'Rézlámpás',
        x: 14,
        y: 1,
        alreadyFound: (f) => Boolean(f.secret_hajohid_lantern),
        onInspect: (f) => ({
          setFlag: 'secret_hajohid_lantern',
          discoverSecretId: f.secret_hajohid_lantern ? undefined : 'secret_hajohid_lantern',
          grantPartyBonus: f.secret_hajohid_lantern ? undefined : { spd: 2 },
          toastHu: f.secret_hajohid_lantern ? undefined : 'Rejtett kincs! +2 SPD',
          lines: [{ sentenceId: 'exp.hajohid.secret_lantern', speaker: 'Rézlámpás', portraitId: 'vasvari', emotion: 'happy' }],
        }),
      },
    ],
    warps: [
      { x: 15, y: 5, targetMap: 'belvaros', targetX: 1, targetY: 5, labelHu: 'Pest Belvárosa' },
      { x: 15, y: 6, targetMap: 'belvaros', targetX: 1, targetY: 6, labelHu: 'Pest Belvárosa' },
      {
        x: 0,
        y: 4,
        targetMap: 'buda_var',
        targetX: 14,
        targetY: 5,
        labelHu: 'Budai Vár',
        requiresFlag: 'won_hajohid_crossing',
        requiresFlagToastHu: 'Előbb törd át a hídi őrséget!',
      },
      {
        x: 0,
        y: 5,
        targetMap: 'buda_var',
        targetX: 14,
        targetY: 5,
        labelHu: 'Budai Vár',
        requiresFlag: 'won_hajohid_crossing',
        requiresFlagToastHu: 'Előbb törd át a hídi őrséget!',
      },
      {
        x: 0,
        y: 6,
        targetMap: 'buda_var',
        targetX: 14,
        targetY: 5,
        labelHu: 'Budai Vár',
        requiresFlag: 'won_hajohid_crossing',
        requiresFlagToastHu: 'Előbb törd át a hídi őrséget!',
      },
    ],
  },

  // === 7. BUDAI VÁR & JÓZSEF-KASZÁRNYA (B2+ — Enter from East bridgehead, climb West up Várhegy!) ===
  buda_var: {
    id: 'buda_var',
    nameHu: 'Budai Vár és Kaszárnya',
    chapterLabel: 'IV. Fejezet · Szabadság Budán',
    cefrBadge: 'B2+',
    theme: 'pest_march',
    isRainy: false,
    isInterior: false,
    width: 16,
    height: 11,
    layout: [
      '################',
      '#..t....t...#..#',
      '#..............#',
      '#...t..###..t..#',
      '#...........ss..',
      '#...........ss..',
      '#...........ss..',
      '#...t..###..t..#',
      '#..............#',
      '#...........t..#',
      '################',
    ],
    spawn: { x: 14, y: 5 },
    npcs: [
      {
        id: 'julia_buda',
        nameHu: 'Szendrey Júlia',
        portraitId: 'julia',
        color: '#436F4D',
        x: 12,
        y: 3,
        visible: (f) => !f.ch1_intro_done,
        dialogue: () => ({
          lines: [{ sentenceId: 'dlg.ch4.julia_conditional', speaker: 'Szendrey Júlia', portraitId: 'julia', emotion: 'sad' }],
        }),
      },
      {
        id: 'baker_buda',
        nameHu: 'Budai pék',
        portraitId: 'waiter',
        color: '#92400E',
        x: 11,
        y: 8,
        markerColor: 'cyan',
        hasMarker: (f) => !f.secret_buda_chest,
        dialogue: () => ({
          setFlag: 'sq_buda_key_started',
          lines: [{ sentenceId: 'exp.buda.baker_key_start', speaker: 'Budai pék', portraitId: 'waiter', emotion: 'neutral' }],
        }),
      },
      {
        id: 'guard_buda',
        nameHu: 'Magyar őr',
        portraitId: 'officer',
        spriteKey: 'hungarian_guard',
        color: '#436F4D',
        x: 6,
        y: 2,
        dialogue: () => ({
          lines: [{ sentenceId: 'exp.buda.hungarian_guard', speaker: 'Magyar őr', portraitId: 'officer', emotion: 'determined' }],
        }),
      },
      {
        id: 'krenn_buda',
        nameHu: 'Hauptmann von Krenn',
        portraitId: 'krenn',
        color: '#9B1C26',
        x: 7,
        y: 5,
        visible: (f) => !f.won_buda_krenn_rematch,
        markerColor: 'gold',
        hasMarker: (f) => !f.won_buda_krenn_rematch,
        dialogue: (f) =>
          f.won_buda_krenn_rematch
            ? { lines: [{ sentenceId: 'exp.buda.krenn_defeated', speaker: 'Szendrey Júlia', portraitId: 'julia', emotion: 'confident' }] }
            : {
                triggerBattle: 'buda_krenn_rematch',
                lines: [{ sentenceId: 'dlg.ch4.krenn_rematch', speaker: 'Hauptmann von Krenn', portraitId: 'krenn', emotion: 'angry' }],
              },
      },
      {
        id: 'lederer_buda',
        nameHu: 'Lederer tábornok',
        portraitId: 'lederer',
        color: '#7F1D1D',
        x: 2,
        y: 5,
        visible: (f) => !f.won_lederer_final,
        markerColor: 'gold',
        hasMarker: (f) => Boolean(f.won_buda_krenn_rematch && !f.won_lederer_final),
        dialogue: (f) => {
          if (!f.won_buda_krenn_rematch) {
            return {
              toastHu: 'Előbb Hauptmann von Krenn-nel kell szembenézned!',
              lines: [{ sentenceId: 'dlg.ch4.lederer_pre_krenn', speaker: 'Ignaz Lederer tábornok', portraitId: 'lederer', emotion: 'angry' }],
            };
          }
          return {
            triggerBattle: 'lederer_final',
            lines: [{ sentenceId: 'dlg.ch4.lederer_boss', speaker: 'Ignaz Lederer tábornok', portraitId: 'lederer', emotion: 'angry' }],
          };
        },
      },
      {
        id: 'tancsics_buda',
        nameHu: 'Táncsics Mihály',
        portraitId: 'tancsics',
        color: '#436F4D',
        x: 2,
        y: 5,
        visible: (f) => Boolean(f.won_lederer_final && !f.game_completed),
        markerColor: 'gold',
        hasMarker: (f) => Boolean(f.won_lederer_final && !f.game_completed),
        dialogue: () => ({
          warpTo: { mapId: 'szinhaz', x: 6, y: 6 },
          lines: [{ sentenceId: 'dlg.ch4.tancsics_free', speaker: 'Táncsics Mihály', portraitId: 'tancsics', emotion: 'happy' }],
        }),
      },
    ],
    interactables: [
      {
        id: 'buda_key',
        kind: 'key',
        labelHu: 'Rézkulcs',
        x: 14,
        y: 1,
        visible: (f) => !f.got_buda_key,
        onInspect: () => ({
          setFlag: 'got_buda_key',
          toastHu: 'Rézkulcs megtalálva!',
          lines: [{ sentenceId: 'exp.buda.key_found', speaker: 'Rézkulcs', portraitId: 'petofi', emotion: 'happy' }],
        }),
      },
      {
        id: 'secret_buda_chest',
        kind: 'chest',
        labelHu: 'Zárt láda',
        x: 1,
        y: 9,
        alreadyFound: (f) => Boolean(f.secret_buda_chest),
        onInspect: (f) => {
          if (!f.got_buda_key) {
            return {
              lines: [{ sentenceId: 'exp.buda.locked_chest_need_key', speaker: 'Zárt láda', portraitId: 'waiter', emotion: 'neutral' }],
            };
          }
          return {
            setFlag: 'secret_buda_chest',
            discoverSecretId: f.secret_buda_chest ? undefined : 'secret_buda_chest',
            grantPartyBonus: f.secret_buda_chest ? undefined : { startCp: 15 },
            grantItem: f.secret_buda_chest ? undefined : { id: 'kave', qty: 2 },
            toastHu: f.secret_buda_chest ? undefined : 'Rejtett láda! +15 kezdő CP',
            lines: [{ sentenceId: 'exp.buda.locked_chest_open', speaker: 'Kinyitott láda', portraitId: 'petofi', emotion: 'happy' }],
          };
        },
      },
      {
        id: 'buda_poster',
        kind: 'poster',
        labelHu: 'Budai kiáltvány',
        x: 1,
        y: 1,
        onInspect: () => ({
          lines: [{ sentenceId: 'exp.buda.poster', speaker: 'Kiáltvány', portraitId: 'petofi', emotion: 'determined' }],
        }),
      },
    ],
    warps: [
      { x: 15, y: 4, targetMap: 'hajohid', targetX: 1, targetY: 5, labelHu: 'Dunai Hajóhíd' },
      { x: 15, y: 5, targetMap: 'hajohid', targetX: 1, targetY: 5, labelHu: 'Dunai Hajóhíd' },
      { x: 15, y: 6, targetMap: 'hajohid', targetX: 1, targetY: 5, labelHu: 'Dunai Hajóhíd' },
    ],
  },

  // === 8. NEMZETI SZÍNHÁZ — EPILÓGUS (B2+) ===
  szinhaz: {
    id: 'szinhaz',
    nameHu: 'Nemzeti Színház',
    chapterLabel: 'Epilógus · Bánk bán',
    cefrBadge: 'B2+',
    theme: 'victory_fanfare',
    isRainy: false,
    isInterior: true,
    width: 14,
    height: 10,
    layout: [
      '##############',
      '#..t......t..#',
      '#............#',
      '#............#',
      '.............#',
      '.............#',
      '#..t......t..#',
      '#............#',
      '######..######',
      '######..######',
    ],
    spawn: { x: 6, y: 6 },
    npcs: [
      {
        id: 'roza_epilogue',
        nameHu: 'Laborfalvi Róza',
        portraitId: 'roza',
        color: '#7A2034',
        x: 6,
        y: 3,
        markerColor: 'gold',
        hasMarker: (f) => !f.game_completed,
        dialogue: () => ({
          setFlag: 'game_completed',
          toastHu: 'Március 15. szabad! Gratulálunk!',
          lines: [
            { sentenceId: 'dlg.ch4.roza_curtain', speaker: 'Laborfalvi Róza', portraitId: 'roza', emotion: 'confident' },
            { sentenceId: 'dlg.ch4.szinhaz_epilogue', speaker: 'Laborfalvi Róza', portraitId: 'roza', emotion: 'happy' },
          ],
        }),
      },
      {
        id: 'tancsics_szinhaz',
        nameHu: 'Táncsics Mihály',
        portraitId: 'tancsics',
        color: '#374151',
        x: 9,
        y: 4,
        dialogue: () => ({
          lines: [{ sentenceId: 'dlg.ch4.tancsics_theater', speaker: 'Táncsics Mihály', portraitId: 'tancsics', emotion: 'happy' }],
        }),
      },
    ],
    interactables: [
      {
        id: 'secret_szinhaz_playbill',
        kind: 'poster',
        labelHu: 'Bánk bán műsorfüzet',
        x: 2,
        y: 3,
        alreadyFound: (f) => Boolean(f.secret_szinhaz_playbill),
        onInspect: (f) => ({
          setFlag: 'secret_szinhaz_playbill',
          discoverSecretId: f.secret_szinhaz_playbill ? undefined : 'secret_szinhaz_playbill',
          toastHu: f.secret_szinhaz_playbill ? undefined : 'Rejtett emlék megtalálva!',
          lines: [{ sentenceId: 'exp.szinhaz.playbill', speaker: 'Műsorfüzet', portraitId: 'roza', emotion: 'happy' }],
        }),
      },
    ],
    warps: [
      { x: 0, y: 4, targetMap: 'nyomda', targetX: 13, targetY: 5, labelHu: 'Hatvani utca — Nyomda' },
      { x: 0, y: 5, targetMap: 'nyomda', targetX: 13, targetY: 5, labelHu: 'Hatvani utca — Nyomda' },
      { x: 6, y: 9, targetMap: 'belvaros', targetX: 14, targetY: 2, labelHu: 'Pest Belvárosa' },
      { x: 7, y: 9, targetMap: 'belvaros', targetX: 14, targetY: 3, labelHu: 'Pest Belvárosa' },
    ],
  },
};

export function getCurrentObjective(flags: Record<string, boolean>, mapId?: string): string {
  if (!flags.ch1_intro_done) return 'Beszélj Jókaival a Pilvaxban!';
  if (!flags.won_egyetem_tutorial) {
    if (flags.vasvari_met) {
      return mapId === 'egyetem'
        ? 'Győzd le a cenzort az Egyetem téren!'
        : 'Térj vissza az Egyetem térre és győzd le a cenzort!';
    }
    return mapId === 'egyetem'
      ? 'Beszélj Vasvárival, majd győzd le a cenzort!'
      : 'Menj az Egyetem térre (Belváros → dél)!';
  }
  if (!flags.landerer_done) {
    return mapId === 'nyomda'
      ? 'Beszélj Landerer Lajossal a nyomdában!'
      : 'Menj a Landerer-nyomdába (Belváros → kelet)!';
  }
  if (!flags.won_nyomda_krenn) return 'Szállj szembe Krenn kapitánnyal!';
  if (!flags.nemzeti_dal_heard) {
    return mapId === 'muzeum'
      ? 'Beszélj Irinyi Józseffel a Múzeumkertben!'
      : 'Menj a Múzeumkertbe (Nyomda → dél)!';
  }
  if (!flags.won_hajohid_crossing) {
    if (mapId === 'hajohid') return 'Törd át a hídi őrséget nyugat felé!';
    if (mapId === 'muzeum') return 'Kelj át a Dunai hajóhídon (Belváros → nyugat)!';
    return 'Kelj át nyugat felé a Dunai hajóhídon!';
  }
  if (!flags.won_buda_krenn_rematch) return 'Győzd le Krenn kapitányt a Budai Várban!';
  if (!flags.won_lederer_final) {
    return mapId === 'buda_var'
      ? 'Szabadítsd ki Táncsicsot (Lederer tábornok)!'
      : 'Szabadítsd ki Táncsicsot (Lederer)!';
  }
  if (!flags.game_completed) {
    return mapId === 'buda_var'
      ? 'Beszélj Táncsics Mihállyal a várban!'
      : 'Beszélj Laborfalvi Rózával a Nemzeti Színházban!';
  }
  return 'Szabad Pest-Buda! Fedezd fel a mellékküldetéseket!';
}
