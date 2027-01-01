import { CORPUS_CHAPTER_1 } from './corpusChapter1';
import { CORPUS_CHAPTER_2 } from './corpusChapter2';
import { CORPUS_CHAPTER_3 } from './corpusChapter3';
import { CORPUS_CHAPTER_4 } from './corpusChapter4';
import { CORPUS_EXPLORATION } from './corpusExploration';
import { CORPUS_UI_COMBAT } from './corpusUiCombat';
import type { HuSentence } from './types';

export const HU_CORPUS: Record<string, HuSentence> = {
  ...CORPUS_UI_COMBAT,
  ...CORPUS_CHAPTER_1,
  ...CORPUS_CHAPTER_2,
  ...CORPUS_CHAPTER_3,
  ...CORPUS_CHAPTER_4,
  ...CORPUS_EXPLORATION,
};

export function getSentenceById(id: string): HuSentence | undefined {
  return HU_CORPUS[id];
}
