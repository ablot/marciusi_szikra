import React, { useRef, useState } from 'react';
import { useLanguage } from '@/language/LanguageContext';
import { gameStore, useGameStore } from '@/state/gameStore';
import { downloadJsonFile, exportFullBackup, importFullBackup, loadFromSlot } from '@/state/saveManager';
import { CreditsModal } from './CreditsModal';
import { useEscapeToClose } from './useEscapeToClose';

interface SaveLoadModalProps {
  open: boolean;
  onClose: () => void;
}

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({ open, onClose }) => {
  const snap = useGameStore();
  const { learner, updateSettings, importProgressJson } = useLanguage();
  const [showCredits, setShowCredits] = useState(false);
  const [backupStatus, setBackupStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [, setSaveRev] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  useEscapeToClose(open, onClose, showCredits);
  if (!open) return null;
  const bilingual = learner.settings.uiLanguage === 'bilingual';

  const handleExport = () => {
    const json = exportFullBackup(learner);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`marciusi-szikra-mentes-${dateStamp}.json`, json);
    setBackupStatus({
      ok: true,
      text: bilingual ? 'Mentés letöltve! · Backup downloaded!' : 'Mentés letöltve!',
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importFullBackup(text);
      if (!res.ok) {
        setBackupStatus({ ok: false, text: res.error });
        return;
      }
      if (res.importedLearner) {
        importProgressJson(JSON.stringify(res.importedLearner));
      }
      setSaveRev((v) => v + 1);
      const parts: string[] = [];
      if (res.importedSlots.length > 0) parts.push(`${res.importedSlots.length} mentés`);
      if (res.importedLearner) parts.push('Szótár');
      setBackupStatus({
        ok: true,
        text: `${bilingual ? 'Importálva · Imported' : 'Importálva'} (${parts.join(' + ')})`,
      });
    } catch {
      setBackupStatus({ ok: false, text: 'A fájl beolvasása sikertelen.' });
    }
  };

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
              flexDirection: 'column',
              gap: 6,
              padding: '8px 10px',
              borderRadius: 8,
              background: '#FFFDF8',
              border: '1px solid #D6C5A1',
            }}
          >
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#231710' }}>
              💾 {bilingual ? 'Biztonsági mentés · Backup (JSON)' : 'Biztonsági mentés (JSON)'}
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="hu-save-btn"
                style={{ flex: 1, minHeight: 34, fontSize: '0.74rem' }}
                onClick={handleExport}
              >
                ⬇ {bilingual ? 'Exportálás · Export' : 'Exportálás'}
              </button>
              <button
                type="button"
                className="hu-meg-btn"
                style={{ flex: 1, minHeight: 34, fontSize: '0.74rem' }}
                onClick={() => fileInputRef.current?.click()}
              >
                ⬆ {bilingual ? 'Importálás · Import' : 'Importálás'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={handleImportFile}
              />
            </div>
            {backupStatus && (
              <div
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: backupStatus.ok ? '#436F4D' : '#A92622',
                }}
              >
                {backupStatus.text}
              </div>
            )}
          </div>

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
