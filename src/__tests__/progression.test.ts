import { describe, expect, it } from 'vitest';
import { createBattleState } from '@/combat/battleEngine';
import { ENCOUNTERS } from '@/combat/data/encounters';
import { HERO_TEMPLATES } from '@/combat/data/units';
import {
  getNextLevelXp,
  getPartyLevel,
  getRecruitedPartyIds,
  getUnlockedSkillsForHero,
} from '@/combat/progression';

describe('RPG progression and gradual recruitment', () => {
  it('recruits heroes progressively across story milestones plus secret Róza', () => {
    expect(getRecruitedPartyIds({})).toEqual(['petofi', 'julia']);
    expect(getRecruitedPartyIds({ landerer_done: true })).toEqual(['petofi', 'julia', 'jokai']);
    expect(getRecruitedPartyIds({ won_nyomda_krenn: true, nemzeti_dal_heard: true })).toEqual([
      'petofi',
      'julia',
      'jokai',
      'vasvari',
    ]);
    expect(
      getRecruitedPartyIds({ landerer_done: true, nemzeti_dal_heard: true, recruited_roza: true })
    ).toEqual(['petofi', 'julia', 'jokai', 'vasvari', 'roza']);
  });

  it('computes party levels and next-level thresholds across Lv 1–5', () => {
    expect(getPartyLevel(0)).toBe(1);
    expect(getPartyLevel(99)).toBe(1);
    expect(getPartyLevel(100)).toBe(2);
    expect(getPartyLevel(249)).toBe(2);
    expect(getPartyLevel(250)).toBe(3);
    expect(getPartyLevel(449)).toBe(3);
    expect(getPartyLevel(450)).toBe(4);
    expect(getPartyLevel(699)).toBe(4);
    expect(getPartyLevel(700)).toBe(5);
    expect(getPartyLevel(1200)).toBe(5);

    expect(getNextLevelXp(1)).toBe(100);
    expect(getNextLevelXp(2)).toBe(250);
    expect(getNextLevelXp(3)).toBe(450);
    expect(getNextLevelXp(4)).toBe(700);
    expect(getNextLevelXp(5)).toBeNull();
  });

  it('unlocks Crafts, Arts, and S-Crafts progressively for Petőfi and Júlia', () => {
    expect(getUnlockedSkillsForHero('petofi', 1)).toEqual({
      craftIds: ['pilvax_roham'],
      artIds: [],
      sCraftId: undefined,
    });
    expect(getUnlockedSkillsForHero('julia', 1)).toEqual({
      craftIds: ['gyors_kotes'],
      artIds: [],
      sCraftId: undefined,
    });
    expect(getUnlockedSkillsForHero('petofi', 2)).toEqual({
      craftIds: ['pilvax_roham'],
      artIds: ['roplap_zapor'],
      sCraftId: undefined,
    });
    expect(getUnlockedSkillsForHero('julia', 3)).toEqual({
      craftIds: ['gyors_kotes', 'kokarda_jel'],
      artIds: ['elsosegely'],
      sCraftId: 'szabadsag_szive',
    });
    expect(getUnlockedSkillsForHero('petofi', 4)).toEqual({
      craftIds: ['pilvax_roham', 'langszo'],
      artIds: ['roplap_zapor', 'szonoklat_art'],
      sCraftId: 'talpra_magyar',
    });
  });

  it('builds a Lv 1 2v2 warm-up battle and scales stats/skills at Lv 4', () => {
    const lv1 = createBattleState(
      ENCOUNTERS.egyetem_tutorial,
      getRecruitedPartyIds({}),
      { kave: 0, kotszer: 0, gyufa: 0 },
      18480315,
      undefined,
      1
    );
    const lv1Allies = Object.values(lv1.units).filter((u) => u.faction === 'ally');
    const lv1Enemies = Object.values(lv1.units).filter((u) => u.faction === 'enemy');
    expect(lv1Allies.map((u) => u.id)).toEqual(['petofi', 'julia']);
    expect(lv1Enemies.length).toBe(2);
    expect(lv1.units.petofi.craftIds).toEqual(['pilvax_roham']);
    expect(lv1.units.julia.craftIds).toEqual(['gyors_kotes']);
    expect(lv1.units.petofi.artIds).toEqual([]);
    expect(lv1.units.petofi.sCraftId).toBeUndefined();

    const lv4 = createBattleState(
      ENCOUNTERS.egyetem_tutorial,
      ['petofi', 'julia'],
      { kave: 0, kotszer: 0, gyufa: 0 },
      18480315,
      undefined,
      4
    );
    expect(lv4.units.petofi.artIds).toEqual(HERO_TEMPLATES.petofi.artIds);
    expect(lv4.units.petofi.sCraftId).toBe('talpra_magyar');
    expect(lv4.units.petofi.baseStats.maxHp).toBe(HERO_TEMPLATES.petofi.baseStats.maxHp + 45);
    expect(lv4.units.petofi.baseStats.atk).toBe(HERO_TEMPLATES.petofi.baseStats.atk + 9);
  });
});
