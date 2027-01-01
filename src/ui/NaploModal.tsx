import React from 'react';
import { CEFR_COLORS } from '@/language/types';
import { useGameStore } from '@/state/gameStore';
import { SECRET_LABELS, SIDE_QUESTS, TOTAL_SECRETS } from '@/world/quests';

interface NaploModalProps {
  open: boolean;
  onClose: () => void;
}

export const NaploModal: React.FC<NaploModalProps> = ({ open, onClose }) => {
  const snap = useGameStore();
  if (!open) return null;

  const doneQuests = SIDE_QUESTS.filter((q) => q.isDone(snap.flags)).length;
  const b = snap.partyBonuses;
  const hasAnyBonus = b.maxHp || b.maxEp || b.atk || b.ats || b.spd || b.startCp;

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Napló">
      <div className="sheet-panel" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div>
            <span className="sheet-title">📜 Napló · Küldetések és kincsek</span>
            <div style={{ fontSize: '0.68rem', color: '#D6C5A1' }}>
              Mellékküldetés: {doneQuests}/{SIDE_QUESTS.length} · Rejtett kincs: {snap.discoveredSecrets.length}/{TOTAL_SECRETS}
            </div>
          </div>
          <button type="button" className="hud-pill-btn" onClick={onClose} aria-label="Bezárás">
            ✕
          </button>
        </div>

        <div className="sheet-body">
          {/* Permanent Party Bonuses */}
          <div
            style={{
              padding: '9px 11px',
              borderRadius: 9,
              background: '#EFE5CD',
              border: '1.5px solid #C89A42',
            }}
          >
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5C4838', textTransform: 'uppercase' }}>
              Aktív csapatbónuszok
            </div>
            {hasAnyBonus ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6, fontSize: '0.78rem', fontWeight: 700 }}>
                {b.maxHp > 0 && <span className="morph-chip morph-chip--derivational">+{b.maxHp} max HP</span>}
                {b.maxEp > 0 && <span className="morph-chip morph-chip--plural">+{b.maxEp} max EP</span>}
                {b.atk > 0 && <span className="morph-chip morph-chip--case">+{b.atk} ATK</span>}
                {b.ats > 0 && <span className="morph-chip morph-chip--coverb">+{b.ats} ATS</span>}
                {b.spd > 0 && <span className="morph-chip morph-chip--stem">+{b.spd} SPD</span>}
                {b.startCp > 0 && <span className="morph-chip morph-chip--coverb">+{b.startCp} kezdő CP</span>}
              </div>
            ) : (
              <div style={{ fontSize: '0.78rem', color: '#5C4838', marginTop: 3 }}>
                Fedezz fel rejtett ládákat és teljesíts küldetéseket bónuszokért!
              </div>
            )}
          </div>

          {/* Side Quests */}
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5C4838', textTransform: 'uppercase' }}>
            Mellékküldetések ({doneQuests}/{SIDE_QUESTS.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {SIDE_QUESTS.map((q) => {
              const done = q.isDone(snap.flags);
              const active = q.isActive(snap.flags);
              const col = CEFR_COLORS[q.cefr];
              return (
                <div
                  key={q.id}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 9,
                    background: done ? '#ECFDF5' : active ? '#FFFDF8' : '#F3EDE0',
                    border: `1.5px solid ${done ? '#436F4D' : active ? '#C89A42' : '#D6C5A1'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: '0.88rem' }}>{done ? '✓ ' : active ? '◆ ' : '○ '}{q.titleHu}</strong>
                      <span
                        style={{
                          fontSize: '0.6rem',
                          fontWeight: 700,
                          padding: '0 4px',
                          borderRadius: 4,
                          background: col.bg,
                          color: col.fg,
                          border: `1px solid ${col.border}`,
                        }}
                      >
                        {q.cefr}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: done ? '#436F4D' : '#A92622' }}>
                      {done ? 'Kész!' : q.progress(snap.flags)}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#5C4838', marginTop: 2 }}>{q.locationHintHu}</div>
                  <div style={{ fontSize: '0.7rem', color: '#2F7282', fontWeight: 600, marginTop: 2 }}>
                    Jutalom: {q.rewardHu}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Hidden Secrets */}
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5C4838', textTransform: 'uppercase', marginTop: 4 }}>
            Rejtett kincsek és iratok ({snap.discoveredSecrets.length}/{TOTAL_SECRETS})
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 5 }}>
            {SECRET_LABELS.map((sec) => {
              const found = snap.discoveredSecrets.includes(sec.id);
              return (
                <div
                  key={sec.id}
                  style={{
                    padding: '6px 8px',
                    borderRadius: 7,
                    background: found ? '#FEF3C7' : '#ECE5D6',
                    border: `1px solid ${found ? '#C89A42' : '#D6C5A1'}`,
                    fontSize: '0.74rem',
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{found ? '★ ' : '☆ '}{found ? sec.labelHu : '???'}</div>
                  <div style={{ fontSize: '0.66rem', color: '#5C4838' }}>{sec.mapHu}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
