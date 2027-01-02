import React, { useState } from 'react';
import { useLanguage } from '@/language/LanguageContext';
import { gameStore, useGameStore } from '@/state/gameStore';
import { loadFromSlot } from '@/state/saveManager';
import { CreditsModal } from './CreditsModal';
import { useEscapeToClose } from './useEscapeToClose';

interface SaveLoadModalProps {
  open: boolean;
  onClose: () => void;
}

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({ open, onClose }) => {
  const snap = useGameStore();
  const { learner, updateSettings } = useLanguage();
  const [showCredits, setShowCredits] = useState(false);
  useEscapeToClose(open, onClose, showCredits);
  if (!open) return null;
  const bilingual = learner.settings.uiLanguage === 'bilingual';

  const hasTopReturnToTitle =
    snap.mode === 'combat' && snap.isPracticeBattle && snap.practiceReturnMode === 'title';

  const slots = [
    { key: 'auto' as const, label: 'Auto-mentés', canSave: false },
    { key: 'slot1' as const, label: '1. Mentés', canSave: true },
    { key: 'slot2' as const, label: '2. Mentés', canSave: true },
    { key: 'slot3' as const, label: '3. Mentés', canSave: true },
  ];

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="sheet-panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <span className="sheet-title">Menü és Mentés</span>
          <button type="button" className="hud-pill-btn" onClick={onClose} aria-label="Bezárás">✕</button>
        </div>

        <div className="sheet-body">
          {snap.mode === 'combat' && (
            <button
              type="button"
              className="menu-btn menu-btn--primary"
              style={{ width: '100%', minHeight: 44, fontSize: '0.9rem' }}
              onClick={() => {
                gameStore.retryBattle();
                onClose();
              }}
            >
              ↻ Csata újrakezdése
            </button>
          )}

          {snap.mode === 'combat' && snap.isPracticeBattle && (
            <button
              type="button"
              className="menu-btn menu-btn--secondary"
              style={{ width: '100%', minHeight: 44, fontSize: '0.9rem' }}
              onClick={() => {
                gameStore.finishBattle(false);
                onClose();
              }}
            >
              {snap.practiceReturnMode === 'title' ? '↩ Vissza a főmenübe' : '↩ Vissza a városba'}
            </button>
          )}

          {slots.map((s) => {
            const data = loadFromSlot(s.key);
            return (
              <div
                key={s.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '9px 11px',
                  borderRadius: 9,
                  background: '#FFFDF8',
                  border: '1.5px solid #D6C5A1',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: '0.88rem' }}>{s.label}</strong>
                  <div style={{ fontSize: '0.72rem', color: '#5C4838' }}>
                    {data
                      ? `${data.chapterLabel} · ${new Date(data.savedAt).toLocaleString('hu-HU')}`
                      : 'Üres'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                  {s.canSave && snap.mode === 'explore' && (
                    <button
                      type="button"
                      className="hu-save-btn"
                      style={{ minHeight: 32, padding: '0 8px', fontSize: '0.74rem' }}
                      onClick={() => {
                        gameStore.saveManual(s.key as 'slot1' | 'slot2' | 'slot3');
                        onClose();
                      }}
                    >
                      Mentés
                    </button>
                  )}
                  {data && (
                    <button
                      type="button"
                      className="hu-meg-btn"
                      style={{ minHeight: 32, padding: '0 10px', fontSize: '0.74rem' }}
                      onClick={() => {
                        gameStore.loadManual(s.key);
                        onClose();
                      }}
                    >
                      Betölt
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '7px 10px',
              borderRadius: 8,
              background: '#EFE6D0',
              border: '1px solid #C89A42',
            }}
          >
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#231710' }}>
              🌐 UI nyelv
            </span>
            <button
              type="button"
              style={{
                padding: '4px 10px',
                borderRadius: 6,
                fontSize: '0.74rem',
                fontWeight: 700,
                background: '#2A1810',
                color: '#F0CA72',
                border: '1px solid #C89A42',
              }}
              onClick={() => updateSettings({ uiLanguage: bilingual ? 'hu' : 'bilingual' })}
            >
              {bilingual ? 'HU + EN' : 'Csak HU'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            <button
              type="button"
              className="menu-btn menu-btn--secondary"
              style={{ flex: 1, minHeight: 42, fontSize: '0.84rem' }}
              onClick={() => setShowCredits(true)}
            >
              Licenc / Készítők
            </button>
            {!hasTopReturnToTitle && (
              <button
                type="button"
                className="menu-btn menu-btn--secondary"
                style={{ flex: 1, minHeight: 42, fontSize: '0.84rem' }}
                onClick={() => {
                  gameStore.returnToTitle();
                  onClose();
                }}
              >
                Főmenü
              </button>
            )}
          </div>
        </div>
      </div>
      <CreditsModal open={showCredits} onClose={() => setShowCredits(false)} />
    </div>
  );
};
