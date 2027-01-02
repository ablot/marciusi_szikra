import { describe, expect, it } from 'vitest';
import { computeATDelay, computeATPreview } from '@/combat/atBar';
import {
  advanceToNextTurn,
  buildPreview,
  buildSBreakPreview,
  commitPlayerAction,
  createBattleState,
  isValidSingleTarget,
  resolveEnemyTurn,
  triggerSBreak,
} from '@/combat/battleEngine';
import { chooseEnemyAction } from '@/combat/ai';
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

  it('rejects Irinyi-gyufa against enemy tiles without decrementing inventory or ending the turn', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial, undefined, { kave: 2, kotszer: 2, gyufa: 2 });
    state.activeUnitId = 'petofi';
    state.phase = 'PLAYER_INPUT';
    const petofi = state.units.petofi;
    petofi.coord = { col: 3, row: 2 };
    const enemy = Object.values(state.units).find((u) => u.faction === 'enemy')!;
    enemy.coord = { col: 4, row: 2 };
    const turnBefore = state.turnNumber;

    expect(isValidSingleTarget(state.units, petofi, { id: 'item_gyufa', aoeShape: 'single', targetFilter: 'ally' } as never, enemy.coord)).toBe(false);

    const preview = buildPreview(state, {
      command: 'item',
      stagedMoveCoord: null,
      skillId: 'item_gyufa',
      targetCoord: enemy.coord,
    });
    expect(preview).toBeNull();

    const forged = {
      actorId: 'petofi',
      stagedMoveCoord: null,
      movePath: [],
      command: 'item' as const,
      skillId: 'item_gyufa',
      targetCoord: enemy.coord,
      affectedTiles: [enemy.coord],
      perTargetEstimates: [],
      projectedATBar: computeATPreview(state),
    };
    expect(commitPlayerAction(state, forged)).toBe(false);
    expect(state.inventory.gyufa).toBe(2);
    expect(state.activeUnitId).toBe('petofi');
    expect(state.turnNumber).toBe(turnBefore);

    // Valid self-target after a staged move works cleanly and restores EP/CP
    const moveDest = { col: 2, row: 2 };
    state.units.julia.coord = { col: 0, row: 5 };
    petofi.ep = 10;
    petofi.cp = 50;
    const validPrev = buildPreview(state, {
      command: 'item',
      stagedMoveCoord: moveDest,
      skillId: 'item_gyufa',
      targetCoord: moveDest,
    });
    expect(validPrev).not.toBeNull();
    expect(validPrev!.perTargetEstimates[0].unitId).toBe('petofi');
    expect(commitPlayerAction(state, validPrev!)).toBe(true);
    expect(state.inventory.gyufa).toBe(1);
    expect(petofi.ep).toBe(45);
    expect(petofi.cp).toBe(75);
  });

  it('handles pilvax_roham cleanly against an enemy adjacent north/south of Júlia and rejects tapping Júlia', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    state.activeUnitId = 'petofi';
    state.phase = 'PLAYER_INPUT';
    const petofi = state.units.petofi;
    const julia = state.units.julia;
    const enemies = Object.values(state.units).filter((u) => u.faction === 'enemy');
    const besugo = enemies[0];
    // Park other enemies far away so turn advances deterministically without accidental KOs ending early
    enemies.slice(1).forEach((e, i) => {
      e.coord = { col: 7, row: Math.min(5, i + 3) };
    });

    // Petőfi south of Besúgó, Júlia directly north (behind Besúgó)
    petofi.coord = { col: 3, row: 3 };
    besugo.coord = { col: 3, row: 2 };
    julia.coord = { col: 3, row: 1 };
    petofi.cp = 50;
    besugo.hp = besugo.baseStats.maxHp;
    besugo.casting = {
      skillId: 'enemy_parancs',
      targetCoord: petofi.coord,
      affectedTiles: [petofi.coord],
      recoveryDelay: 24,
    };

    // Wrong-faction click on Júlia behind Besúgó must fail safely (no CP lost, no no-op turn)
    const wrongPrev = buildPreview(state, {
      command: 'craft',
      stagedMoveCoord: null,
      skillId: 'pilvax_roham',
      targetCoord: julia.coord,
    });
    expect(wrongPrev).toBeNull();

    // Valid pilvax_roham against Besúgó directly south of Júlia
    const validPrev = buildPreview(state, {
      command: 'craft',
      stagedMoveCoord: null,
      skillId: 'pilvax_roham',
      targetCoord: besugo.coord,
    });
    expect(validPrev).not.toBeNull();
    expect(validPrev!.perTargetEstimates.map((e) => e.unitId)).toEqual([besugo.id]);

    // Ensure a hit for deterministic damage & impede verification (override rngState not needed if checking log)
    const committed = commitPlayerAction(state, validPrev!);
    expect(committed).toBe(true);
    expect(petofi.cp).toBe(25);
    const hitOrMissLogged = state.log.some(
      (l) => l.category === 'damage' && (l.text.includes(besugo.nameHu) || l.text.includes('mellément'))
    );
    expect(hitOrMissLogged).toBe(true);
    if (besugo.hp < besugo.baseStats.maxHp) {
      expect(besugo.casting).toBeNull();
      expect(state.log.some((l) => l.category === 'impede')).toBe(true);
    }
  });

  it('logs hp_heal turn bonus explicitly on casting-resolution turns', () => {
    const state = createBattleState(ENCOUNTERS.nyomda_krenn);
    const krenn = Object.values(state.units).find((u) => u.nameHu === 'Von Krenn')!;
    Object.values(state.units).forEach((u) => {
      u.at = 999;
    });
    krenn.at = 0;
    krenn.hp = Math.max(1, krenn.baseStats.maxHp - 100);
    krenn.casting = {
      skillId: 'enemy_parancs',
      targetCoord: state.units.petofi.coord,
      affectedTiles: [state.units.petofi.coord],
      recoveryDelay: 24,
    };
    state.turnBonusQueue = ['hp_heal', null, null, null, null, null, null, null, null, null, null, null];

    const hpBefore = krenn.hp;
    advanceToNextTurn(state);
    const healed = krenn.hp - hpBefore;
    expect(healed).toBeGreaterThan(0);
    expect(
      state.log.some(
        (l) =>
          l.category === 'bonus' &&
          l.text.includes('Von Krenn') &&
          l.text.includes(`+${healed} HP`) &&
          l.text.includes('előkészítés előtt')
      )
    ).toBe(true);
  });

  it('prefers instant attack/craft over enemy_parancs cast when critically injured', () => {
    const state = createBattleState(ENCOUNTERS.nyomda_krenn);
    const krenn = Object.values(state.units).find((u) => u.nameHu === 'Von Krenn')!;
    krenn.coord = { col: 3, row: 2 };
    krenn.ep = 50;
    krenn.cp = 50;
    // Spread allies so enemy_parancs only hits one ally (avoiding multi-target AoE tiebreak)
    state.units.petofi.coord = { col: 2, row: 2 };
    state.units.julia.coord = { col: 0, row: 5 };
    state.units.jokai.coord = { col: 0, row: 0 };
    state.units.vasvari.coord = { col: 7, row: 5 };
    krenn.hp = Math.floor(krenn.baseStats.maxHp * 0.2);

    const decision = chooseEnemyAction(state, krenn);
    expect(decision.skillId).not.toBe('enemy_parancs');
  });

  it('rejects obstacle-blocked Lángszó line preview and commitPlayerAction without spending CP', () => {
    const state = createBattleState(ENCOUNTERS.nyomda_krenn);
    state.grid = buildGridFromRows([
      '........',
      '........',
      '.....b..',
      '........',
      '........',
      '........',
    ]);
    state.activeUnitId = 'petofi';
    state.phase = 'PLAYER_INPUT';
    const petofi = state.units.petofi;
    petofi.coord = { col: 5, row: 1 };
    petofi.cp = 50;
    const krenn = Object.values(state.units).find((u) => u.nameHu === 'Von Krenn')!;
    krenn.coord = { col: 5, row: 3 };
    const hpBefore = krenn.hp;
    const turnBefore = state.turnNumber;

    const prev = buildPreview(state, {
      command: 'craft',
      stagedMoveCoord: null,
      skillId: 'langszo',
      targetCoord: krenn.coord,
    });
    expect(prev).toBeNull();

    // Even a forged preview claiming Von Krenn's tile is affected must be refused
    const forged = {
      actorId: 'petofi',
      stagedMoveCoord: null,
      movePath: [],
      command: 'craft' as const,
      skillId: 'langszo',
      targetCoord: krenn.coord,
      affectedTiles: [krenn.coord],
      perTargetEstimates: [],
      projectedATBar: computeATPreview(state),
    };
    expect(commitPlayerAction(state, forged)).toBe(false);
    expect(petofi.cp).toBe(50);
    expect(krenn.hp).toBe(hpBefore);
    expect(state.turnNumber).toBe(turnBefore);
  });

  it('refuses empty enemy-only AoE without spawnTile, while allowing Kénköd on empty ground', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    state.activeUnitId = 'jokai';
    state.phase = 'PLAYER_INPUT';
    const jokai = state.units.jokai;
    jokai.coord = { col: 0, row: 0 };
    jokai.ep = 60;
    Object.values(state.units)
      .filter((u) => u.faction === 'enemy')
      .forEach((e, i) => {
        e.coord = { col: 7, row: Math.min(5, 3 + i) };
      });
    const emptyTarget = { col: 3, row: 0 };
    const turnBefore = state.turnNumber;

    // Röplapzápor has no spawnTile and splashes 0 enemies -> blocked
    const roplapPrev = buildPreview(state, {
      command: 'art',
      stagedMoveCoord: null,
      skillId: 'roplap_zapor',
      targetCoord: emptyTarget,
    });
    expect(roplapPrev).toBeNull();

    const forgedRoplap = {
      actorId: 'jokai',
      stagedMoveCoord: null,
      movePath: [],
      command: 'art' as const,
      skillId: 'roplap_zapor',
      targetCoord: emptyTarget,
      affectedTiles: [emptyTarget],
      perTargetEstimates: [],
      projectedATBar: computeATPreview(state),
    };
    expect(commitPlayerAction(state, forgedRoplap)).toBe(false);
    expect(jokai.ep).toBe(60);
    expect(state.turnNumber).toBe(turnBefore);

    // Kénköd has spawnTile ('hazard') -> allowed on empty ground
    const kenkodPrev = buildPreview(state, {
      command: 'art',
      stagedMoveCoord: null,
      skillId: 'kenkod',
      targetCoord: emptyTarget,
    });
    expect(kenkodPrev).not.toBeNull();
    expect(commitPlayerAction(state, kenkodPrev!)).toBe(true);
    expect(jokai.ep).toBe(38);
  });

  it('logs the delayed ally name without "Az ellenfél" or log.delay when an enemy uses enemy_sorkordon', () => {
    const state = createBattleState(ENCOUNTERS.nyomda_krenn);
    state.grid = buildGridFromRows([
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
    ]);
    const krenn = Object.values(state.units).find((u) => u.nameHu === 'Von Krenn')!;
    const vasvari = state.units.vasvari;
    const petofi = state.units.petofi;
    const julia = state.units.julia;
    const jokai = state.units.jokai;

    // Position two heroes directly in line with Von Krenn so AI reliably chooses enemy_sorkordon
    krenn.coord = { col: 5, row: 2 };
    krenn.cp = 50;
    krenn.ep = 0;
    krenn.at = 0;
    vasvari.coord = { col: 4, row: 2 };
    petofi.coord = { col: 3, row: 2 };
    julia.coord = { col: 0, row: 5 };
    jokai.coord = { col: 0, row: 0 };
    // Keep other enemies alive and far away
    Object.values(state.units)
      .filter((u) => u.faction === 'enemy' && u.id !== krenn.id)
      .forEach((e, i) => {
        e.coord = { col: 7, row: Math.min(5, i + 4) };
        e.at = 500;
      });
    vasvari.hp = vasvari.baseStats.maxHp;
    petofi.hp = petofi.baseStats.maxHp;
    state.activeUnitId = krenn.id;
    state.phase = 'ENEMY_THINKING';

    resolveEnemyTurn(state);

    const delayLogs = state.log.filter((l) => l.category === 'delay');
    expect(delayLogs.length).toBeGreaterThan(0);
    for (const entry of delayLogs) {
      expect(entry.text).not.toContain('Az ellenfél');
      expect(entry.sentenceId).toBeUndefined();
      expect(entry.text).toMatch(/Késleltetés! (Vasvári|Petőfi) hátrébb került \(\+\d+ AT\)\./);
    }
    expect(delayLogs.some((l) => l.text.includes('Vasvári'))).toBe(true);
  });

  it('scales preview damage bounds and willKO by 1.5x on guaranteed crit turn bonus', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    state.activeUnitId = 'petofi';
    state.phase = 'PLAYER_INPUT';
    const petofi = state.units.petofi;
    petofi.coord = { col: 3, row: 2 };
    const enemy = Object.values(state.units).find((u) => u.faction === 'enemy')!;
    enemy.coord = { col: 4, row: 2 };

    state.activeTurnBonus = null;
    const normalPreview = buildPreview(state, {
      command: 'attack',
      stagedMoveCoord: null,
      skillId: 'basic_attack',
      targetCoord: enemy.coord,
    })!;
    const normalEst = normalPreview.perTargetEstimates[0];

    // Set enemy HP strictly between normal max and crit max
    enemy.hp = Math.round(normalEst.maxAmount * 1.25);

    const normalLethalCheck = buildPreview(state, {
      command: 'attack',
      stagedMoveCoord: null,
      skillId: 'basic_attack',
      targetCoord: enemy.coord,
    })!.perTargetEstimates[0];
    expect(normalLethalCheck.willKO).toBe(false);

    state.activeTurnBonus = 'crit';
    const critEst = buildPreview(state, {
      command: 'attack',
      stagedMoveCoord: null,
      skillId: 'basic_attack',
      targetCoord: enemy.coord,
    })!.perTargetEstimates[0];

    expect(critEst.critChance).toBe(1);
    expect(critEst.minAmount).toBe(Math.round(normalEst.minAmount * 1.5));
    expect(critEst.maxAmount).toBe(Math.round(normalEst.maxAmount * 1.5));
    expect(critEst.willKO).toBe(true);
  });

  it('uses unit baseStats.rng for basic_attack (Júlia rng 3 vs Petőfi rng 1)', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    const enemy = Object.values(state.units).find((u) => u.faction === 'enemy')!;
    enemy.coord = { col: 4, row: 2 };

    // Distance 3 from enemy
    state.units.julia.coord = { col: 1, row: 2 };
    state.activeUnitId = 'julia';
    state.phase = 'PLAYER_INPUT';
    const juliaPreview = buildPreview(state, {
      command: 'attack',
      stagedMoveCoord: null,
      skillId: 'basic_attack',
      targetCoord: enemy.coord,
    });
    expect(juliaPreview).not.toBeNull();

    state.units.petofi.coord = { col: 2, row: 2 }; // distance 2
    state.activeUnitId = 'petofi';
    const petofiPreview = buildPreview(state, {
      command: 'attack',
      stagedMoveCoord: null,
      skillId: 'basic_attack',
      targetCoord: enemy.coord,
    });
    expect(petofiPreview).toBeNull();
  });

  it('previews S-Break without mutating state or spending CP', () => {
    const state = createBattleState(ENCOUNTERS.nyomda_krenn, ['petofi', 'julia', 'jokai', 'vasvari'], undefined, 18480315, undefined, 4);
    const jokai = state.units.jokai;
    jokai.cp = 120;
    const prevActive = state.activeUnitId;
    const preview = buildSBreakPreview(state, 'jokai');
    expect(preview).not.toBeNull();
    expect(preview!.command).toBe('scraft');
    expect(preview!.affectedTiles.length).toBeGreaterThan(0);
    expect(jokai.cp).toBe(120);
    expect(state.activeUnitId).toBe(prevActive);
  });

  it('scales enemy stats for 5-hero parties and excludes self CP refund on Craft heals', () => {
    const four = createBattleState(ENCOUNTERS.lederer_final, ['petofi', 'julia', 'jokai', 'vasvari']);
    const five = createBattleState(ENCOUNTERS.lederer_final, ['petofi', 'julia', 'jokai', 'vasvari', 'roza']);
    const lederer4 = Object.values(four.units).find((u) => u.id.startsWith('lederer'))!;
    const lederer5 = Object.values(five.units).find((u) => u.id.startsWith('lederer'))!;
    expect(lederer5.baseStats.maxHp).toBeGreaterThan(lederer4.baseStats.maxHp);
    expect(lederer4.cp).toBe(55);

    const roza = five.units.roza;
    roza.cp = 60;
    roza.coord = { col: 1, row: 2 };
    five.units.petofi.coord = { col: 1, row: 1 };
    five.units.petofi.cp = 40;
    five.activeUnitId = 'roza';
    five.phase = 'PLAYER_INPUT';
    const prev = buildPreview(five, {
      command: 'craft',
      stagedMoveCoord: null,
      skillId: 'szalag_ajandek',
      targetCoord: roza.coord,
    });
    expect(prev).not.toBeNull();
    commitPlayerAction(five, prev!);
    expect(roza.cp).toBe(30); // 60 - 30 cost, no self +10 refund
    expect(five.units.petofi.cp).toBe(50); // ally gets +10 CP
  });

  it('logs enemy movement when an enemy repositions before acting', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    const enemy = Object.values(state.units).find((u) => u.faction === 'enemy')!;
    const startCoord = { ...enemy.coord };
    // Place hero far enough that enemy must move closer before acting
    state.units.petofi.coord = { col: 0, row: 0 };
    state.units.julia.coord = { col: 0, row: 5 };
    enemy.coord = { col: 6, row: 2 };
    enemy.ep = 0;
    enemy.cp = 0;
    enemy.at = 0;
    state.activeUnitId = enemy.id;
    state.phase = 'ENEMY_THINKING';

    resolveEnemyTurn(state);
    if (enemy.coord.col !== startCoord.col || enemy.coord.row !== startCoord.row) {
      expect(
        state.log.some(
          (l) =>
            l.actorId === enemy.id &&
            (l.text.includes('lépett') || l.text.includes('közelebb lép'))
        )
      ).toBe(true);
    }
  });

  it('aligns Sorrend AT-bar turn bonuses across current and upcoming slots without skipping index 0', () => {
    const state = createBattleState(ENCOUNTERS.egyetem_tutorial);
    state.activeTurnBonus = null;
    state.turnBonusQueue = ['crit', 'ep_charge', 'hp_heal', null, 'cp_boost', ...state.turnBonusQueue];

    const before = computeATPreview(state);
    expect(before[0].bonus).toBeNull();
    expect(before[1].bonus).toBe('crit');
    expect(before[2].bonus).toBe('ep_charge');
    expect(before[3].bonus).toBe('hp_heal');

    advanceToNextTurn(state);
    expect(state.activeTurnBonus).toBe('crit');

    const after = computeATPreview(state);
    expect(after[0].bonus).toBe('crit');
    expect(after[1].bonus).toBe('ep_charge');
  });
});
