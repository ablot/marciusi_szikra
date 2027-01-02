import type { PartyStatBonuses } from '@/world/types';
import { SKILLS } from './data/skills';
import { HERO_TEMPLATES } from './data/units';

export const MAX_PARTY_LEVEL = 5;
export const LEVEL_XP_THRESHOLDS = [0, 100, 250, 450, 700] as const;
export const PRACTICE_PARTY_LEVEL = 4;

export function getPartyLevel(xp: number): number {
  let lvl = 1;
  for (let i = 0; i < LEVEL_XP_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_XP_THRESHOLDS[i]) lvl = i + 1;
  }
  return lvl;
}

export function getNextLevelXp(level: number): number | null {
  if (level >= MAX_PARTY_LEVEL) return null;
  return LEVEL_XP_THRESHOLDS[Math.max(1, level)];
}

export function getLevelStatBonus(
  level: number
): Pick<PartyStatBonuses, 'maxHp' | 'maxEp' | 'atk' | 'ats' | 'spd'> {
  if (level >= 5) return { maxHp: 65, maxEp: 40, atk: 12, ats: 12, spd: 4 };
  if (level === 4) return { maxHp: 45, maxEp: 30, atk: 9, ats: 9, spd: 3 };
  if (level === 3) return { maxHp: 30, maxEp: 20, atk: 6, ats: 6, spd: 2 };
  if (level === 2) return { maxHp: 15, maxEp: 10, atk: 3, ats: 3, spd: 1 };
  return { maxHp: 0, maxEp: 0, atk: 0, ats: 0, spd: 0 };
}

export function getUnlockedSkillsForHero(
  heroId: string,
  level: number
): { craftIds: string[]; artIds: string[]; sCraftId?: string } {
  const tmpl = HERO_TEMPLATES[heroId];
  if (!tmpl) return { craftIds: [], artIds: [] };
  const craftIds = level >= 3 ? [...tmpl.craftIds] : tmpl.craftIds.slice(0, 1);
  const artIds = level < 2 ? [] : level >= 4 ? [...tmpl.artIds] : tmpl.artIds.slice(0, 1);
  const sCraftId = level >= 3 ? tmpl.sCraftId : undefined;
  return { craftIds, artIds, sCraftId };
}

export function getRecruitedPartyIds(flags: Record<string, boolean>): string[] {
  const ids: string[] = ['petofi', 'julia'];
  if (flags.landerer_done || flags.won_nyomda_krenn) ids.push('jokai');
  if (flags.nemzeti_dal_heard || flags.won_hajohid_crossing) ids.push('vasvari');
  if (flags.recruited_roza) ids.push('roza');
  return ids;
}

export function inferLegacyPartyXp(
  flags: Record<string, boolean>,
  discoveredSecretsCount: number
): number {
  let xp = discoveredSecretsCount * 15;
  if (flags.won_egyetem_tutorial) xp += 100;
  if (flags.won_nyomda_krenn) xp += 160;
  if (flags.won_hajohid_crossing) xp += 200;
  if (flags.won_belvaros_spicli_csapda) xp += 240;
  if (flags.won_buda_krenn_rematch) xp += 260;
  if (flags.won_lederer_final) xp += 400;
  return xp;
}

export const HERO_PROFILES: Record<
  string,
  { fullNameHu: string; bioHu: string; joinHintHu: string }
> = {
  petofi: {
    fullNameHu: 'Petőfi Sándor',
    bioHu: 'A márciusi ifjak lángoló költője. Erős közelharcos, aki késlelteti és megtöri az ellenséget.',
    joinHintHu: 'Kezdettől a csapat tagja (Pilvax).',
  },
  julia: {
    fullNameHu: 'Szendrey Júlia',
    bioHu: 'Éles eszű írónő és a forradalom stratégiája. Távolról támad, gyógyítja és védi a társakat.',
    joinHintHu: 'Kezdettől a csapat tagja (Pilvax).',
  },
  jokai: {
    fullNameHu: 'Jókai Mór',
    bioHu: 'Regényíró és szellemes szónok. Megszakítja az ellenséges terveket és megzavarja a cenzorokat.',
    joinHintHu: 'Csatlakozik a Landerer-nyomdában.',
  },
  vasvari: {
    fullNameHu: 'Vasvári Pál',
    bioHu: 'A pesti egyetemi ifjúság vezére. Szívós élharcos, aki áttöri a barikádokat és visszaszorítja az őrséget.',
    joinHintHu: 'Csatlakozik a Múzeumkertben.',
  },
  roza: {
    fullNameHu: 'Laborfalvi Róza',
    bioHu: 'A Nemzeti Színház ünnepelt drámai színésznője. Erős retorikai képességekkel támogatja a csapatot.',
    joinHintHu: 'Titkos társ — Pest Belvárosa.',
  },
};

export interface HeroSkillRoadmapEntry {
  skillId: string;
  nameHu: string;
  unlockLevel: number;
  kindHu: string;
  unlocked: boolean;
}

export function getHeroSkillRoadmap(
  heroId: string,
  level: number
): HeroSkillRoadmapEntry[] {
  const tmpl = HERO_TEMPLATES[heroId];
  if (!tmpl) return [];
  const entries: HeroSkillRoadmapEntry[] = [];
  const nameOf = (id: string) => SKILLS[id]?.nameFallback ?? id;

  if (tmpl.craftIds[0]) {
    entries.push({
      skillId: tmpl.craftIds[0],
      nameHu: nameOf(tmpl.craftIds[0]),
      unlockLevel: 1,
      kindHu: 'Képesség',
      unlocked: level >= 1,
    });
  }
  if (tmpl.artIds[0]) {
    entries.push({
      skillId: tmpl.artIds[0],
      nameHu: nameOf(tmpl.artIds[0]),
      unlockLevel: 2,
      kindHu: 'Eszme',
      unlocked: level >= 2,
    });
  }
  if (tmpl.craftIds[1]) {
    entries.push({
      skillId: tmpl.craftIds[1],
      nameHu: nameOf(tmpl.craftIds[1]),
      unlockLevel: 3,
      kindHu: 'Képesség',
      unlocked: level >= 3,
    });
  }
  for (const artId of tmpl.artIds.slice(1)) {
    entries.push({
      skillId: artId,
      nameHu: nameOf(artId),
      unlockLevel: 4,
      kindHu: 'Eszme',
      unlocked: level >= 4,
    });
  }
  if (tmpl.sCraftId) {
    entries.push({
      skillId: tmpl.sCraftId,
      nameHu: nameOf(tmpl.sCraftId),
      unlockLevel: 3,
      kindHu: 'S-Képesség',
      unlocked: level >= 3,
    });
  }
  return entries;
}

export function getLevelUnlockSummaryHu(level: number, partyIds: string[]): string[] {
  const lines: string[] = [];
  if (level === 2) {
    lines.push('Új parancs: Eszme (EP) — erősebb tervek és gyógyítás!');
    const names = partyIds
      .map((id) => {
        const tmpl = HERO_TEMPLATES[id];
        const art = tmpl?.artIds[0] ? SKILLS[tmpl.artIds[0]]?.nameFallback : null;
        return art ? `${tmpl.nameHu}: ${art}` : null;
      })
      .filter((x): x is string => Boolean(x));
    if (names.length > 0) lines.push(names.join(' · '));
  } else if (level === 3) {
    lines.push('Új képességek + S! S-Képesség (100+ CP) minden hősnél:');
    const names = partyIds
      .map((id) => {
        const tmpl = HERO_TEMPLATES[id];
        const craft = tmpl?.craftIds[1] ? SKILLS[tmpl.craftIds[1]]?.nameFallback : null;
        return craft ? `${tmpl.nameHu}: ${craft}` : null;
      })
      .filter((x): x is string => Boolean(x));
    if (names.length > 0) lines.push(names.join(' · '));
  } else if (level === 4) {
    lines.push('Haladó Eszmék (EP) megnyíltak minden hősnél!');
  } else if (level === 5) {
    lines.push('Csúcsforma: +20 HP, +10 EP, +3 ATK/ATS, +1 SPD!');
  }
  return lines;
}
