import { computeATDelay, computeEffectiveSPD, getStatMod } from './atBar';
import { hasBarricadeProtection, manhattan } from './grid';
import type { BattleGrid, CombatUnit, SkillDef, StatusType, TurnBonusType } from './types';

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

export function effStat(unit: CombatUnit, stat: 'atk' | 'def' | 'ats' | 'adf' | 'dex' | 'eva'): number {
  if (stat === 'atk') return Math.max(5, Math.round(unit.baseStats.atk * (1 + getStatMod(unit, 'atk'))));
  if (stat === 'ats') return Math.max(5, Math.round(unit.baseStats.ats * (1 + getStatMod(unit, 'atk'))));
  if (stat === 'def') {
    const confPen = unit.statuses.some((s) => s.type === 'confuse') ? -0.2 : 0;
    return Math.max(2, Math.round(unit.baseStats.def * (1 + Math.max(-0.5, getStatMod(unit, 'def') + confPen))));
  }
  if (stat === 'adf') return Math.max(2, Math.round(unit.baseStats.adf * (1 + getStatMod(unit, 'def'))));
  return unit.baseStats[stat];
}

export function computeSCraftMultiplier(spentCP: number): number {
  if (spentCP >= 200) return 1.5;
  if (spentCP <= 100) return 1.0;
  return 1.0 + ((spentCP - 100) / 100) * 0.25;
}

export function computeHitChance(
  grid: BattleGrid,
  attacker: CombatUnit,
  defender: CombatUnit,
  skill: SkillDef
): number {
  if (skill.guaranteedHit || skill.damageStat === 'heal' || skill.damageStat === 'utility') return 1.0;
  const tile = grid.tiles[defender.coord.row][defender.coord.col];
  const terrainEva = tile.type === 'cover' ? 0.1 : tile.type === 'mud' ? -0.1 : 0;
  const blindPen = attacker.statuses.some((s) => s.type === 'blind') ? 0.35 : 0;
  const raw =
    (skill.accuracy ?? 0.95) + (effStat(attacker, 'dex') - effStat(defender, 'eva')) * 0.015 - blindPen - terrainEva;
  return clamp(0.15, 0.99, raw);
}

export function computeCritChance(
  attacker: CombatUnit,
  skill: SkillDef,
  activeBonus: TurnBonusType | null
): number {
  if (skill.damageStat === 'heal' || skill.damageStat === 'utility') return 0;
  if (activeBonus === 'crit') return 1.0;
  return clamp(0, 0.85, 0.08 + effStat(attacker, 'dex') * 0.004 + (skill.critBonus ?? 0));
}

export function computeDamageRange(
  grid: BattleGrid,
  attacker: CombatUnit,
  defender: CombatUnit,
  skill: SkillDef,
  activeBonus: TurnBonusType | null,
  sCraftMult = 1.0
): { min: number; max: number; isHeal: boolean } {
  if (skill.damageStat === 'heal') {
    const val = Math.max(1, Math.round(defender.baseStats.maxHp * skill.power + effStat(attacker, 'ats') * 0.55));
    return { min: val, max: val, isHeal: true };
  }
  if (skill.damageStat === 'utility') {
    return { min: 0, max: 0, isHeal: false };
  }

  const isPhys = skill.damageStat === 'physical';
  let off = isPhys ? effStat(attacker, 'atk') : effStat(attacker, 'ats');
  const def = isPhys ? effStat(defender, 'def') : effStat(defender, 'adf');
  if (activeBonus === 'atk_up') off *= 1.25;

  const elemMult = defender.resists.elements[skill.element] ?? 1.0;
  const dist = manhattan(attacker.coord, defender.coord);
  const defTile = grid.tiles[defender.coord.row][defender.coord.col];
  const behindBarricade = hasBarricadeProtection(grid, attacker.coord, defender.coord);
  const coverMult = dist > 1 && (defTile.type === 'cover' || behindBarricade) ? 0.8 : 1.0;
  const guardMult = defender.guarding ? 0.7 : 1.0;

  const core = Math.max(off * 0.35, off * 2.2 - def * 1.1);
  const base = core * skill.power * sCraftMult * elemMult * coverMult * guardMult;
  return {
    min: Math.max(1, Math.round(base * 0.95)),
    max: Math.max(1, Math.round(base * 1.05)),
    isHeal: false,
  };
}

export function computeDelayAT(defender: CombatUnit, delayPower = 0): number {
  if (delayPower <= 0) return 0;
  const raw = computeATDelay(delayPower, computeEffectiveSPD(defender));
  return Math.round(raw * (1 - clamp(0, 1, defender.resists.delay)));
}

export function computeDamageCpGain(damage: number, maxHp: number): number {
  if (damage <= 0 || maxHp <= 0) return 0;
  return clamp(4, 25, Math.round((damage / maxHp) * 50));
}

const NEGATIVE_STATUSES: StatusType[] = [
  'burn',
  'bleed',
  'blind',
  'stun',
  'confuse',
  'atk_down',
  'def_down',
  'spd_down',
];

export function cleanseNegativeStatuses(unit: CombatUnit): void {
  unit.statuses = unit.statuses.filter((s) => !NEGATIVE_STATUSES.includes(s.type));
}

export function applyStatus(unit: CombatUnit, type: StatusType, duration: number): boolean {
  if (unit.resists.statusImmune?.includes(type)) return false;
  const existing = unit.statuses.find((s) => s.type === type);
  if (existing) {
    existing.remainingTurns = Math.max(existing.remainingTurns, duration);
  } else {
    unit.statuses.push({ type, remainingTurns: duration, tier: 1 });
  }
  return true;
}
