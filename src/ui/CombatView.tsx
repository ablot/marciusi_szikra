import React, { useEffect, useMemo, useRef, useState } from 'react';
import { WeatherSystem } from '@/art/particles';
import { CharacterPortrait } from '@/art/portraits';
import { audioEngine } from '@/audio/audioEngine';
import { sfx } from '@/audio/sfx';
import { computeATPreview } from '@/combat/atBar';
import { buildPreview, commitPlayerAction, isTargetInRange, resolveEnemyTurn, triggerSBreak } from '@/combat/battleEngine';
import { ENCOUNTERS } from '@/combat/data/encounters';
import { SKILLS } from '@/combat/data/skills';
import { getSelectableMoveTiles, getUnitAt, manhattan, sameCoord } from '@/combat/grid';
import type { ActionPreview, TileCoord } from '@/combat/types';
import { useLanguage } from '@/language/LanguageContext';
import { wasRecentWordInspect } from '@/language/useLongPress';
import { gameStore, useGameStore } from '@/state/gameStore';
import { clearCombatStageCache, pixelToTile, renderCombatGrid, type CombatGridMetrics } from '@/world/combatRenderer';
import { ATBar } from './ATBar';
import { HuText } from './HuText';
import { SCraftCutIn } from './SCraftCutIn';

type CommandTab = 'menu' | 'craft' | 'art' | 'item' | 'target';

const AOE_LABELS: Record<string, string> = {
  single: 'Egy célpont',
  self: 'Saját',
  circle_s: 'Kis kör',
  circle_m: 'Nagy kör',
  line: 'Vonal',
  cone: 'Tölcsér',
  all_allies: 'Minden társ',
  all_enemies: 'Minden ellenfél',
};

const STATUS_LABELS: Record<string, string> = {
  burn: 'Égés',
  bleed: 'Kimerülés',
  blind: 'Vak',
  stun: 'Kábult',
  confuse: 'Zavar',
  atk_up: 'ATK+',
  atk_down: 'ATK-',
  def_up: 'DEF+',
  def_down: 'DEF-',
  spd_up: 'SPD+',
  spd_down: 'SPD-',
};

const ELEMENT_LABELS: Record<string, string> = {
  steel: 'Acél',
  chemistry: 'Kémia',
  rhetoric: 'Retorika',
  medicine: 'Orvoslás',
  tactics: 'Taktika',
};

const ITEM_LABELS: Record<string, string> = {
  kave: 'Pilvax kávé',
  kotszer: 'Gyógyszer',
  gyufa: 'Irinyi-gyufa',
};

export const CombatView: React.FC = () => {
  const snap = useGameStore();
  const { isOverlayOpen } = useLanguage();
  const battle = snap.battle;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const metricsRef = useRef<CombatGridMetrics>({
    width: 400,
    height: 360,
    cx: 200,
    gridTop: 120,
    gridBottom: 340,
    wTop: 330,
    wBot: 384,
    tileW: 48,
    tileH: 36,
    ox: 8,
    oy: 120,
  });

  const [tab, setTab] = useState<CommandTab>('menu');
  const [stagedMove, setStagedMove] = useState<TileCoord | null>(null);
  const [selectedSkillId, setSelectedSkillId] = useState<string>('basic_attack');
  const [inspectedTile, setInspectedTile] = useState<TileCoord | null>(null);
  const [showTimeline, setShowTimeline] = useState(false);
  const [showCutIn, setShowCutIn] = useState<{
    portraitId: string;
    nameHu: string;
    skillNameId: string;
    skillDescId: string;
  } | null>(null);
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 && window.innerWidth >= window.innerHeight : false
  );

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 768 && window.innerWidth >= window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Show dramatic S-Craft cut-in when timestamp updates (pauses auto-dismiss while word overlay is open!)
  const cutInTs = battle?.lastSCraftCutIn?.timestamp;
  useEffect(() => {
    if (!battle?.lastSCraftCutIn) return;
    setShowCutIn({
      portraitId: battle.lastSCraftCutIn.portraitId,
      nameHu: battle.lastSCraftCutIn.nameHu,
      skillNameId: battle.lastSCraftCutIn.skillNameId,
      skillDescId: battle.lastSCraftCutIn.skillDescId,
    });
    sfx.sBreak();
  }, [cutInTs]);

  useEffect(() => {
    if (!showCutIn || isOverlayOpen) return;
    const t = window.setTimeout(() => setShowCutIn(null), 2800);
    return () => window.clearTimeout(t);
  }, [showCutIn, isOverlayOpen]);

  // Reset staging when active turn changes
  const activeUnitId = battle?.activeUnitId;
  useEffect(() => {
    setStagedMove(null);
    setTab('menu');
    setSelectedSkillId('basic_attack');
  }, [activeUnitId, battle?.turnNumber]);

  const lastSfxTsRef = useRef<number>(0);

  // Trigger combat SFX based on battle engine's lastActionAnim event
  const actionAnimTs = battle?.lastActionAnim?.timestamp;
  useEffect(() => {
    const anim = battle?.lastActionAnim;
    if (!anim || anim.timestamp === lastSfxTsRef.current) return;
    lastSfxTsRef.current = anim.timestamp;
    if (anim.impeded) sfx.impede();
    else if (anim.isCrit) sfx.crit();
    else if (anim.kind === 'heal') sfx.heal();
    else if (anim.kind !== 'scraft') sfx.hit();
  }, [actionAnimTs]);

  const [showEndOverlay, setShowEndOverlay] = useState(false);

  // Switch BGM to victory fanfare on battle victory & delay end modal for final KO animation
  useEffect(() => {
    if (battle?.phase === 'VICTORY') {
      audioEngine.setTheme('victory_fanfare');
    }
    if (battle?.phase === 'VICTORY' || battle?.phase === 'DEFEAT') {
      const t = window.setTimeout(() => setShowEndOverlay(true), 1050);
      return () => window.clearTimeout(t);
    }
    setShowEndOverlay(false);
  }, [battle?.phase]);

  // Automatic enemy turn resolver (pauses while learner has word/Még overlay OR S-Craft banner open!)
  useEffect(() => {
    if (!battle || battle.phase !== 'ENEMY_THINKING' || isOverlayOpen || showCutIn) return;
    const t = window.setTimeout(() => {
      gameStore.mutateBattle((b) => resolveEnemyTurn(b));
    }, 620);
    return () => window.clearTimeout(t);
  }, [battle?.phase, battle?.turnNumber, isOverlayOpen, showCutIn]);

  const activeUnit = battle?.activeUnitId ? battle.units[battle.activeUnitId] : null;
  const isPlayerTurn = battle?.phase === 'PLAYER_INPUT' && activeUnit?.faction === 'ally';

  const moveTiles = useMemo(() => {
    if (!battle || !activeUnit || !isPlayerTurn) return [];
    return getSelectableMoveTiles(battle.grid, battle.units, activeUnit);
  }, [battle, activeUnit, isPlayerTurn]);

  const selectedSkill = SKILLS[selectedSkillId] ?? SKILLS.basic_attack;

  const validTargets = useMemo(() => {
    if (!battle || !activeUnit || !isPlayerTurn) return [];
    if (tab !== 'target') return [];
    const origin = stagedMove ?? activeUnit.coord;
    const out: TileCoord[] = [];
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 8; c++) {
        const tc = { col: c, row: r };
        if (isTargetInRange(origin, tc, selectedSkill)) {
          out.push(tc);
        }
      }
    }
    return out;
  }, [battle, activeUnit, isPlayerTurn, tab, stagedMove, selectedSkill]);

  const moveTilesRef = useRef<TileCoord[]>(moveTiles);
  moveTilesRef.current = moveTiles;
  const validTargetsRef = useRef<TileCoord[]>(validTargets);
  validTargetsRef.current = validTargets;
  const tabRef = useRef<CommandTab>(tab);
  tabRef.current = tab;

  // Canvas loop — mounts once per combat session and cleans up stage cache on unmount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const weather = new WeatherSystem(45);
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!document.hidden) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const curB = gameStore.getSnapshot().battle;
        if (curB) {
          weather.update(dt, w, h, true);
          metricsRef.current = renderCombatGrid(
            ctx,
            w,
            h,
            curB,
            tabRef.current === 'menu' ? moveTilesRef.current : [],
            validTargetsRef.current,
            now / 1000,
            weather
          );
        }
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      clearCombatStageCache();
    };
  }, []);

  if (!battle) return null;

  const atEntries = battle.preview?.projectedATBar ?? computeATPreview(battle);
  const allies = Object.values(battle.units).filter((u) => u.faction === 'ally');
  const latestLog = battle.log[battle.log.length - 1];

  const updatePreview = (p: ActionPreview | null) => {
    gameStore.mutateBattle((b) => {
      b.preview = p;
    });
  };

  const handleCanvasTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPlayerTurn || !activeUnit || isOverlayOpen) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const coord = pixelToTile(e.clientX - rect.left, e.clientY - rect.top, metricsRef.current);
    if (!coord) return;
    setInspectedTile(coord);

    const unitOnTile = getUnitAt(battle.units, coord);

    // If tapping a skill/attack target
    if (tab === 'target') {
      if (!validTargets.some((t) => sameCoord(t, coord))) {
        sfx.cancel();
        gameStore.showToast('Nincs hatótávon belül!');
        return;
      }
      const prev = buildPreview(battle, {
        command:
          selectedSkill.kind === 'craft' ? 'craft' :
          selectedSkill.kind === 'art' ? 'art' :
          selectedSkill.kind === 'item' ? 'item' :
          selectedSkill.kind === 'scraft' ? 'scraft' : 'attack',
        stagedMoveCoord: stagedMove,
        skillId: selectedSkill.id,
        targetCoord: coord,
      });
      if (!prev) return;
      // 2-tap instant commit if tapping the same preview target
      if (battle.preview?.targetCoord && sameCoord(battle.preview.targetCoord, coord)) {
        gameStore.mutateBattle((b) => {
          commitPlayerAction(b, prev);
        });
        return;
      }
      sfx.move();
      updatePreview(prev);
      return;
    }

    // Smart direct attack if tapping an enemy in MOV + RNG
    if (unitOnTile && unitOnTile.faction === 'enemy') {
      const atkSkill = SKILLS.basic_attack;
      const origin = stagedMove ?? activeUnit.coord;
      let moveDest = origin;
      if (manhattan(origin, coord) > atkSkill.rng) {
        const adj = moveTiles.filter((t) => manhattan(t, coord) <= atkSkill.rng);
        if (adj.length > 0) {
          moveDest = adj.sort((a, b) => manhattan(a, origin) - manhattan(b, origin))[0];
          setStagedMove(moveDest);
        } else {
          return;
        }
      }
      setSelectedSkillId('basic_attack');
      setTab('target');
      const prev = buildPreview(battle, {
        command: 'attack',
        stagedMoveCoord: moveDest,
        skillId: 'basic_attack',
        targetCoord: coord,
      });
      sfx.move();
      updatePreview(prev);
      return;
    }

    // Stage move on reachable empty tile
    if (moveTiles.some((t) => sameCoord(t, coord))) {
      setStagedMove(coord);
      const prev = buildPreview(battle, {
        command: 'move',
        stagedMoveCoord: coord,
      });
      if (battle.preview?.command === 'move' && battle.preview.stagedMoveCoord && sameCoord(battle.preview.stagedMoveCoord, coord)) {
        sfx.confirm();
        gameStore.mutateBattle((b) => {
          commitPlayerAction(b, prev!);
        });
        return;
      }
      sfx.move();
      updatePreview(prev);
    }
  };

  const confirmPreview = () => {
    if (!battle.preview || wasRecentWordInspect(450)) return;
    if (battle.preview.command === 'move' || battle.preview.command === 'wait') sfx.confirm();

    const p = battle.preview;
    gameStore.mutateBattle((b) => {
      commitPlayerAction(b, p);
    });
  };

  const cancelPreview = () => {
    sfx.cancel();
    setTab('menu');
    setStagedMove(null);
    updatePreview(null);
  };

  const pickSkill = (skillId: string) => {
    if (wasRecentWordInspect(450) || !activeUnit) return;
    const sk = SKILLS[skillId];
    if (!sk) return;
    setSelectedSkillId(skillId);
    setTab('target');
    const origin = stagedMove ?? activeUnit.coord;
    const isGlobal =
      sk.aoeShape === 'all_allies' || sk.aoeShape === 'all_enemies' || sk.aoeShape === 'self';
    const rawPool =
      sk.targetFilter === 'ally'
        ? Object.values(battle.units).filter((u) => u.alive && u.faction === 'ally')
        : Object.values(battle.units).filter((u) => u.alive && u.faction === 'enemy');
    const inRangePool = isGlobal
      ? rawPool
      : rawPool.filter((u) => isTargetInRange(origin, u.coord, sk));
    if (inRangePool.length === 0) {
      updatePreview(null);
      gameStore.showToast('Nincs célpont hatótávon belül!');
      return;
    }
    const defaultTarget =
      inRangePool.sort((a, b) => manhattan(origin, a.coord) - manhattan(origin, b.coord))[0]?.coord ?? origin;
    const prev = buildPreview(battle, {
      command:
        sk.kind === 'craft' ? 'craft' :
        sk.kind === 'art' ? 'art' :
        sk.kind === 'item' ? 'item' :
        sk.kind === 'scraft' ? 'scraft' : 'attack',
      stagedMoveCoord: stagedMove,
      skillId: sk.id,
      targetCoord: defaultTarget,
    });
    updatePreview(prev);
  };

  const handleWait = () => {
    if (wasRecentWordInspect(450) || !isPlayerTurn) return;
    const prev = buildPreview(battle, { command: 'wait', stagedMoveCoord: stagedMove });
    if (prev) {
      sfx.confirm();
      gameStore.mutateBattle((b) => commitPlayerAction(b, prev));
    }
  };

  const handleSBreak = (unitId: string) => {
    if (isOverlayOpen || wasRecentWordInspect(450)) return;
    gameStore.mutateBattle((b) => {
      triggerSBreak(b, unitId);
    });
  };

  const zeroCost = battle.activeTurnBonus === 'zero_cost';

  return (
    <div className="combat-shell">
      <div className="combat-main-split">
        <ATBar battle={battle} entries={atEntries} vertical={isDesktop} />

        <div className="combat-center-col">
          <div className="combat-canvas-wrap">
            <canvas ref={canvasRef} className="combat-canvas" onPointerDown={handleCanvasTap} />
            <div className="combat-turn-banner">
              {activeUnit ? (
                <>
                  {activeUnit.faction === 'ally' ? '● ' : '◆ '}
                  {activeUnit.nameHu} ({battle.turnNumber}. kör)
                  {battle.activeTurnBonus && ' ★'}
                </>
              ) : (
                battle.titleHu
              )}
              {inspectedTile && (() => {
                const occ = getUnitAt(battle.units, inspectedTile);
                const tName = {
                  cobblestone: 'Macskakő',
                  mud: 'Latyak (lassít, -10% kitérés)',
                  cover: 'Fedezék (+10% kitérés, -20% távolsági)',
                  barricade: 'Barikád (akadály, -20% távolsági)',
                  hazard: 'Parázs (-8% HP)',
                }[battle.grid.tiles[inspectedTile.row][inspectedTile.col].type];
                const weaknesses = occ && occ.faction === 'enemy'
                  ? Object.entries(occ.resists.elements)
                      .filter(([, mult]) => (mult ?? 1) > 1)
                      .map(([el]) => ELEMENT_LABELS[el] ?? el)
                  : [];
                return (
                  <span style={{ marginLeft: 8, color: '#D6C5A1', fontWeight: 500 }}>
                    · {occ ? `${occ.nameHu} ${occ.hp}/${occ.baseStats.maxHp} HP` : tName}
                    {weaknesses.length > 0 && (
                      <span style={{ marginLeft: 6, color: '#FACC15' }}>
                        (Gyenge: {weaknesses.join(', ')})
                      </span>
                    )}
                    {occ && occ.statuses.length > 0 && (
                      <span className="status-chip-row" style={{ display: 'inline-flex', marginLeft: 6, gap: 3, verticalAlign: 'middle' }}>
                        {occ.statuses.map((st, i) => (
                          <span key={`${st.type}-${i}`} className="status-chip">
                            {STATUS_LABELS[st.type] ?? st.type} {st.remainingTurns}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                );
              })()}
            </div>
          </div>

          {/* Preview / Log Ribbon */}
          <div className="combat-ribbon">
            <div className="ribbon-text">
              {battle.preview ? (
                battle.preview.perTargetEstimates.length > 0 ? (
                  <span>
                    <strong>
                      {battle.preview.perTargetEstimates.map((est) => {
                        const t = battle.units[est.unitId];
                        return `${t?.nameHu}: ${est.isHeal ? '+' : '-'}${est.minAmount}${est.willImpede ? ' [MEGSZAKÍT!]' : ''}`;
                      }).join(' · ')}
                    </strong>
                  </span>
                ) : (
                  <span>
                    {battle.preview.command === 'move' ? 'Lépés előnézet' : 'Válassz célpontot'}
                  </span>
                )
              ) : latestLog?.sentenceId ? (
                <HuText sentenceId={latestLog.sentenceId} onDark interactionContext="scrollable-log" />
              ) : (
                <span>{latestLog?.text}</span>
              )}
            </div>

            <div className="ribbon-actions">
              {battle.preview && (
                <>
                  <button type="button" className="ribbon-btn" onClick={cancelPreview}>
                    <HuText sentenceId="ui.cmd.cancel" onDark trackEncounter={false} interactionContext="inside-button" forceVisualMode="immersive" />
                  </button>
                  <button type="button" className="ribbon-btn ribbon-btn--confirm" onClick={confirmPreview}>
                    <HuText sentenceId="ui.cmd.confirm" onDark trackEncounter={false} interactionContext="inside-button" forceVisualMode="immersive" /> ✓
                  </button>
                </>
              )}
              {!isDesktop && (
                <button
                  type="button"
                  className="ribbon-btn"
                  title="Események (történet)"
                  onClick={() => setShowTimeline((v) => !v)}
                >
                  🕒 {battle.log.length}
                </button>
              )}
            </div>
          </div>

          {/* Mobile expandable timeline drawer */}
          {!isDesktop && showTimeline && (
            <div className="combat-timeline combat-timeline-drawer">
              <div className="combat-timeline-header">
                <span>Események ({battle.log.length})</span>
                <button type="button" style={{ color: '#F0CA72', fontWeight: 700 }} onClick={() => setShowTimeline(false)}>
                  ✕
                </button>
              </div>
              <div className="combat-timeline-list">
                {[...battle.log].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className={`combat-timeline-item combat-timeline-item--${entry.category}`}
                  >
                    <span className="combat-timeline-turn">#{entry.turnNumber}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      {entry.sentenceId ? (
                        <HuText sentenceId={entry.sentenceId} onDark interactionContext="scrollable-log" trackEncounter={false} />
                      ) : (
                        entry.text
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Rail (Desktop) / Bottom Zone (Pixel 6 Portrait) */}
        <div className="combat-right-rail">
          <div className="party-strip">
            {allies.map((u) => {
              const canSBreak =
                u.alive &&
                u.cp >= 100 &&
                Boolean(u.sCraftId) &&
                !u.statuses.some((s) => s.type === 'stun');
              const portraitEmotion = !u.alive
                ? 'sad'
                : u.hp <= u.baseStats.maxHp * 0.35
                ? 'hurt'
                : u.cp >= 100
                ? 'confident'
                : 'neutral';
              const portraitStatus = !u.alive
                ? 'ko'
                : u.hp <= u.baseStats.maxHp * 0.35
                ? 'lowHp'
                : u.cp >= 100
                ? 'inspired'
                : 'none';
              return (
                <div
                  key={u.id}
                  className={[
                    'party-card',
                    battle.activeUnitId === u.id ? 'party-card--active' : '',
                    !u.alive ? 'party-card--ko' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <div className="party-card-head">
                    <div className="party-card-portrait">
                      <CharacterPortrait
                        characterId={u.portraitId}
                        emotion={portraitEmotion}
                        status={portraitStatus}
                        size={34}
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="party-card-top">
                        <span className="party-card-name">{u.nameHu}</span>
                        {canSBreak && (
                          <button
                            type="button"
                            className="sbreak-pill"
                            onClick={() => handleSBreak(u.id)}
                            title={`S-Képesség (${u.sCraftId ? SKILLS[u.sCraftId]?.nameFallback : ''}) — azonnali közbeszólás (100+ CP)`}
                          >
                            S!
                          </button>
                        )}
                      </div>
                      {u.statuses.length > 0 && (
                        <div className="status-chip-row">
                          {u.statuses.map((st, i) => (
                            <span key={`${st.type}-${i}`} className="status-chip">
                              {STATUS_LABELS[st.type] ?? st.type} {st.remainingTurns}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mini-bar-row">
                    <span className="mini-bar-label">HP</span>
                    <div className="mini-bar-track">
                      <div className="mini-bar-fill" style={{ width: `${(u.hp / u.baseStats.maxHp) * 100}%`, background: '#436F4D' }} />
                    </div>
                    <span className="mini-bar-val">{u.hp}</span>
                  </div>
                  <div className="mini-bar-row">
                    <span className="mini-bar-label">EP</span>
                    <div className="mini-bar-track">
                      <div className="mini-bar-fill" style={{ width: `${(u.ep / u.baseStats.maxEp) * 100}%`, background: '#3A7CA5' }} />
                    </div>
                    <span className="mini-bar-val">{u.ep}</span>
                  </div>
                  <div className="mini-bar-row">
                    <span className="mini-bar-label">CP</span>
                    <div className="mini-bar-track">
                      <div className="mini-bar-fill" style={{ width: `${Math.min(100, u.cp / 2)}%`, background: u.cp >= 100 ? '#F0CA72' : '#D98A2B' }} />
                    </div>
                    <span className="mini-bar-val">{u.cp}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="command-dock">
            {tab === 'craft' || tab === 'art' || tab === 'item' ? (
              <div className="skill-drawer">
                <div className="skill-drawer-header">
                  <span>
                    {tab === 'craft' ? 'Képességek (CP)' : tab === 'art' ? 'Eszmék / Tervek (EP)' : 'Tárgyak'}
                  </span>
                  <button type="button" className="ribbon-btn" onClick={() => setTab('menu')}>
                    ← Vissza
                  </button>
                </div>

                {(tab === 'craft'
                  ? [...(activeUnit?.craftIds ?? []), ...(activeUnit?.sCraftId ? [activeUnit.sCraftId] : [])]
                  : tab === 'art'
                  ? activeUnit?.artIds ?? []
                  : ['item_kave', 'item_kotszer', 'item_gyufa']
                ).map((sid) => {
                  const sk = SKILLS[sid];
                  if (!sk || !activeUnit) return null;
                  const disabled =
                    (sk.kind === 'craft' && !zeroCost && activeUnit.cp < sk.cpCost) ||
                    (sk.kind === 'scraft' && activeUnit.cp < 100) ||
                    (sk.kind === 'art' && !zeroCost && activeUnit.ep < sk.epCost) ||
                    (sk.kind === 'item' && sk.itemId ? (battle.inventory[sk.itemId] ?? 0) <= 0 : false);

                  return (
                    <button
                      key={sk.id}
                      type="button"
                      className={`skill-row ${selectedSkillId === sk.id ? 'skill-row--selected' : ''}`}
                      disabled={disabled}
                      onClick={() => pickSkill(sk.id)}
                    >
                      <div className="skill-row-top">
                        <span className="skill-name">
                          <HuText sentenceId={sk.nameId} interactionContext="inside-button" trackEncounter={false} />
                        </span>
                        <span className="skill-cost">
                          {sk.kind === 'item' && sk.itemId
                            ? `×${battle.inventory[sk.itemId] ?? 0}`
                            : sk.kind === 'art'
                            ? zeroCost ? '0 EP' : `${sk.epCost} EP`
                            : sk.kind === 'scraft'
                            ? '100+ CP'
                            : zeroCost ? '0 CP' : `${sk.cpCost} CP`}
                        </span>
                      </div>
                      <div className="skill-desc">
                        <HuText sentenceId={sk.descId} interactionContext="inside-button" trackEncounter={false} />
                      </div>
                      <div className="skill-meta">
                        <span>TÁV {sk.rng}</span>
                        <span>{AOE_LABELS[sk.aoeShape] ?? sk.aoeShape}</span>
                        {sk.impede && <span>MEGSZAKÍT</span>}
                        {sk.delayPower ? <span>KÉSL +{sk.delayPower}</span> : null}
                        {sk.castDelay > 0 && !zeroCost && <span>IDŐ {sk.castDelay}</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="command-grid">
                <button
                  type="button"
                  className="cmd-btn"
                  disabled={!isPlayerTurn}
                  onClick={() => {
                    if (!wasRecentWordInspect(450)) {
                      setTab('menu');
                      updatePreview(buildPreview(battle, { command: 'move', stagedMoveCoord: stagedMove }));
                    }
                  }}
                >
                  <HuText sentenceId="ui.cmd.move" interactionContext="inside-button" trackEncounter={false} />
                </button>
                <button
                  type="button"
                  className={`cmd-btn ${tab === 'target' && selectedSkillId === 'basic_attack' ? 'cmd-btn--selected' : ''}`}
                  disabled={!isPlayerTurn}
                  onClick={() => pickSkill('basic_attack')}
                >
                  <HuText sentenceId="ui.cmd.attack" interactionContext="inside-button" trackEncounter={false} />
                </button>
                <button
                  type="button"
                  className="cmd-btn"
                  disabled={!isPlayerTurn}
                  onClick={() => !wasRecentWordInspect(450) && setTab('craft')}
                >
                  <HuText sentenceId="ui.cmd.craft" interactionContext="inside-button" trackEncounter={false} />
                </button>
                <button
                  type="button"
                  className="cmd-btn"
                  disabled={!isPlayerTurn}
                  onClick={() => !wasRecentWordInspect(450) && setTab('art')}
                >
                  <HuText sentenceId="ui.cmd.art" interactionContext="inside-button" trackEncounter={false} />
                </button>
                <button
                  type="button"
                  className="cmd-btn"
                  disabled={!isPlayerTurn}
                  onClick={() => !wasRecentWordInspect(450) && setTab('item')}
                >
                  <HuText sentenceId="ui.cmd.item" interactionContext="inside-button" trackEncounter={false} />
                </button>
                <button
                  type="button"
                  className="cmd-btn"
                  disabled={!isPlayerTurn}
                  onClick={handleWait}
                >
                  <HuText sentenceId="ui.cmd.wait" interactionContext="inside-button" trackEncounter={false} />
                </button>
              </div>
            )}
          </div>
          {isDesktop && (
            <>
              <div className="combat-timeline">
                <div className="combat-timeline-header">
                  <span>🕒 Események</span>
                  <span>{battle.log.length}</span>
                </div>
                <div className="combat-timeline-list">
                  {[...battle.log].reverse().map((entry) => (
                    <div
                      key={entry.id}
                      className={`combat-timeline-item combat-timeline-item--${entry.category}`}
                    >
                      <span className="combat-timeline-turn">#{entry.turnNumber}</span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        {entry.sentenceId ? (
                          <HuText sentenceId={entry.sentenceId} onDark interactionContext="scrollable-log" trackEncounter={false} />
                        ) : (
                          entry.text
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="combat-help-footer">
                Koppints mezőre (lépés) vagy ellenfélre (támadás).<br />
                Szó hosszan / jobb klikk = fordítás + „Még”.
              </div>
            </>
          )}
        </div>
      </div>

      {showCutIn && (
        <SCraftCutIn
          portraitId={showCutIn.portraitId}
          nameHu={showCutIn.nameHu}
          skillNameId={showCutIn.skillNameId}
          skillDescId={showCutIn.skillDescId}
          onDismiss={() => setShowCutIn(null)}
        />
      )}

      {showEndOverlay && (battle.phase === 'VICTORY' || battle.phase === 'DEFEAT') && (() => {
        const rewardItems = ENCOUNTERS[battle.battleId]?.victoryRewards.items ?? {};
        const rewardEntries = Object.entries(rewardItems).filter(([, qty]) => qty > 0);
        return (
          <div className="battle-end-overlay">
            <div className="battle-end-card parchment-panel">
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', margin: '0 0 6px', color: battle.phase === 'VICTORY' ? '#436F4D' : '#CD2A3E' }}>
                {battle.phase === 'VICTORY'
                  ? snap.isPracticeBattle
                    ? 'Próbacsata vége'
                    : 'Győzelem!'
                  : 'Vereség...'}
              </h2>
              <p style={{ fontSize: '0.88rem', color: '#5C4838', margin: '0 0 12px' }}>
                {battle.phase === 'VICTORY'
                  ? snap.isPracticeBattle
                    ? 'Szép munka! A gyakorlás nem módosította a történetet vagy a készletedet.'
                    : 'Az ellenfelek meghátráltak! A nép eltökéltsége erősebb volt.'
                  : 'Nem baj — próbáljuk meg újra! A felhasznált tárgyak megmaradnak.'}
              </p>
              {battle.phase === 'VICTORY' && !snap.isPracticeBattle && rewardEntries.length > 0 && (
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#2E5238', background: 'rgba(67, 111, 77, 0.12)', border: '1px solid rgba(67, 111, 77, 0.35)', borderRadius: 8, padding: '8px 10px', marginBottom: 14 }}>
                  Jutalom: {rewardEntries.map(([id, qty]) => `+${qty} ${ITEM_LABELS[id] ?? id}`).join(' · ')}
                </div>
              )}
              {battle.phase === 'VICTORY' ? (
                <button
                  type="button"
                  className="menu-btn menu-btn--primary"
                  style={{ width: '100%' }}
                  onClick={() => gameStore.finishBattle(true)}
                >
                  {snap.isPracticeBattle ? 'Vissza' : 'Tovább Pest-Budára ▸'}
                </button>
              ) : (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="menu-btn menu-btn--primary"
                    style={{ flex: 1 }}
                    onClick={() => gameStore.retryBattle()}
                  >
                    Újrapróbálás
                  </button>
                  <button
                    type="button"
                    className="menu-btn menu-btn--secondary"
                    style={{ flex: 1 }}
                    onClick={() => gameStore.finishBattle(false)}
                  >
                    Vissza
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
