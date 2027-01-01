import React, { useEffect } from 'react';
import { useLanguage } from '@/language/LanguageContext';
import { useGameStore } from '@/state/gameStore';
import { HuText } from './HuText';

interface TaskaModalProps {
  open: boolean;
  onClose: () => void;
}

const BAG_ITEMS: Array<{ id: 'kave' | 'kotszer' | 'gyufa'; icon: string; nameId: string; descHu: string }> = [
  {
    id: 'kave',
    icon: '☕',
    nameId: 'item.kave.name',
    descHu: 'Csatában egy társnak +45% HP-t gyógyít',
  },
  {
    id: 'kotszer',
    icon: '🩹',
    nameId: 'item.kotszer.name',
    descHu: 'Gyógyít (+35% HP) és leveszi a negatív hatásokat',
  },
  {
    id: 'gyufa',
    icon: '🔥',
    nameId: 'item.gyufa.name',
    descHu: 'Egy társnak +35 EP és +25 CP (használd csatában a Tárgy menüből!)',
  },
];

export const TaskaModal: React.FC<TaskaModalProps> = ({ open, onClose }) => {
  const snap = useGameStore();
  const { isOverlayOpen } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isOverlayOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isOverlayOpen, onClose]);

  if (!open) return null;

  const totalBagCount = BAG_ITEMS.reduce((sum, it) => sum + (snap.inventory[it.id] ?? 0), 0);
  const trays = [snap.flags.tray1, snap.flags.tray2, snap.flags.tray3].filter(Boolean).length;
  const keyItems: string[] = [];
  if (snap.flags.got_roza_script && !snap.flags.recruited_roza) {
    keyItems.push('🎭 Bánk bán szerepkönyv (Belváros — Róza)');
  }
  if (snap.flags.got_tube && !snap.flags.sq_irinyi_done) {
    keyItems.push('🧪 Üvegcső (Belváros — Irinyi János)');
  }
  if (snap.flags.got_sulfur && !snap.flags.sq_irinyi_done) {
    keyItems.push('⚗️ Kénpor (Belváros — Irinyi János)');
  }
  if (trays > 0 && !snap.flags.sq_letters_done) {
    keyItems.push(`🔤 Betűládák (${trays}/3 · Landerer-nyomda)`);
  }
  if (snap.flags.got_buda_key && !snap.flags.secret_buda_chest) {
    keyItems.push('🗝️ Rézkulcs (Budai Vár — zárt láda)');
  }

  const b = snap.partyBonuses;
  const hasAnyBonus = b.maxHp || b.maxEp || b.atk || b.ats || b.spd || b.startCp;

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Táska">
      <div className="sheet-panel" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div>
            <span className="sheet-title">🎒 Táska</span>
            <div style={{ fontSize: '0.68rem', color: '#D6C5A1' }}>
              {totalBagCount} tárgy · {keyItems.length} kulcstárgy
            </div>
          </div>
          <button type="button" className="hud-pill-btn" onClick={onClose} aria-label="Bezárás">
            ✕
          </button>
        </div>

        <div className="sheet-body">
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5C4838', textTransform: 'uppercase' }}>
            Harcban használható tárgyak
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {BAG_ITEMS.map((item) => {
              const qty = snap.inventory[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 9,
                    background: qty > 0 ? '#FFFDF8' : '#ECE5D6',
                    border: `1.5px solid ${qty > 0 ? '#C89A42' : '#D6C5A1'}`,
                    opacity: qty > 0 ? 1 : 0.72,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                    <span style={{ fontSize: '1.15rem', flexShrink: 0 }}>{item.icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                        <HuText sentenceId={item.nameId} trackEncounter={false} />
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#5C4838' }}>{item.descHu}</div>
                    </div>
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 6,
                      background: qty > 0 ? '#2A1810' : '#D6C5A1',
                      color: qty > 0 ? '#F0CA72' : '#5C4838',
                      flexShrink: 0,
                    }}
                  >
                    ×{qty}
                  </span>
                </div>
              );
            })}
          </div>

          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5C4838', textTransform: 'uppercase', marginTop: 4 }}>
            🗝️ Kulcstárgyak
          </div>
          <div
            style={{
              padding: '8px 10px',
              borderRadius: 9,
              background: keyItems.length > 0 ? '#EFF6FF' : '#F3EDE0',
              border: `1.5px solid ${keyItems.length > 0 ? '#60A5FA' : '#D6C5A1'}`,
            }}
          >
            {keyItems.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {keyItems.map((lbl) => (
                  <span
                    key={lbl}
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      padding: '3px 8px',
                      borderRadius: 6,
                      background: '#DBEAFE',
                      color: '#1E3A8A',
                      border: '1px solid #93C5FD',
                    }}
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '0.76rem', color: '#5C4838' }}>
                Jelenleg nincs nálad kulcstárgy.
              </div>
            )}
          </div>

          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5C4838', textTransform: 'uppercase', marginTop: 4 }}>
            ✨ Aktív csapatbónuszok
          </div>
          <div
            style={{
              padding: '9px 11px',
              borderRadius: 9,
              background: '#EFE5CD',
              border: '1.5px solid #C89A42',
            }}
          >
            {hasAnyBonus ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.78rem', fontWeight: 700 }}>
                {b.maxHp > 0 && <span className="morph-chip morph-chip--derivational">+{b.maxHp} max HP</span>}
                {b.maxEp > 0 && <span className="morph-chip morph-chip--plural">+{b.maxEp} max EP</span>}
                {b.atk > 0 && <span className="morph-chip morph-chip--case">+{b.atk} ATK</span>}
                {b.ats > 0 && <span className="morph-chip morph-chip--coverb">+{b.ats} ATS</span>}
                {b.spd > 0 && <span className="morph-chip morph-chip--stem">+{b.spd} SPD</span>}
                {b.startCp > 0 && <span className="morph-chip morph-chip--coverb">+{b.startCp} kezdő CP</span>}
              </div>
            ) : (
              <div style={{ fontSize: '0.76rem', color: '#5C4838' }}>
                Fedezz fel rejtett ládákat és teljesíts küldetéseket bónuszokért!
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
