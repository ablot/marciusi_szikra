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

export function saveToSlot(key: keyof typeof SAVE_KEYS, data: SaveSlotData): void {
  try {
    window.localStorage.setItem(SAVE_KEYS[key], JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function loadFromSlot(key: keyof typeof SAVE_KEYS): SaveSlotData | null {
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
  const candidates = (['auto', 'slot1', 'slot2', 'slot3'] as const)
    .map((k) => loadFromSlot(k))
    .filter((d): d is SaveSlotData => d !== null);
  if (candidates.length === 0) return null;
  return candidates.sort((a, b) => b.savedAt - a.savedAt)[0];
}
