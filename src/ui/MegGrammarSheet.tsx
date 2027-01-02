import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/language/LanguageContext';
import { CEFR_COLORS, POS_LABELS } from '@/language/types';
import { useEscapeToClose } from './useEscapeToClose';

export const MegGrammarSheet: React.FC = () => {
  const { overlay, closeOverlay, selectSheetToken, toggleSaveWord, learner, speech } = useLanguage();
  const [focusedGrammarId, setFocusedGrammarId] = useState<string | null>(null);
  const currentSentenceId = overlay.kind === 'meg-sheet' ? overlay.sentence.id : null;

  useEffect(() => {
    setFocusedGrammarId(null);
  }, [currentSentenceId]);

  useEscapeToClose(overlay.kind === 'meg-sheet', closeOverlay);

  if (overlay.kind !== 'meg-sheet') return null;

  const { sentence, tokenIndex } = overlay;
  const activeToken = sentence.tokens[tokenIndex];
  const activeGrammar = sentence.grammarPoints.find((g) => g.id === focusedGrammarId);
  const cefrCol = CEFR_COLORS[sentence.cefr];

  const activeLemma = (activeToken?.lemma ?? activeToken?.surface ?? '').toLowerCase().trim();
  const isSaved = Boolean(activeLemma && learner.entries[activeLemma]?.saved);

  const wordTokens = sentence.tokens.filter((t) => !t.isPunctuation);

  return (
    <div
      className="sheet-backdrop sheet-backdrop--lang"
      onClick={() => closeOverlay()}
      role="dialog"
      aria-modal="true"
      aria-label="Mondatelemzés"
    >
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, rowGap: 4, flexWrap: 'wrap', minWidth: 0 }}>
            <span className="sheet-title">Mondatelemzés · Még</span>
            <span
              style={{
                padding: '1px 6px',
                borderRadius: 5,
                fontSize: '0.68rem',
                fontWeight: 700,
                background: cefrCol.bg,
                color: cefrCol.fg,
                border: `1px solid ${cefrCol.border}`,
              }}
            >
              {sentence.cefr}
            </span>
            {sentence.korhuBadge && <span className="korhu-badge">1848 Korhű</span>}
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            {speech.hasHuVoice && (
              <button
                type="button"
                className="hud-pill-btn"
                onClick={() => speech.speak(sentence.text, 0.85)}
                title="Teljes mondat"
              >
                🔊 0.85×
              </button>
            )}
            <button
              type="button"
              className="hud-pill-btn"
              onClick={() => closeOverlay()}
              aria-label="Bezárás"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="sheet-body">
          <div className="meg-two-col">
            {/* Left column: Sentence chips, translations, focused word */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.72rem',
                  color: '#5C4838',
                  fontWeight: 600,
                  paddingRight: 8,
                  lineHeight: 1.35,
                }}
              >
                Koppints bármelyik szóra · Tap any word to inspect:
              </div>

              <div className="token-ribbon">
                {sentence.tokens.map((tok, idx) => {
                  if (tok.isPunctuation) {
                    return (
                      <span key={tok.id} style={{ alignSelf: 'center', fontWeight: 700, marginLeft: -2 }}>
                        {tok.surface}
                      </span>
                    );
                  }
                  const isAct = idx === tokenIndex;
                  const isLinked = activeToken?.linkedTokenIds?.includes(tok.id);
                  const isGramHi = activeGrammar?.targetTokenIds.includes(tok.id);
                  const cls = [
                    'token-chip',
                    isAct ? 'token-chip--active' : '',
                    !isAct && isLinked ? 'token-chip--linked' : '',
                    !isAct && !isLinked && isGramHi ? 'token-chip--highlight' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <button
                      key={tok.id}
                      type="button"
                      className={cls}
                      onClick={() => selectSheetToken(idx)}
                    >
                      {tok.surface}
                    </button>
                  );
                })}
              </div>

              {/* Natural Translation */}
              <div
                style={{
                  padding: '9px 11px',
                  borderRadius: 9,
                  background: '#FFFDF8',
                  border: '1.5px solid #D6C5A1',
                }}
              >
                <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#5C4838', fontWeight: 700 }}>
                  Természetes fordítás · Natural English
                  {sentence.register && sentence.register !== 'neutral' && (
                    <span style={{ marginLeft: 8, color: '#2F7282' }}>
                      [{sentence.register === 'tegezes' ? 'tegezés · informal' : sentence.register === 'magazas' ? 'magázás · formal' : '1848 korhű'}]
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.96rem', fontWeight: 700, marginTop: 3 }}>
                  {sentence.naturalTranslation}
                </div>
              </div>

              {/* Interlinear Literal Gloss */}
              <div>
                <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#5C4838', fontWeight: 700, marginBottom: 4 }}>
                  Szó szerinti szerkezet · Word-by-word
                </div>
                <div className="interlinear-row">
                  {wordTokens.map((tok) => (
                    <div key={tok.id} className="interlinear-pair">
                      <span className="interlinear-hu">{tok.surface}</span>
                      <span className="interlinear-en">{tok.literalSlot ?? tok.gloss}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Focused Token Morpheme Spotlight */}
              {activeToken && !activeToken.isPunctuation && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#F4ECDA',
                    border: '1.5px solid #C89A42',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.12rem' }}>
                        {activeToken.surface}
                      </strong>
                      {activeToken.lemma && activeToken.lemma !== activeToken.surface.toLowerCase() && (
                        <span style={{ fontSize: '0.78rem', color: '#5C4838', marginLeft: 6 }}>
                          ← {activeToken.lemma}
                        </span>
                      )}
                      {activeToken.pos && (
                        <span style={{ fontSize: '0.72rem', color: '#2F7282', marginLeft: 6 }}>
                          ({POS_LABELS[activeToken.pos].hu})
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`hu-save-btn ${isSaved ? 'hu-save-btn--active' : ''}`}
                      style={{ minHeight: 32, padding: '0 10px', fontSize: '0.74rem' }}
                      onClick={() => toggleSaveWord(activeToken, sentence.id)}
                    >
                      {isSaved ? '★ Mentve' : '☆ Mentés'}
                    </button>
                  </div>

                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#A92622', marginTop: 2 }}>
                    {activeToken.gloss}
                  </div>

                  {activeToken.morphemes && activeToken.morphemes.length > 0 && (
                    <div className="morpheme-row">
                      {activeToken.morphemes.map((seg, i) => (
                        <span key={`${seg.form}-${i}`} className={`morph-chip morph-chip--${seg.role}`}>
                          <strong>{seg.form}</strong>: {seg.gloss}
                          {seg.huTerm ? ` (${seg.huTerm})` : ''}
                          {seg.stemChangeNote ? ` — ${seg.stemChangeNote}` : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  {activeToken.vowelHarmony && (
                    <div className="hu-pop-rule" style={{ marginTop: 6 }}>
                      🎵 {activeToken.vowelHarmony.note}
                    </div>
                  )}
                  {activeToken.conjugation && (
                    <div className="hu-pop-rule" style={{ marginTop: 4 }}>
                      ⚙ {activeToken.conjugation.triggerNote}
                    </div>
                  )}
                  {activeToken.linkNote && (
                    <div className="hu-pop-rule" style={{ marginTop: 4 }}>
                      🔗 {activeToken.linkNote}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right column: Grammar Cards & Historical Note */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4, minWidth: 0, paddingRight: 4 }}>
              <div
                style={{
                  fontSize: '0.72rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: '#5C4838',
                  fontWeight: 700,
                  paddingRight: 6,
                }}
              >
                Nyelvtani magyarázat · Grammar Highlights ({sentence.grammarPoints.length})
              </div>

              {sentence.grammarPoints.length === 0 ? (
                <div style={{ fontSize: '0.84rem', color: '#5C4838', fontStyle: 'italic' }}>
                  Tap any word chip on the left to explore its morphemes and case endings.
                </div>
              ) : (
                sentence.grammarPoints.map((point) => {
                  const active =
                    focusedGrammarId === point.id ||
                    (activeToken && point.targetTokenIds.includes(activeToken.id));
                  return (
                    <button
                      key={point.id}
                      type="button"
                      className={`grammar-card ${active ? 'grammar-card--active' : ''}`}
                      onClick={() =>
                        setFocusedGrammarId((prev) => (prev === point.id ? null : point.id))
                      }
                    >
                      <div className="grammar-card-head">
                        <span className="grammar-card-title">{point.title}</span>
                        {point.huTerm && <span className="grammar-huterm">{point.huTerm}</span>}
                      </div>
                      <div style={{ fontSize: '0.82rem', lineHeight: 1.42, color: '#2E2118' }}>
                        {point.explanation}
                      </div>
                      {point.pattern && <div className="grammar-pattern">{point.pattern}</div>}
                      {point.contrastExample && (
                        <div className="grammar-contrast">
                          <strong>{point.contrastExample.hu}</strong> — {point.contrastExample.en}
                          <div style={{ fontSize: '0.7rem', opacity: 0.85 }}>{point.contrastExample.note}</div>
                        </div>
                      )}
                    </button>
                  );
                })
              )}

              {sentence.historicalNote && (
                <div className="hist-note-box">
                  <strong style={{ color: '#2B5334' }}>📜 1848 Történelmi jegyzet:</strong>{' '}
                  {sentence.historicalNote}
                </div>
              )}
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '10px 14px 12px',
            borderTop: '1px solid #D6C5A1',
            background: 'var(--parchment-mid)',
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            className="menu-btn menu-btn--secondary"
            style={{ width: '100%', minHeight: 40, fontSize: '0.84rem' }}
            onClick={() => closeOverlay()}
          >
            Vissza a játékhoz · Back to Game
          </button>
        </div>
      </div>
    </div>
  );
};
