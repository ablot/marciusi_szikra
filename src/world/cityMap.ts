import { MAPS } from './maps';
import type { MapId } from './types';

export interface CityMapNode {
  id: MapId;
  shortLabelHu: string;
  timeHu: string;
  x: number; // 0..1000 on public/assets/maps/pest_buda_1848.webp
  y: number; // 0..720
  side: 'buda' | 'duna' | 'pest';
  descSentenceId: string;
}

/** Exact coordinates calibrated directly against Gustav Emich's 1850 Plan von Ofen und Pest (rotated North-Up). */
export const CITY_MAP_NODES: CityMapNode[] = [
  { id: 'pilvax',   shortLabelHu: 'Pilvax',          timeHu: '08:00', x: 518, y: 345, side: 'pest', descSentenceId: 'map.desc.pilvax' },
  { id: 'belvaros', shortLabelHu: 'Belváros',        timeHu: '08:30', x: 468, y: 392, side: 'pest', descSentenceId: 'map.desc.belvaros' },
  { id: 'egyetem',  shortLabelHu: 'Egyetem tér',     timeHu: '09:00', x: 502, y: 488, side: 'pest', descSentenceId: 'map.desc.egyetem' },
  { id: 'nyomda',   shortLabelHu: 'Nyomda',          timeHu: '10:00', x: 558, y: 430, side: 'pest', descSentenceId: 'map.desc.nyomda' },
  { id: 'muzeum',   shortLabelHu: 'Múzeumkert',      timeHu: '15:00', x: 662, y: 565, side: 'pest', descSentenceId: 'map.desc.muzeum' },
  { id: 'hajohid',  shortLabelHu: 'Hajóhíd',         timeHu: '16:30', x: 375, y: 195, side: 'duna', descSentenceId: 'map.desc.hajohid' },
  { id: 'buda_var', shortLabelHu: 'Budai Vár',       timeHu: '17:30', x: 240, y: 120, side: 'buda', descSentenceId: 'map.desc.buda_var' },
  { id: 'szinhaz',  shortLabelHu: 'Nemzeti Színház', timeHu: '19:30', x: 666, y: 445, side: 'pest', descSentenceId: 'map.desc.szinhaz' },
];

/** Historical chronological March 15, 1848 route polyline connecting landmarks */
export const MARCH_15_ROUTE: MapId[] = [
  'pilvax',
  'egyetem',
  'nyomda',
  'muzeum',
  'belvaros',
  'hajohid',
  'buda_var',
  'szinhaz',
];

export function getCityNode(id: MapId): CityMapNode {
  return CITY_MAP_NODES.find((n) => n.id === id) ?? CITY_MAP_NODES[0];
}

export function getMainObjectiveMapId(flags: Record<string, boolean>): MapId | null {
  if (!flags.ch1_intro_done) return 'pilvax';
  if (!flags.won_egyetem_tutorial) return 'egyetem';
  if (!flags.landerer_done || !flags.won_nyomda_krenn) return 'nyomda';
  if (!flags.nemzeti_dal_heard) return 'muzeum';
  if (!flags.won_hajohid_crossing) return 'hajohid';
  if (!flags.won_buda_krenn_rematch || !flags.won_lederer_final) return 'buda_var';
  if (!flags.game_completed) return 'szinhaz';
  return null;
}

export function getDistrictQuestCount(mapId: MapId, flags: Record<string, boolean>): number {
  const map = MAPS[mapId];
  if (!map) return 0;
  let count = 0;
  for (const npc of map.npcs) {
    if (npc.visible && !npc.visible(flags)) continue;
    if (npc.markerColor === 'cyan' && npc.hasMarker?.(flags)) count++;
  }
  for (const it of map.interactables) {
    if (it.visible && !it.visible(flags)) continue;
    if (it.alreadyFound?.(flags)) continue;
    if (it.id.startsWith('board') || it.id.startsWith('tray') || it.id === 'sulfur_crate' || it.id === 'buda_key' || it.id === 'roza_script') {
      count++;
    }
  }
  return count;
}

export function getDistrictSecrets(mapId: MapId, discoveredSecrets: string[]): { found: number; total: number } {
  const map = MAPS[mapId];
  if (!map) return { found: 0, total: 0 };
  const secretIds = map.interactables
    .filter((i) => i.id.startsWith('secret_'))
    .map((i) => i.id);
  const found = secretIds.filter((id) => discoveredSecrets.includes(id)).length;
  return { found, total: secretIds.length };
}

export function canFastTravelTo(
  mapId: MapId,
  visitedMaps: MapId[],
  flags: Record<string, boolean>
): boolean {
  if (!visitedMaps.includes(mapId)) return false;
  if (mapId === 'buda_var' && !flags.won_hajohid_crossing && !visitedMaps.includes('buda_var')) return false;
  if (mapId === 'szinhaz' && !flags.won_lederer_final && !visitedMaps.includes('szinhaz')) return false;
  return true;
}
