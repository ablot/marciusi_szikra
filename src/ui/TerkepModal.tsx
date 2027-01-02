import React, { useEffect, useMemo, useState } from 'react';
import { CEFR_COLORS } from '@/language/types';
import { gameStore, useGameStore } from '@/state/gameStore';
import {
  canFastTravelTo,
  CITY_MAP_NODES,
  getCityNode,
  getDistrictQuestCount,
  getDistrictSecrets,
  getMainObjectiveMapId,
  MARCH_15_ROUTE,
} from '@/world/cityMap';
import { MAPS } from '@/world/maps';
import type { MapId } from '@/world/types';
import { HuText } from './HuText';

interface TerkepModalProps {
  open: boolean;
  onClose: () => void;
}

type RegionView = 'all' | 'buda' | 'pest';

const LABEL_OFFSETS: Record<string, { dx: number; dy: number }> = {
  pilvax:   { dx: 0,  dy: -36 },
  belvaros: { dx: -8, dy: 27 },
  egyetem:  { dx: 0,  dy: 27 },
  nyomda:   { dx: 0,  dy: -36 },
  muzeum:   { dx: 0,  dy: 27 },
  szinhaz:  { dx: 24, dy: 27 },
  hajohid:  { dx: 0,  dy: 25 },
  buda_var: { dx: 0,  dy: 25 },
};

import { useLanguage } from '@/language/LanguageContext';
import { useEscapeToClose } from './useEscapeToClose';

export const TerkepModal: React.FC<TerkepModalProps> = ({ open, onClose }) => {
  const snap = useGameStore();
  const { isOverlayOpen, learner } = useLanguage();
  const bilingual = learner.settings.uiLanguage === 'bilingual';
  const [selectedId, setSelectedId] = useState<MapId>(snap.mapId);
  const [region, setRegion] = useState<RegionView>('all');

  useEffect(() => {
    if (open) {
      setSelectedId(snap.mapId);
      const isNarrow = typeof window !== 'undefined' && window.innerWidth < 520;
      setRegion(
        isNarrow ? (snap.mapId === 'buda_var' || snap.mapId === 'hajohid' ? 'buda' : 'pest') : 'all'
      );
    }
  }, [open, snap.mapId]);

  useEscapeToClose(open, onClose, isOverlayOpen);

  const objectiveMapId = useMemo(() => getMainObjectiveMapId(snap.flags), [snap.flags]);

  const routePath = useMemo(() => {
    return MARCH_15_ROUTE.map((id) => {
      const n = getCityNode(id);
      return `${n.x},${n.y}`;
    }).join(' ');
  }, []);

  if (!open) return null;

  const selNode = getCityNode(selectedId);
  const selMap = MAPS[selectedId];
  const selCefr = CEFR_COLORS[selMap.cefrBadge];
  const selVisited = snap.visitedMaps.includes(selectedId);
  const selCanTravel = canFastTravelTo(selectedId, snap.visitedMaps, snap.flags) && snap.mode === 'explore' && !snap.activeDialogue;
  const selIsHere = snap.mapId === selectedId;
  const selSecrets = getDistrictSecrets(selectedId, snap.discoveredSecrets);
  const selQuests = getDistrictQuestCount(selectedId, snap.flags);

  const viewBox =
    region === 'buda' ? '60 0 460 360' :
    region === 'pest' ? '405 280 390 360' :
    '0 0 1000 720';

  const handleTravel = () => {
    if (!selCanTravel || selIsHere) return;
    gameStore.warpTo(selectedId, selMap.spawn.x, selMap.spawn.y);
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Pest–Buda 1848 Térkép">
      <div className="sheet-panel terkep-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <span className="sheet-title">🗺️ Pest–Buda · 1848. március 15.</span>
          <button
            type="button"
            className="hud-pill-btn"
            style={{ minWidth: 42, minHeight: 42, fontSize: '1rem', flexShrink: 0 }}
            onClick={onClose}
            aria-label="Bezárás"
          >
            ✕
          </button>
        </div>

        <div className="terkep-toolbar">
          <div className="terkep-regions" role="tablist">
            {([
              ['all', 'Teljes város'],
              ['buda', 'Buda (Ny)'],
              ['pest', 'Pest (K)'],
            ] as Array<[RegionView, string]>).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={region === k}
                className={`terkep-region-btn ${region === k ? 'terkep-region-btn--active' : ''}`}
                style={{
                  minHeight: 38,
                  padding: '0 12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onClick={() => setRegion(k)}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="terkep-legend">
            <span><i className="dot-gold" /> Fő cél</span>
            <span><i className="dot-cyan" /> Küldetés</span>
            <span><i className="dot-red" /> Március 15. út</span>
          </div>
        </div>

        <div className="terkep-viewport">
          <svg
            viewBox={viewBox}
            className="terkep-svg"
            preserveAspectRatio="xMidYMid meet"
            aria-label="1848-as Pest-Buda térkép"
          >
            {/* Archival 1850 Plan von Ofen und Pest (Gustav Emich, Public Domain, rotated North-Up) */}
            <image
              href="./assets/maps/pest_buda_1848.webp"
              x="0"
              y="0"
              width="1000"
              height="720"
              preserveAspectRatio="xMidYMid slice"
            />

            {/* Subtle river & bank labels */}
            <text x="200" y="34" className="terkep-area-label">BUDA (NYUGAT)</text>
            <text x="645" y="34" className="terkep-area-label">PEST (KELET)</text>
            <text x="355" y="450" transform="rotate(-86 355 450)" className="terkep-river-label">D U N A</text>

            {/* Unfinished Chain Bridge callout */}
            <line x1="395" y1="88" x2="455" y2="54" stroke="#2A1810" strokeWidth="1.5" strokeDasharray="3 3" />
            <rect x="455" y="40" width="166" height="22" rx="4" fill="rgba(248,243,230,0.9)" stroke="#8B6B38" strokeWidth="1" />
            <text x="538" y="55" textAnchor="middle" className="terkep-note-label">Épülő Lánchíd (1848)</text>

            {/* Compass rose (top-left) */}
            <g transform="translate(56, 60)">
              <circle r="24" fill="rgba(248,243,230,0.88)" stroke="#70422D" strokeWidth="2" />
              <text y="-9" textAnchor="middle" className="terkep-compass">É</text>
              <text y="18" textAnchor="middle" className="terkep-compass-sm">D</text>
              <text x="-15" y="4" textAnchor="middle" className="terkep-compass-sm">Ny</text>
              <text x="15" y="4" textAnchor="middle" className="terkep-compass-sm">K</text>
            </g>

            {/* Dashed crimson March 15 route trail */}
            <polyline
              points={routePath}
              fill="none"
              stroke="rgba(169, 38, 34, 0.72)"
              strokeWidth="4"
              strokeDasharray="10 7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Landmark pins */}
            {CITY_MAP_NODES.map((node) => {
              const visited = snap.visitedMaps.includes(node.id);
              const isHere = snap.mapId === node.id;
              const isObj = objectiveMapId === node.id;
              const isSel = selectedId === node.id;
              const qCount = getDistrictQuestCount(node.id, snap.flags);
              const labelOffset = LABEL_OFFSETS[node.id] ?? { dx: 0, dy: 25 };

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedId(node.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={node.shortLabelHu}
                >
                  {/* Generous 44px+ mobile touch target */}
                  <circle r={region === 'all' ? 42 : 30} fill="transparent" />

                  {/* Selection ring */}
                  {isSel && (
                    <circle r="22" fill="none" stroke="#F0CA72" strokeWidth="4" />
                  )}

                  {/* Pulsing current-location tricolor halo */}
                  {isHere && (
                    <circle r="20" fill="rgba(205,42,62,0.28)" stroke="#CD2A3E" strokeWidth="2.5" />
                  )}

                  {/* Pin core */}
                  <circle
                    r="12"
                    fill={
                      isHere ? '#CD2A3E' :
                      visited ? '#2A1810' :
                      '#A89B84'
                    }
                    stroke={isHere ? '#F8F3E6' : visited ? '#F0CA72' : '#5C4838'}
                    strokeWidth="2.5"
                  />
                  {isHere && <circle r="5" fill="#436F4D" stroke="#F8F3E6" strokeWidth="2" />}

                  {/* Main objective golden ! badge */}
                  {isObj && (
                    <g transform="translate(13, -14)">
                      <circle r="9" fill="#F0CA72" stroke="#231710" strokeWidth="1.8" />
                      <text y="4" textAnchor="middle" fill="#A92622" fontSize="12" fontWeight="900">!</text>
                    </g>
                  )}

                  {/* Active side-quest cyan ? badge */}
                  {!isObj && qCount > 0 && (
                    <g transform="translate(13, -14)">
                      <circle r="8.5" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="1.6" />
                      <text y="3.5" textAnchor="middle" fill="#0C4A6E" fontSize="11" fontWeight="900">?</text>
                    </g>
                  )}

                  {/* Crisp label chip */}
                  <g transform={`translate(${labelOffset.dx}, ${labelOffset.dy})`}>
                    <rect
                      x={-(node.shortLabelHu.length * 4.1 + 10)}
                      y="-10"
                      width={node.shortLabelHu.length * 8.2 + 20}
                      height="17"
                      rx="4"
                      fill={isSel ? '#2A1810' : 'rgba(248, 243, 230, 0.92)'}
                      stroke={isSel ? '#F0CA72' : '#70422D'}
                      strokeWidth="1.2"
                    />
                    <text
                      y="2.5"
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fill={isSel ? '#F0CA72' : '#231710'}
                      fontFamily="Noto Sans, sans-serif"
                    >
                      {visited ? node.shortLabelHu : `${node.shortLabelHu} 🔒`}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="terkep-detail-card">
          <div className="terkep-detail-head">
            <div>
              <strong className="terkep-detail-title">{selMap.nameHu}</strong>
              <span className="terkep-detail-meta">
                {' '}· {selNode.timeHu}
                {selSecrets.total > 0 && ` · ★ ${selSecrets.found}/${selSecrets.total}`}
                {selQuests > 0 && ` · ? ${selQuests}`}
              </span>
            </div>
            {bilingual && (
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  padding: '2px 6px',
                  borderRadius: 4,
                  background: selCefr.bg,
                  color: selCefr.fg,
                  border: `1px solid ${selCefr.border}`,
                }}
              >
                {selMap.cefrBadge}
              </span>
            )}
          </div>

          <div className="terkep-detail-desc">
            <HuText sentenceId={selNode.descSentenceId} />
          </div>

          <div className="terkep-detail-footer">
            <span className="terkep-detail-hint">
              {bilingual ? 'Szó hosszan / jobb klikk = fordítás' : ''}
            </span>
            <button
              type="button"
              className="hu-meg-btn"
              disabled={!selCanTravel || selIsHere}
              onClick={handleTravel}
            >
              {selIsHere
                ? 'Itt vagy'
                : !selVisited
                ? 'Még felfedezetlen'
                : 'Utazás ide →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
