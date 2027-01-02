import React from 'react';
import { assetManager, useAssetManifestReady } from '@/art/assetManager';
import { CharacterPortrait } from '@/art/portraits';
import { useLanguage } from '@/language/LanguageContext';
import { wasRecentWordInspect } from '@/language/useLongPress';
import { HuText } from './HuText';

interface SCraftCutInProps {
  portraitId: string;
  nameHu: string;
  skillNameId: string;
  skillDescId: string;
  onDismiss: () => void;
}

export const SCraftCutIn: React.FC<SCraftCutInProps> = ({
  portraitId,
  nameHu,
  skillNameId,
  skillDescId,
  onDismiss,
}) => {
  useAssetManifestReady();
  const { learner } = useLanguage();
  const bilingual = learner.settings.uiLanguage === 'bilingual';
  const sbreakUrl = assetManager.getSCraftUrl(portraitId);

  return (
    <div
      className="scraft-cutin"
      aria-live="polite"
      onClick={(e) => {
        e.stopPropagation();
        if (!wasRecentWordInspect(500)) onDismiss();
      }}
    >
      <div className={`scraft-banner ${sbreakUrl ? 'scraft-banner--art' : 'scraft-banner--zoom'}`}>
        {sbreakUrl ? (
          <img
            src={sbreakUrl}
            alt={nameHu}
            className="scraft-art-bg"
            draggable={false}
          />
        ) : (
          <div className="scraft-zoom-bg" aria-hidden="true">
            <div className="scraft-speedlines" />
            <div className="scraft-zoom-portrait">
              <CharacterPortrait characterId={portraitId} emotion="determined" size={180} />
            </div>
          </div>
        )}

        <div className="scraft-content-overlay">
          {!sbreakUrl && (
            <div className="scraft-portrait">
              <CharacterPortrait characterId={portraitId} emotion="determined" size={96} />
            </div>
          )}
          <div className="scraft-text">
            <div className="scraft-label">S-KÉPESSÉG · KÖZBESZÓLÁS · {nameHu.toUpperCase()}</div>
            <div className="scraft-title">
              <HuText sentenceId={skillNameId} onDark trackEncounter={false} forceVisualMode="immersive" />
            </div>
            <div className="scraft-desc">
              <HuText sentenceId={skillDescId} onDark trackEncounter={false} />
            </div>
            <div className="scraft-hint">
              {bilingual
                ? 'Koppints a folytatáshoz ▸ · Szó hosszan / jobb klikk = fordítás'
                : 'Koppints a folytatáshoz ▸'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
