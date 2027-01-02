import { importLearnerJson } from '@/language/learnerStorage';
import type { LearnerStoreState } from '@/language/types';
import type { MapId, PartyStatBonuses } from '@/world/types';

export interface SaveSlotData {
  version: 1;
  savedAt: number;
  mapId: MapId;
  playerX: number;
  playerY: number;
  flags: Record<string, boolean>;
  inventory: Record<string, number>;
  discoveredSecrets?: string[];
  partyBonuses?: PartyStatBonuses;
  partyXp?: number;
  visitedMaps?: MapId[];
  mapTopologyRev?: 2;
  chapterLabel: string;
}

export const SAVE_KEYS = {
  auto: 'magyar1848_save_auto',
  slot1: 'magyar1848_save_1',
  slot2: 'magyar1848_save_2',
  slot3: 'magyar1848_save_3',
} as const;

export type SaveSlotKey = keyof typeof SAVE_KEYS;

export const SAVE_SLOT_KEYS: readonly SaveSlotKey[] = ['auto', 'slot1', 'slot2', 'slot3'];

export interface FullBackupData {
  format: 'marciusi-szikra-backup';
  version: 1;
  exportedAt: number;
  saves: Partial<Record<SaveSlotKey, SaveSlotData>>;
  learner?: LearnerStoreState;
}

export type FullBackupImportResult =
  | { ok: true; importedSlots: SaveSlotKey[]; importedLearner?: LearnerStoreState }
  | { ok: false; error: string };

export function saveToSlot(key: SaveSlotKey, data: SaveSlotData): void {
  try {
    window.localStorage.setItem(SAVE_KEYS[key], JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function loadFromSlot(key: SaveSlotKey): SaveSlotData | null {
  try {
    const raw = window.localStorage.getItem(SAVE_KEYS[key]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveSlotData;
    return parsed?.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

export function getLatestSave(): SaveSlotData | null {
  const candidates = SAVE_SLOT_KEYS
    .map((k) => loadFromSlot(k))
    .filter((d): d is SaveSlotData => d !== null);
  if (candidates.length === 0) return null;
  return candidates.sort((a, b) => b.savedAt - a.savedAt)[0];
}

function isValidSaveSlotData(data: unknown): data is SaveSlotData {
  if (!data || typeof data !== 'object') return false;
  const d = data as Partial<SaveSlotData>;
  return (
    d.version === 1 &&
    typeof d.savedAt === 'number' &&
    Number.isFinite(d.savedAt) &&
    typeof d.mapId === 'string' &&
    typeof d.playerX === 'number' &&
    typeof d.playerY === 'number' &&
    typeof d.chapterLabel === 'string' &&
    typeof d.flags === 'object' &&
    d.flags !== null &&
    !Array.isArray(d.flags) &&
    typeof d.inventory === 'object' &&
    d.inventory !== null &&
    !Array.isArray(d.inventory)
  );
}

export function exportFullBackup(learner?: LearnerStoreState): string {
  const saves: Partial<Record<SaveSlotKey, SaveSlotData>> = {};
  for (const key of SAVE_SLOT_KEYS) {
    const slot = loadFromSlot(key);
    if (slot) saves[key] = slot;
  }
  const bundle: FullBackupData = {
    format: 'marciusi-szikra-backup',
    version: 1,
    exportedAt: Date.now(),
    saves,
    ...(learner ? { learner } : {}),
  };
  return JSON.stringify(bundle, null, 2);
}

export function importFullBackup(raw: string): FullBackupImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Hibás JSON formátum.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Érvénytelen mentésfájl.' };
  }

  const obj = parsed as Record<string, unknown>;

  // Legacy Szótár-only backup compatibility
  if (obj.schemaVersion === 1 && typeof obj.entries === 'object' && obj.entries !== null && !obj.format) {
    const learnerRes = importLearnerJson(raw);
    if (!learnerRes.ok) return learnerRes;
    return { ok: true, importedSlots: [], importedLearner: learnerRes.state };
  }

  if (obj.format !== 'marciusi-szikra-backup' || obj.version !== 1) {
    return { ok: false, error: 'Nem felismert mentésformátum vagy verzió.' };
  }

  const savesObj = obj.saves;
  if (!savesObj || typeof savesObj !== 'object' || Array.isArray(savesObj)) {
    return { ok: false, error: 'Hiányzó vagy sérült mentési adatok.' };
  }

  const validSlots: Array<[SaveSlotKey, SaveSlotData]> = [];
  for (const key of SAVE_SLOT_KEYS) {
    const candidate = (savesObj as Record<string, unknown>)[key];
    if (candidate === undefined || candidate === null) continue;
    if (!isValidSaveSlotData(candidate)) {
      return { ok: false, error: `Sérült mentési hely (${key}).` };
    }
    validSlots.push([key, candidate]);
  }

  let importedLearner: LearnerStoreState | undefined;
  if (obj.learner !== undefined && obj.learner !== null) {
    const learnerRes = importLearnerJson(JSON.stringify(obj.learner));
    if (!learnerRes.ok) {
      return { ok: false, error: learnerRes.error };
    }
    importedLearner = learnerRes.state;
  }

  if (validSlots.length === 0 && !importedLearner) {
    return { ok: false, error: 'A fájl nem tartalmaz mentést.' };
  }

  for (const [key, data] of validSlots) {
    saveToSlot(key, data);
  }

  return {
    ok: true,
    importedSlots: validSlots.map(([key]) => key),
    importedLearner,
  };
}

export function downloadJsonFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
