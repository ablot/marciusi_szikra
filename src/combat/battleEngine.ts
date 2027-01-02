import {
  computeATDelay,
  computeATPreview,
  computeEffectiveSPD,
  ensureTurnBonusQueue,
  pickNextTurnUnit,
} from './atBar';
import { chooseEnemyAction } from './ai';
import { ENEMY_TEMPLATES, HERO_TEMPLATES } from './data/units';
import { getLevelStatBonus, getUnlockedSkillsForHero } from './progression';
import { SKILLS } from './data/skills';
import {
  applyStatus,
  cleanseNegativeStatuses,
  computeCritChance,
  computeDamageCpGain,
  computeDamageRange,
  computeDelayAT,
  computeHitChance,
  computeSCraftMultiplier,
} from './formulas';
import {
  buildGridFromRows,
  computeReachable,
  getAffectedTiles,
  getUnitAt,
  inBounds,
  manhattan,
  reconstructMovePath,
  sameCoord,
} from './grid';
import { nextRng, rngInt } from './rng';
import type {
  ActionPreview,
  BattleState,
  CombatUnit,
  EncounterDef,
  SkillDef,
  TargetEstimate,
  TileCoord,
} from './types';
import type { PartyStatBonuses } from '@/world/types';

let logIdCounter = 1;
let effectIdCounter = 1;

function addLog(
  state: BattleState,
  category: BattleState['log'][number]['category'],
  text: string,
  opts?: { actorId?: string; sentenceId?: string }
): void {
  state.log = [
    ...state.log.slice(-39),
    {
      id: logIdCounter++,
      turnNumber: state.turnNumber,
      actorId: opts?.actorId,
      category,
      sentenceId: opts?.sentenceId,
      text,
    },
  ];
}

export function getEffectiveSkillRange(actor: CombatUnit, skill: SkillDef): number {
  if (skill.id === 'basic_attack') return Math.max(1, actor.baseStats.rng);
  return Math.max(1, skill.rng || skill.aoeLength || 1);
}

export function isTargetInRange(
  origin: TileCoord,
  target: TileCoord,
  skill: SkillDef,
  actorRng?: number
): boolean {
  if (
    skill.aoeShape === 'self' ||
    skill.aoeShape === 'all_allies' ||
    skill.aoeShape === 'all_enemies'
  ) {
    return true;
  }
  const effectiveRng =
    skill.id === 'basic_attack' && actorRng !== undefined
      ? Math.max(1, actorRng)
      : Math.max(1, skill.rng || skill.aoeLength || 1);
  return manhattan(origin, target) <= effectiveRng;
}

/**
 * Validates target occupancy & faction for single-target skills/items.
 * When `stagedMoveCoord` differs from `actor.coord`, treats the actor as
 * occupying `stagedMoveCoord` so self-targeting after a staged move previews cleanly.
 */
export function isValidSingleTarget(
  units: Record<string, CombatUnit>,
  actor: CombatUnit,
  skill: SkillDef,
  coord: TileCoord,
  stagedMoveCoord?: TileCoord | null
): boolean {
  if (skill.aoeShape !== 'single') return true;
  if (skill.targetFilter === 'any_tile') return true;

  const rawOcc = getUnitAt(units, coord);
  const moved = Boolean(stagedMoveCoord && !sameCoord(stagedMoveCoord, actor.coord));
  const occ =
    moved && stagedMoveCoord
      ? sameCoord(coord, stagedMoveCoord)
        ? actor
        : rawOcc?.id === actor.id
        ? undefined
        : rawOcc
      : rawOcc;

  if (skill.targetFilter === 'empty_tile') return !occ;
  if (skill.targetFilter === 'self') return Boolean(occ && occ.id === actor.id);
  if (!occ || !occ.alive) return false;
  if (skill.targetFilter === 'ally') return occ.faction === actor.faction;
  if (skill.targetFilter === 'enemy') return occ.faction !== actor.faction;
  return true;
}

function addEffect(
  state: BattleState,
  kind: BattleState['recentEffects'][number]['kind'],
  coord: TileCoord,
  label?: string,
  color?: string,
  tiles?: TileCoord[]
): void {
  state.recentEffects = [
    ...state.recentEffects.slice(-16),
    { id: effectIdCounter++, kind, coord, label, color, tiles, timestamp: Date.now() },
  ];
}

export function createBattleState(
  encounter: EncounterDef,
  partyIds: string[] = ['petofi', 'julia', 'jokai', 'vasvari'],
  inventory: Record<string, number> = { kave: 3, kotszer: 2, gyufa: 2 },
  seed = 18480315,
  partyBonuses?: Partial<PartyStatBonuses>,
  partyLevel?: number
): BattleState {
  const grid = buildGridFromRows(encounter.terrainRows);
  const units: Record<string, CombatUnit> = {};
  let rngState = seed;
  let orderSeed = 0;
  const lvlBonus = partyLevel !== undefined ? getLevelStatBonus(partyLevel) : null;

  partyIds.forEach((pid, idx) => {
    const tmpl = HERO_TEMPLATES[pid];
    if (!tmpl) return;
    const r = rngInt(rngState, 0, 8);
    rngState = r.nextState;
    const maxHp = tmpl.baseStats.maxHp + (lvlBonus?.maxHp ?? 0) + (partyBonuses?.maxHp ?? 0);
    const maxEp = tmpl.baseStats.maxEp + (lvlBonus?.maxEp ?? 0) + (partyBonuses?.maxEp ?? 0);
    const atk = tmpl.baseStats.atk + (lvlBonus?.atk ?? 0) + (partyBonuses?.atk ?? 0);
    const ats = tmpl.baseStats.ats + (lvlBonus?.ats ?? 0) + (partyBonuses?.ats ?? 0);
    const spd = tmpl.baseStats.spd + (lvlBonus?.spd ?? 0) + (partyBonuses?.spd ?? 0);
    const startCp = Math.min(200, 65 + (partyBonuses?.startCp ?? 0));
    const unlocked = partyLevel !== undefined ? getUnlockedSkillsForHero(pid, partyLevel) : null;
    units[pid] = {
      ...tmpl,
      ...(unlocked
        ? {
            craftIds: unlocked.craftIds,
            artIds: unlocked.artIds,
            sCraftId: unlocked.sCraftId,
          }
        : {}),
      baseStats: { ...tmpl.baseStats, maxHp, maxEp, atk, ats, spd },
      turnOrderSeed: orderSeed++,
      coord: { ...(encounter.allySpawns[idx] ?? { col: 1, row: Math.min(5, idx) }) },
      facing: 'E',
      hp: maxHp,
      ep: maxEp,
      cp: startCp,
      at: computeATDelay(18, spd) + r.value,
      alive: true,
      guarding: false,
      statuses: [],
      casting: null,
    };
  });

  const scaleForFive = partyIds.length >= 5;
  encounter.enemies.forEach((e, idx) => {
    const tmpl = ENEMY_TEMPLATES[e.unitDefId];
    if (!tmpl) return;
    const uid = `${e.unitDefId}_${idx}`;
    const r = rngInt(rngState, 2, 12);
    rngState = r.nextState;
    const maxHp = scaleForFive ? Math.round(tmpl.baseStats.maxHp * 1.22) : tmpl.baseStats.maxHp;
    const atk = scaleForFive ? Math.round(tmpl.baseStats.atk * 1.1) : tmpl.baseStats.atk;
    const ats = scaleForFive ? Math.round(tmpl.baseStats.ats * 1.1) : tmpl.baseStats.ats;
    const spd = scaleForFive ? tmpl.baseStats.spd + 2 : tmpl.baseStats.spd;
    units[uid] = {
      ...tmpl,
      id: uid,
      baseStats: { ...tmpl.baseStats, maxHp, atk, ats, spd },
      turnOrderSeed: orderSeed++,
      coord: { ...e.coord },
      facing: 'W',
      hp: maxHp,
      ep: tmpl.baseStats.maxEp,
      cp: tmpl.sCraftId ? 55 : 20,
      at: computeATDelay(22, spd) + r.value,
      alive: true,
      guarding: false,
      statuses: [],
      casting: null,
    };
  });

  const state: BattleState = {
    battleId: encounter.id,
    titleHu: encounter.titleHu,
    tileset: encounter.tileset,
    turnNumber: 0,
    phase: 'PLAYER_INPUT',
    grid,
    units,
    activeUnitId: null,
    activeTurnBonus: null,
    turnBonusQueue: [null], // slot 0 starts neutral
    pendingSBreakUnitId: null,
    preview: null,
    log: [],
    recentEffects: [],
    inventory: { ...inventory },
    rngState,
  };

  ensureTurnBonusQueue(state, 12);
  addLog(state, 'system', 'Kezdődik a szembenállás! Törjétek meg az eltökéltségüket!', {
    sentenceId: 'log.battle_start',
  });
  advanceToNextTurn(state);
  return state;
}

function checkBattleEnd(state: BattleState): boolean {
  const livingAllies = Object.values(state.units).filter((u) => u.alive && u.faction === 'ally');
  const livingEnemies = Object.values(state.units).filter((u) => u.alive && u.faction === 'enemy');
  if (livingEnemies.length === 0) {
    state.phase = 'VICTORY';
    state.activeUnitId = null;
    addLog(state, 'system', 'Győzelem! Az ellenfelek meghátrálnak!');
    return true;
  }
  if (livingAllies.length === 0) {
    state.phase = 'DEFEAT';
    state.activeUnitId = null;
    addLog(state, 'system', 'Elfogytak az erőink... Próbáljuk újra!');
    return true;
  }
  return false;
}

function tickTempTiles(state: BattleState): void {
  for (let r = 0; r < state.grid.rows; r++) {
    for (let c = 0; c < state.grid.cols; c++) {
      const tile = state.grid.tiles[r][c];
      if (tile.tempDuration !== undefined) {
        tile.tempDuration -= 1;
        if (tile.tempDuration <= 0) {
          tile.type = tile.baseType;
          delete tile.tempDuration;
          delete tile.ownerUnitId;
        }
      }
    }
  }
}

export function advanceToNextTurn(state: BattleState): void {
  state.preview = null;
  if (checkBattleEnd(state)) return;

  ensureTurnBonusQueue(state, 12);
  const next = pickNextTurnUnit(state);
  if (!next) return;

  const isSBreak = state.pendingSBreakUnitId === next.id;
  if (isSBreak) {
    state.pendingSBreakUnitId = null;
  } else {
    const delta = Math.max(0, next.at);
    for (const u of Object.values(state.units)) {
      if (u.alive) u.at = Math.max(0, u.at - delta);
    }
  }

  state.turnNumber += 1;
  state.activeUnitId = next.id;
  next.guarding = false;

  // Pop slot-bound Turn Bonus
  const poppedBonus = state.turnBonusQueue.shift() ?? null;
  ensureTurnBonusQueue(state, 12);
  state.activeTurnBonus = poppedBonus;

  if (poppedBonus === 'hp_heal') {
    const rawAmt = Math.round(next.baseStats.maxHp * 0.25);
    const prevHp = next.hp;
    next.hp = Math.min(next.baseStats.maxHp, next.hp + rawAmt);
    const actualAmt = next.hp - prevHp;
    const castPrefix = !isSBreak && next.casting ? ' (előkészítés előtt)' : '';
    addEffect(state, 'heal', next.coord, actualAmt > 0 ? `+${actualAmt}` : 'MAX', '#16A34A');
    addLog(
      state,
      'bonus',
      actualAmt > 0
        ? `${next.nameHu}: Körbónusz (HP+) +${actualAmt} HP${actualAmt < rawAmt ? ' (teljes HP)' : ''}${castPrefix}!`
        : `${next.nameHu}: Körbónusz (HP+) — már teljes HP${castPrefix}.`,
      { actorId: next.id }
    );
  } else if (poppedBonus === 'ep_charge') {
    const rawAmt = Math.round(next.baseStats.maxEp * 0.3);
    const prevEp = next.ep;
    next.ep = Math.min(next.baseStats.maxEp, next.ep + rawAmt);
    const actualAmt = next.ep - prevEp;
    const castPrefix = !isSBreak && next.casting ? ' (előkészítés előtt)' : '';
    addEffect(state, 'heal', next.coord, actualAmt > 0 ? `+${actualAmt} EP` : 'MAX EP', '#2563EB');
    addLog(
      state,
      'bonus',
      actualAmt > 0
        ? `${next.nameHu}: Körbónusz (EP+) +${actualAmt} EP${castPrefix}!`
        : `${next.nameHu}: Körbónusz (EP+) — már teljes EP${castPrefix}.`,
      { actorId: next.id }
    );
  } else if (poppedBonus === 'cp_boost') {
    const prevCp = next.cp;
    next.cp = Math.min(200, next.cp + 25);
    const actualAmt = next.cp - prevCp;
    const castPrefix = !isSBreak && next.casting ? ' (előkészítés előtt)' : '';
    addEffect(state, 'bonus' as 'status', next.coord, actualAmt > 0 ? `+${actualAmt} CP` : 'MAX CP', '#CA8A04');
    addLog(
      state,
      'bonus',
      actualAmt > 0
        ? `${next.nameHu}: Körbónusz (CP+) +${actualAmt} CP${castPrefix}!`
        : `${next.nameHu}: Körbónusz (CP+) — már max CP${castPrefix}.`,
      { actorId: next.id }
    );
  }

  // Burn / hazard start-of-turn damage
  if (next.statuses.some((s) => s.type === 'burn')) {
    const dmg = Math.max(1, Math.round(next.baseStats.maxHp * 0.08));
    next.hp = Math.max(1, next.hp - dmg);
    addEffect(state, 'damage', next.coord, `-${dmg}`, '#EA580C');
    addLog(state, 'status', `${next.nameHu}: Égés sebzés (-${dmg} HP).`, { actorId: next.id });
  }

  // Decrement non-skipping status counters after processing turn start
  const isStunned = next.statuses.some((s) => s.type === 'stun');

  // If unit was casting an Art and is not S-Breaking, resolve it immediately!
  if (!isSBreak && next.casting) {
    resolveCastingArt(state, next);
    tickUnitStatuses(next);
    if (!checkBattleEnd(state)) {
      advanceToNextTurn(state);
    }
    return;
  }

  if (!isSBreak && isStunned) {
    addLog(state, 'status', `${next.nameHu} elkábulva kihagyja ezt a kört!`, { actorId: next.id });
    tickUnitStatuses(next);
    next.at = computeATDelay(20, computeEffectiveSPD(next));
    advanceToNextTurn(state);
    return;
  }

  state.phase = next.faction === 'ally' ? 'PLAYER_INPUT' : 'ENEMY_THINKING';
}

function tickUnitStatuses(unit: CombatUnit): void {
  unit.statuses = unit.statuses
    .map((s) => ({ ...s, remainingTurns: s.remainingTurns - 1 }))
    .filter((s) => s.remainingTurns > 0);
}

function executeSkillImpact(
  state: BattleState,
  actor: CombatUnit,
  skill: SkillDef,
  affectedTiles: TileCoord[],
  sCraftMult = 1.0
): { delayedUnits: Record<string, number>; impededUnits: string[] } {
  const delayedUnits: Record<string, number> = {};
  const impededUnits: string[] = [];
  const targetIds: string[] = [];
  let anyCrit = false;

  addEffect(state, 'aoe', affectedTiles[0] ?? actor.coord, undefined, skill.element === 'medicine' ? '#16A34A' : '#F0CA72', affectedTiles);

  if (skill.spawnTile) {
    for (const tc of affectedTiles) {
      const tile = state.grid.tiles[tc.row][tc.col];
      if (tile.type !== 'barricade') {
        tile.type = skill.spawnTile.type;
        tile.tempDuration = skill.spawnTile.duration;
        tile.ownerUnitId = actor.id;
      }
    }
  }

  const targets = affectedTiles
    .map((tc) => getUnitAt(state.units, tc))
    .filter((u): u is CombatUnit => Boolean(u && u.alive));

  for (const target of targets) {
    // Filter friendly fire
    if (skill.targetFilter === 'enemy' && target.faction === actor.faction) continue;
    if (skill.targetFilter === 'ally' && target.faction !== actor.faction) continue;
    targetIds.push(target.id);

    if (skill.damageStat === 'heal') {
      const range = computeDamageRange(state.grid, actor, target, skill, state.activeTurnBonus);
      target.hp = Math.min(target.baseStats.maxHp, target.hp + range.min);
      addEffect(state, 'heal', target.coord, `+${range.min}`, '#16A34A');
      if (skill.cleanseNegative) cleanseNegativeStatuses(target);
      if (skill.cpRestore && !(skill.kind === 'craft' && target.id === actor.id)) {
        target.cp = Math.min(200, target.cp + skill.cpRestore);
      }
      if (skill.epRestore) target.ep = Math.min(target.baseStats.maxEp, target.ep + skill.epRestore);
      addLog(state, 'heal', `${actor.nameHu}: ${skill.nameFallback} → ${target.nameHu} (+${range.min})`, { actorId: actor.id });
    } else if (skill.damageStat === 'utility') {
      if (skill.epRestore) target.ep = Math.min(target.baseStats.maxEp, target.ep + skill.epRestore);
      if (skill.cpRestore) target.cp = Math.min(200, target.cp + skill.cpRestore);
      if (skill.statuses) {
        for (const st of skill.statuses) applyStatus(target, st.type, st.duration);
      }
      addEffect(state, 'status', target.coord, skill.nameFallback, '#2563EB');
      addLog(state, 'status', `${actor.nameHu}: ${skill.nameFallback} → ${target.nameHu}`, { actorId: actor.id });
      continue;
    } else {
      const hitChance = computeHitChance(state.grid, actor, target, skill);
      const rHit = nextRng(state.rngState);
      state.rngState = rHit.nextState;
      if (rHit.value > hitChance) {
        addEffect(state, 'miss', target.coord, 'MELLÉ', '#9CA3AF');
        addLog(state, 'damage', `${actor.nameHu} támadása mellément (${target.nameHu}).`, { actorId: actor.id });
        continue;
      }

      const critChance = computeCritChance(actor, skill, state.activeTurnBonus);
      const rCrit = nextRng(state.rngState);
      state.rngState = rCrit.nextState;
      const isCrit = rCrit.value < critChance;
      if (isCrit) anyCrit = true;

      const range = computeDamageRange(state.grid, actor, target, skill, state.activeTurnBonus, sCraftMult);
      const rVar = nextRng(state.rngState);
      state.rngState = rVar.nextState;
      const rawDmg = range.min + Math.round((range.max - range.min) * rVar.value);
      const finalDmg = isCrit ? Math.round(rawDmg * 1.5) : rawDmg;

      target.hp = Math.max(0, target.hp - finalDmg);
      target.cp = Math.min(200, target.cp + computeDamageCpGain(finalDmg, target.baseStats.maxHp));
      if (skill.kind === 'attack') {
        actor.cp = Math.min(200, actor.cp + (isCrit ? 16 : 12));
      }

      addEffect(
        state,
        isCrit ? 'crit' : 'damage',
        target.coord,
        isCrit ? `${finalDmg}!` : `${finalDmg}`,
        isCrit ? '#FACC15' : '#FFFFFF'
      );
      addLog(
        state,
        'damage',
        `${actor.nameHu} → ${target.nameHu}: -${finalDmg}${isCrit ? ' (KRIT!)' : ''}`,
        { actorId: actor.id }
      );

      // Impede check
      if (skill.impede && target.casting && !target.resists.impedeImmune && target.hp > 0) {
        target.casting = null;
        target.at = computeATDelay(25, computeEffectiveSPD(target));
        impededUnits.push(target.id);
        addEffect(state, 'impede', target.coord, 'MEGSZAKÍTÁS!', '#38BDF8');
        addLog(state, 'impede', 'Megszakítás! A készülő terv meghiúsult!', {
          actorId: actor.id,
          sentenceId: 'log.impede',
        });
      }

      // Delay check
      if (skill.delayPower && target.hp > 0) {
        const delayAT = computeDelayAT(target, skill.delayPower);
        if (delayAT > 0) {
          target.at += delayAT;
          delayedUnits[target.id] = delayAT;
          addEffect(state, 'delay', target.coord, `▼+${delayAT}`, '#F59E0B');
          if (target.faction === 'enemy') {
            addLog(state, 'delay', 'Késleltetés! Az ellenfél hátrébb került.', {
              actorId: actor.id,
              sentenceId: 'log.delay',
            });
          } else {
            addLog(state, 'delay', `Késleltetés! ${target.nameHu} hátrébb került (+${delayAT} AT).`, {
              actorId: actor.id,
            });
          }
        }
      }

      // Status applications
      if (skill.statuses && target.hp > 0) {
        for (const st of skill.statuses) {
          const rSt = nextRng(state.rngState);
          state.rngState = rSt.nextState;
          if (rSt.value < st.chance) {
            applyStatus(target, st.type, st.duration);
          }
        }
      }

      if (target.hp <= 0) {
        target.alive = false;
        target.koAt = Date.now();
        target.casting = null;
        actor.cp = Math.min(200, actor.cp + 10);
        addLog(state, 'system', `${target.nameHu} meghátrált!`);
      }
    }

    // Apply supportive statuses on heal skills too
    if (skill.damageStat === 'heal' && skill.statuses && target.alive) {
      for (const st of skill.statuses) applyStatus(target, st.type, st.duration);
    }
  }

  // S-Craft 200 CP overcharge bonus
  if (skill.kind === 'scraft' && sCraftMult >= 1.5 && skill.overchargeBonus) {
    const allies = Object.values(state.units).filter((u) => u.alive && u.faction === actor.faction);
    if (skill.overchargeBonus.partyBuff) {
      for (const a of allies) applyStatus(a, skill.overchargeBonus.partyBuff.type, skill.overchargeBonus.partyBuff.duration);
    }
    if (skill.overchargeBonus.partyCpGain) {
      for (const a of allies) {
        if (a.id !== actor.id) a.cp = Math.min(200, a.cp + skill.overchargeBonus.partyCpGain);
      }
    }
  }

  state.lastActionAnim = {
    actorId: actor.id,
    targetIds,
    kind:
      skill.kind === 'scraft'
        ? 'scraft'
        : skill.damageStat === 'heal'
        ? 'heal'
        : skill.kind === 'art'
        ? 'cast'
        : 'attack',
    isCrit: anyCrit,
    impeded: impededUnits.length > 0,
    timestamp: Date.now(),
  };

  return { delayedUnits, impededUnits };
}

function resolveCastingArt(state: BattleState, actor: CombatUnit): void {
  const cast = actor.casting;
  if (!cast) return;
  const skill = SKILLS[cast.skillId];
  actor.casting = null;
  if (!skill) {
    actor.at = computeATDelay(20, computeEffectiveSPD(actor));
    return;
  }
  const affected =
    cast.targetUnitId && skill.aoeShape === 'single' && state.units[cast.targetUnitId]?.alive
      ? [state.units[cast.targetUnitId].coord]
      : cast.affectedTiles;

  addLog(state, 'system', `${actor.nameHu} befejezi: ${skill.nameFallback}!`, { actorId: actor.id });
  executeSkillImpact(state, actor, skill, affected);
  actor.at = computeATDelay(cast.recoveryDelay, computeEffectiveSPD(actor));
}

export function buildPreview(
  state: BattleState,
  opts: {
    command: ActionPreview['command'];
    stagedMoveCoord: TileCoord | null;
    skillId?: string;
    targetCoord?: TileCoord;
  }
): ActionPreview | null {
  const actor = state.activeUnitId ? state.units[state.activeUnitId] : null;
  if (!actor) return null;

  const moveCoord = opts.stagedMoveCoord ?? actor.coord;
  const reach = computeReachable(state.grid, state.units, actor);
  const movePath = sameCoord(moveCoord, actor.coord) ? [] : reconstructMovePath(reach, moveCoord);
  const moved = !sameCoord(moveCoord, actor.coord);
  const spd = computeEffectiveSPD(actor);
  const zeroCost = state.activeTurnBonus === 'zero_cost';

  if (opts.command === 'move') {
    const firstAT = computeATDelay(20, spd);
    return {
      actorId: actor.id,
      stagedMoveCoord: moved ? moveCoord : null,
      movePath,
      command: 'move',
      affectedTiles: [],
      perTargetEstimates: [],
      projectedATBar: computeATPreview(state, { actorId: actor.id, firstAT }),
    };
  }

  if (opts.command === 'wait') {
    const firstAT = computeATDelay(15, spd);
    return {
      actorId: actor.id,
      stagedMoveCoord: moved ? moveCoord : null,
      movePath,
      command: 'wait',
      affectedTiles: [],
      perTargetEstimates: [],
      projectedATBar: computeATPreview(state, { actorId: actor.id, firstAT }),
    };
  }

  const skill = opts.skillId ? SKILLS[opts.skillId] : SKILLS.basic_attack;
  if (!skill || !opts.targetCoord) return null;
  if (!isTargetInRange(moveCoord, opts.targetCoord, skill, actor.baseStats.rng)) return null;
  if (skill.aoeShape === 'single' && !isValidSingleTarget(state.units, actor, skill, opts.targetCoord, moveCoord)) {
    return null;
  }

  const affectedTiles = getAffectedTiles(
    state.grid,
    state.units,
    moveCoord,
    opts.targetCoord,
    skill.aoeShape,
    actor.faction,
    skill.aoeLength
  );

  const sCraftMult = skill.kind === 'scraft' ? computeSCraftMultiplier(actor.cp) : 1.0;
  const perTargetEstimates: TargetEstimate[] = [];
  const delayAddedByUnitId: Record<string, number> = {};
  const impedeUnitIds: string[] = [];

  for (const tc of affectedTiles) {
    const rawTarget = getUnitAt(state.units, tc);
    const target =
      moved && sameCoord(tc, moveCoord)
        ? actor
        : moved && rawTarget?.id === actor.id
        ? undefined
        : rawTarget;
    if (!target || !target.alive) continue;
    if (skill.targetFilter === 'enemy' && target.faction === actor.faction) continue;
    if (skill.targetFilter === 'ally' && target.faction !== actor.faction) continue;

    const range = computeDamageRange(state.grid, actor, target, skill, state.activeTurnBonus, sCraftMult);
    const critChance = computeCritChance(actor, skill, state.activeTurnBonus);
    const critMult = !range.isHeal && critChance >= 0.99 ? 1.5 : 1.0;
    const minAmount = critMult > 1.0 ? Math.round(range.min * critMult) : range.min;
    const maxAmount = critMult > 1.0 ? Math.round(range.max * critMult) : range.max;
    const delayAT = skill.delayPower ? computeDelayAT(target, skill.delayPower) : 0;
    const willImpede = Boolean(skill.impede && target.casting && !target.resists.impedeImmune);
    if (delayAT > 0) delayAddedByUnitId[target.id] = delayAT;
    if (willImpede) impedeUnitIds.push(target.id);

    perTargetEstimates.push({
      unitId: target.id,
      minAmount,
      maxAmount,
      isHeal: range.isHeal,
      hitChance: computeHitChance(state.grid, actor, target, skill),
      critChance,
      willKO: !range.isHeal && maxAmount >= target.hp,
      willImpede,
      delayAT,
    });
  }

  if (
    !skill.spawnTile &&
    perTargetEstimates.length === 0 &&
    ((skill.targetFilter === 'enemy' &&
      (skill.aoeShape === 'single' ||
        skill.aoeShape === 'line' ||
        skill.aoeShape === 'cone' ||
        getUnitAt(state.units, opts.targetCoord)?.faction !== actor.faction)) ||
      (skill.aoeShape === 'single' && skill.targetFilter === 'ally'))
  ) {
    return null;
  }

  const isCastArt = skill.kind === 'art' && skill.castDelay > 0 && !zeroCost;
  const firstAT = isCastArt
    ? computeATDelay(skill.castDelay + (moved ? 5 : 0), spd)
    : computeATDelay(skill.recoveryDelay, spd);

  const projectedATBar = computeATPreview(state, {
    actorId: actor.id,
    firstAT,
    startsCast: isCastArt,
    castRecDelay: skill.recoveryDelay,
    delayAddedByUnitId: isCastArt ? undefined : delayAddedByUnitId,
    impedeUnitIds: isCastArt ? undefined : impedeUnitIds,
  });

  return {
    actorId: actor.id,
    stagedMoveCoord: moved ? moveCoord : null,
    movePath,
    command: opts.command,
    skillId: skill.id,
    targetCoord: opts.targetCoord,
    affectedTiles,
    perTargetEstimates,
    projectedATBar,
  };
}

export function commitPlayerAction(state: BattleState, preview: ActionPreview): boolean {
  const actor = state.activeUnitId ? state.units[state.activeUnitId] : null;
  if (!actor || state.phase !== 'PLAYER_INPUT') return false;

  const isSkillCommand = preview.command !== 'move' && preview.command !== 'wait';
  const zeroCost = state.activeTurnBonus === 'zero_cost';
  const preSkill = isSkillCommand ? (preview.skillId ? SKILLS[preview.skillId] : SKILLS.basic_attack) : null;
  if (isSkillCommand) {
    if (!preSkill) return false;
    const originBeforeMove = preview.stagedMoveCoord ?? actor.coord;
    if (!preview.targetCoord || !isTargetInRange(originBeforeMove, preview.targetCoord, preSkill, actor.baseStats.rng)) {
      return false;
    }
    if (
      preSkill.aoeShape === 'single' &&
      (preSkill.targetFilter === 'ally' || preSkill.targetFilter === 'enemy') &&
      !isValidSingleTarget(state.units, actor, preSkill, preview.targetCoord, preview.stagedMoveCoord)
    ) {
      return false;
    }
    if (preSkill.kind !== 'item' && preSkill.targetFilter === 'enemy' && !preSkill.spawnTile) {
      const checkTiles =
        preSkill.aoeShape === 'single'
          ? [preview.targetCoord]
          : getAffectedTiles(
              state.grid,
              state.units,
              originBeforeMove,
              preview.targetCoord,
              preSkill.aoeShape,
              actor.faction,
              preSkill.aoeLength
            );
      const hasEnemyTarget = checkTiles.some((tc) => {
        const occ = getUnitAt(state.units, tc);
        return Boolean(occ && occ.alive && occ.faction !== actor.faction);
      });
      if (!hasEnemyTarget) return false;
    }
    // Validate resources before moving the actor or mutating battle state
    if (preSkill.kind === 'craft' && !zeroCost && actor.cp < preSkill.cpCost) return false;
    if (preSkill.kind === 'art' && !zeroCost && actor.ep < preSkill.epCost) return false;
    if (preSkill.kind === 'scraft' && actor.cp < 100) return false;
    if (preSkill.kind === 'item' && preSkill.itemId && (state.inventory[preSkill.itemId] ?? 0) <= 0) {
      return false;
    }
  }

  const moved = Boolean(preview.stagedMoveCoord && !sameCoord(preview.stagedMoveCoord, actor.coord));
  if (preview.stagedMoveCoord && moved) {
    actor.coord = { ...preview.stagedMoveCoord };
    const tile = state.grid.tiles[actor.coord.row][actor.coord.col];
    if (tile.type === 'hazard') {
      const dmg = Math.max(1, Math.round(actor.baseStats.maxHp * 0.08));
      actor.hp = Math.max(1, actor.hp - dmg);
      addEffect(state, 'damage', actor.coord, `-${dmg}`, '#EA580C');
      addLog(state, 'status', `${actor.nameHu}: Parázs sebzés (-${dmg} HP).`, { actorId: actor.id });
    }
  }

  const spd = computeEffectiveSPD(actor);

  if (preview.command === 'move') {
    addLog(state, 'system', `${actor.nameHu} új pozícióba lépett.`, { actorId: actor.id });
    tickUnitStatuses(actor);
    tickTempTiles(state);
    actor.at = computeATDelay(20, spd);
    advanceToNextTurn(state);
    return true;
  }

  if (preview.command === 'wait') {
    actor.guarding = true;
    addLog(state, 'system', `${actor.nameHu} védekezik és várakozik.`, { actorId: actor.id });
    tickUnitStatuses(actor);
    tickTempTiles(state);
    actor.at = computeATDelay(15, spd);
    advanceToNextTurn(state);
    return true;
  }

  const skill = preSkill;
  if (!skill) return false;

  const effectiveAffectedTiles =
    skill.aoeShape === 'single' && preview.targetCoord
      ? [preview.targetCoord]
      : preview.affectedTiles;

  // Spend resources
  let sCraftMult = 1.0;
  if (skill.kind === 'craft' && !zeroCost) actor.cp -= skill.cpCost;
  if (skill.kind === 'art' && !zeroCost) actor.ep -= skill.epCost;
  if (skill.kind === 'item' && skill.itemId) {
    state.inventory[skill.itemId] = Math.max(0, (state.inventory[skill.itemId] ?? 0) - 1);
  }
  if (skill.kind === 'scraft') {
    sCraftMult = computeSCraftMultiplier(actor.cp);
    actor.cp = 0;
    state.lastSCraftCutIn = {
      unitId: actor.id,
      portraitId: actor.portraitId,
      nameHu: actor.nameHu,
      skillNameId: skill.nameId,
      skillDescId: skill.descId,
      timestamp: Date.now(),
    };
  }

  // Cast-time Arts schedule future resolution
  if (skill.kind === 'art' && skill.castDelay > 0 && !zeroCost) {
    const targetUnit = preview.targetCoord ? getUnitAt(state.units, preview.targetCoord) : undefined;
    actor.casting = {
      skillId: skill.id,
      targetCoord: preview.targetCoord ?? actor.coord,
      targetUnitId: skill.aoeShape === 'single' ? targetUnit?.id : undefined,
      affectedTiles: effectiveAffectedTiles,
      recoveryDelay: skill.recoveryDelay,
    };
    actor.at = computeATDelay(skill.castDelay + (moved ? 5 : 0), spd);
    addLog(state, 'system', `${actor.nameHu} előkészíti: ${skill.nameFallback}...`, { actorId: actor.id });
    tickTempTiles(state);
    advanceToNextTurn(state);
    return true;
  }

  executeSkillImpact(state, actor, skill, effectiveAffectedTiles, sCraftMult);
  tickUnitStatuses(actor);
  tickTempTiles(state);
  actor.at = computeATDelay(skill.recoveryDelay, spd);
  advanceToNextTurn(state);
  return true;
}

function pickBestSBreakAnchor(state: BattleState, unit: CombatUnit, skill: SkillDef): TileCoord {
  const targets =
    skill.targetFilter === 'ally'
      ? Object.values(state.units).filter((u) => u.alive && u.faction === 'ally')
      : Object.values(state.units).filter((u) => u.alive && u.faction === 'enemy');
  const sortedTargets = [...targets].sort((a, b) => manhattan(unit.coord, a.coord) - manhattan(unit.coord, b.coord));
  let anchor: TileCoord = sortedTargets[0]?.coord ?? unit.coord;

  if (skill.aoeShape === 'line' || skill.aoeShape === 'cone') {
    const candidates: TileCoord[] = [];
    for (const [dc, dr] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const c = { col: unit.coord.col + dc, row: unit.coord.row + dr };
      if (inBounds(c)) candidates.push(c);
    }
    for (const t of sortedTargets) candidates.push(t.coord);

    let bestHits = -1;
    let bestDist = Infinity;
    for (const cand of candidates) {
      const tiles = getAffectedTiles(
        state.grid,
        state.units,
        unit.coord,
        cand,
        skill.aoeShape,
        unit.faction,
        skill.aoeLength
      );
      let hits = 0;
      for (const tc of tiles) {
        const occ = getUnitAt(state.units, tc);
        if (!occ || !occ.alive) continue;
        if (skill.targetFilter === 'ally' ? occ.faction === unit.faction : occ.faction !== unit.faction) {
          hits += 1;
        }
      }
      const dist = sortedTargets.length > 0 ? manhattan(cand, sortedTargets[0].coord) : 0;
      if (hits > bestHits || (hits === bestHits && dist < bestDist)) {
        bestHits = hits;
        bestDist = dist;
        anchor = cand;
      }
    }
  }
  return anchor;
}

export function buildSBreakPreview(state: BattleState, unitId: string): ActionPreview | null {
  const unit = state.units[unitId];
  if (!unit || !unit.alive || unit.faction !== 'ally' || !unit.sCraftId) return null;
  if (unit.cp < 100 || unit.statuses.some((s) => s.type === 'stun')) return null;

  const skill = SKILLS[unit.sCraftId];
  if (!skill) return null;

  const anchor = pickBestSBreakAnchor(state, unit, skill);
  const affectedTiles = getAffectedTiles(
    state.grid,
    state.units,
    unit.coord,
    anchor,
    skill.aoeShape,
    unit.faction,
    skill.aoeLength
  );
  const sCraftMult = computeSCraftMultiplier(unit.cp);
  const perTargetEstimates: TargetEstimate[] = [];
  const delayAddedByUnitId: Record<string, number> = {};
  const impedeUnitIds: string[] = [];

  for (const tc of affectedTiles) {
    const target = getUnitAt(state.units, tc);
    if (!target || !target.alive) continue;
    if (skill.targetFilter === 'enemy' && target.faction === unit.faction) continue;
    if (skill.targetFilter === 'ally' && target.faction !== unit.faction) continue;

    const range = computeDamageRange(state.grid, unit, target, skill, state.activeTurnBonus, sCraftMult);
    const critChance = computeCritChance(unit, skill, state.activeTurnBonus);
    const critMult = !range.isHeal && critChance >= 0.99 ? 1.5 : 1.0;
    const minAmount = critMult > 1.0 ? Math.round(range.min * critMult) : range.min;
    const maxAmount = critMult > 1.0 ? Math.round(range.max * critMult) : range.max;
    const delayAT = skill.delayPower ? computeDelayAT(target, skill.delayPower) : 0;
    const willImpede = Boolean(skill.impede && target.casting && !target.resists.impedeImmune);
    if (delayAT > 0) delayAddedByUnitId[target.id] = delayAT;
    if (willImpede) impedeUnitIds.push(target.id);

    perTargetEstimates.push({
      unitId: target.id,
      minAmount,
      maxAmount,
      isHeal: range.isHeal,
      hitChance: computeHitChance(state.grid, unit, target, skill),
      critChance,
      willKO: !range.isHeal && maxAmount >= target.hp,
      willImpede,
      delayAT,
    });
  }

  return {
    actorId: unit.id,
    stagedMoveCoord: null,
    movePath: [],
    command: 'scraft',
    skillId: skill.id,
    targetCoord: anchor,
    affectedTiles,
    perTargetEstimates,
    projectedATBar: computeATPreview(state, {
      actorId: unit.id,
      firstAT: computeATDelay(55, computeEffectiveSPD(unit)),
      delayAddedByUnitId,
      impedeUnitIds,
    }),
  };
}

export function triggerSBreak(state: BattleState, unitId: string): boolean {
  const unit = state.units[unitId];
  if (!unit || !unit.alive || unit.faction !== 'ally' || !unit.sCraftId) return false;
  if (unit.cp < 100 || unit.statuses.some((s) => s.type === 'stun')) return false;

  const skill = SKILLS[unit.sCraftId];
  if (!skill) return false;

  // Save interrupted actor so they keep their position at AT=0 without double-popping turnBonusQueue
  const prevActorId = state.activeUnitId;
  const prevActor = prevActorId ? state.units[prevActorId] : null;
  if (prevActor && prevActor.alive && prevActor.id !== unitId) {
    prevActor.at = 0;
  }

  // Jump unit directly into slot 0, keeping the current active turn bonus!
  state.activeUnitId = unit.id;
  state.phase = 'PLAYER_INPUT';
  state.preview = null;
  unit.casting = null;

  const sCraftMult = computeSCraftMultiplier(unit.cp);
  unit.cp = 0;
  state.lastSCraftCutIn = {
    unitId: unit.id,
    portraitId: unit.portraitId,
    nameHu: unit.nameHu,
    skillNameId: skill.nameId,
    skillDescId: skill.descId,
    timestamp: Date.now(),
  };

  addLog(state, 'sbreak', `Közbeszólás! ${unit.nameHu}: ${skill.nameFallback}!`, {
    actorId: unit.id,
    sentenceId: skill.nameId,
  });

  const anchor = pickBestSBreakAnchor(state, unit, skill);
  const affected = getAffectedTiles(
    state.grid,
    state.units,
    unit.coord,
    anchor,
    skill.aoeShape,
    unit.faction,
    skill.aoeLength
  );

  executeSkillImpact(state, unit, skill, affected, sCraftMult);
  tickUnitStatuses(unit);
  tickTempTiles(state);
  unit.at = computeATDelay(55, computeEffectiveSPD(unit));

  if (checkBattleEnd(state)) return true;

  if (prevActor && prevActor.alive && prevActor.id !== unitId) {
    state.activeUnitId = prevActor.id;
    state.phase = prevActor.faction === 'ally' ? 'PLAYER_INPUT' : 'ENEMY_THINKING';
    state.activeTurnBonus = null; // S-Breaker stole the turn bonus
    return true;
  }

  advanceToNextTurn(state);
  return true;
}

export function resolveEnemyTurn(state: BattleState): void {
  const actor = state.activeUnitId ? state.units[state.activeUnitId] : null;
  if (!actor || actor.faction !== 'enemy' || !actor.alive) {
    advanceToNextTurn(state);
    return;
  }

  const spd = computeEffectiveSPD(actor);

  // Boss S-Break (e.g., Lederer below 50% HP with >= 100 CP, once per battle)
  if (
    actor.sCraftId &&
    !state.usedEnemySBreak &&
    actor.hp <= actor.baseStats.maxHp * 0.5 &&
    actor.cp >= 100
  ) {
    const sc = SKILLS[actor.sCraftId];
    if (sc) {
      state.usedEnemySBreak = true;
      actor.cp = 0;
      state.lastSCraftCutIn = {
        unitId: actor.id,
        portraitId: actor.portraitId,
        nameHu: actor.nameHu,
        skillNameId: sc.nameId,
        skillDescId: sc.descId,
        timestamp: Date.now(),
      };
      addLog(state, 'sbreak', `${actor.nameHu}: ${sc.nameFallback}!`, {
        actorId: actor.id,
        sentenceId: sc.nameId,
      });
      const affected = getAffectedTiles(
        state.grid,
        state.units,
        actor.coord,
        actor.coord,
        sc.aoeShape,
        actor.faction,
        sc.aoeLength
      );
      executeSkillImpact(state, actor, sc, affected, 1.2);
      tickUnitStatuses(actor);
      tickTempTiles(state);
      actor.at = computeATDelay(sc.recoveryDelay, spd);
      advanceToNextTurn(state);
      return;
    }
  }

  // Ensure bosses with an S-Craft steadily build CP on normal turns
  if (actor.sCraftId) {
    actor.cp = Math.min(200, actor.cp + 15);
  }

  const prevCoord = { ...actor.coord };
  const decision = chooseEnemyAction(state, actor);
  actor.coord = { ...decision.moveCoord };
  const enemyMoved = !sameCoord(prevCoord, actor.coord);

  if (decision.skillId === 'wait') {
    actor.guarding = true;
    addLog(
      state,
      'system',
      enemyMoved
        ? `${actor.nameHu} közelebb lép és várakozik.`
        : `${actor.nameHu} védekezik és várakozik.`,
      { actorId: actor.id }
    );
    tickUnitStatuses(actor);
    tickTempTiles(state);
    actor.at = computeATDelay(18, spd);
    advanceToNextTurn(state);
    return;
  }

  if (enemyMoved) {
    const destType = state.grid.tiles[actor.coord.row][actor.coord.col].type;
    addLog(
      state,
      'system',
      `${actor.nameHu} ${destType === 'cover' ? 'fedezékbe lépett.' : 'új pozícióba lépett.'}`,
      { actorId: actor.id }
    );
  }

  const skill = SKILLS[decision.skillId] ?? SKILLS.basic_attack;
  const affected = getAffectedTiles(
    state.grid,
    state.units,
    actor.coord,
    decision.targetCoord,
    skill.aoeShape,
    actor.faction,
    skill.aoeLength
  );

  if (skill.kind === 'craft' && actor.cp >= skill.cpCost) actor.cp -= skill.cpCost;
  if (skill.kind === 'art' && actor.ep >= skill.epCost) actor.ep -= skill.epCost;

  if (skill.kind === 'art' && skill.castDelay > 0) {
    actor.casting = {
      skillId: skill.id,
      targetCoord: decision.targetCoord,
      affectedTiles: affected,
      recoveryDelay: skill.recoveryDelay,
    };
    actor.at = computeATDelay(skill.castDelay, spd);
    addLog(state, 'system', `${actor.nameHu} előkészíti: ${skill.nameFallback}!`, { actorId: actor.id });
    tickTempTiles(state);
    advanceToNextTurn(state);
    return;
  }

  executeSkillImpact(state, actor, skill, affected);
  tickUnitStatuses(actor);
  tickTempTiles(state);
  actor.at = computeATDelay(skill.recoveryDelay, spd);
  advanceToNextTurn(state);
}
