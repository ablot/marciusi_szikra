import React from 'react';
import { CharacterPortrait } from '@/art/portraits';
import { getPartyLevel } from '@/combat/progression';
import { useLanguage } from '@/language/LanguageContext';
import { gameStore, useGameStore } from '@/state/gameStore';
import { SIDE_QUESTS, TOTAL_SECRETS } from '@/world/quests';

export const EpilogueModal: React.FC = () => {
  const snap = useGameStore();
  const { learner } = useLanguage();
  const bilingual = learner.settings.uiLanguage === 'bilingual';

  if (!snap.epilogueModalOpen) return null;

  const party: Array<{ id: string; nameHu: string; roleHu: string }> = [
    { id: 'petofi', nameHu: 'Petőfi Sándor', roleHu: 'Költő' },
    { id: 'julia', nameHu: 'Szendrey Júlia', roleHu: 'Stratéga' },
    { id: 'jokai', nameHu: 'Jókai Mór', roleHu: 'Író' },
    { id: 'vasvari', nameHu: 'Vasvári Pál', roleHu: 'Szónok' },
    ...(snap.flags.recruited_roza
      ? [{ id: 'roza', nameHu: 'Laborfalvi Róza', roleHu: 'Színésznő' }]
      : []),
  ];

  const completedQuests = SIDE_QUESTS.filter((q) => q.isDone(snap.flags)).length;
  const entries = Object.values(learner.entries);
  const savedWords = entries.filter((e) => e.saved).length;
  const masteredWords = entries.filter((e) => e.mastery === 'mastered').length;

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Szabad Pest-Buda"
      onClick={() => gameStore.closeEpilogueModal()}
    >
      <div
        className="sheet-panel"
        style={{ maxWidth: 520, textAlign: 'center' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sheet-body"
          style={{ padding: '16px 16px 20px', gap: 0, textAlign: 'center' }}
        >
          <img
            src="./assets/battle/backdrops/nemzeti_szinhaz_epilogue.webp"
            alt="Nemzeti Színház — 1848. március 15."
            style={{
              width: '100%',
              height: 120,
              objectFit: 'cover',
              borderRadius: 10,
              border: '1.5px solid rgba(200, 154, 66, 0.72)',
              boxShadow: '0 4px 12px rgba(35, 23, 16, 0.22)',
              marginBottom: 12,
              display: 'block',
              flexShrink: 0,
            }}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              letterSpacing: '0.14em',
              color: '#9A6B16',
              marginBottom: 4,
            }}
          >
            1848. MÁRCIUS 15. · NEMZETI SZÍNHÁZ
          </div>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '1.75rem',
              margin: '0 0 6px',
              color: '#231710',
            }}
          >
            Szabad Pest-Buda!
          </h2>
          <div className="tricolor-rule" style={{ margin: '8px auto 12px' }} />
          <p style={{ fontSize: '0.86rem', color: '#5C4838', margin: '0 0 14px', lineHeight: 1.45 }}>
            A nyomda szabad, Táncsics Mihály kiszabadult, a Nemzeti Színházban pedig felgördül a függöny a{' '}
            <em>Bánk bán</em> előadására. Gratulálunk a márciusi ifjak győzelméhez!
          </p>

          <div className="epilogue-party-grid">
            {party.map((member) => (
              <div
                key={member.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <div
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: 10,
                    overflow: 'hidden',
                    border: '2px solid #C89A42',
                    boxShadow: '0 3px 10px rgba(35,23,16,0.2)',
                  }}
                >
                  <CharacterPortrait
                    characterId={member.id}
                    emotion="confident"
                    status="inspired"
                    size={58}
                  />
                </div>
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#231710', lineHeight: 1.15 }}>
                  {member.nameHu}
                </span>
                <span style={{ fontSize: '0.6rem', color: '#6E5644' }}>{member.roleHu}</span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 8,
              margin: '14px 0 16px',
              textAlign: 'center',
            }}
          >
            <div style={{ minWidth: 0, background: 'rgba(67,111,77,0.1)', border: '1px solid rgba(67,111,77,0.35)', borderRadius: 8, padding: '8px 6px' }}>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#2E5238' }}>
                {completedQuests}/{SIDE_QUESTS.length}
              </div>
              <div style={{ fontSize: '0.64rem', color: '#5C4838', fontWeight: 600 }}>Küldetés kész</div>
            </div>
            <div style={{ minWidth: 0, background: 'rgba(200,154,66,0.14)', border: '1px solid rgba(200,154,66,0.45)', borderRadius: 8, padding: '8px 6px' }}>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#8A5A10' }}>
                {snap.discoveredSecrets.length}/{TOTAL_SECRETS}
              </div>
              <div style={{ fontSize: '0.64rem', color: '#5C4838', fontWeight: 600 }}>Rejtett titok</div>
            </div>
            <div style={{ minWidth: 0, background: 'rgba(47,114,130,0.12)', border: '1px solid rgba(47,114,130,0.38)', borderRadius: 8, padding: '8px 6px' }}>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1F4E5F' }}>
                {bilingual ? entries.length : `${party.length} hős`}
              </div>
              <div style={{ fontSize: '0.64rem', color: '#5C4838', fontWeight: 600, overflowWrap: 'anywhere' }}>
                {bilingual
                  ? `Szótár (${savedWords} mentve · ${masteredWords} tudott)`
                  : `Csapat (${getPartyLevel(snap.partyXp)}. szint)`}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="menu-btn menu-btn--primary"
              style={{ flex: '1 1 180px' }}
              onClick={() => gameStore.closeEpilogueModal()}
            >
              Felfedezés folytatása
            </button>
            <button
              type="button"
              className="menu-btn menu-btn--secondary"
              style={{ flex: '1 1 140px' }}
              onClick={() => gameStore.returnToTitle()}
            >
              Főmenü
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
