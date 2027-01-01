import React from 'react';
import { CharacterPortrait } from '@/art/portraits';
import { TURN_BONUSES } from '@/combat/atBar';
import type { ATEntry, BattleState } from '@/combat/types';
import { HuText } from './HuText';

interface ATBarProps {
  battle: BattleState;
  entries: ATEntry[];
  vertical?: boolean;
}

export const ATBar: React.FC<ATBarProps> = ({ battle, entries, vertical = false }) => {
  return (
    <div className={`at-bar ${vertical ? 'combat-side-at' : ''}`} aria-label="Sorrend">
      {vertical && <div className="at-bar-title">Sorrend</div>}
      {entries.map((entry, idx) => {
        const unit = battle.units[entry.unitId];
        if (!unit) return null;
        const bonus = entry.bonus ? TURN_BONUSES[entry.bonus] : null;
        const isShifted = entry.deltaFromBaseline !== undefined && entry.deltaFromBaseline !== 0;

        return (
          <div
            key={`${entry.unitId}-${idx}`}
            className={[
              'at-slot',
              idx === 0 ? 'at-slot--first' : '',
              unit.faction === 'enemy' ? 'at-slot--enemy' : '',
              isShifted ? 'at-slot--shifted' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {entry.deltaFromBaseline !== undefined && entry.deltaFromBaseline !== 0 && (
              <span
                className={`at-delta ${entry.deltaFromBaseline > 0 ? 'at-delta--pushed' : ''}`}
              >
                {entry.deltaFromBaseline > 0 ? `▼${entry.deltaFromBaseline}` : `▲${Math.abs(entry.deltaFromBaseline)}`}
              </span>
            )}

            {entry.isCasting && <span className="at-cast-dot" title="Előkészítés">✦</span>}

            <div className="at-slot-row">
              <div className="at-avatar" style={{ background: unit.color, overflow: 'hidden', padding: 0 }}>
                <CharacterPortrait
                  characterId={unit.portraitId}
                  emotion={
                    unit.hp <= unit.baseStats.maxHp * 0.35
                      ? 'hurt'
                      : unit.cp >= 100
                      ? 'confident'
                      : entry.isCasting
                      ? 'determined'
                      : 'neutral'
                  }
                  size={24}
                />
              </div>
              <span className="at-name">{unit.nameHu}</span>
            </div>

            <div className="at-ticks-row">
              {idx === 0 ? (
                <span className="at-now-tag">MOST</span>
              ) : (
                <span className="at-ticks">AT {entry.projectedAT}</span>
              )}
              {unit.faction === 'enemy' && (
                <span style={{ fontSize: '0.52rem', color: '#FCA5A5', fontWeight: 700 }}>ELL</span>
              )}
            </div>

            {bonus && (
              <span className="at-bonus-pill" style={{ background: bonus.colorHex }}>
                <HuText
                  sentenceId={bonus.nameId}
                  onDark
                  trackEncounter={false}
                  forceVisualMode="immersive"
                />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};
