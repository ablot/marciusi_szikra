import { nextRng } from './rng';
import type { ATEntry, BattleState, CombatUnit, TurnBonusDef, TurnBonusType } from './types';

export const TURN_BONUSES: Record<TurnBonusType, TurnBonusDef> = {
  crit: { type: 'crit', nameId: 'bonus.crit', shortLabel: 'KRIT', weight: 25, colorHex: '#DC2626' },
  hp_heal: { type: 'hp_heal', nameId: 'bonus.hp_heal', shortLabel: 'HP+', weight: 22, colorHex: '#16A34A' },
  ep_charge: { type: 'ep_charge', nameId: 'bonus.ep_charge', shortLabel: 'EP+', weight: 18, colorHex: '#2563EB' },
  zero_cost: { type: 'zero_cost', nameId: 'bonus.zero_cost', shortLabel: '0K', weight: 15, colorHex: '#0891B2' },
  atk_up: { type: 'atk_up', nameId: 'bonus.atk_up', shortLabel: 'ERŐ', weight: 15, colorHex: '#D97706' },
  cp_boost: { type: 'cp_boost', nameId: 'bonus.cp_boost', shortLabel: 'CP+', weight: 5, colorHex: '#CA8A04' },
};

const BONUS_LIST = Object.values(TURN_BONUSES);
const TOTAL_WEIGHT = BONUS_LIST.reduce((acc, b) => acc + b.weight, 0);

export function getStatMod(unit: CombatUnit, stat: 'atk' | 'def' | 'spd'): number {
  let mod = 0;
  for (const s of unit.statuses) {
    const val = s.tier === 2 ? 0.5 : 0.25;
    if (s.type === `${stat}_up`) mod += val;
    if (s.type === `${stat}_down`) mod -= val;
  }
  return Math.max(-0.5, Math.min(0.5, mod));
}

export function computeEffectiveSPD(unit: CombatUnit): number {
  const mult = 1 + getStatMod(unit, 'spd');
  return Math.max(10, Math.round(unit.baseStats.spd * mult));
}

export function computeATDelay(baseDelay: number, effectiveSPD: number): number {
  if (baseDelay <= 0) return 0;
  return Math.max(1, Math.round((baseDelay * 100) / Math.max(1, effectiveSPD)));
}

export function rollNextBonus(
  rngState: number,
  prevNonNull: TurnBonusType | null
): { bonus: TurnBonusType | null; nextState: number } {
  const rChance = nextRng(rngState);
  if (rChance.value >= 0.35) {
    return { bonus: null, nextState: rChance.nextState };
  }
  let state = rChance.nextState;
  for (let tries = 0; tries < 4; tries++) {
    const rPick = nextRng(state);
    state = rPick.nextState;
    let cursor = rPick.value * TOTAL_WEIGHT;
    for (const def of BONUS_LIST) {
      cursor -= def.weight;
      if (cursor <= 0) {
        if (def.type !== prevNonNull || tries === 3) {
          return { bonus: def.type, nextState: state };
        }
        break;
      }
    }
  }
  return { bonus: 'crit', nextState: state };
}

export function ensureTurnBonusQueue(state: BattleState, minLen = 12): void {
  while (state.turnBonusQueue.length < minLen) {
    const lastNonNull = [...state.turnBonusQueue].reverse().find((b) => b !== null) ?? null;
    const rolled = rollNextBonus(state.rngState, lastNonNull);
    state.rngState = rolled.nextState;
    state.turnBonusQueue.push(rolled.bonus);
  }
}

interface SimUnit {
  id: string;
  at: number;
  isCasting: boolean;
  spd: number;
  faction: 'ally' | 'enemy';
  seed: number;
  castRecDelay: number;
}

function pickNextSimUnit(sim: SimUnit[], pendingSBreakId: string | null): SimUnit {
  if (pendingSBreakId) {
    const s = sim.find((u) => u.id === pendingSBreakId);
    if (s) return s;
  }
  const sorted = [...sim].sort((a, b) => {
    if (a.at !== b.at) return a.at - b.at;
    if (a.isCasting !== b.isCasting) return a.isCasting ? -1 : 1;
    if (a.spd !== b.spd) return b.spd - a.spd;
    if (a.faction !== b.faction) return a.faction === 'ally' ? -1 : 1;
    return a.seed - b.seed;
  });
  return sorted[0];
}

export function pickNextTurnUnit(state: BattleState): CombatUnit | null {
  const living = Object.values(state.units).filter((u) => u.alive);
  if (living.length === 0) return null;
  if (state.pendingSBreakUnitId && state.units[state.pendingSBreakUnitId]?.alive) {
    return state.units[state.pendingSBreakUnitId];
  }
  const sorted = [...living].sort((a, b) => {
    if (a.at !== b.at) return a.at - b.at;
    const ac = a.casting !== null;
    const bc = b.casting !== null;
    if (ac !== bc) return ac ? -1 : 1;
    const aspd = computeEffectiveSPD(a);
    const bspd = computeEffectiveSPD(b);
    if (aspd !== bspd) return bspd - aspd;
    if (a.faction !== b.faction) return a.faction === 'ally' ? -1 : 1;
    return a.turnOrderSeed - b.turnOrderSeed;
  });
  return sorted[0];
}

export interface HypotheticalAction {
  actorId: string;
  firstAT: number;
  startsCast?: boolean;
  castRecDelay?: number;
  delayAddedByUnitId?: Record<string, number>;
  impedeUnitIds?: string[];
}

export function simulateATSlots(
  state: BattleState,
  count = 8,
  hypothetical?: HypotheticalAction
): ATEntry[] {
  const living = Object.values(state.units).filter((u) => u.alive);
  if (living.length === 0) return [];

  const sim: SimUnit[] = living.map((u) => ({
    id: u.id,
    at: u.at,
    isCasting: u.casting !== null,
    spd: computeEffectiveSPD(u),
    faction: u.faction,
    seed: u.turnOrderSeed,
    castRecDelay: u.casting?.recoveryDelay ?? 22,
  }));

  if (hypothetical?.delayAddedByUnitId) {
    for (const [uid, add] of Object.entries(hypothetical.delayAddedByUnitId)) {
      const su = sim.find((u) => u.id === uid);
      if (su && add > 0) su.at += add;
    }
  }
  if (hypothetical?.impedeUnitIds) {
    for (const uid of hypothetical.impedeUnitIds) {
      const su = sim.find((u) => u.id === uid);
      if (su && su.isCasting) {
        su.isCasting = false;
        su.at = computeATDelay(25, su.spd);
      }
    }
  }

  const out: ATEntry[] = [];
  let actorFirstHandled = false;
  let elapsed = 0;
  const hasActiveSlotZero = state.activeUnitId !== null;

  for (let slot = 0; slot < count; slot++) {
    const isSlotZeroActive = slot === 0 && hasActiveSlotZero;
    const picked =
      slot === 0 && state.pendingSBreakUnitId
        ? pickNextSimUnit(sim, state.pendingSBreakUnitId)
        : isSlotZeroActive
        ? sim.find((u) => u.id === state.activeUnitId) ?? pickNextSimUnit(sim, null)
        : pickNextSimUnit(sim, null);

    const delta = slot === 0 && state.pendingSBreakUnitId ? 0 : Math.max(0, picked.at);
    elapsed += delta;
    for (const u of sim) {
      if (u.id !== picked.id || delta === 0) {
        u.at = Math.max(0, u.at - delta);
      }
    }

    const bonus =
      slot === 0 && hasActiveSlotZero
        ? state.activeTurnBonus
        : state.turnBonusQueue[hasActiveSlotZero ? slot - 1 : slot] ?? null;

    out.push({
      slotIndex: slot,
      unitId: picked.id,
      projectedAT: elapsed,
      isCasting: picked.isCasting,
      bonus,
    });

    if (hypothetical && picked.id === hypothetical.actorId && !actorFirstHandled) {
      actorFirstHandled = true;
      picked.at = hypothetical.firstAT;
      picked.isCasting = Boolean(hypothetical.startsCast);
      if (hypothetical.castRecDelay) picked.castRecDelay = hypothetical.castRecDelay;
    } else if (picked.isCasting) {
      picked.isCasting = false;
      picked.at = computeATDelay(picked.castRecDelay, picked.spd);
    } else {
      picked.at = computeATDelay(30, picked.spd);
    }
  }

  return out;
}

export function computeATPreview(state: BattleState, hypothetical?: HypotheticalAction): ATEntry[] {
  const baseline = simulateATSlots(state, 8);
  if (!hypothetical) return baseline;
  const proj = simulateATSlots(state, 8, hypothetical);

  // Compute slot shift per unit's earliest occurrence
  return proj.map((entry) => {
    const baseIdx = baseline.findIndex((b) => b.unitId === entry.unitId);
    const deltaFromBaseline =
      baseIdx >= 0 && entry.slotIndex !== baseIdx ? entry.slotIndex - baseIdx : 0;
    return {
      ...entry,
      deltaFromBaseline: deltaFromBaseline || undefined,
    };
  });
}
