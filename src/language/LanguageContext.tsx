import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getSentenceById, HU_CORPUS } from './corpus';
import {
  applySrsGrade,
  exportLearnerJson,
  getDueFlashcards,
  importLearnerJson,
  loadLearnerState,
  recordEncounterInState,
  recordGrammarExpandInState,
  recordLookupInState,
  saveLearnerState,
  toggleSaveInState,
  updateLearnerSettings,
} from './learnerStorage';
import type { HuSentence, HuToken, LearnerSettings, LearnerStoreState } from './types';
import { useHungarianSpeech } from './useHungarianSpeech';

export type ActiveOverlay =
  | { kind: 'none' }
  | {
      kind: 'popover';
      sentence: HuSentence;
      tokenIndex: number;
      anchorRect: DOMRect;
    }
  | {
      kind: 'meg-sheet';
      sentence: HuSentence;
      tokenIndex: number;
      returnToPopoverAnchor?: DOMRect;
    }
  | {
      kind: 'szotar';
      initialTab: 'saved' | 'looked-up' | 'all' | 'flashcards';
    };

export interface LanguageContextValue {
  getSentence: (sentenceId: string) => HuSentence | undefined;
  overlay: ActiveOverlay;
  isOverlayOpen: boolean;
  inspectToken: (sentence: HuSentence, tokenIndex: number, anchorEl: HTMLElement) => void;
  openMegSheet: (sentence?: HuSentence, tokenIndex?: number) => void;
  selectSheetToken: (tokenIndex: number) => void;
  openSzotar: (tab?: 'saved' | 'looked-up' | 'all' | 'flashcards') => void;
  closeOverlay: () => void;
  stepBackOverlay: () => void;
  learner: LearnerStoreState;
  dueFlashcardCount: number;
  recordSentenceEncounter: (sentence: HuSentence) => void;
  toggleSaveWord: (token: HuToken, sentenceId: string) => void;
  gradeFlashcard: (lemma: string, grade: 'again' | 'hard' | 'good') => void;
  updateSettings: (patch: Partial<LearnerSettings>) => void;
  exportProgressJson: () => string;
  importProgressJson: (raw: string) => { ok: boolean; error?: string };
  speech: {
    hasHuVoice: boolean;
    voiceName: string | null;
    isSpeaking: boolean;
    speak: (text: string, rate?: number) => void;
    stop: () => void;
  };
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [learner, setLearner] = useState<LearnerStoreState>(() => loadLearnerState());
  const [overlay, setOverlay] = useState<ActiveOverlay>({ kind: 'none' });
  const speech = useHungarianSpeech();
  const saveTimerRef = useRef<number | null>(null);
  const learnerRef = useRef(learner);
  learnerRef.current = learner;
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;
  const hasHistoryEntryRef = useRef(false);
  const ignoreNextPopRef = useRef(false);

  const pushOverlayHistory = useCallback((kind: 'popover' | 'meg-sheet' | 'szotar') => {
    if (typeof window === 'undefined' || hasHistoryEntryRef.current) return;
    try {
      window.history.pushState({ huOverlay: kind }, '');
      hasHistoryEntryRef.current = true;
    } catch {
      // ignore
    }
  }, []);

  const popOverlayHistory = useCallback(() => {
    if (typeof window === 'undefined' || !hasHistoryEntryRef.current) return;
    hasHistoryEntryRef.current = false;
    if (window.history.state && window.history.state.huOverlay) {
      ignoreNextPopRef.current = true;
      try {
        window.history.back();
      } catch {
        ignoreNextPopRef.current = false;
      }
    }
  }, []);

  const scheduleSave = useCallback((next: LearnerStoreState) => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveLearnerState(next);
      saveTimerRef.current = null;
    }, 220);
  }, []);

  const updateLearner = useCallback(
    (updater: (prev: LearnerStoreState) => LearnerStoreState) => {
      setLearner((prev) => {
        const next = updater(prev);
        if (next !== prev) scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  // Force-flush learner state when PWA moves to background
  useEffect(() => {
    const flush = () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      saveLearnerState(learnerRef.current);
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  const getSentence = useCallback((id: string) => getSentenceById(id) ?? HU_CORPUS[id], []);

  const stepBackOverlay = useCallback(
    (fromPopState = false) => {
      const prev = overlayRef.current;
      if (prev.kind === 'meg-sheet' && prev.returnToPopoverAnchor) {
        setOverlay({
          kind: 'popover',
          sentence: prev.sentence,
          tokenIndex: prev.tokenIndex,
          anchorRect: prev.returnToPopoverAnchor,
        });
        if (fromPopState) {
          pushOverlayHistory('popover');
        }
        return;
      }
      speech.stop();
      setOverlay({ kind: 'none' });
      if (!fromPopState) {
        popOverlayHistory();
      }
    },
    [speech, pushOverlayHistory, popOverlayHistory]
  );

  const closeOverlay = useCallback(() => {
    speech.stop();
    setOverlay({ kind: 'none' });
    popOverlayHistory();
  }, [speech, popOverlayHistory]);

  const openMegSheet = useCallback(
    (sentenceArg?: HuSentence, tokenIndexArg?: number) => {
      const prev = overlayRef.current;
      const sentence =
        sentenceArg ?? (prev.kind === 'popover' || prev.kind === 'meg-sheet' ? prev.sentence : undefined);
      if (!sentence) return;
      const tokenIndex =
        tokenIndexArg ??
        (prev.kind === 'popover' || prev.kind === 'meg-sheet'
          ? prev.tokenIndex
          : sentence.tokens.findIndex((t) => !t.isPunctuation));
      const safeIdx = Math.max(0, tokenIndex);
      updateLearner((l) => recordGrammarExpandInState(l, sentence.tokens[safeIdx], sentence.id));
      const returnToPopoverAnchor = prev.kind === 'popover' ? prev.anchorRect : undefined;
      pushOverlayHistory('meg-sheet');
      setOverlay({ kind: 'meg-sheet', sentence, tokenIndex: safeIdx, returnToPopoverAnchor });
    },
    [updateLearner, pushOverlayHistory]
  );

  // Android back-gesture support (stays mounted to catch async popstate from history.back())
  useEffect(() => {
    const onPopState = () => {
      if (ignoreNextPopRef.current) {
        ignoreNextPopRef.current = false;
        return;
      }
      if (overlayRef.current.kind === 'none') {
        hasHistoryEntryRef.current = false;
        return;
      }
      hasHistoryEntryRef.current = false;
      stepBackOverlay(true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [stepBackOverlay]);

  // Escape & M keyboard shortcuts
  useEffect(() => {
    if (overlay.kind === 'none') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stepBackOverlay(false);
      } else if (e.key.toLowerCase() === 'm' && overlay.kind === 'popover') {
        e.preventDefault();
        openMegSheet(overlay.sentence, overlay.tokenIndex);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlay, stepBackOverlay, openMegSheet]);

  const inspectToken = useCallback(
    (sentence: HuSentence, tokenIndex: number, anchorEl: HTMLElement) => {
      const token = sentence.tokens[tokenIndex];
      if (!token || token.isPunctuation) return;
      const anchorRect = anchorEl.getBoundingClientRect();
      updateLearner((prev) => recordLookupInState(prev, token, sentence.id));
      pushOverlayHistory('popover');
      setOverlay({ kind: 'popover', sentence, tokenIndex, anchorRect });
      if (learnerRef.current.settings.autoSpeakOnLookup && speech.hasHuVoice) {
        speech.speak(token.surface, 0.88);
      }
    },
    [updateLearner, pushOverlayHistory, speech]
  );

  const selectSheetToken = useCallback((tokenIndex: number) => {
    setOverlay((prev) => {
      if (prev.kind !== 'meg-sheet') return prev;
      return { ...prev, tokenIndex };
    });
  }, []);

  const openSzotar = useCallback(
    (initialTab: 'saved' | 'looked-up' | 'all' | 'flashcards' = 'saved') => {
      pushOverlayHistory('szotar');
      setOverlay({ kind: 'szotar', initialTab });
    },
    [pushOverlayHistory]
  );

  const recordSentenceEncounter = useCallback(
    (sentence: HuSentence) => {
      updateLearner((prev) => recordEncounterInState(prev, sentence));
    },
    [updateLearner]
  );

  const toggleSaveWord = useCallback(
    (token: HuToken, sentenceId: string) => {
      updateLearner((prev) => toggleSaveInState(prev, token, sentenceId));
    },
    [updateLearner]
  );

  const gradeFlashcard = useCallback(
    (lemma: string, grade: 'again' | 'hard' | 'good') => {
      updateLearner((prev) => applySrsGrade(prev, lemma, grade));
    },
    [updateLearner]
  );

  const updateSettings = useCallback(
    (patch: Partial<LearnerSettings>) => {
      updateLearner((prev) => updateLearnerSettings(prev, patch));
    },
    [updateLearner]
  );

  const exportProgressJson = useCallback(() => exportLearnerJson(learnerRef.current), []);

  const importProgressJson = useCallback(
    (raw: string) => {
      const res = importLearnerJson(raw);
      if (!res.ok) return res;
      setLearner(res.state);
      saveLearnerState(res.state);
      return { ok: true };
    },
    []
  );

  const dueFlashcardCount = useMemo(() => getDueFlashcards(learner, Date.now(), 99).length, [learner]);

  const value: LanguageContextValue = useMemo(
    () => ({
      getSentence,
      overlay,
      isOverlayOpen: overlay.kind !== 'none',
      inspectToken,
      openMegSheet,
      selectSheetToken,
      openSzotar,
      closeOverlay,
      stepBackOverlay,
      learner,
      dueFlashcardCount,
      recordSentenceEncounter,
      toggleSaveWord,
      gradeFlashcard,
      updateSettings,
      exportProgressJson,
      importProgressJson,
      speech,
    }),
    [
      getSentence,
      overlay,
      inspectToken,
      openMegSheet,
      selectSheetToken,
      openSzotar,
      closeOverlay,
      stepBackOverlay,
      learner,
      dueFlashcardCount,
      recordSentenceEncounter,
      toggleSaveWord,
      gradeFlashcard,
      updateSettings,
      exportProgressJson,
      importProgressJson,
      speech,
    ]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
