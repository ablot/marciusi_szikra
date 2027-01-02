import React, { useLayoutEffect, useRef, useState } from 'react';
import { useLanguage } from '@/language/LanguageContext';
import { CEFR_COLORS, POS_LABELS } from '@/language/types';
import { useEscapeToClose } from './useEscapeToClose';

interface PosRect {
  top: number;
  left: number;
  width: number;
  placement: 'above' | 'below' | 'clamped';
  arrowLeft: number;
}

function computePosition(anchorRect: DOMRect, popHeight: number): PosRect {
  const margin = 10;
  const gap = 10;
  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  const vpW = vv?.width ?? window.innerWidth;
  const vpH = vv?.height ?? window.innerHeight;
  const vpL = vv?.offsetLeft ?? 0;
  const vpT = vv?.offsetTop ?? 0;

  const width = Math.min(340, vpW - margin * 2);
  const centerX = anchorRect.left + anchorRect.width / 2;
  const left = Math.max(vpL + margin, Math.min(centerX - width / 2, vpL + vpW - width - margin));
  const arrowLeft = Math.max(18, Math.min(centerX - left, width - 18));

  const spaceAbove = anchorRect.top - vpT - margin;
  const spaceBelow = vpT + vpH - anchorRect.bottom - margin;

  let top: number;
  let placement: PosRect['placement'];
  if (spaceAbove >= popHeight + gap) {
    top = anchorRect.top - popHeight - gap;
    placement = 'above';
  } else if (spaceBelow >= popHeight + gap) {
    top = anchorRect.bottom + gap;
    placement = 'below';
  } else {
    top = Math.max(vpT + margin, Math.min(anchorRect.top - popHeight / 2, vpT + vpH - popHeight - margin));
    placement = 'clamped';
  }
  return { top, left, width, placement, arrowLeft };
}

export const WordPopover: React.FC = () => {
  const { overlay, closeOverlay, openMegSheet, toggleSaveWord, inspectToken, getSentence, learner, speech } = useLanguage();
  const popRef = useRef<HTMLDivElement | null>(null);
  const [rect, setRect] = useState<PosRect | null>(null);

  useLayoutEffect(() => {
    if (overlay.kind !== 'popover') return;
    const update = () => {
      const h = popRef.current?.getBoundingClientRect().height ?? 190;
      setRect(computePosition(overlay.anchorRect, h));
    };
    update();
    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [overlay]);

  useEscapeToClose(overlay.kind === 'popover', closeOverlay);

  if (overlay.kind !== 'popover') return null;

  const { sentence, tokenIndex } = overlay;
  const token = sentence.tokens[tokenIndex];
  if (!token || token.isPunctuation) return null;

  const lemmaKey = (token.lemma ?? token.surface).toLowerCase().trim();
  const entry = learner.entries[lemmaKey];
  const isSaved = Boolean(entry?.saved);
  const cefr = token.cefr ?? sentence.cefr;
  const cefrCol = CEFR_COLORS[cefr];
  const posMeta = token.pos ? POS_LABELS[token.pos] : null;
  const microRule =
    token.conjugation?.triggerNote ??
    token.morphemes?.find((seg) => seg.stemChangeNote)?.stemChangeNote ??
    token.vowelHarmony?.note ??
    token.linkNote;

  const style: React.CSSProperties = rect
    ? { top: rect.top, left: rect.left, width: rect.width }
    : { top: -9999, left: -9999, width: 320 };

  const handleBackdropPoint = (clientX: number, clientY: number) => {
    const els = document.elementsFromPoint(clientX, clientY);
    for (const el of els) {
      if (!(el instanceof HTMLElement)) continue;
      if (el.classList.contains('hu-overlay-backdrop')) continue;
      const hit = el.closest('.hu-word[data-hu-sentence][data-hu-token-index]');
      if (hit instanceof HTMLElement) {
        const sid = hit.dataset.huSentence;
        const idx = Number(hit.dataset.huTokenIndex);
        const targetSentence = sid === sentence.id ? sentence : sid ? getSentence(sid) : undefined;
        if (
          targetSentence &&
          !Number.isNaN(idx) &&
          (targetSentence.id !== sentence.id || idx !== tokenIndex)
        ) {
          inspectToken(targetSentence, idx, hit);
          return;
        }
      }
      break;
    }
    closeOverlay();
  };

  return (
    <>
      <div
        className="hu-overlay-backdrop"
        onClick={(e) => {
          e.stopPropagation();
          handleBackdropPoint(e.clientX, e.clientY);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleBackdropPoint(e.clientX, e.clientY);
        }}
      />
      <div
        ref={popRef}
        className="hu-popover"
        style={style}
        role="dialog"
        aria-label={`${token.surface} translation`}
        onClick={(e) => e.stopPropagation()}
      >
        {rect && rect.placement !== 'clamped' && (
          <span
            className={`hu-popover-arrow ${
              rect.placement === 'above' ? 'hu-popover-arrow--above' : 'hu-popover-arrow--below'
            }`}
            style={{ left: rect.arrowLeft }}
          />
        )}

        <div className="hu-pop-head">
          <div>
            <div className="hu-pop-word">{token.surface}</div>
            <div className="hu-pop-lemma">
              {token.lemma && token.lemma.toLowerCase() !== token.surface.toLowerCase() && (
                <>← {token.lemma} · </>
              )}
              {posMeta && (
                <span>
                  {posMeta.hu} ({posMeta.en}) ·{' '}
                </span>
              )}
              <span
                style={{
                  display: 'inline-block',
                  padding: '0 4px',
                  borderRadius: 4,
                  fontSize: '0.64rem',
                  fontWeight: 700,
                  background: cefrCol.bg,
                  color: cefrCol.fg,
                  border: `1px solid ${cefrCol.border}`,
                }}
              >
                {cefr}
              </span>
              {token.pronunciationHint && (
                <span style={{ marginLeft: 5, fontStyle: 'italic' }}>/{token.pronunciationHint}/</span>
              )}
            </div>
          </div>

          {speech.hasHuVoice && (
            <div className="hu-pop-icons">
              <button
                type="button"
                className="hu-icon-btn"
                title="Kiejtés (Pronounce)"
                aria-label="Kiejtés"
                onClick={() => speech.speak(token.surface, 0.88)}
              >
                🔊
              </button>
            </div>
          )}
        </div>

        <div className="hu-pop-gloss">{token.gloss}</div>
        {token.dictMeaning && token.dictMeaning !== token.gloss && (
          <div className="hu-pop-dict">Dict: {token.dictMeaning}</div>
        )}

        {token.morphemes && token.morphemes.length > 0 && (
          <div className="morpheme-row">
            {token.morphemes.map((seg, i) => (
              <React.Fragment key={`${seg.form}-${i}`}>
                {i > 0 && <span style={{ fontSize: '0.68rem', color: '#8C745D' }}>+</span>}
                <span className={`morph-chip morph-chip--${seg.role}`}>
                  <strong>{seg.form}</strong> · {seg.gloss}
                </span>
              </React.Fragment>
            ))}
          </div>
        )}

        {microRule && <div className="hu-pop-rule">{microRule}</div>}

        <div className="hu-pop-footer">
          <button
            type="button"
            className={`hu-save-btn ${isSaved ? 'hu-save-btn--active' : ''}`}
            onClick={() => toggleSaveWord(token, sentence.id)}
          >
            {isSaved ? '★ Mentve' : '☆ Mentés'}
          </button>
          <button
            type="button"
            className="hu-meg-btn"
            onClick={() => openMegSheet(sentence, tokenIndex)}
          >
            Még ▸
          </button>
        </div>
      </div>
    </>
  );
};
