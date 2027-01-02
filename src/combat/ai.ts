import { SKILLS } from './data/skills';
import { getAffectedTiles, getSelectableMoveTiles, getUnitAt, manhattan } from './grid';
import type { BattleState, CombatUnit, TileCoord } from './types';

export interface AiDecision {
  moveCoord: TileCoord;
  skillId: string;
  targetCoord: TileCoord;
}

export function chooseEnemyAction(state: BattleState, actor: CombatUnit): AiDecision {
  const allies = Object.values(state.units).filter((u) => u.alive && u.faction === 'ally');
  if (allies.length === 0) {
    return { moveCoord: actor.coord, skillId: 'basic_attack', targetCoord: actor.coord };
  }

  const moveTiles = getSelectableMoveTiles(state.grid, state.units, actor);
  const candidateSkills = ['basic_attack', ...actor.craftIds, ...actor.artIds]
    .map((id) => SKILLS[id])
    .filter((s): s is NonNullable<typeof s> => {
      if (!s) return false;
      if (s.kind === 'craft' && actor.cp < s.cpCost) return false;
      if (s.kind === 'art' && actor.ep < s.epCost) return false;
      return true;
    });

  let bestScore = -Infinity;
  let bestDecision: AiDecision | null = null;
  let bestInstantScore = -Infinity;
  let bestInstantDecision: AiDecision | null = null;
  const isCriticallyInjured = actor.hp < actor.baseStats.maxHp * 0.3;

  for (const mCoord of moveTiles) {
    for (const skill of candidateSkills) {
      const startsCast = skill.kind === 'art' && skill.castDelay > 0;
      for (const target of allies) {
        const dist = manhattan(mCoord, target.coord);
        const effRng = skill.id === 'basic_attack' ? Math.max(1, actor.baseStats.rng) : skill.rng;
        if (skill.aoeShape !== 'line' && skill.aoeShape !== 'cone' && dist > effRng) continue;
        if ((skill.aoeShape === 'line' || skill.aoeShape === 'cone') && dist > (skill.aoeLength ?? 3)) continue;

        const affected = getAffectedTiles(
          state.grid,
          state.units,
          mCoord,
          target.coord,
          skill.aoeShape,
          actor.faction,
          skill.aoeLength
        );
        const hitAllies = affected
          .map((t) => getUnitAt(state.units, t))
          .filter((u): u is CombatUnit => Boolean(u && u.faction === 'ally'));
        if (hitAllies.length === 0) continue;

        let score = 0;
        for (const h of hitAllies) {
          score += skill.power * 25;
          if (h.hp < h.baseStats.maxHp * 0.35) score += 20;
          if (h.casting && skill.impede) score += 35;
        }
        if (state.grid.tiles[mCoord.row][mCoord.col].type === 'cover') score += 6;
        if (state.grid.tiles[mCoord.row][mCoord.col].type === 'hazard') score -= 18;
        if (skill.kind === 'art') score += 5;

        if (!startsCast && score > bestInstantScore) {
          bestInstantScore = score;
          bestInstantDecision = { moveCoord: mCoord, skillId: skill.id, targetCoord: target.coord };
        }

        // Avoid starting a vulnerable cast when critically injured and an instant attack/craft is available
        if (isCriticallyInjured && startsCast) {
          score -= 18;
        }

        if (score > bestScore) {
          bestScore = score;
          bestDecision = { moveCoord: mCoord, skillId: skill.id, targetCoord: target.coord };
        }
      }
    }
  }

  if (isCriticallyInjured && bestInstantDecision && bestInstantScore >= bestScore) {
    return bestInstantDecision;
  }
  if (bestDecision) return bestDecision;

  // Otherwise march closer to the nearest ally
  const nearestAlly = allies.sort((a, b) => manhattan(actor.coord, a.coord) - manhattan(actor.coord, b.coord))[0];
  let bestMove = actor.coord;
  let bestDist = manhattan(actor.coord, nearestAlly.coord);
  for (const mCoord of moveTiles) {
    const d = manhattan(mCoord, nearestAlly.coord);
    if (d < bestDist) {
      bestDist = d;
      bestMove = mCoord;
    }
  }
  return { moveCoord: bestMove, skillId: 'wait', targetCoord: bestMove };
}
