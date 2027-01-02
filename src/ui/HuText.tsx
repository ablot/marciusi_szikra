import React, { useEffect, useRef, useState } from 'react';
import { isOpeningPunct } from '@/language/builder';
import { useLanguage } from '@/language/LanguageContext';
import type { HuSentence, HuToken, LearnerVisualMode } from '@/language/types';
import { MOVE_SLOP_PX, useLongPress, wasRecentWordInspect } from '@/language/useLongPress';

export interface HuTextProps {
  sentenceId?: string;
  sentence?: HuSentence;
  revealedCharCount?: number;
  interactionContext?: 'default' | 'inside-button' | 'scrollable-log';
  forceVisualMode?: LearnerVisualMode;
  onDark?: boolean;
  trackEncounter?: boolean;
  className?: string;
}

interface HuWordProps {
  sentence: HuSentence;
  token: HuToken;
  tokenIndex: number;
  visualMode: LearnerVisualMode;
  interactionContext: 'default' | 'inside-button' | 'scrollable-log';
  onDark: boolean;
  charStart: number;
  revealedCharCount?: number;
}

const HuWord: React.FC<HuWordProps> = ({
  sentence,
  token,
  tokenIndex,
  visualMode,
  interactionContext,
  onDark,
  charStart,
  revealedCharCount,
}) => {
  const { inspectToken, overlay, learner } = useLanguage();
  const [pressing, setPressing] = useState(false);
  const tapStartRef = useRef<{ x: number; y: number } | null>(null);
  const draggedRef = useRef(false);

  const isRevealed = revealedCharCount === undefined || charStart < revealedCharCount;
  const visibleLen =
    revealedCharCount === undefined ? token.surface.length : Math.max(0, Math.min(token.surface.length, revealedCharCount - charStart));

  const lp = useLongPress({
    disabled: !isRevealed || Boolean(token.isPunctuation),
    hapticsEnabled: learner.settings.hapticsEnabled,
    onPressStartFeedback: () => setPressing(true),
    onPressCancelFeedback: () => setPressing(false),
    onInspect: (el) => inspectToken(sentence, tokenIndex, el),
  });

  if (token.isPunctuation) {
    return (
      <span className={visibleLen === 0 ? 'hu-invisible' : undefined}>
        {token.surface}
      </span>
    );
  }

  const lemmaKey = (token.lemma ?? token.surface).toLowerCase().trim();
  const entry = learner.entries[lemmaKey];
  const isActive =
    (overlay.kind === 'popover' || overlay.kind === 'meg-sheet') &&
    overlay.sentence.id === sentence.id &&
    overlay.tokenIndex === tokenIndex;

  const isLinked =
    (overlay.kind === 'popover' || overlay.kind === 'meg-sheet') &&
    overlay.sentence.id === sentence.id &&
    overlay.sentence.tokens[overlay.tokenIndex]?.linkedTokenIds?.includes(token.id);

  let underlineClass = '';
  if (visualMode === 'guided') {
    if (!entry || entry.mastery === 'new') underlineClass = 'hu-word--new';
    else if (entry.mastery === 'learning') underlineClass = 'hu-word--learning';
  } else if (visualMode === 'subtle') {
    if (entry?.saved) underlineClass = 'hu-word--subtle';
  }

  const isLogWord = interactionContext === 'scrollable-log';

  const classes = [
    'hu-word',
    interactionContext === 'inside-button' ? 'hu-word--button' : '',
    isLogWord ? 'hu-word--log' : '',
    onDark ? 'hu-word--on-dark' : '',
    underlineClass,
    pressing ? 'hu-word--pressing' : '',
    isActive ? 'hu-word--active' : '',
    isLinked ? 'hu-word--linked' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const shownText = token.surface.slice(0, visibleLen);
  const hiddenText = token.surface.slice(visibleLen);

  const logHandlers = isLogWord
    ? {
        onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
          if (isRevealed && e.isPrimary && (e.pointerType !== 'mouse' || e.button === 0)) {
            tapStartRef.current = { x: e.clientX, y: e.clientY };
            draggedRef.current = false;
          }
          lp.onPointerDown(e);
        },
        onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
          if (tapStartRef.current) {
            const dx = e.clientX - tapStartRef.current.x;
            const dy = e.clientY - tapStartRef.current.y;
            if (Math.hypot(dx, dy) > MOVE_SLOP_PX) {
              draggedRef.current = true;
            }
          }
          lp.onPointerMove(e);
        },
        onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
          tapStartRef.current = null;
          lp.onPointerUp(e);
        },
        onPointerCancel: () => {
          tapStartRef.current = null;
          draggedRef.current = true;
          lp.onPointerCancel();
        },
        onClick: (e: React.MouseEvent<HTMLElement>) => {
          if (!isRevealed || wasRecentWordInspect() || draggedRef.current) {
            draggedRef.current = false;
            return;
          }
          e.stopPropagation();
          inspectToken(sentence, tokenIndex, e.currentTarget);
        },
      }
    : null;

  return (
    <span
      className={classes}
      data-hu-token={token.id}
      data-hu-sentence={sentence.id}
      data-hu-token-index={tokenIndex}
      {...lp}
      {...(logHandlers ?? {})}
    >
      {shownText}
      {hiddenText && <span className="hu-invisible">{hiddenText}</span>}
    </span>
  );
};

export const HuText: React.FC<HuTextProps> = ({
  sentenceId,
  sentence: sentenceProp,
  revealedCharCount,
  interactionContext = 'default',
  forceVisualMode,
  onDark = false,
  trackEncounter = true,
  className,
}) => {
  const { getSentence, learner, recordSentenceEncounter } = useLanguage();
  const sentence = sentenceProp ?? (sentenceId ? getSentence(sentenceId) : undefined);

  useEffect(() => {
    if (trackEncounter && sentence) {
      recordSentenceEncounter(sentence);
    }
  }, [sentence, trackEncounter, recordSentenceEncounter]);

  if (!sentence) {
    return <span className={className}>{sentenceId ?? ''}</span>;
  }

  const visualMode =
    forceVisualMode ??
    (learner.settings.uiLanguage === 'hu' ? 'immersive' : learner.settings.visualMode);

  let cursor = 0;
  return (
    <span className={className}>
      {sentence.tokens.map((token, idx) => {
        const isOpen = Boolean(token.isPunctuation && isOpeningPunct(token.surface));
        const needsSpace =
          idx > 0 &&
          token.spaceBefore !== false &&
          (!token.isPunctuation || (isOpen && token.spaceBefore === true));
        const spaceOffset = needsSpace ? 1 : 0;
        const charStart = cursor + spaceOffset;
        cursor = charStart + token.surface.length;

        // Bind trailing punctuation to its word with nowrap so it never orphans
        const nextTok = sentence.tokens[idx + 1];
        const prevTok = sentence.tokens[idx - 1];
        const prevIsOpen = Boolean(prevTok?.isPunctuation && isOpeningPunct(prevTok.surface));
        const nextIsClosingPunct = Boolean(
          nextTok?.isPunctuation && !nextTok.spaceBefore && !isOpeningPunct(nextTok.surface)
        );
        const prevWasClosingPunct = Boolean(
          prevTok?.isPunctuation && !prevTok.spaceBefore && !prevIsOpen && idx > 0
        );
        if (token.isPunctuation && !token.spaceBefore && !isOpen && idx > 0) {
          return null;
        }
        if (nextIsClosingPunct && nextTok) {
          const punctStart = cursor;
          return (
            <React.Fragment key={token.id}>
              {needsSpace ? ' ' : null}
              <span className="hu-nowrap">
                <HuWord
                  sentence={sentence}
                  token={token}
                  tokenIndex={idx}
                  visualMode={visualMode}
                  interactionContext={interactionContext}
                  onDark={onDark}
                  charStart={charStart}
                  revealedCharCount={revealedCharCount}
                />
                <HuWord
                  sentence={sentence}
                  token={nextTok}
                  tokenIndex={idx + 1}
                  visualMode={visualMode}
                  interactionContext={interactionContext}
                  onDark={onDark}
                  charStart={punctStart}
                  revealedCharCount={revealedCharCount}
                />
              </span>
            </React.Fragment>
          );
        }

        return (
          <React.Fragment key={token.id}>
            {needsSpace || (prevWasClosingPunct && !token.isPunctuation) ? ' ' : null}
            <HuWord
              sentence={sentence}
              token={token}
              tokenIndex={idx}
              visualMode={visualMode}
              interactionContext={interactionContext}
              onDark={onDark}
              charStart={charStart}
              revealedCharCount={revealedCharCount}
            />
          </React.Fragment>
        );
      })}
    </span>
  );
};
