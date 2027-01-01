import { describe, expect, it } from 'vitest';
import { normalizeHungarianForTts } from '@/language/useHungarianSpeech';

describe('normalizeHungarianForTts', () => {
  it('rewrites Pilvax variants to Hungarian ksz spelling while preserving case and suffixes', () => {
    expect(normalizeHungarianForTts('Pilvax kávé')).toBe('Pilvaksz kávé');
    expect(normalizeHungarianForTts('Pilvaxban')).toBe('Pilvakszban');
    expect(normalizeHungarianForTts('Pilvaxnál')).toBe('Pilvaksznál');
    expect(normalizeHungarianForTts('A pilvaxi üzenet')).toBe('A pilvakszi üzenet');
    expect(normalizeHungarianForTts('PILVAX')).toBe('PILVAKSZ');
  });

  it('leaves regular Hungarian words and sentences unchanged', () => {
    expect(normalizeHungarianForTts('Gyógyszer')).toBe('Gyógyszer');
    expect(normalizeHungarianForTts('Irinyi-gyufa')).toBe('Irinyi-gyufa');
    expect(normalizeHungarianForTts('Talpra, magyar!')).toBe('Talpra, magyar!');
  });
});
