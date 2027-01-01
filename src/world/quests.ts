export interface SideQuestDef {
  id: string;
  titleHu: string;
  cefr: 'A1' | 'A2' | 'B1' | 'B2';
  locationHintHu: string;
  rewardHu: string;
  isActive: (flags: Record<string, boolean>) => boolean;
  isDone: (flags: Record<string, boolean>) => boolean;
  progress: (flags: Record<string, boolean>) => string;
}

export const SIDE_QUESTS: SideQuestDef[] = [
  {
    id: 'sq_kokarda',
    titleHu: 'A három kokárda',
    cefr: 'A1',
    locationHintHu: 'Júlia (Pilvax) → Belváros & Egyetem tér diákjai',
    rewardHu: '+2 Gyógyszer, +10 max HP',
    isActive: (f) => Boolean(f.sq_kokarda_started || f.sq_kokarda_student1 || f.sq_kokarda_student2 || f.sq_kokarda_student3),
    isDone: (f) => Boolean(f.sq_kokarda_student1 && f.sq_kokarda_student2 && f.sq_kokarda_student3),
    progress: (f) =>
      `${Number(Boolean(f.sq_kokarda_student1)) + Number(Boolean(f.sq_kokarda_student2)) + Number(Boolean(f.sq_kokarda_student3))}/3`,
  },
  {
    id: 'sq_letters',
    titleHu: 'A nyomdász elveszett betűi',
    cefr: 'A2',
    locationHintHu: 'Nyomdászinas (Nyomda) → 3 betűláda Pesten',
    rewardHu: '+2 Irinyi-gyufa, +3 ATS',
    isActive: (f) => Boolean(f.sq_letters_started || f.tray1 || f.tray2 || f.tray3),
    isDone: (f) => Boolean(f.sq_letters_done),
    progress: (f) =>
      `${Number(Boolean(f.tray1)) + Number(Boolean(f.tray2)) + Number(Boolean(f.tray3))}/3`,
  },
  {
    id: 'sq_spy',
    titleHu: 'A pilvaxi üzenet (Titkos csata!)',
    cefr: 'B1',
    locationHintHu: 'Vendég (Pilvax) → 3 titkos tábla (Belváros, Egyetem, Múzeumkert) → Belvárosi sikátor',
    rewardHu: '+4 ATK, +4 ATS, +2 Gyufa, +2 Gyógyszer',
    isActive: (f) => Boolean(f.sq_spy_started || f.board1 || f.board2 || f.board3),
    isDone: (f) => Boolean(f.won_belvaros_spicli_csapda),
    progress: (f) =>
      `${Number(Boolean(f.board1)) + Number(Boolean(f.board2)) + Number(Boolean(f.board3))}/3`,
  },
  {
    id: 'sq_irinyi',
    titleHu: 'Irinyi János kísérlete',
    cefr: 'B1',
    locationHintHu: 'Irinyi János (Belváros) → Egyetem labor & Duna-part',
    rewardHu: '+3 Irinyi-gyufa, +20 max EP',
    isActive: (f) => Boolean(f.sq_irinyi_started || f.got_tube || f.got_sulfur),
    isDone: (f) => Boolean(f.sq_irinyi_done),
    progress: (f) => `${Number(Boolean(f.got_tube)) + Number(Boolean(f.got_sulfur))}/2`,
  },
  {
    id: 'sq_buda_key',
    titleHu: 'Buda titkos kulcsa',
    cefr: 'B2',
    locationHintHu: 'Budai pék → Északi várfal mögött → Zárt láda',
    rewardHu: '+35 kezdő CP, +2 Kávé',
    isActive: (f) => Boolean(f.sq_buda_key_started || f.got_buda_key),
    isDone: (f) => Boolean(f.secret_buda_chest),
    progress: (f) => (f.secret_buda_chest ? 'Kész' : f.got_buda_key ? 'Kulcs megvan!' : '0/1'),
  },
  {
    id: 'sq_roza',
    titleHu: 'A színésznő szerepkönyve (Titkos társ!)',
    cefr: 'B1',
    locationHintHu: 'Laborfalvi Róza (Belváros déli sarok) ↔ Egyetem tér',
    rewardHu: 'Új játszható hős: Laborfalvi Róza + 15 max EP',
    isActive: (f) => Boolean(f.sq_roza_started || f.got_roza_script),
    isDone: (f) => Boolean(f.recruited_roza),
    progress: (f) => (f.recruited_roza ? 'Csatlakozott!' : f.got_roza_script ? 'Könyv megvan!' : '0/1'),
  },
];

export const TOTAL_SECRETS = 8;

export const SECRET_LABELS: Array<{ id: string; labelHu: string; mapHu: string }> = [
  { id: 'secret_pilvax_manifesto', labelHu: 'Régi vers az asztal alatt', mapHu: 'Pilvax' },
  { id: 'secret_pilvax_tin', labelHu: 'Kávésdoboz a sarokban', mapHu: 'Pilvax' },
  { id: 'secret_belvaros_chest', labelHu: 'Rejtett láda a piac mögött', mapHu: 'Belváros' },
  { id: 'secret_egyetem_bench', labelHu: 'Kézzel írott kiáltvány', mapHu: 'Egyetem tér' },
  { id: 'secret_nyomda_ink', labelHu: 'Régi tintatartó', mapHu: 'Nyomda' },
  { id: 'secret_hajohid_lantern', labelHu: 'Dunai rézlámpás', mapHu: 'Duna-part' },
  { id: 'secret_buda_chest', labelHu: 'Az őrség zárt ládája', mapHu: 'Budai Vár' },
  { id: 'secret_szinhaz_playbill', labelHu: 'Bánk bán műsorfüzet', mapHu: 'Nemzeti Színház' },
];
