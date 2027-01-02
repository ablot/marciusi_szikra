import { useSyncExternalStore } from 'react';
import { audioEngine } from '@/audio/audioEngine';
import { sfx } from '@/audio/sfx';
import { createBattleState } from '@/combat/battleEngine';
import { ENCOUNTERS } from '@/combat/data/encounters';
import {
  getPartyLevel,
  getRecruitedPartyIds,
  inferLegacyPartyXp,
  PRACTICE_PARTY_LEVEL,
} from '@/combat/progression';
import type { BattleState } from '@/combat/types';
import { MAPS } from '@/world/maps';
import { SIDE_QUESTS } from '@/world/quests';
import type { SpriteDir } from '@/art/assetManager';
import type { DialogueOutcome, InteractableDef, MapDef, MapId, NpcDef, PartyStatBonuses, WarpDef } from '@/world/types';
import { getLatestSave, loadFromSlot, saveToSlot, type SaveSlotData } from './saveManager';

export type GameMode = 'title' | 'explore' | 'combat';

export interface ActiveDialogue extends DialogueOutcome {
  lineIndex: number;
}

export interface GameSnapshot {
  mode: GameMode;
  mapId: MapId;
  playerX: number;
  playerY: number;
  prevPlayerX: number;
  prevPlayerY: number;
  playerFacing: SpriteDir;
  lastMoveAt: number;
  visitedMaps: MapId[];
  flags: Record<string, boolean>;
  inventory: Record<string, number>;
  discoveredSecrets: string[];
  partyBonuses: PartyStatBonuses;
  partyXp: number;
  activeDialogue: ActiveDialogue | null;
  battle: BattleState | null;
  isPracticeBattle: boolean;
  practiceReturnMode: 'title' | 'explore';
  preBattleInventory: Record<string, number> | null;
  preBattleEncounterId: string | null;
  lastVictorySummary: {
    battleId: string;
    xpGain: number;
    oldLevel: number;
    newLevel: number;
    items: Record<string, number>;
  } | null;
  epilogueModalOpen: boolean;
  muted: boolean;
  tipDismissed: boolean;
  toast: string | null;
}

const emptyBonuses = (): PartyStatBonuses => ({
  maxHp: 0,
  maxEp: 0,
  atk: 0,
  ats: 0,
  spd: 0,
  startCp: 0,
});

const emptyInventory = (): Record<string, number> => ({ kave: 0, kotszer: 0, gyufa: 0 });

const PRACTICE_INVENTORY: Record<string, number> = { kave: 3, kotszer: 2, gyufa: 2 };

const initialState: GameSnapshot = {
  mode: 'title',
  mapId: 'pilvax',
  playerX: 6,
  playerY: 7,
  prevPlayerX: 6,
  prevPlayerY: 7,
  playerFacing: 'S',
  lastMoveAt: 0,
  visitedMaps: ['pilvax'],
  flags: {},
  inventory: emptyInventory(),
  discoveredSecrets: [],
  partyBonuses: emptyBonuses(),
  partyXp: 0,
  activeDialogue: null,
  battle: null,
  isPracticeBattle: false,
  practiceReturnMode: 'explore',
  preBattleInventory: null,
  preBattleEncounterId: null,
  lastVictorySummary: null,
  epilogueModalOpen: false,
  muted: audioEngine.isMuted(),
  tipDismissed: false,
  toast: null,
};

let state: GameSnapshot = { ...initialState };
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

function setState(patch: Partial<GameSnapshot>): void {
  state = { ...state, ...patch };
  emit();
}

let toastTimer: number | null = null;
let lastDialogueAdvanceAt = 0;
function showToast(msg: string): void {
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  setState({ toast: msg });
  toastTimer = window.setTimeout(() => {
    setState({ toast: null });
    toastTimer = null;
  }, 2600);
}

function migrateSave(save: SaveSlotData): {
  mapId: MapId;
  playerX: number;
  playerY: number;
  visitedMaps: MapId[];
} {
  const map = MAPS[save.mapId] ?? MAPS.pilvax;
  let px = save.playerX;
  let py = save.playerY;
  // Old saves used inverted East-West layouts for hajohid & buda_var
  if (save.mapTopologyRev !== 2 && (map.id === 'hajohid' || map.id === 'buda_var')) {
    px = map.width - 1 - px;
  }
  const ch = map.layout[py]?.[px] ?? '#';
  if (px < 0 || px >= map.width || py < 0 || py >= map.height || ch === '#' || ch === 'w' || ch === 't' || ch === 'p') {
    px = map.spawn.x;
    py = map.spawn.y;
  }

  const visited = new Set<MapId>(save.visitedMaps ?? []);
  visited.add('pilvax');
  visited.add(map.id);
  const f = save.flags ?? {};
  if (f.ch1_intro_done || f.sq_kokarda_student1 || f.board1) visited.add('belvaros');
  if (f.vasvari_met || f.won_egyetem_tutorial || f.board2 || f.got_roza_script) visited.add('egyetem');
  if (f.landerer_done || f.won_nyomda_krenn || f.tray2 || f.tray3) visited.add('nyomda');
  if (f.nemzeti_dal_heard || f.board3) visited.add('muzeum');
  if (f.nemzeti_dal_heard || f.won_hajohid_crossing || f.got_sulfur) visited.add('hajohid');
  if (f.won_hajohid_crossing || f.won_buda_krenn_rematch || f.sq_buda_key_started) visited.add('buda_var');
  if (f.won_lederer_final || f.game_completed) visited.add('szinhaz');

  return { mapId: map.id, playerX: px, playerY: py, visitedMaps: Array.from(visited) };
}

function autoSave(): void {
  const map = MAPS[state.mapId];
  saveToSlot('auto', {
    version: 1,
    savedAt: Date.now(),
    mapId: state.mapId,
    playerX: state.playerX,
    playerY: state.playerY,
    flags: state.flags,
    inventory: state.inventory,
    discoveredSecrets: state.discoveredSecrets,
    partyBonuses: state.partyBonuses,
    partyXp: state.partyXp,
    visitedMaps: state.visitedMaps,
    mapTopologyRev: 2,
    chapterLabel: map?.chapterLabel ?? 'Pilvax',
  });
}

function mergeBonuses(cur: PartyStatBonuses, add?: Partial<PartyStatBonuses>): PartyStatBonuses {
  if (!add) return cur;
  return {
    maxHp: cur.maxHp + (add.maxHp ?? 0),
    maxEp: cur.maxEp + (add.maxEp ?? 0),
    atk: cur.atk + (add.atk ?? 0),
    ats: cur.ats + (add.ats ?? 0),
    spd: cur.spd + (add.spd ?? 0),
    startCp: cur.startCp + (add.startCp ?? 0),
  };
}

export type FacingTarget =
  | { kind: 'npc'; npc: NpcDef; x: number; y: number }
  | { kind: 'interactable'; inter: InteractableDef; x: number; y: number }
  | { kind: 'warp'; warp: WarpDef; x: number; y: number }
  | null;

const FACING_DELTA: Record<SpriteDir, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
  E: { dx: 1, dy: 0 },
};

/** Returns the NPC, interactable, or warp directly in front of (x, y) along `facing`. */
export function getFacingTarget(
  map: MapDef,
  x: number,
  y: number,
  facing: SpriteDir,
  flags: Record<string, boolean>
): FacingTarget {
  const { dx, dy } = FACING_DELTA[facing] ?? FACING_DELTA.S;
  const fx = x + dx;
  const fy = y + dy;
  const npc = map.npcs.find((n) => (!n.visible || n.visible(flags)) && n.x === fx && n.y === fy);
  if (npc) return { kind: 'npc', npc, x: fx, y: fy };
  const inter = map.interactables.find((i) => (!i.visible || i.visible(flags)) && i.x === fx && i.y === fy);
  if (inter) return { kind: 'interactable', inter, x: fx, y: fy };
  const warp = map.warps.find((w) => w.x === fx && w.y === fy);
  if (warp) return { kind: 'warp', warp, x: fx, y: fy };
  return null;
}

/** BFS shortest path on overworld map */
export function findWalkPath(mapId: MapId, sx: number, sy: number, tx: number, ty: number): Array<{ x: number; y: number }> {
  const map = MAPS[mapId];
  if (!map) return [];
  const key = (x: number, y: number) => `${x},${y}`;
  const blocked = (x: number, y: number) => {
    if (x < 0 || x >= map.width || y < 0 || y >= map.height) return true;
    const ch = map.layout[y]?.[x] ?? '#';
    if (ch === '#' || ch === 'w' || ch === 't' || ch === 'p') return true;
    if (x === tx && y === ty) return false;
    if (map.npcs.some((n) => (!n.visible || n.visible(state.flags)) && n.x === x && n.y === y)) return true;
    if (
      map.interactables.some(
        (i) =>
          (i.kind === 'board' || i.kind === 'chest' || i.kind === 'poster') &&
          (!i.visible || i.visible(state.flags)) &&
          i.x === x &&
          i.y === y
      )
    ) {
      return true;
    }
    return false;
  };
  const q: Array<{ x: number; y: number }> = [{ x: sx, y: sy }];
  const prev = new Map<string, { x: number; y: number } | null>();
  prev.set(key(sx, sy), null);
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  while (q.length > 0) {
    const cur = q.shift()!;
    if (cur.x === tx && cur.y === ty) break;
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = key(nx, ny);
      if (prev.has(k) || blocked(nx, ny)) continue;
      prev.set(k, cur);
      q.push({ x: nx, y: ny });
    }
  }
  const destKey = key(tx, ty);
  if (!prev.has(destKey)) return [];
  const out: Array<{ x: number; y: number }> = [];
  let p: { x: number; y: number } | null | undefined = { x: tx, y: ty };
  while (p && !(p.x === sx && p.y === sy)) {
    out.unshift(p);
    p = prev.get(key(p.x, p.y));
  }
  return out;
}

export const gameStore = {
  getSnapshot: () => state,
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },

  startNewGame(): void {
    audioEngine.unlock();
    sfx.confirm();
    const map = MAPS.pilvax;
    audioEngine.setTheme(map.theme);
    setState({
      mode: 'explore',
      mapId: 'pilvax',
      playerX: map.spawn.x,
      playerY: map.spawn.y,
      prevPlayerX: map.spawn.x,
      prevPlayerY: map.spawn.y,
      playerFacing: 'S',
      visitedMaps: ['pilvax'],
      flags: {},
      inventory: emptyInventory(),
      discoveredSecrets: [],
      partyBonuses: emptyBonuses(),
      partyXp: 0,
      activeDialogue: null,
      battle: null,
      isPracticeBattle: false,
      practiceReturnMode: 'explore',
      preBattleInventory: null,
      preBattleEncounterId: null,
      lastVictorySummary: null,
      epilogueModalOpen: false,
    });
    autoSave();
    this.interactNpc('jokai_pilvax');
  },

  continueGame(): void {
    const save = getLatestSave();
    if (!save) {
      this.startNewGame();
      return;
    }
    audioEngine.unlock();
    sfx.confirm();
    const m = migrateSave(save);
    const map = MAPS[m.mapId] ?? MAPS.pilvax;
    audioEngine.setTheme(map.theme);
    setState({
      mode: 'explore',
      mapId: map.id,
      playerX: m.playerX,
      playerY: m.playerY,
      prevPlayerX: m.playerX,
      prevPlayerY: m.playerY,
      visitedMaps: m.visitedMaps,
      flags: { ...save.flags },
      inventory: { ...save.inventory },
      discoveredSecrets: save.discoveredSecrets ? [...save.discoveredSecrets] : [],
      partyBonuses: save.partyBonuses ? { ...emptyBonuses(), ...save.partyBonuses } : emptyBonuses(),
      partyXp:
        typeof save.partyXp === 'number'
          ? save.partyXp
          : inferLegacyPartyXp(save.flags ?? {}, save.discoveredSecrets?.length ?? 0),
      activeDialogue: null,
      battle: null,
      isPracticeBattle: false,
      practiceReturnMode: 'explore',
      preBattleInventory: null,
      preBattleEncounterId: null,
      lastVictorySummary: null,
      epilogueModalOpen: false,
    });
  },

  startQuickBattle(
    encounterId = 'egyetem_tutorial',
    opts?: { practice?: boolean; returnTo?: 'title' | 'explore' }
  ): void {
    audioEngine.unlock();
    sfx.confirm();
    const enc = ENCOUNTERS[encounterId] ?? ENCOUNTERS.egyetem_tutorial;
    audioEngine.setTheme(enc.theme);
    const isPractice = Boolean(opts?.practice);
    const partyIds = isPractice
      ? state.flags.recruited_roza
        ? ['petofi', 'julia', 'jokai', 'vasvari', 'roza']
        : ['petofi', 'julia', 'jokai', 'vasvari']
      : getRecruitedPartyIds(state.flags);
    const invSnapshot = isPractice ? { ...PRACTICE_INVENTORY } : { ...state.inventory };
    const battleLevel = isPractice ? PRACTICE_PARTY_LEVEL : getPartyLevel(state.partyXp);
    setState({
      mode: 'combat',
      battle: createBattleState(
        enc,
        partyIds,
        invSnapshot,
        18480315 + Math.floor(Math.random() * 100),
        state.partyBonuses,
        battleLevel
      ),
      activeDialogue: null,
      preBattleInventory: invSnapshot,
      preBattleEncounterId: encounterId,
      lastVictorySummary: null,
      isPracticeBattle: isPractice,
      practiceReturnMode: opts?.returnTo ?? (state.mode === 'title' ? 'title' : 'explore'),
    });
  },

  retryBattle(): void {
    const encounterId = state.preBattleEncounterId ?? state.battle?.battleId ?? 'egyetem_tutorial';
    const inv = state.preBattleInventory ? { ...state.preBattleInventory } : { ...state.inventory };
    audioEngine.unlock();
    sfx.confirm();
    const enc = ENCOUNTERS[encounterId] ?? ENCOUNTERS.egyetem_tutorial;
    audioEngine.setTheme(enc.theme);
    const partyIds = state.isPracticeBattle
      ? state.flags.recruited_roza
        ? ['petofi', 'julia', 'jokai', 'vasvari', 'roza']
        : ['petofi', 'julia', 'jokai', 'vasvari']
      : getRecruitedPartyIds(state.flags);
    const battleLevel = state.isPracticeBattle ? PRACTICE_PARTY_LEVEL : getPartyLevel(state.partyXp);
    setState({
      mode: 'combat',
      battle: createBattleState(
        enc,
        partyIds,
        inv,
        18480315 + Math.floor(Math.random() * 100),
        state.partyBonuses,
        battleLevel
      ),
      activeDialogue: null,
    });
  },

  closeEpilogueModal(): void {
    setState({ epilogueModalOpen: false });
  },

  returnToTitle(): void {
    sfx.cancel();
    audioEngine.setTheme('pilvax_cafe');
    setState({
      mode: 'title',
      activeDialogue: null,
      battle: null,
      isPracticeBattle: false,
      practiceReturnMode: 'explore',
      preBattleInventory: null,
      preBattleEncounterId: null,
      lastVictorySummary: null,
      epilogueModalOpen: false,
    });
  },

  toggleMute(): void {
    audioEngine.unlock();
    const next = !state.muted;
    audioEngine.setMuted(next);
    setState({ muted: next });
  },

  dismissTip(): void {
    setState({ tipDismissed: true });
  },

  showToast(msg: string): void {
    showToast(msg);
  },

  movePlayer(dx: number, dy: number): boolean {
    if (state.mode !== 'explore' || state.activeDialogue) return false;
    const map = MAPS[state.mapId];
    if (!map) return false;
    const nx = state.playerX + dx;
    const ny = state.playerY + dy;
    const facing: SpriteDir = dy < 0 ? 'N' : dy > 0 ? 'S' : dx < 0 ? 'W' : 'E';
    if (nx < 0 || nx >= map.width || ny < 0 || ny >= map.height) {
      setState({ playerFacing: facing });
      return false;
    }

    const ch = map.layout[ny]?.[nx] ?? '#';
    if (ch === '#' || ch === 'w' || ch === 't' || ch === 'p') {
      setState({ playerFacing: facing });
      return false;
    }

    const warp = map.warps.find((w) => w.x === nx && w.y === ny);
    if (warp) {
      if (warp.requiresFlag && !state.flags[warp.requiresFlag]) {
        setState({ playerFacing: facing });
        showToast(warp.requiresFlagToastHu ?? 'Ez az út még zárva van!');
        return false;
      }
      this.warpTo(warp.targetMap, warp.targetX, warp.targetY);
      return true;
    }

    const npc = map.npcs.find((n) => (!n.visible || n.visible(state.flags)) && n.x === nx && n.y === ny);
    if (npc) {
      setState({ playerFacing: facing });
      return false;
    }

    const inter = map.interactables.find((i) => i.x === nx && i.y === ny && (!i.visible || i.visible(state.flags)));
    if (inter) {
      setState({ playerFacing: facing });
      return false;
    }

    sfx.move();
    setState({
      prevPlayerX: state.playerX,
      prevPlayerY: state.playerY,
      playerX: nx,
      playerY: ny,
      playerFacing: facing,
      lastMoveAt: typeof performance !== 'undefined' ? performance.now() : Date.now(),
    });
    return true;
  },

  warpTo(mapId: MapId, x: number, y: number): void {
    const map = MAPS[mapId];
    if (!map) return;
    sfx.confirm();
    audioEngine.setTheme(map.theme);
    const nextVisited = state.visitedMaps.includes(mapId)
      ? state.visitedMaps
      : [...state.visitedMaps, mapId];
    setState({
      mapId,
      playerX: x,
      playerY: y,
      prevPlayerX: x,
      prevPlayerY: y,
      playerFacing: 'S',
      visitedMaps: nextVisited,
      activeDialogue: null,
    });
    autoSave();
    showToast(`→ ${map.nameHu}`);
  },

  interactNearest(): void {
    if (state.mode !== 'explore' || state.activeDialogue) return;
    const map = MAPS[state.mapId];
    if (!map) return;
    let target = getFacingTarget(map, state.playerX, state.playerY, state.playerFacing, state.flags);
    if (!target) {
      // Auto-face forgivingly toward an adjacent NPC (preferring quest markers) or interactable
      const dirs: Array<[SpriteDir, number, number]> = [
        ['N', 0, -1],
        ['S', 0, 1],
        ['W', -1, 0],
        ['E', 1, 0],
      ];
      let best: { dir: SpriteDir; target: NonNullable<FacingTarget>; prio: number } | null = null;
      for (const [dir, dx, dy] of dirs) {
        const fx = state.playerX + dx;
        const fy = state.playerY + dy;
        const npc = map.npcs.find((n) => (!n.visible || n.visible(state.flags)) && n.x === fx && n.y === fy);
        if (npc) {
          const prio = npc.hasMarker?.(state.flags) ? 3 : 2;
          if (!best || prio > best.prio) {
            best = { dir, target: { kind: 'npc', npc, x: fx, y: fy }, prio };
          }
          continue;
        }
        const inter = map.interactables.find((i) => (!i.visible || i.visible(state.flags)) && i.x === fx && i.y === fy);
        if (inter && (!best || 1 > best.prio)) {
          best = { dir, target: { kind: 'interactable', inter, x: fx, y: fy }, prio: 1 };
        }
      }
      if (best) {
        setState({ playerFacing: best.dir });
        target = best.target;
      }
    }
    if (!target) return;
    if (target.kind === 'npc') {
      this.interactNpc(target.npc.id);
      return;
    }
    if (target.kind === 'interactable') {
      this.inspectInteractable(target.inter.id);
      return;
    }
    if (target.kind === 'warp') {
      if (target.warp.requiresFlag && !state.flags[target.warp.requiresFlag]) {
        showToast(target.warp.requiresFlagToastHu ?? 'Ez az út még zárva van!');
        return;
      }
      this.warpTo(target.warp.targetMap, target.warp.targetX, target.warp.targetY);
    }
  },

  interactNpc(npcId: string): void {
    const map = MAPS[state.mapId];
    const npc = map?.npcs.find((n) => n.id === npcId);
    if (!npc) return;
    sfx.confirm();
    const res = npc.dialogue(state.flags);
    setState({ activeDialogue: { ...res, lineIndex: 0 } });
  },

  inspectInteractable(id: string): void {
    const map = MAPS[state.mapId];
    const it = map?.interactables.find((i) => i.id === id);
    if (!it) return;
    sfx.heal();
    const res = it.onInspect(state.flags);
    setState({ activeDialogue: { ...res, lineIndex: 0 } });
  },

  prevDialogue(): void {
    const dlg = state.activeDialogue;
    if (!dlg || dlg.lineIndex <= 0) return;
    sfx.move();
    setState({ activeDialogue: { ...dlg, lineIndex: dlg.lineIndex - 1 } });
  },

  advanceDialogue(): void {
    const dlg = state.activeDialogue;
    if (!dlg) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastDialogueAdvanceAt < 180) return;
    lastDialogueAdvanceAt = now;
    sfx.move();
    if (dlg.lineIndex + 1 < dlg.lines.length) {
      setState({ activeDialogue: { ...dlg, lineIndex: dlg.lineIndex + 1 } });
      return;
    }

    const nextFlags = { ...state.flags };
    if (dlg.setFlag) nextFlags[dlg.setFlag] = true;
    if (dlg.setFlags) dlg.setFlags.forEach((f) => (nextFlags[f] = true));

    const nextInv = dlg.grantItem
      ? {
          ...state.inventory,
          [dlg.grantItem.id]: (state.inventory[dlg.grantItem.id] ?? 0) + dlg.grantItem.qty,
        }
      : state.inventory;

    const nextSecrets =
      dlg.discoverSecretId && !state.discoveredSecrets.includes(dlg.discoverSecretId)
        ? [...state.discoveredSecrets, dlg.discoverSecretId]
        : state.discoveredSecrets;

    let xpGain = 0;
    if (dlg.discoverSecretId && !state.discoveredSecrets.includes(dlg.discoverSecretId)) {
      xpGain += 15;
    }
    for (const q of SIDE_QUESTS) {
      if (!q.isDone(state.flags) && q.isDone(nextFlags)) {
        xpGain += 35;
      }
    }
    const prevLevel = getPartyLevel(state.partyXp);
    const nextXp = state.partyXp + xpGain;
    const nextLevel = getPartyLevel(nextXp);

    const nextBonuses = mergeBonuses(state.partyBonuses, dlg.grantPartyBonus);
    const justCompleted = !state.flags.game_completed && Boolean(nextFlags.game_completed);

    setState({
      activeDialogue: null,
      flags: nextFlags,
      inventory: nextInv,
      discoveredSecrets: nextSecrets,
      partyBonuses: nextBonuses,
      partyXp: nextXp,
      ...(justCompleted ? { epilogueModalOpen: true } : {}),
    });

    if (nextLevel > prevLevel) {
      const lvlMsg = `Szintlépés! ${nextLevel}. szint! 🎉`;
      showToast(dlg.toastHu ? `${dlg.toastHu} · ${lvlMsg}` : lvlMsg);
    } else if (dlg.toastHu) {
      showToast(dlg.toastHu);
    }
    autoSave();

    if (dlg.triggerBattle) {
      this.startQuickBattle(dlg.triggerBattle);
    } else if (dlg.warpTo) {
      this.warpTo(dlg.warpTo.mapId, dlg.warpTo.x, dlg.warpTo.y);
    }
  },

  mutateBattle(mutator: (b: BattleState) => void): void {
    if (!state.battle) return;
    const prevPhase = state.battle.phase;
    const clone: BattleState = structuredClone(state.battle);
    mutator(clone);
    const ended =
      prevPhase !== clone.phase && (clone.phase === 'VICTORY' || clone.phase === 'DEFEAT');
    if (ended && toastTimer !== null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }

    if (prevPhase !== 'VICTORY' && clone.phase === 'VICTORY' && !state.isPracticeBattle) {
      const enc = ENCOUNTERS[clone.battleId];
      const alreadyWon = Boolean(state.flags[`won_${clone.battleId}`]);
      const nextFlags = { ...state.flags, [`won_${clone.battleId}`]: true };
      const nextInv = { ...clone.inventory };
      const rewardItems: Record<string, number> = {};
      let nextBonuses = state.partyBonuses;
      const oldLevel = getPartyLevel(state.partyXp);
      let xpGain = 0;
      let nextXp = state.partyXp;
      if (enc) {
        for (const [k, v] of Object.entries(enc.victoryRewards.items)) {
          if (v > 0) {
            nextInv[k] = (nextInv[k] ?? 0) + v;
            rewardItems[k] = v;
          }
        }
        if (!alreadyWon) {
          xpGain = enc.victoryRewards.xp;
          nextXp += xpGain;
        }
        if (clone.battleId === 'belvaros_spicli_csapda' && !alreadyWon) {
          nextBonuses = mergeBonuses(nextBonuses, { atk: 4, ats: 4 });
        }
      }
      const newLevel = getPartyLevel(nextXp);
      setState({
        battle: clone,
        flags: nextFlags,
        inventory: nextInv,
        partyBonuses: nextBonuses,
        partyXp: nextXp,
        lastVictorySummary: {
          battleId: clone.battleId,
          xpGain,
          oldLevel,
          newLevel,
          items: rewardItems,
        },
        toast: null,
      });
      autoSave();
      return;
    }

    setState({ battle: clone, ...(ended ? { toast: null } : {}) });
  },

  finishBattle(victory: boolean): void {
    const b = state.battle;
    if (!b) return;
    if (state.isPracticeBattle) {
      const returnMode = state.practiceReturnMode;
      const map = MAPS[state.mapId] ?? MAPS.pilvax;
      audioEngine.setTheme(returnMode === 'title' ? 'pilvax_cafe' : map.theme);
      setState({
        mode: returnMode,
        battle: null,
        lastVictorySummary: null,
        isPracticeBattle: false,
        practiceReturnMode: 'explore',
        preBattleInventory: null,
        preBattleEncounterId: null,
      });
      return;
    }

    const savedSummary =
      victory && state.lastVictorySummary?.battleId === b.battleId
        ? state.lastVictorySummary
        : null;

    let nextFlags = state.flags;
    let nextInv = state.inventory;
    let nextBonuses = state.partyBonuses;
    let prevLevel = getPartyLevel(state.partyXp);
    let nextXp = state.partyXp;
    let nextLevel = prevLevel;

    if (savedSummary) {
      prevLevel = savedSummary.oldLevel;
      nextLevel = savedSummary.newLevel;
    } else {
      const enc = ENCOUNTERS[b.battleId];
      nextFlags = victory ? { ...state.flags, [`won_${b.battleId}`]: true } : state.flags;
      nextInv = victory
        ? { ...b.inventory }
        : state.preBattleInventory
        ? { ...state.preBattleInventory }
        : { ...state.inventory };
      if (victory && enc) {
        for (const [k, v] of Object.entries(enc.victoryRewards.items)) {
          nextInv[k] = (nextInv[k] ?? 0) + v;
        }
        if (!state.flags[`won_${b.battleId}`]) {
          nextXp += enc.victoryRewards.xp;
        }
        if (b.battleId === 'belvaros_spicli_csapda' && !state.flags[`won_${b.battleId}`]) {
          nextBonuses = mergeBonuses(nextBonuses, { atk: 4, ats: 4 });
        }
      }
      nextLevel = getPartyLevel(nextXp);
    }

    const map = MAPS[state.mapId] ?? MAPS.pilvax;
    audioEngine.setTheme(map.theme);
    setState({
      mode: 'explore',
      battle: null,
      flags: nextFlags,
      inventory: nextInv,
      partyBonuses: nextBonuses,
      partyXp: nextXp,
      isPracticeBattle: false,
      practiceReturnMode: 'explore',
      preBattleInventory: null,
      preBattleEncounterId: null,
      lastVictorySummary: null,
    });
    if (victory) {
      autoSave();
    }
    if (victory && b.battleId === 'lederer_final') {
      showToast('Táncsics Mihály kiszabadult! Beszélj vele a várban!');
    } else if (victory && b.battleId === 'belvaros_spicli_csapda') {
      showToast('Titkos győzelem! +4 ATK, +4 ATS');
    } else if (victory && nextLevel > prevLevel) {
      showToast(`Szintlépés! ${nextLevel}. szint! 🎉`);
    } else if (victory) {
      showToast('Győzelem! 🎉');
    }
  },

  saveManual(slot: 'slot1' | 'slot2' | 'slot3'): void {
    const map = MAPS[state.mapId];
    saveToSlot(slot, {
      version: 1,
      savedAt: Date.now(),
      mapId: state.mapId,
      playerX: state.playerX,
      playerY: state.playerY,
      flags: state.flags,
      inventory: state.inventory,
      discoveredSecrets: state.discoveredSecrets,
      partyBonuses: state.partyBonuses,
      partyXp: state.partyXp,
      visitedMaps: state.visitedMaps,
      mapTopologyRev: 2,
      chapterLabel: map?.chapterLabel ?? 'Pilvax',
    });
    sfx.confirm();
    showToast('Mentve!');
  },

  loadManual(slot: 'auto' | 'slot1' | 'slot2' | 'slot3'): boolean {
    const s = loadFromSlot(slot);
    if (!s) return false;
    audioEngine.unlock();
    sfx.confirm();
    const m = migrateSave(s);
    const map = MAPS[m.mapId] ?? MAPS.pilvax;
    audioEngine.setTheme(map.theme);
    setState({
      mode: 'explore',
      mapId: map.id,
      playerX: m.playerX,
      playerY: m.playerY,
      prevPlayerX: m.playerX,
      prevPlayerY: m.playerY,
      visitedMaps: m.visitedMaps,
      flags: { ...s.flags },
      inventory: { ...s.inventory },
      discoveredSecrets: s.discoveredSecrets ? [...s.discoveredSecrets] : [],
      partyBonuses: s.partyBonuses ? { ...emptyBonuses(), ...s.partyBonuses } : emptyBonuses(),
      partyXp:
        typeof s.partyXp === 'number'
          ? s.partyXp
          : inferLegacyPartyXp(s.flags ?? {}, s.discoveredSecrets?.length ?? 0),
      activeDialogue: null,
      battle: null,
      isPracticeBattle: false,
      practiceReturnMode: 'explore',
      preBattleInventory: null,
      preBattleEncounterId: null,
      lastVictorySummary: null,
      epilogueModalOpen: false,
    });
    showToast('Betöltve!');
    return true;
  },
};

export function useGameStore(): GameSnapshot {
  return useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot, gameStore.getSnapshot);
}
