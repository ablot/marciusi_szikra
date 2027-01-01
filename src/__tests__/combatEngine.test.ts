import { describe, expect, it } from 'vitest';
import { computeATDelay, computeATPreview } from '@/combat/atBar';
import {
  buildPreview,
  commitPlayerAction,
  createBattleState,
  triggerSBreak,
} from '@/combat/battleEngine';
import { ENCOUNTERS } from '@/combat/data/encounters';
import { getAffectedTiles, buildGridFromRows } from '@/combat/grid';
import { computeDelayAT } from '@/combat/formulas';

describe('Trails-in-the-Sky Tactical Combat Engine', () => {
  it('computes AT delay inversely proportional to SPD', () => {
    expect(computeATDelay(30, 30)).toBe(100);
    expect(computeATDelay(30, 40)).toBe(75);
    expect(computeATDelay(30, 20)).toBe(150);
  });

  it('stops line AoEs at barricade tiles', () => {
    const grid = buildGridFromRows([
      '........',
      '...b....',
      '........',
      '........',
      '........',
      '........',
    ]);
    const tiles = getAffectedTiles(grid, {}, { col: 1, row: 1 }, { col: 6, row: 1 }, 'line', 'ally', 5);
    expect(tiles).toEqual([{ col: 2, row: 1 }]);
  });

  it('respects boss delay resistance', () => {
    const state = createBattleState(ENCOUNTERS.lederer_final);
    const lederer = Object.values(state.units).find((u) => u.nameHu === 'Lederer')!;
    const grenadier = Object.values(state.units).find((u) => u.nameHu === 'Gránátos')!;
    expect(computeDelayAT(lederer, 30)).toBeLessThan(computeDelayAT(grenadier, 30));
  });

  it('allows S-Break interrupt at >=100 CP and resets CP to 0', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    const petofi = state.units.petofi;
    petofi.cp = 140;
    const enemy = Object.values(state.units).find((u) => u.faction === 'enemy')!;
    const hpBefore = enemy.hp;

    const ok = triggerSBreak(state, 'petofi');
    expect(ok).toBe(true);
    // CP resets to 0 on S-Break, then gains +10 per enemy knocked out by the S-Craft
    const koCount = Object.values(state.units).filter((u) => u.faction === 'enemy' && !u.alive).length;
    expect(petofi.cp).toBe(koCount * 10);
    expect(state.lastSCraftCutIn?.unitId).toBe('petofi');
    expect(state.log.some((l) => l.category === 'sbreak')).toBe(true);
    expect(Object.values(state.units).some((u) => u.faction === 'enemy' && u.hp < hpBefore || !u.alive)).toBe(true);
  });

  it('cancels an enemy casting Art when hit with an Impede skill', () => {
    const state = createBattleState(ENCOUNTERS.nyomda_krenn);
    state.activeUnitId = 'jokai';
    state.phase = 'PLAYER_INPUT';
    const jokai = state.units.jokai;
    jokai.cp = 50;
    jokai.coord = { col: 2, row: 2 };
    const krenn = Object.values(state.units).find((u) => u.nameHu === 'Von Krenn')!;
    krenn.coord = { col: 5, row: 2 };
    krenn.casting = {
      skillId: 'enemy_parancs',
      targetCoord: { col: 2, row: 2 },
      affectedTiles: [{ col: 2, row: 2 }],
      recoveryDelay: 24,
    };

    const prev = buildPreview(state, {
      command: 'craft',
      stagedMoveCoord: null,
      skillId: 'kozbeszolas_craft',
      targetCoord: krenn.coord,
    });
    expect(prev).not.toBeNull();
    expect(prev!.perTargetEstimates[0].willImpede).toBe(true);

    const committed = commitPlayerAction(state, prev!);
    expect(committed).toBe(true);
    expect(krenn.casting).toBeNull();
    expect(state.log.some((l) => l.category === 'impede')).toBe(true);
  });

  it('computes 8-slot AT preview with shift indicators', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    const bar = computeATPreview(state);
    expect(bar.length).toBe(8);
  });

  it('applies permanent exploration partyBonuses into battle units and supports the secret alley battle', () => {
    const state = createBattleState(
      ENCOUNTERS.belvaros_spicli_csapda,
      ['petofi', 'julia', 'jokai', 'vasvari'],
      { kave: 2 },
      18480315,
      { maxHp: 15, maxEp: 25, atk: 5, ats: 4, spd: 2, startCp: 35 }
    );
    const petofi = state.units.petofi;
    expect(petofi.baseStats.maxHp).toBe(195);
    expect(petofi.baseStats.maxEp).toBe(90);
    expect(petofi.baseStats.atk).toBe(39);
    expect(petofi.baseStats.ats).toBe(34);
    expect(petofi.baseStats.spd).toBe(39);
    expect(petofi.cp).toBe(100);
  });

  it('rejects out-of-range melee attacks in both buildPreview and commitPlayerAction', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    state.activeUnitId = 'petofi';
    state.phase = 'PLAYER_INPUT';
    const petofi = state.units.petofi;
    petofi.coord = { col: 0, row: 0 };
    const enemy = Object.values(state.units).find((u) => u.faction === 'enemy')!;
    enemy.coord = { col: 5, row: 4 };
    const hpBefore = enemy.hp;

    const preview = buildPreview(state, {
      command: 'attack',
      stagedMoveCoord: null,
      skillId: 'basic_attack',
      targetCoord: enemy.coord,
    });
    expect(preview).toBeNull();

    const forgedPreview = {
      actorId: 'petofi',
      stagedMoveCoord: null,
      movePath: [],
      command: 'attack' as const,
      skillId: 'basic_attack',
      targetCoord: enemy.coord,
      affectedTiles: [enemy.coord],
      perTargetEstimates: [],
      projectedATBar: computeATPreview(state),
    };
    expect(commitPlayerAction(state, forgedPreview)).toBe(false);
    expect(enemy.hp).toBe(hpBefore);
  });

  it('does not double-pop turnBonusQueue and preserves interrupted unit AT=0 on S-Break', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    const activeId = state.activeUnitId!;
    const otherAlly = Object.values(state.units).find(
      (u) => u.alive && u.faction === 'ally' && u.id !== activeId && u.sCraftId
    )!;
    otherAlly.cp = 120;
    const queueBefore = [...state.turnBonusQueue];
    const activeBefore = state.units[activeId];

    const ok = triggerSBreak(state, otherAlly.id);
    expect(ok).toBe(true);
    expect(state.turnBonusQueue).toEqual(queueBefore);
    expect(state.activeUnitId).toBe(activeId);
    expect(activeBefore.at).toBe(0);
    expect(state.activeTurnBonus).toBeNull();
  });

  it('returns false when attempting to S-Break while stunned', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    const petofi = state.units.petofi;
    petofi.cp = 150;
    petofi.statuses = [{ type: 'stun', remainingTurns: 1, tier: 1 }];
    const queueBefore = [...state.turnBonusQueue];

    expect(triggerSBreak(state, 'petofi')).toBe(false);
    expect(petofi.cp).toBe(150);
    expect(state.turnBonusQueue).toEqual(queueBefore);
  });
});
