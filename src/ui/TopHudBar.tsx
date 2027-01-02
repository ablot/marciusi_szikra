import React from 'react';
import { useLanguage } from '@/language/LanguageContext';
import { CEFR_COLORS } from '@/language/types';
import { gameStore, useGameStore } from '@/state/gameStore';
import { MAPS } from '@/world/maps';

interface TopHudBarProps {
  onOpenSaveMenu: () => void;
  onOpenNaplo: () => void;
  onOpenTaska: () => void;
  onOpenTerkep: () => void;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  onOpenSaveMenu,
  onOpenNaplo,
  onOpenTaska,
  onOpenTerkep,
}) => {
  const snap = useGameStore();
  const { openSzotar, dueFlashcardCount, learner, updateSettings } = useLanguage();
  const map = MAPS[snap.mapId];

  const cefr =
    snap.mode === 'combat'
      ? snap.battle?.battleId === 'lederer_final' || snap.battle?.battleId === 'buda_krenn_rematch'
        ? 'B2+'
        : snap.battle?.battleId === 'hajohid_crossing'
        ? 'B2'
        : snap.battle?.battleId === 'nyomda_krenn'
        ? 'B1'
        : 'A2'
      : map?.cefrBadge ?? 'A1';

  const cefrCol = CEFR_COLORS[cefr];

  const modeMeta = {
    guided: { glyph: 'A̲', label: 'Kezdő', en: 'Guided', desc: 'Új és tanult szavak aláhúzva' },
    subtle: { glyph: 'A·', label: 'Haladó', en: 'Subtle', desc: 'Csak a mentett (★) szavak aláhúzva' },
    immersive: { glyph: 'A', label: 'Tiszta', en: 'Clean', desc: 'Nincs aláhúzás (hosszan nyomva minden szó fordítható)' },
  } as const;

  const bilingual = learner.settings.uiLanguage === 'bilingual';

  const cycleVisualMode = () => {
    const order = ['guided', 'subtle', 'immersive'] as const;
    const next = order[(order.indexOf(learner.settings.visualMode) + 1) % order.length];
    updateSettings({ visualMode: next });
    const m = modeMeta[next];
    gameStore.showToast(
      bilingual
        ? `Aláhúzás (Underlines): ${m.label} (${m.en}) — ${m.desc}`
        : `Aláhúzás: ${m.label} — ${m.desc}`
    );
  };

  const curMode = learner.settings.visualMode;

  return (
    <header className="top-hud">
      <div className="top-hud-left">
        {bilingual && (
          <span
            className="chapter-badge"
            style={{
              background: cefrCol.bg,
              color: cefrCol.fg,
              border: `1px solid ${cefrCol.border}`,
            }}
          >
            {cefr}
          </span>
        )}
        {snap.mode === 'explore' ? (
          <button
            type="button"
            className="location-pill location-pill--btn"
            title="Pest–Buda 1848 Térkép (M)"
            onClick={onOpenTerkep}
          >
            🗺️ {map?.nameHu ?? 'Márciusi Szikra'}
          </button>
        ) : (
          <span className="location-pill">
            {snap.mode === 'combat' ? snap.battle?.titleHu : map?.nameHu ?? 'Márciusi Szikra'}
          </span>
        )}
      </div>

      <div className="top-hud-actions">
        {bilingual && (
          <div className="hud-tooltip-wrap">
            <button
              type="button"
              className="hud-pill-btn"
              title={`Aláhúzás módja: ${modeMeta[curMode].label} — ${modeMeta[curMode].desc}`}
              aria-label="Aláhúzás módja"
              onClick={cycleVisualMode}
            >
              {modeMeta[curMode].glyph}
            </button>
            <div className="hud-tooltip" role="tooltip">
              <div className="hud-tooltip-title">Aláhúzás módja</div>
              {(['guided', 'subtle', 'immersive'] as const).map((k) => (
                <div
                  key={k}
                  className={`hud-tooltip-row ${curMode === k ? 'hud-tooltip-row--active' : ''}`}
                >
                  <span className="hud-tooltip-glyph">{modeMeta[k].glyph}</span>
                  <span>
                    <strong>{modeMeta[k].label}</strong> — {modeMeta[k].desc}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        <button
          type="button"
          className="hud-pill-btn"
          title="Táska (I)"
          aria-label="Táska"
          onClick={onOpenTaska}
        >
          🎒
        </button>
        <button
          type="button"
          className="hud-pill-btn"
          title="Napló (Küldetések és kincsek)"
          aria-label="Napló"
          onClick={onOpenNaplo}
        >
          📜
        </button>
        {bilingual && (
          <button
            type="button"
            className="hud-pill-btn hud-pill-btn--gold"
            title="Szótár"
            aria-label={dueFlashcardCount > 0 ? `Szótár (${dueFlashcardCount} esedékes)` : 'Szótár'}
            onClick={() => openSzotar(dueFlashcardCount > 0 ? 'flashcards' : 'saved')}
          >
            📖
            {dueFlashcardCount > 0 && <span className="due-badge">{dueFlashcardCount}</span>}
          </button>
        )}
        <button
          type="button"
          className="hud-pill-btn"
          onClick={() => gameStore.toggleMute()}
          aria-label="Hang"
        >
          {snap.muted ? '🔇' : '🔊'}
        </button>
        <button
          type="button"
          className="hud-pill-btn"
          onClick={onOpenSaveMenu}
          aria-label="Menü"
        >
          ☰
        </button>
      </div>
    </header>
  );
};
