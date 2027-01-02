import React, { useEffect, useRef, useState } from 'react';
import { WeatherSystem } from '@/art/particles';
import { getRecruitedPartyIds } from '@/combat/progression';
import { useLanguage } from '@/language/LanguageContext';
import { findWalkPath, gameStore, getFacingTarget, useGameStore } from '@/state/gameStore';
import { getCurrentObjective, MAPS } from '@/world/maps';
import { renderOverworld } from '@/world/overworldRenderer';
import { TOTAL_SECRETS } from '@/world/quests';
import { DialogueBox } from './DialogueBox';
import { EpilogueModal } from './EpilogueModal';

interface ExplorationViewProps {
  onOpenNaplo: () => void;
  onOpenTaska: () => void;
  onOpenTerkep: () => void;
  anyModalOpen?: boolean;
}

export const ExplorationView: React.FC<ExplorationViewProps> = ({
  onOpenNaplo,
  onOpenTaska,
  onOpenTerkep,
  anyModalOpen = false,
}) => {
  const snap = useGameStore();
  const { isOverlayOpen } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const metricsRef = useRef<{ tileSize: number; ox: number; oy: number }>({ tileSize: 44, ox: 0, oy: 0 });
  const walkTimerRef = useRef<number | null>(null);
  const tapTargetRef = useRef<{ x: number; y: number } | null>(null);
  const tapTimerRef = useRef<number | null>(null);
  const anyModalOpenRef = useRef<boolean>(anyModalOpen);
  anyModalOpenRef.current = anyModalOpen;
  const prevDialogueRef = useRef<boolean>(Boolean(snap.activeDialogue));
  const lastDialogueCloseAtRef = useRef<number>(-Infinity);
  const map = MAPS[snap.mapId] ?? MAPS.pilvax;
  const objective = getCurrentObjective(snap.flags, snap.mapId);
  const recruitedIds = getRecruitedPartyIds(snap.flags);
  const isFineDesktop = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 900px)').matches;
  const [showTouchPad, setShowTouchPad] = useState<boolean>(() => !isFineDesktop());
  const PARTY_DOT_META: Record<string, [string, string]> = {
    petofi: ['P', '#CD2A3E'],
    julia: ['J', '#436F4D'],
    jokai: ['M', '#2F7282'],
    vasvari: ['V', '#C89A42'],
    roza: ['R', '#7A2034'],
  };

  useEffect(() => {
    const isOpen = Boolean(snap.activeDialogue);
    if (prevDialogueRef.current && !isOpen) {
      lastDialogueCloseAtRef.current = performance.now();
    }
    prevDialogueRef.current = isOpen;
  }, [snap.activeDialogue]);

  const clearWalk = () => {
    if (walkTimerRef.current !== null) {
      window.clearInterval(walkTimerRef.current);
      walkTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearWalk();
      if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    };
  }, []);

  // Keyboard controls (Mac)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isOverlayOpen || anyModalOpen) return;
      if (snap.activeDialogue) {
        if (e.key === 'Enter' || e.key === ' ' || e.key.toLowerCase() === 'z') {
          e.preventDefault();
          gameStore.advanceDialogue();
        } else if (e.key === 'Backspace' || e.key === 'ArrowLeft') {
          e.preventDefault();
          gameStore.prevDialogue();
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') { clearWalk(); gameStore.movePlayer(0, -1); }
      else if (k === 'arrowdown' || k === 's') { clearWalk(); gameStore.movePlayer(0, 1); }
      else if (k === 'arrowleft' || k === 'a') { clearWalk(); gameStore.movePlayer(-1, 0); }
      else if (k === 'arrowright' || k === 'd') { clearWalk(); gameStore.movePlayer(1, 0); }
      else if (k === 'j') { onOpenNaplo(); }
      else if (k === 'i') { onOpenTaska(); }
      else if (k === 'm') { onOpenTerkep(); }
      else if (k === 'enter' || k === ' ' || k === 'z') {
        e.preventDefault();
        if (performance.now() - lastDialogueCloseAtRef.current < 250) return;
        clearWalk();
        gameStore.interactNearest();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap.activeDialogue, isOverlayOpen, anyModalOpen, onOpenNaplo, onOpenTaska, onOpenTerkep]);

  // Canvas animation loop (mounts once; pauses while tab hidden or modal open)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const weather = new WeatherSystem(60);
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!document.hidden && !anyModalOpenRef.current) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const cur = gameStore.getSnapshot();
        const curMap = MAPS[cur.mapId] ?? MAPS.pilvax;
        weather.update(dt, w, h, curMap.isRainy);
        metricsRef.current = renderOverworld(
          ctx,
          w,
          h,
          curMap,
          {
            x: cur.playerX,
            y: cur.playerY,
            prevX: cur.prevPlayerX,
            prevY: cur.prevPlayerY,
            facing: cur.playerFacing,
            lastMoveAt: cur.lastMoveAt,
          },
          cur.flags,
          now / 1000,
          weather,
          tapTargetRef.current
        );
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // BFS smooth tap-to-walk / tap-NPC / tap-secret on Pixel 6 & Mac mouse
  const handleCanvasClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (snap.activeDialogue || isOverlayOpen || anyModalOpen) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    const m = metricsRef.current;
    const tx = Math.floor((lx - m.ox) / m.tileSize);
    const ty = Math.floor((ly - m.oy) / m.tileSize);
    if (tx < 0 || tx >= map.width || ty < 0 || ty >= map.height) return;

    clearWalk();
    let targetX = tx;
    let targetY = ty;
    let npc = map.npcs.find(
      (n) => (!n.visible || n.visible(snap.flags)) && n.x === tx && n.y === ty
    );
    let inter = map.interactables.find(
      (i) => i.x === tx && i.y === ty && (!i.visible || i.visible(snap.flags))
    );

    // Forgiving visual hitbox for slightly off-center taps on an NPC sprite (head extends above tile)
    if (!npc && !inter) {
      let bestNpcDist = Infinity;
      for (const n of map.npcs) {
        if (n.visible && !n.visible(snap.flags)) continue;
        const left = m.ox + (n.x - 0.15) * m.tileSize;
        const right = m.ox + (n.x + 1.15) * m.tileSize;
        const top = m.oy + (n.y - 0.35) * m.tileSize;
        const bottom = m.oy + (n.y + 0.95) * m.tileSize;
        if (lx >= left && lx <= right && ly >= top && ly <= bottom) {
          const cx = m.ox + (n.x + 0.5) * m.tileSize;
          const cy = m.oy + (n.y + 0.35) * m.tileSize;
          const dist = Math.hypot(lx - cx, ly - cy);
          if (dist < bestNpcDist) {
            bestNpcDist = dist;
            npc = n;
          }
        }
      }
      if (npc) {
        targetX = npc.x;
        targetY = npc.y;
      }
    }

    let path =
      Math.abs(targetX - snap.playerX) + Math.abs(targetY - snap.playerY) === 1 && (npc || inter)
        ? [{ x: targetX, y: targetY }]
        : findWalkPath(map.id, snap.playerX, snap.playerY, targetX, targetY);

    // If user tapped an impassable tile (e.g. table/wall) beside an NPC, interactable, or walkable tile, snap to it
    if (path.length === 0 && !npc && !inter) {
      const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      for (const [dx, dy] of dirs) {
        const nx = tx + dx;
        const ny = ty + dy;
        const adjNpc = map.npcs.find(
          (n) => (!n.visible || n.visible(snap.flags)) && n.x === nx && n.y === ny
        );
        const adjInter = !adjNpc
          ? map.interactables.find(
              (i) => i.x === nx && i.y === ny && (!i.visible || i.visible(snap.flags))
            )
          : undefined;
        if (!adjNpc && !adjInter) continue;
        const adjPath =
          Math.abs(nx - snap.playerX) + Math.abs(ny - snap.playerY) === 1
            ? [{ x: nx, y: ny }]
            : findWalkPath(map.id, snap.playerX, snap.playerY, nx, ny);
        if (adjPath.length > 0 && (path.length === 0 || adjPath.length < path.length)) {
          npc = adjNpc;
          inter = adjInter;
          targetX = nx;
          targetY = ny;
          path = adjPath;
        }
      }
      if (path.length === 0) {
        for (const [dx, dy] of dirs) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (nx < 0 || nx >= map.width || ny < 0 || ny >= map.height) continue;
          const ch = map.layout[ny]?.[nx] ?? '#';
          if (ch === '#' || ch === 'w' || ch === 't' || ch === 'p') continue;
          const adjPath = findWalkPath(map.id, snap.playerX, snap.playerY, nx, ny);
          if (adjPath.length > 0 && (path.length === 0 || adjPath.length < path.length)) {
            targetX = nx;
            targetY = ny;
            path = adjPath;
          }
        }
      }
    }

    tapTargetRef.current = { x: targetX, y: targetY };
    if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    tapTimerRef.current = window.setTimeout(() => {
      tapTargetRef.current = null;
      tapTimerRef.current = null;
    }, 500);

    // Adjacent instant interaction (turn to face target first, then trigger)
    if (Math.abs(targetX - snap.playerX) + Math.abs(targetY - snap.playerY) === 1 && (npc || inter)) {
      gameStore.movePlayer(targetX - snap.playerX, targetY - snap.playerY);
      if (npc) { gameStore.interactNpc(npc.id); return; }
      if (inter) { gameStore.inspectInteractable(inter.id); return; }
    }

    if (path.length === 0) return;

    let stepIdx = 0;
    const startMap = map.id;
    walkTimerRef.current = window.setInterval(() => {
      const cur = gameStore.getSnapshot();
      if (cur.mode !== 'explore' || cur.activeDialogue || cur.mapId !== startMap || stepIdx >= path.length) {
        clearWalk();
        return;
      }
      const next = path[stepIdx++];
      const dx = next.x - cur.playerX;
      const dy = next.y - cur.playerY;
      const isTargetInteract = Boolean((npc || inter) && next.x === targetX && next.y === targetY);
      const moved = gameStore.movePlayer(dx, dy);
      if (isTargetInteract) {
        clearWalk();
        if (npc) gameStore.interactNpc(npc.id);
        else if (inter) gameStore.inspectInteractable(inter.id);
      } else if (!moved) {
        clearWalk();
      }
    }, 125);
  };

  return (
    <div className="explore-shell">
      <div className="explore-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="explore-canvas"
          onPointerDown={handleCanvasClick}
        />

        <div className="objective-banner">
          <div className="objective-pill">
            <span className="objective-label">Cél:</span>
            {objective}
          </div>
          <button type="button" className="quest-badge" onClick={onOpenNaplo}>
            ★ {snap.discoveredSecrets.length}/{TOTAL_SECRETS}
          </button>
        </div>
      </div>

      {snap.activeDialogue ? (
        <DialogueBox />
      ) : (
        <div className={`explore-deck ${showTouchPad ? '' : 'explore-deck--compact'}`}>
          {showTouchPad && (
            <div className="dpad" aria-label="Iránygombok">
              <button type="button" className="dpad-btn dpad-up" onClick={() => { clearWalk(); gameStore.movePlayer(0, -1); }}>▲</button>
              <button type="button" className="dpad-btn dpad-down" onClick={() => { clearWalk(); gameStore.movePlayer(0, 1); }}>▼</button>
              <button type="button" className="dpad-btn dpad-left" onClick={() => { clearWalk(); gameStore.movePlayer(-1, 0); }}>◀</button>
              <button type="button" className="dpad-btn dpad-right" onClick={() => { clearWalk(); gameStore.movePlayer(1, 0); }}>▶</button>
              <div className="dpad-center" />
            </div>
          )}

          <div className="explore-info-mid">
            <div className="party-mini-dots">
              {recruitedIds.map((pid) => {
                const [ch, bg] = PARTY_DOT_META[pid] ?? [pid[0].toUpperCase(), '#5C4838'];
                return (
                  <div key={pid} className="party-dot" style={{ background: bg }}>
                    {ch}
                  </div>
                );
              })}
            </div>
            <div className="explore-hint-text">
              Arany <strong>!</strong> történet · Kék <strong>?</strong> mellékküldetés
              <br />
              {showTouchPad
                ? 'Csillogás / láda = rejtett bónusz!'
                : 'WASD / kattintás = mozgás · Space = beszél · M térkép'}
            </div>
          </div>

          <div className="action-pad">
            {showTouchPad && (() => {
              const ft = getFacingTarget(map, snap.playerX, snap.playerY, snap.playerFacing, snap.flags);
              const sub =
                ft?.kind === 'interactable' ? 'Vizsgál' :
                ft?.kind === 'warp' ? 'Belép' :
                'Beszél';
              const ready = Boolean(ft);
              return (
                <button
                  type="button"
                  className="action-circle"
                  style={ready ? { boxShadow: '0 0 0 2.5px #F0CA72, 0 0 14px rgba(240, 202, 114, 0.5)' } : undefined}
                  onClick={() => { clearWalk(); gameStore.interactNearest(); }}
                >
                  <span className="action-circle-key">A</span>
                  <span className="action-circle-sub">{sub}</span>
                </button>
              );
            })()}
            <div className="action-row-small">
              <button type="button" className="action-small-btn" onClick={onOpenTaska}>
                🎒 Táska
              </button>
              <button type="button" className="action-small-btn" onClick={onOpenNaplo}>
                📜 Napló
              </button>
              <button
                type="button"
                className="action-small-btn"
                onClick={() => gameStore.startQuickBattle(
                  snap.mapId === 'nyomda' ? 'nyomda_krenn' :
                  snap.mapId === 'hajohid' ? 'hajohid_crossing' :
                  snap.mapId === 'buda_var' ? 'buda_krenn_rematch' : 'egyetem_tutorial',
                  { practice: true, returnTo: 'explore' }
                )}
              >
                ⚔ Próba
              </button>
              <button
                type="button"
                className="action-small-btn"
                title={showTouchPad ? 'Iránygombok elrejtése' : 'Iránygombok megjelenítése'}
                aria-label="Iránygombok váltása"
                onClick={() => setShowTouchPad((v) => !v)}
              >
                {showTouchPad ? '⌨' : '🎮'}
              </button>
            </div>
          </div>
        </div>
      )}

      {snap.epilogueModalOpen && <EpilogueModal />}
    </div>
  );
};
