import React from 'react';
import { CharacterPortrait } from '@/art/portraits';
import { useLanguage } from '@/language/LanguageContext';
import { CEFR_COLORS } from '@/language/types';
import { wasRecentWordInspect } from '@/language/useLongPress';
import { gameStore, useGameStore } from '@/state/gameStore';
import { HuText } from './HuText';

export const DialogueBox: React.FC = () => {
  const snap = useGameStore();
  const { getSentence, isOverlayOpen, openMegSheet, learner } = useLanguage();
  const bilingual = learner.settings.uiLanguage === 'bilingual';
  const dlg = snap.activeDialogue;

  if (!dlg) return null;

  const line = dlg.lines[dlg.lineIndex];
  const sentence = getSentence(line.sentenceId);
  const cefrCol = sentence ? CEFR_COLORS[sentence.cefr] : CEFR_COLORS.A1;

  const handleAdvance = () => {
    if (isOverlayOpen || wasRecentWordInspect(450)) return;
    gameStore.advanceDialogue();
  };

  return (
    <div className="dialogue-wrap">
      {bilingual && !snap.tipDismissed && (
        <div className="dialogue-tip-bar">
          <span>
            💡 <strong>Tartsd nyomva</strong> bármelyik szót (Mac: jobb klikk / Shift+klikk) a fordításért és a <strong>„Még”</strong> nyelvtanért!
          </span>
          <button
            type="button"
            style={{ fontWeight: 700, color: '#F0CA72', flexShrink: 0 }}
            onClick={() => gameStore.dismissTip()}
          >
            OK
          </button>
        </div>
      )}

      <div className="dialogue-box parchment-panel" onClick={handleAdvance}>
        <div className="dialogue-portrait-frame">
          <CharacterPortrait characterId={line.portraitId} emotion={line.emotion ?? 'neutral'} size={108} />
        </div>

        <div className="dialogue-content">
          <div className="dialogue-header">
            <span className="dialogue-speaker">{line.speaker}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              {sentence?.korhuBadge && <span className="korhu-badge">1848 Korhű</span>}
              {bilingual && sentence && (
                <span
                  style={{
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    padding: '1px 5px',
                    borderRadius: 4,
                    background: cefrCol.bg,
                    color: cefrCol.fg,
                    border: `1px solid ${cefrCol.border}`,
                  }}
                >
                  {sentence.cefr}
                </span>
              )}
              {bilingual && sentence && (
                <button
                  type="button"
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    minHeight: 38,
                    padding: '6px 14px',
                    borderRadius: 6,
                    background: '#A92622',
                    color: '#fff',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    openMegSheet(sentence, 0);
                  }}
                >
                  Még
                </button>
              )}
            </div>
          </div>

          <div className="dialogue-text">
            <HuText sentenceId={line.sentenceId} />
          </div>

          <div className="dialogue-footer">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                disabled={dlg.lineIndex === 0}
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  minHeight: 38,
                  padding: '6px 14px',
                  borderRadius: 6,
                  border: '1px solid #C89A42',
                  background: '#EAE0C8',
                  color: '#231710',
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  gameStore.prevDialogue();
                }}
              >
                ◂ Előző
              </button>
              <span>
                {dlg.lineIndex + 1}/{dlg.lines.length}
                {bilingual ? ' · Szó hosszan = segítség' : ''}
              </span>
            </div>
            <button
              type="button"
              className="dialogue-next-indicator"
              onClick={(e) => {
                e.stopPropagation();
                handleAdvance();
              }}
            >
              {dlg.lineIndex + 1 < dlg.lines.length ? 'Tovább ▸' : dlg.triggerBattle ? 'Csata! ▸' : 'Kész ▸'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
