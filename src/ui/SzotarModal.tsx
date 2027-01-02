import React, { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/language/LanguageContext';
import { getDueFlashcards } from '@/language/learnerStorage';
import { CEFR_COLORS, POS_LABELS } from '@/language/types';
import type { LearnerVisualMode, MasteryLevel } from '@/language/types';
import { useEscapeToClose } from './useEscapeToClose';

const MASTERY_LABELS: Record<MasteryLevel, string> = {
  new: 'új',
  learning: 'tanulás',
  familiar: 'ismerős',
  mastered: 'elsajátított',
};

export const SzotarModal: React.FC = () => {
  const {
    overlay,
    closeOverlay,
    learner,
    dueFlashcardCount,
    gradeFlashcard,
    updateSettings,
    exportProgressJson,
    importProgressJson,
    openMegSheet,
    getSentence,
    speech,
  } = useLanguage();

  const [tab, setTab] = useState<'saved' | 'looked-up' | 'all' | 'flashcards'>('saved');
  const [search, setSearch] = useState('');
  const [flipped, setFlipped] = useState(false);
  const [srsFeedback, setSrsFeedback] = useState<string | null>(null);
  const [backupText, setBackupText] = useState('');
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  useEffect(() => {
    if (overlay.kind === 'szotar') {
      setTab(overlay.initialTab);
      setFlipped(false);
      setSrsFeedback(null);
    } else {
      setSrsFeedback(null);
    }
  }, [overlay]);

  const entries = useMemo(() => Object.values(learner.entries), [learner.entries]);
  const dueCards = useMemo(() => getDueFlashcards(learner, Date.now(), 5), [learner]);
  const bilingual = learner.settings.uiLanguage === 'bilingual';

  useEscapeToClose(overlay.kind === 'szotar', closeOverlay);

  if (overlay.kind !== 'szotar') return null;

  const filtered = entries
    .filter((e) => {
      if (tab === 'saved' && !e.saved) return false;
      if (tab === 'looked-up' && e.lookupCount === 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          e.lemma.includes(q) ||
          e.primaryGloss.toLowerCase().includes(q) ||
          e.surfaceFormsSeen.some((f) => f.toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt);

  const currentCard = dueCards[0];
  const cardExample = currentCard?.exampleSentenceIds[0]
    ? getSentence(currentCard.exampleSentenceIds[0])
    : undefined;

  return (
    <div
      className="sheet-backdrop sheet-backdrop--lang"
      onClick={() => closeOverlay()}
      role="dialog"
      aria-modal="true"
      aria-label="Szótár"
    >
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div>
            <span className="sheet-title">📖 Szótár</span>
            <div style={{ fontSize: '0.68rem', color: '#D6C5A1' }}>
              {entries.length} szó · {entries.filter((e) => e.saved).length} mentve · {dueFlashcardCount} esedékes
            </div>
          </div>
          <button type="button" className="hud-pill-btn" onClick={() => closeOverlay()}>
            ✕
          </button>
        </div>

        <div className="tab-bar">
          {([
            ['saved', bilingual ? 'Mentett · Saved' : 'Mentett'],
            ['looked-up', bilingual ? 'Keresett · Seen' : 'Keresett'],
            ['all', bilingual ? 'Összes · All' : 'Összes'],
            ['flashcards', `${bilingual ? 'Kártyák' : 'Kártyák'} (${dueFlashcardCount})`],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`tab-btn ${tab === id ? 'tab-btn--active' : ''}`}
              onClick={() => {
                setTab(id);
                setFlipped(false);
                setSrsFeedback(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="sheet-body">
          {/* Difficulty / Visual Mode & Auto-Speak Bar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5C4838' }}>Aláhúzás:</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {([
                  ['guided', 'Kezdő'],
                  ['subtle', 'Haladó'],
                  ['immersive', 'Tiszta'],
                ] as Array<[LearnerVisualMode, string]>).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    style={{
                      padding: '4px 9px',
                      borderRadius: 6,
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      background: learner.settings.visualMode === mode ? '#2A1810' : '#EAE0C8',
                      color: learner.settings.visualMode === mode ? '#F0CA72' : '#231710',
                      border: '1px solid #C89A42',
                    }}
                    onClick={() => updateSettings({ visualMode: mode })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.72rem',
                fontWeight: 700,
                color: '#5C4838',
                cursor: 'pointer',
                alignSelf: 'flex-start',
              }}
            >
              <input
                type="checkbox"
                checked={learner.settings.autoSpeakOnLookup}
                onChange={(e) => updateSettings({ autoSpeakOnLookup: e.target.checked })}
              />
              <span>🔊 Automatikus kiejtés</span>
              {speech.voiceName && (
                <span style={{ fontWeight: 400, color: '#70422D' }}>({speech.voiceName})</span>
              )}
            </label>
          </div>

          {tab === 'flashcards' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#5C4838' }}>
                  {bilingual ? 'Forrás · Deck:' : 'Kártyák forrása:'}
                </span>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    style={{
                      padding: '4px 9px',
                      borderRadius: 6,
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      background: !learner.settings.srsIncludeLookups ? '#2A1810' : '#EAE0C8',
                      color: !learner.settings.srsIncludeLookups ? '#F0CA72' : '#231710',
                      border: '1px solid #C89A42',
                    }}
                    onClick={() => updateSettings({ srsIncludeLookups: false })}
                  >
                    Csak mentett ★
                  </button>
                  <button
                    type="button"
                    style={{
                      padding: '4px 9px',
                      borderRadius: 6,
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      background: learner.settings.srsIncludeLookups ? '#2A1810' : '#EAE0C8',
                      color: learner.settings.srsIncludeLookups ? '#F0CA72' : '#231710',
                      border: '1px solid #C89A42',
                    }}
                    onClick={() => updateSettings({ srsIncludeLookups: true })}
                  >
                    Minden keresett
                  </button>
                </div>
              </div>
              {srsFeedback && (
                <div
                  role="status"
                  style={{
                    padding: '8px 11px',
                    borderRadius: 8,
                    background: 'rgba(67, 111, 77, 0.14)',
                    border: '1.5px solid #436F4D',
                    color: '#2B5334',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    lineHeight: 1.35,
                  }}
                >
                  {srsFeedback}
                </div>
              )}
              {currentCard ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  className={`flashcard ${flipped ? 'flashcard--flipped' : ''}`}
                  onClick={() => setFlipped((f) => !f)}
                >
                  <div className="flashcard-word">{currentCard.lemma}</div>
                  <div style={{ fontSize: '0.74rem', color: '#5C4838' }}>
                    {POS_LABELS[currentCard.pos].hu} · {currentCard.cefr}
                  </div>
                  {speech.hasHuVoice && (
                    <button
                      type="button"
                      className="hud-pill-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        speech.speak(currentCard.lemma, 0.85);
                      }}
                    >
                      🔊 Kiejtés
                    </button>
                  )}

                  {flipped ? (
                    <div
                      style={{
                        marginTop: 4,
                        paddingTop: 6,
                        borderTop: '1px solid #D6C5A1',
                        width: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5,
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.06em',
                            color: '#7A6754',
                            marginBottom: 2,
                          }}
                        >
                          Alapjelentés
                        </div>
                        <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#A92622' }}>
                          {currentCard.primaryGloss}
                        </div>
                      </div>
                      {(currentCard.mastery === 'new' || currentCard.mastery === 'learning') && (
                        <div
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '3px 9px',
                            borderRadius: 99,
                            background: '#FEF3C7',
                            color: '#78350F',
                            border: '1px solid #C89A42',
                          }}
                        >
                          Lépés: {Math.min(2, currentCard.srs.streak)}/2 · 2× Tudom → ismerős (3 nap)
                        </div>
                      )}
                      {currentCard.surfaceFormsSeen.length > 0 && (
                        <div style={{ fontSize: '0.72rem', color: '#5C4838', lineHeight: 1.35 }}>
                          <strong>Találkozott alakok:</strong>{' '}
                          {currentCard.surfaceFormsSeen.join(', ')}
                        </div>
                      )}
                      {cardExample && (
                        <div
                          style={{
                            width: '100%',
                            padding: '6px 9px',
                            borderRadius: 8,
                            background: 'rgba(234, 224, 200, 0.45)',
                            border: '1px solid #D6C5A1',
                            fontSize: '0.78rem',
                            color: '#231710',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                              marginBottom: 2,
                            }}
                          >
                            <div
                              style={{
                                fontSize: '0.64rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.05em',
                                color: '#7A6754',
                              }}
                            >
                              Példamondat
                            </div>
                            <button
                              type="button"
                              className="hu-meg-btn"
                              style={{ minHeight: 26, fontSize: '0.7rem', padding: '0 10px' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                const targetLemma = currentCard.lemma.toLowerCase().trim();
                                const matchIdx = cardExample.tokens.findIndex(
                                  (t) =>
                                    !t.isPunctuation &&
                                    (t.lemma ?? t.surface).toLowerCase().trim() === targetLemma
                                );
                                openMegSheet(cardExample, matchIdx >= 0 ? matchIdx : 0);
                              }}
                            >
                              Még
                            </button>
                          </div>
                          <div>
                            <em>„{cardExample.text}”</em>
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#5C4838', marginTop: 2 }}>
                            {cardExample.naturalTranslation}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.76rem', color: '#70422D', marginTop: 6 }}>
                      Koppints a kártyára a fordításért
                    </div>
                  )}
                </div>

                {flipped && (
                  <div className="grade-row">
                    <button
                      type="button"
                      className="grade-btn grade-btn--again"
                      onClick={() => {
                        setSrsFeedback(null);
                        gradeFlashcard(currentCard.lemma, 'again');
                        setFlipped(false);
                      }}
                    >
                      Újra (6 óra){bilingual ? ' · Again' : ''}
                    </button>
                    <button
                      type="button"
                      className="grade-btn grade-btn--hard"
                      onClick={() => {
                        setSrsFeedback(null);
                        gradeFlashcard(currentCard.lemma, 'hard');
                        setFlipped(false);
                      }}
                    >
                      Nehéz{bilingual ? ' · Hard' : ''}
                    </button>
                    <button
                      type="button"
                      className="grade-btn grade-btn--good"
                      onClick={() => {
                        if (
                          (currentCard.mastery === 'new' || currentCard.mastery === 'learning') &&
                          currentCard.srs.streak === 0
                        ) {
                          setSrsFeedback(
                            `✓ ${currentCard.lemma}: 1/2 lépés kész! Még 1× Tudom szükséges az ismerős szinthez.`
                          );
                        } else {
                          setSrsFeedback(null);
                        }
                        gradeFlashcard(currentCard.lemma, 'good');
                        setFlipped(false);
                      }}
                    >
                      Tudom ✓{bilingual ? ' · Good' : ''}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '28px 12px', color: '#5C4838' }}>
                <strong>Minden kártya kész!</strong>
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
                  Tartsd nyomva a szavakat a játékban, és koppints a <strong>Mentés</strong> gombra!
                </div>
              </div>
            )}
            </div>
          ) : (
            <>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Keresés (magyar vagy angol)..."
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1.5px solid #C89A42',
                  background: '#FFFDF8',
                  fontSize: '0.86rem',
                }}
              />
              {filtered.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 20, color: '#5C4838', fontSize: '0.84rem' }}>
                  Még nincs itt szó. Tartsd nyomva bármelyik magyar szót a játékban!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {filtered.slice(0, 60).map((e) => {
                    const col = CEFR_COLORS[e.cefr];
                    return (
                      <div
                        key={e.lemma}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '7px 10px',
                          borderRadius: 8,
                          background: '#FFFDF8',
                          border: '1px solid #D6C5A1',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <strong>{e.saved ? '★ ' : ''}{e.lemma}</strong>
                            <span
                              style={{
                                fontSize: '0.62rem',
                                fontWeight: 700,
                                padding: '0 4px',
                                borderRadius: 4,
                                background: col.bg,
                                color: col.fg,
                                border: `1px solid ${col.border}`,
                              }}
                            >
                              {e.cefr}
                            </span>
                            <span style={{ fontSize: '0.68rem', color: '#5C4838' }}>
                              {POS_LABELS[e.pos].hu}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#A92622' }}>{e.primaryGloss}</div>
                        </div>
                        <div style={{ fontSize: '0.66rem', color: '#5C4838', textAlign: 'right', flexShrink: 0 }}>
                          <div>{MASTERY_LABELS[e.mastery]}</div>
                          <div>{e.encounterCount}× / 🔍{e.lookupCount}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Export / Import Backup */}
          <details style={{ marginTop: 6, fontSize: '0.76rem', color: '#5C4838' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Mentés exportálása / importálása (Pixel 6 ↔ Mac)</summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="hu-save-btn"
                  onClick={() => {
                    const j = exportProgressJson();
                    setBackupText(j);
                    navigator.clipboard?.writeText(j).catch(() => {});
                    setBackupMsg('Másolva!');
                  }}
                >
                  JSON másolása
                </button>
                <button
                  type="button"
                  className="hu-save-btn"
                  onClick={() => {
                    const res = importProgressJson(backupText);
                    setBackupMsg(res.ok ? 'Importálva!' : res.error ?? 'Hiba');
                  }}
                >
                  JSON betöltése
                </button>
              </div>
              <textarea
                rows={3}
                value={backupText}
                onChange={(e) => setBackupText(e.target.value)}
                placeholder="Illeszd be az exportált Szótár JSON-t..."
                style={{ width: '100%', fontSize: '0.7rem', fontFamily: 'var(--font-mono)', borderRadius: 6, border: '1px solid #C89A42', padding: 4 }}
              />
              {backupMsg && <div style={{ color: '#436F4D', fontWeight: 700 }}>{backupMsg}</div>}
            </div>
          </details>
        </div>
      </div>
    </div>
  );
};
