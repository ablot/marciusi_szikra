import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDefaultLearnerState } from '@/language/learnerStorage';
import {
  exportFullBackup,
  importFullBackup,
  loadFromSlot,
  saveToSlot,
  type SaveSlotData,
} from '@/state/saveManager';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

const sampleSave: SaveSlotData = {
  version: 1,
  savedAt: 1700000000000,
  mapId: 'pilvax',
  playerX: 4,
  playerY: 5,
  flags: { met_petofi: true },
  inventory: { coffee: 2 },
  chapterLabel: 'Pilvax Kávéház',
};

describe('saveManager full backup export/import', () => {
  const origWindow = globalThis.window;

  beforeEach(() => {
    const localStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    if (origWindow === undefined) {
      // @ts-expect-error restoring undefined window in node test env
      delete globalThis.window;
    } else {
      Object.defineProperty(globalThis, 'window', {
        value: origWindow,
        configurable: true,
        writable: true,
      });
    }
  });

  it('round-trips game save slots and learner state', () => {
    saveToSlot('auto', sampleSave);
    saveToSlot('slot2', { ...sampleSave, mapId: 'belvaros', chapterLabel: 'Belváros' });

    const learner = createDefaultLearnerState();
    learner.seenSentenceIds = ['intro_1'];
    learner.settings.uiLanguage = 'hu';

    const exported = exportFullBackup(learner);

    // Clear storage to simulate a fresh device
    window.localStorage.clear();
    expect(loadFromSlot('auto')).toBeNull();
    expect(loadFromSlot('slot2')).toBeNull();

    const res = importFullBackup(exported);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.importedSlots).toEqual(['auto', 'slot2']);
    expect(res.importedLearner?.seenSentenceIds).toEqual(['intro_1']);
    expect(res.importedLearner?.settings.uiLanguage).toBe('hu');
    expect(loadFromSlot('auto')?.mapId).toBe('pilvax');
    expect(loadFromSlot('slot2')?.mapId).toBe('belvaros');
  });

  it('accepts legacy Szótár-only JSON backups', () => {
    const learner = createDefaultLearnerState();
    learner.seenSentenceIds = ['s_legacy'];

    const res = importFullBackup(JSON.stringify(learner));
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.importedSlots).toEqual([]);
    expect(res.importedLearner?.seenSentenceIds).toEqual(['s_legacy']);
  });

  it('rejects invalid JSON, wrong format, corrupted slots, and empty backups', () => {
    expect(importFullBackup('{not-json').ok).toBe(false);
    expect(importFullBackup(JSON.stringify({ format: 'other', version: 1, saves: {} })).ok).toBe(false);
    expect(
      importFullBackup(
        JSON.stringify({ format: 'marciusi-szikra-backup', version: 1, exportedAt: 1, saves: {} })
      ).ok
    ).toBe(false);
    expect(
      importFullBackup(
        JSON.stringify({
          format: 'marciusi-szikra-backup',
          version: 1,
          exportedAt: 1,
          saves: { slot1: { version: 1, mapId: 'pilvax' } },
        })
      ).ok
    ).toBe(false);
  });
});
