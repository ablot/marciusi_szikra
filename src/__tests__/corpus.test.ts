import { describe, expect, it } from 'vitest';
import { HU_CORPUS } from '@/language/corpus';
import { validateCorpus } from '@/language/validator';
import { MAPS } from '@/world/maps';

describe('Hungarian 1848 Corpus Integrity', () => {
  it('validates every sentence with zero schema or reconstruction errors', () => {
    const issues = validateCorpus(HU_CORPUS);
    expect(issues).toEqual([]);
  });

  it('covers the full A1 -> B2+ CEFR progression with a rich open-world corpus', () => {
    const all = Object.values(HU_CORPUS);
    expect(all.length).toBeGreaterThanOrEqual(80);
    const levels = new Set(all.map((s) => s.cefr));
    expect(levels.has('A1')).toBe(true);
    expect(levels.has('A2')).toBe(true);
    expect(levels.has('B1')).toBe(true);
    expect(levels.has('B2')).toBe(true);
    expect(levels.has('B2+')).toBe(true);
  });

  it('ensures every NPC dialogue and hidden interactable across all 8 maps resolves in HU_CORPUS', () => {
    const mapList = Object.values(MAPS);
    expect(mapList.length).toBe(8);

    const missing: string[] = [];
    const flagSets: Array<Record<string, boolean>> = [
      {},
      {
        ch1_intro_done: true,
        sq_kokarda_started: true,
        sq_kokarda_student1: true,
        sq_kokarda_student2: true,
        sq_irinyi_started: true,
        got_tube: true,
        got_sulfur: true,
        tray1: true,
        tray2: true,
        tray3: true,
        board1: true,
        board2: true,
        board3: true,
        got_buda_key: true,
        won_egyetem_tutorial: true,
        won_nyomda_krenn: true,
        won_hajohid_crossing: true,
        won_buda_krenn_rematch: true,
        won_lederer_final: true,
        won_belvaros_spicli_csapda: true,
      },
    ];

    for (const map of mapList) {
      for (const npc of map.npcs) {
        for (const flags of flagSets) {
          for (const line of npc.dialogue(flags).lines) {
            if (!HU_CORPUS[line.sentenceId]) {
              missing.push(`${map.id}.npc.${npc.id} -> ${line.sentenceId}`);
            }
          }
        }
      }
      for (const it of map.interactables) {
        for (const flags of flagSets) {
          for (const line of it.onInspect(flags).lines) {
            if (!HU_CORPUS[line.sentenceId]) {
              missing.push(`${map.id}.inter.${it.id} -> ${line.sentenceId}`);
            }
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('enforces historically aligned 1848 East-West topology, valid warps, and map.desc entries', () => {
    const mapIds = Object.keys(MAPS);
    expect(mapIds).toContain('muzeum');

    // Every map.desc.* exists in HU_CORPUS
    for (const id of mapIds) {
      expect(HU_CORPUS[`map.desc.${id}`]).toBeDefined();
    }

    // Every warp targets an existing map and a walkable tile, and has a return warp
    for (const map of Object.values(MAPS)) {
      for (const w of map.warps) {
        const dest = MAPS[w.targetMap];
        expect(dest).toBeDefined();
        const ch = dest.layout[w.targetY]?.[w.targetX];
        expect(ch).toBeDefined();
        expect(['#', 'w', 't', 'p']).not.toContain(ch);
        expect(dest.warps.some((bw) => bw.targetMap === map.id)).toBe(true);
      }
    }

    // True 1848 compass: crossing Danube from Pest to Buda goes WEST (x=0); returning goes EAST (x=15)
    const hajohidWest = MAPS.hajohid.warps.filter((w) => w.x === 0);
    expect(hajohidWest.length).toBeGreaterThan(0);
    expect(hajohidWest.every((w) => w.targetMap === 'buda_var')).toBe(true);

    const hajohidEast = MAPS.hajohid.warps.filter((w) => w.x === MAPS.hajohid.width - 1);
    expect(hajohidEast.length).toBeGreaterThan(0);
    expect(hajohidEast.every((w) => w.targetMap === 'belvaros')).toBe(true);

    const budaEast = MAPS.buda_var.warps.filter((w) => w.x === MAPS.buda_var.width - 1);
    expect(budaEast.length).toBeGreaterThan(0);
    expect(budaEast.every((w) => w.targetMap === 'hajohid')).toBe(true);
  });
});
