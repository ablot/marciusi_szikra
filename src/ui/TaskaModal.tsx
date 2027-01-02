import React, { useEffect, useState } from 'react';
import { CharacterPortrait } from '@/art/portraits';
import { HERO_TEMPLATES } from '@/combat/data/units';
import {
  getHeroSkillRoadmap,
  getLevelStatBonus,
  getNextLevelXp,
  getPartyLevel,
  getRecruitedPartyIds,
  HERO_PROFILES,
  LEVEL_XP_THRESHOLDS,
} from '@/combat/progression';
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
  const { isOverlayOpen, learner } = useLanguage();
  const bilingual = learner.settings.uiLanguage === 'bilingual';
  const [tab, setTab] = useState<'bag' | 'party'>('bag');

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

  const isCombatInv = snap.mode === 'combat' && Boolean(snap.battle);
  const activeInventory = isCombatInv && snap.battle ? snap.battle.inventory : snap.inventory;
  const totalBagCount = BAG_ITEMS.reduce((sum, it) => sum + (activeInventory[it.id] ?? 0), 0);
  const trays = [snap.flags.tray1, snap.flags.tray2, snap.flags.tray3].filter(Boolean).length;
  const keyItems: string[] = [];
  const kokardaGiven =
    Number(Boolean(snap.flags.sq_kokarda_student1)) +
    Number(Boolean(snap.flags.sq_kokarda_student2)) +
    Number(Boolean(snap.flags.sq_kokarda_student3));
  if (snap.flags.sq_kokarda_started && !snap.flags.sq_kokarda_rewarded && kokardaGiven < 3) {
    keyItems.push(`🎗️ Kokárdák (${3 - kokardaGiven}/3 maradt · Belváros & Egyetem diákjainak)`);
  }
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
  const partyIds = getRecruitedPartyIds(snap.flags);
  const partyLevel = getPartyLevel(snap.partyXp);
  const nextXp = getNextLevelXp(partyLevel);
  const curThreshold = LEVEL_XP_THRESHOLDS[Math.max(0, partyLevel - 1)];
  const xpPct =
    nextXp === null
      ? 100
      : Math.max(0, Math.min(100, ((snap.partyXp - curThreshold) / Math.max(1, nextXp - curThreshold)) * 100));
  const lvlBonus = getLevelStatBonus(partyLevel);

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Táska és Csapat">
      <div className="sheet-panel" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div>
            <span className="sheet-title">{tab === 'bag' ? '🎒 Táska' : '👥 Csapat'}</span>
            <div style={{ fontSize: '0.68rem', color: '#D6C5A1' }}>
              Lv {partyLevel} · {nextXp === null ? `${snap.partyXp} XP (Max)` : `${snap.partyXp}/${nextXp} XP`} · {totalBagCount} tárgy
            </div>
          </div>
          <button type="button" className="hud-pill-btn" onClick={onClose} aria-label="Bezárás">
            ✕
          </button>
        </div>

        <div className="tab-bar">
          <button
            type="button"
            className={`tab-btn ${tab === 'bag' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('bag')}
          >
            🎒 Táska
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'party' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('party')}
          >
            👥 Csapat ({partyIds.length})
          </button>
        </div>

        <div className="sheet-body">
          {tab === 'party' ? (
            <>
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 9,
                  background: '#EFE5CD',
                  border: '1.5px solid #C89A42',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 700, color: '#2A1810', marginBottom: 5 }}>
                  <span>Csapat szint: {partyLevel}. szint</span>
                  <span>{nextXp === null ? `${snap.partyXp} XP (Max)` : `${snap.partyXp} / ${nextXp} XP`}</span>
                </div>
                <div style={{ height: 8, borderRadius: 99, background: '#D6C5A1', overflow: 'hidden' }}>
                  <div style={{ width: `${xpPct}%`, height: '100%', background: '#436F4D', transition: 'width 200ms ease' }} />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {partyIds.map((id) => {
                  const tmpl = HERO_TEMPLATES[id];
                  const profile = HERO_PROFILES[id];
                  if (!tmpl || !profile) return null;
                  const hp = tmpl.baseStats.maxHp + lvlBonus.maxHp + b.maxHp;
                  const ep = tmpl.baseStats.maxEp + lvlBonus.maxEp + b.maxEp;
                  const atk = tmpl.baseStats.atk + lvlBonus.atk + b.atk;
                  const ats = tmpl.baseStats.ats + lvlBonus.ats + b.ats;
                  const spd = tmpl.baseStats.spd + lvlBonus.spd + b.spd;
                  const roadmap = getHeroSkillRoadmap(id, partyLevel);
                  return (
                    <div
                      key={id}
                      style={{
                        padding: '9px 10px',
                        borderRadius: 9,
                        background: '#FFFDF8',
                        border: '1.5px solid #C89A42',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                        <div
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 8,
                            overflow: 'hidden',
                            border: '1.5px solid #C89A42',
                            flexShrink: 0,
                          }}
                        >
                          <CharacterPortrait characterId={tmpl.portraitId} emotion="neutral" size={44} />
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.9rem', color: '#231710' }}>{profile.fullNameHu}</strong>
                            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#7A2034' }}>{tmpl.roleHu}</span>
                          </div>
                          <div style={{ fontSize: '0.73rem', color: '#5C4838', marginTop: 2, lineHeight: 1.3 }}>
                            {profile.bioHu}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.69rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#2A1810' }}>
                        <span title={bilingual ? 'Életerő (Health Points)' : 'Életerő'} style={{ background: '#ECFDF5', border: '1px solid #436F4D', borderRadius: 5, padding: '1px 5px' }}>HP {hp}</span>
                        <span title="Energia (szellemi képességek / gyógyítás)" style={{ background: '#EFF6FF', border: '1px solid #3A7CA5', borderRadius: 5, padding: '1px 5px' }}>EP {ep}</span>
                        <span title="Fizikai támadás" style={{ background: '#FEF2F2', border: '1px solid #B91C1C', borderRadius: 5, padding: '1px 5px' }}>ATK {atk}</span>
                        <span title="Tudomány / szónoklat és gyógyítás erő" style={{ background: '#F5F3FF', border: '1px solid #6D28D9', borderRadius: 5, padding: '1px 5px' }}>ATS (Tud.) {ats}</span>
                        <span title="Sebesség / körrend" style={{ background: '#FEFCE8', border: '1px solid #C89A42', borderRadius: 5, padding: '1px 5px' }}>SPD {spd}</span>
                      </div>
                      <div style={{ fontSize: '0.66rem', color: '#7A6754', lineHeight: 1.25 }}>
                        ATK: fizikai · ATS: tudomány/gyógyítás · SPD: sebesség
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {roadmap.map((s) => (
                          <span
                            key={s.skillId}
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 600,
                              padding: '2px 7px',
                              borderRadius: 6,
                              background: s.unlocked ? '#FEF3C7' : '#ECE5D6',
                              border: `1px solid ${s.unlocked ? '#C89A42' : '#D6C5A1'}`,
                              color: s.unlocked ? '#2A1810' : '#7A6754',
                            }}
                            title={`${s.kindHu} · ${s.unlockLevel}. szint`}
                          >
                            {s.unlocked ? `${s.nameHu}` : `🔒 ${s.unlockLevel}. sz. ${s.nameHu}`}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5C4838', textTransform: 'uppercase' }}>
                  Harcban használható tárgyak
                </div>
                {isCombatInv && snap.isPracticeBattle && (
                  <span
                    style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 99,
                      background: '#FEF3C7',
                      color: '#78350F',
                      border: '1px solid #C89A42',
                    }}
                  >
                    Próbacsata készlet
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {BAG_ITEMS.map((item) => {
                  const qty = activeInventory[item.id] ?? 0;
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
            </>
          )}
        </div>
      </div>
    </div>
  );
};
