import { assetManager, drawSprite, type SpriteDir } from '@/art/assetManager';
import { PALETTE } from '@/art/palette';
import type { WeatherSystem } from '@/art/particles';
import { SKILLS } from '@/combat/data/skills';
import { sameCoord } from '@/combat/grid';
import type { BattleState, TileCoord } from '@/combat/types';

export interface CombatGridMetrics {
  width: number;
  height: number;
  cx: number;
  gridTop: number;
  gridBottom: number;
  wTop: number;
  wBot: number;
  /** Keep legacy approx fields for callers */
  tileW: number;
  tileH: number;
  ox: number;
  oy: number;
}

interface BackdropPreset {
  bgId: string;
  terrainId: string;
  tint: string;
  fog: string;
  cropX: number; // 0..1 focal point
  isRainy: boolean;
  hasLeaflets?: boolean;
  hasMist?: boolean;
  hasTorches?: boolean;
}

const ENCOUNTER_PRESETS: Record<string, BackdropPreset> = {
  egyetem_tutorial: {
    bgId: 'egyetem_ter',
    terrainId: 'cobble',
    tint: 'rgba(28, 44, 62, 0.24)',
    fog: 'rgba(34, 48, 64, 0.62)',
    cropX: 0.5,
    isRainy: true,
  },
  nyomda_krenn: {
    bgId: 'landerer_press',
    terrainId: 'flagstone',
    tint: 'rgba(44, 28, 16, 0.16)',
    fog: 'rgba(38, 24, 16, 0.56)',
    cropX: 0.52,
    isRainy: false,
    hasLeaflets: true,
  },
  belvaros_spicli_csapda: {
    bgId: 'pest_plaza',
    terrainId: 'cobble',
    tint: 'rgba(14, 22, 36, 0.48)',
    fog: 'rgba(18, 26, 38, 0.72)',
    cropX: 0.22,
    isRainy: true,
  },
  hajohid_crossing: {
    bgId: 'danube_hajohid',
    terrainId: 'planks',
    tint: 'rgba(20, 56, 70, 0.16)',
    fog: 'rgba(40, 74, 86, 0.62)',
    cropX: 0.5,
    isRainy: true,
    hasMist: true,
  },
  buda_krenn_rematch: {
    bgId: 'buda_castle',
    terrainId: 'flagstone',
    tint: 'rgba(72, 30, 28, 0.16)',
    fog: 'rgba(46, 30, 30, 0.58)',
    cropX: 0.5,
    isRainy: false,
  },
  lederer_final: {
    bgId: 'buda_castle',
    terrainId: 'flagstone',
    tint: 'rgba(14, 12, 26, 0.46)',
    fog: 'rgba(18, 14, 24, 0.74)',
    cropX: 0.65,
    isRainy: false,
    hasTorches: true,
  },
};

function getPreset(state: BattleState): BackdropPreset {
  if (ENCOUNTER_PRESETS[state.battleId]) return ENCOUNTER_PRESETS[state.battleId];
  if (state.tileset === 'hajohid') return ENCOUNTER_PRESETS.hajohid_crossing;
  if (state.tileset === 'buda_var') return ENCOUNTER_PRESETS.buda_krenn_rematch;
  if (state.tileset === 'nyomda') return ENCOUNTER_PRESETS.nyomda_krenn;
  return ENCOUNTER_PRESETS.egyetem_tutorial;
}

// Gentle nonlinear row curve: back row ~0.88x height, front row ~1.12x height
const ROW_WEIGHTS = [0.87, 0.92, 0.97, 1.03, 1.08, 1.13];
const ROW_SUM = ROW_WEIGHTS.reduce((a, b) => a + b, 0);
const ROW_T: number[] = [0];
for (let i = 0; i < 6; i++) ROW_T.push(ROW_T[i] + ROW_WEIGHTS[i] / ROW_SUM);

export function computeGridMetrics(width: number, height: number): CombatGridMetrics {
  const isPortraitNarrow = width < 560;
  const topFrac = isPortraitNarrow ? 0.35 : 0.41;

  const gridTop = Math.round(height * topFrac);
  const gridBottom = Math.max(gridTop + 120, Math.round(height - (isPortraitNarrow ? 8 : 10)));
  const wBot = Math.min(
    isPortraitNarrow ? width - 12 : width * 0.88,
    isPortraitNarrow ? 430 : 1060
  );
  const taper = isPortraitNarrow ? 0.86 : 0.80; // keeps back-row mobile tiles >=42px!
  const wTop = Math.round(wBot * taper);
  const cx = Math.floor(width / 2);

  const approxTileW = Math.round(wBot / 8);
  const approxTileH = Math.round((gridBottom - gridTop) / 6);
  return {
    width,
    height,
    cx,
    gridTop,
    gridBottom,
    wTop,
    wBot,
    tileW: approxTileW,
    tileH: approxTileH,
    ox: Math.floor(cx - wBot / 2),
    oy: gridTop,
  };
}

const posMod = (n: number, mod: number) => ((n % mod) + mod) % mod;

function rowYExt(m: CombatGridMetrics, row: number): number {
  const gridH = m.gridBottom - m.gridTop;
  if (row < 0) {
    const stepTop = gridH * ROW_T[1] * 0.85;
    return Math.max(0, m.gridTop + row * stepTop);
  }
  if (row > 6) {
    return m.height + 4;
  }
  return m.gridTop + gridH * ROW_T[row];
}

function rowWidthExt(m: CombatGridMetrics, row: number): number {
  const dw = m.wBot - m.wTop;
  const gridH = Math.max(1, m.gridBottom - m.gridTop);
  if (row < 0) {
    const t = row * ROW_T[1] * 0.85;
    return Math.max(m.wTop * 0.5, m.wTop + dw * t);
  }
  if (row > 6) {
    const extraT = (m.height + 4 - m.gridBottom) / gridH;
    return m.wBot + dw * extraT;
  }
  return m.wTop + dw * ROW_T[row];
}

function tileQuadExt(m: CombatGridMetrics, col: number, row: number) {
  const y0 = rowYExt(m, row);
  const y1 = rowYExt(m, row + 1);
  const wt = rowWidthExt(m, row);
  const wb = rowWidthExt(m, row + 1);
  const x00 = m.cx - wt / 2 + (wt / 8) * col;
  const x10 = m.cx - wt / 2 + (wt / 8) * (col + 1);
  const x01 = m.cx - wb / 2 + (wb / 8) * col;
  const x11 = m.cx - wb / 2 + (wb / 8) * (col + 1);
  return { x00, x10, x01, x11, y0, y1 };
}

function rowY(m: CombatGridMetrics, rowFrac: number): number {
  const ri = Math.max(0, Math.min(5, Math.floor(rowFrac)));
  const frac = rowFrac - ri;
  const t = ROW_T[ri] + (ROW_T[ri + 1] - ROW_T[ri]) * frac;
  return m.gridTop + (m.gridBottom - m.gridTop) * t;
}

function rowWidth(m: CombatGridMetrics, rowFrac: number): number {
  const ri = Math.max(0, Math.min(5, Math.floor(rowFrac)));
  const frac = rowFrac - ri;
  const t = ROW_T[ri] + (ROW_T[ri + 1] - ROW_T[ri]) * frac;
  return m.wTop + (m.wBot - m.wTop) * t;
}

function tileQuad(m: CombatGridMetrics, col: number, row: number) {
  const y0 = rowY(m, row);
  const y1 = rowY(m, row + 1);
  const wt = rowWidth(m, row);
  const wb = rowWidth(m, row + 1);
  const x00 = m.cx - wt / 2 + (wt / 8) * col;
  const x10 = m.cx - wt / 2 + (wt / 8) * (col + 1);
  const x01 = m.cx - wb / 2 + (wb / 8) * col;
  const x11 = m.cx - wb / 2 + (wb / 8) * (col + 1);
  return { x00, x10, x01, x11, y0, y1 };
}

function tileCenter(m: CombatGridMetrics, col: number, row: number) {
  const q = tileQuad(m, col, row);
  return {
    x: (q.x00 + q.x10 + q.x01 + q.x11) / 4,
    y: (q.y0 + q.y1) / 2,
    w: (q.x11 - q.x01 + q.x10 - q.x00) / 2,
    h: q.y1 - q.y0,
  };
}

function traceQuad(ctx: CanvasRenderingContext2D, q: ReturnType<typeof tileQuad>, inset = 0) {
  ctx.beginPath();
  ctx.moveTo(q.x00 + inset, q.y0 + inset);
  ctx.lineTo(q.x10 - inset, q.y0 + inset);
  ctx.lineTo(q.x11 - inset, q.y1 - inset);
  ctx.lineTo(q.x01 + inset, q.y1 - inset);
  ctx.closePath();
}

export function pixelToTile(x: number, y: number, m: CombatGridMetrics): TileCoord | null {
  if (y < m.gridTop || y > m.gridBottom) return null;
  const t = (y - m.gridTop) / (m.gridBottom - m.gridTop);
  let row = 0;
  for (let r = 0; r < 6; r++) {
    if (t >= ROW_T[r] && t <= ROW_T[r + 1]) {
      row = r;
      break;
    }
  }
  const w = m.wTop + (m.wBot - m.wTop) * t;
  const left = m.cx - w / 2;
  if (x < left || x > left + w) return null;
  const col = Math.floor(((x - left) / w) * 8);
  if (col < 0 || col >= 8) return null;
  return { col, row };
}

// Offscreen stage floor cache (rebuilt ONLY on resize, DPR change, battle switch, or texture load)
let cacheKey = '';
let stageFloorCache: HTMLCanvasElement | null = null;

export function clearCombatStageCache(): void {
  stageFloorCache = null;
  cacheKey = '';
}

function buildStageFloorCache(
  m: CombatGridMetrics,
  state: BattleState,
  preset: BackdropPreset
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const floorImg = assetManager.getBattleTerrain(preset.terrainId);
  const mudImg = assetManager.getBattleTerrain('mud');
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const key = `${m.width}x${m.height}@${dpr}|${state.battleId}|${floorImg ? 1 : 0}|${mudImg ? 1 : 0}`;
  if (stageFloorCache && cacheKey === key) return stageFloorCache;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(m.width * dpr));
  canvas.height = Math.max(1, Math.round(m.height * dpr));
  const c = canvas.getContext('2d');
  if (!c) return null;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  const gridH = m.gridBottom - m.gridTop;
  const colWTop = Math.max(24, m.wTop / 8);
  const extraCols = Math.ceil((m.width - m.wTop) / (2 * colWTop)) + 2;

  // Pass A: Full-width perspective ground plane extending past both edges & to canvas bottom
  for (let r = -1; r <= 6; r++) {
    for (let col = -extraCols; col <= 7 + extraCols; col++) {
      const inArena = r >= 0 && r < 6 && col >= 0 && col < 8;
      const q = tileQuadExt(m, col, r);
      const minX = Math.min(q.x00, q.x01);
      const maxX = Math.max(q.x10, q.x11);
      const qW = maxX - minX;
      const qH = q.y1 - q.y0;
      if (qW <= 0 || qH <= 0 || maxX < -2 || minX > m.width + 2) continue;
      const checker = posMod(r + col, 2) === 0;

      c.save();
      traceQuad(c, q);
      c.clip();

      if (floorImg) {
        const iw = (floorImg as HTMLImageElement).width || 256;
        const ih = (floorImg as HTMLImageElement).height || 256;
        const sx = posMod(col * 47 + r * 31, Math.max(1, iw - 128));
        const sy = posMod(col * 29 + r * 53, Math.max(1, ih - 128));
        c.drawImage(floorImg, sx, sy, 128, 128, minX, q.y0, qW, qH);
      } else {
        c.fillStyle = state.tileset === 'hajohid'
          ? checker ? '#876342' : '#7A5739'
          : checker ? '#67707C' : '#5A636F';
        c.fill();
      }

      if (inArena) {
        const tile = state.grid.tiles[r][col];
        // Subtle checkerboard shade for instant tactical coordinate counting
        c.fillStyle = checker ? 'rgba(255, 248, 232, 0.04)' : 'rgba(12, 10, 10, 0.08)';
        c.fillRect(minX, q.y0, qW, qH);

        // Mud feathered blend
        if (tile.type === 'mud') {
          if (mudImg) {
            c.globalAlpha = 0.78;
            c.drawImage(mudImg, 0, 0, 256, 256, minX, q.y0, qW, qH);
            c.globalAlpha = 1;
          } else {
            c.fillStyle = 'rgba(72, 54, 38, 0.72)';
            c.fill();
          }
        } else if (tile.type === 'cover') {
          c.fillStyle = 'rgba(184, 159, 114, 0.34)';
          c.fill();
        } else if (tile.type === 'barricade') {
          c.fillStyle = 'rgba(24, 16, 12, 0.56)';
          c.fill();
        }

        // Gentle depth tint toward back horizon
        const depthAlpha = (1 - r / 5) * 0.16;
        if (depthAlpha > 0) {
          c.fillStyle = `rgba(18, 22, 30, ${depthAlpha})`;
          c.fillRect(minX, q.y0, qW, qH);
        }
      } else {
        // Off-grid apron: ambient darkening that deepens gently further from playable arena
        const distCol = col < 0 ? -col : col >= 8 ? col - 7 : 0;
        const apronAlpha = Math.min(0.46, 0.24 + distCol * 0.05);
        c.fillStyle = `rgba(14, 10, 8, ${apronAlpha})`;
        c.fillRect(minX, q.y0, qW, qH);
        const depthAlpha = r < 0 ? 0.24 : Math.max(0, (1 - Math.min(5, r) / 5) * 0.16);
        if (depthAlpha > 0) {
          c.fillStyle = `rgba(18, 22, 30, ${depthAlpha})`;
          c.fillRect(minX, q.y0, qW, qH);
        }
      }
      c.restore();

      // Softer etched mortar/gridlines ONLY on playable 8x6 tiles
      if (inArena) {
        traceQuad(c, q);
        c.strokeStyle = 'rgba(16, 12, 8, 0.24)';
        c.lineWidth = 1;
        c.stroke();
      }
    }
  }

  // Pass B: Smooth horizon alpha feather dissolving the top edge into the painted backdrop
  const featherTop = rowYExt(m, -1);
  const featherMid = Math.max(featherTop + 1, m.gridTop - 2);
  const featherEnd = Math.min(m.height, m.gridTop + Math.round(gridH * 0.11));
  c.save();
  c.globalCompositeOperation = 'destination-in';
  const alphaMask = c.createLinearGradient(0, featherTop, 0, m.height);
  alphaMask.addColorStop(0, 'rgba(0, 0, 0, 0)');
  alphaMask.addColorStop(Math.min(1, (featherMid - featherTop) / Math.max(1, m.height - featherTop)), 'rgba(0, 0, 0, 0.72)');
  alphaMask.addColorStop(Math.min(1, (featherEnd - featherTop) / Math.max(1, m.height - featherTop)), 'rgba(0, 0, 0, 1)');
  alphaMask.addColorStop(1, 'rgba(0, 0, 0, 1)');
  c.fillStyle = alphaMask;
  c.fillRect(0, 0, m.width, m.height);
  c.restore();

  // Pass C: Contextual bridge rail posts, playable arena perimeter & soft edge vignette
  c.save();
  c.globalCompositeOperation = 'source-over';

  // Hajóhíd full-width weathered timber rail hint along the bridge horizon
  if (state.tileset === 'hajohid') {
    const railY = m.gridTop - 10;
    c.strokeStyle = 'rgba(215, 188, 140, 0.22)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, railY);
    c.lineTo(m.width, railY);
    c.stroke();

    c.strokeStyle = 'rgba(58, 40, 26, 0.45)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, railY + 2);
    c.lineTo(m.width, railY + 2);
    c.stroke();

    const postStep = Math.max(56, Math.round(m.wTop / 8));
    for (let px = (m.cx % postStep); px <= m.width; px += postStep) {
      c.fillStyle = '#3A281A';
      c.fillRect(px - 2.5, m.gridTop - 18, 5, 20);
      c.fillStyle = 'rgba(215, 188, 140, 0.22)';
      c.fillRect(px - 2, m.gridTop - 18, 1.5, 18);
    }
  }

  // Soft left/right edge vignette framing the ground plane cinematically
  const vigW = Math.max(40, Math.round(m.width * 0.12));
  const leftVig = c.createLinearGradient(0, 0, vigW, 0);
  leftVig.addColorStop(0, 'rgba(10, 7, 5, 0.56)');
  leftVig.addColorStop(1, 'rgba(10, 7, 5, 0)');
  c.fillStyle = leftVig;
  c.fillRect(0, m.gridTop - 24, vigW, m.height - (m.gridTop - 24));

  const rightVig = c.createLinearGradient(m.width - vigW, 0, m.width, 0);
  rightVig.addColorStop(0, 'rgba(10, 7, 5, 0)');
  rightVig.addColorStop(1, 'rgba(10, 7, 5, 0.56)');
  c.fillStyle = rightVig;
  c.fillRect(m.width - vigW, m.gridTop - 24, vigW, m.height - (m.gridTop - 24));

  // Subtle playable 8x6 trapezoid perimeter + crisp 10px corner L-ticks
  const tlX = m.cx - m.wTop / 2;
  const trX = m.cx + m.wTop / 2;
  const blX = m.cx - m.wBot / 2;
  const brX = m.cx + m.wBot / 2;
  c.beginPath();
  c.moveTo(tlX, m.gridTop);
  c.lineTo(trX, m.gridTop);
  c.lineTo(brX, m.gridBottom);
  c.lineTo(blX, m.gridBottom);
  c.closePath();
  c.strokeStyle = 'rgba(240, 202, 114, 0.26)';
  c.lineWidth = 1.25;
  c.stroke();

  const tick = 10;
  c.strokeStyle = 'rgba(240, 202, 114, 0.52)';
  c.lineWidth = 2;
  c.beginPath();
  // Top-left
  c.moveTo(tlX, m.gridTop + tick);
  c.lineTo(tlX, m.gridTop);
  c.lineTo(tlX + tick, m.gridTop);
  // Top-right
  c.moveTo(trX - tick, m.gridTop);
  c.lineTo(trX, m.gridTop);
  c.lineTo(trX, m.gridTop + tick);
  // Bottom-left
  c.moveTo(blX, m.gridBottom - tick);
  c.lineTo(blX, m.gridBottom);
  c.lineTo(blX + tick, m.gridBottom);
  // Bottom-right
  c.moveTo(brX - tick, m.gridBottom);
  c.lineTo(brX, m.gridBottom);
  c.lineTo(brX, m.gridBottom - tick);
  c.stroke();
  c.restore();

  cacheKey = key;
  stageFloorCache = canvas;
  return canvas;
}

export function renderCombatGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: BattleState,
  moveTiles: TileCoord[],
  validTargets: TileCoord[],
  timeSec: number,
  weather: WeatherSystem
): CombatGridMetrics {
  const m = computeGridMetrics(width, height);
  const preset = getPreset(state);
  const nowWallMs = Date.now();
  const actionAnim = state.lastActionAnim;
  const actionAge = actionAnim?.timestamp !== undefined ? nowWallMs - actionAnim.timestamp : Infinity;
  const isActionAnimActive = Boolean(actionAnim && actionAge >= 0 && actionAge < 480);

  ctx.clearRect(0, 0, width, height);
  ctx.save();

  // Brief damped screen-shake on crit or S-Craft (~260ms, decaying 5px -> 0)
  if (actionAnim && (actionAnim.isCrit || actionAnim.kind === 'scraft') && actionAge >= 0 && actionAge < 260) {
    const decay = 1 - actionAge / 260;
    const mag = 5 * decay;
    const shakeX = Math.sin(actionAge * 0.21) * mag;
    const shakeY = Math.cos(actionAge * 0.29) * mag * 0.7;
    ctx.translate(shakeX, shakeY);
  }

  // 1. Panoramic Backdrop (single seamless full-canvas cover + smooth vertical atmospheric fade)
  const bgImg = assetManager.getBattleBackdrop(preset.bgId);
  if (bgImg) {
    const iw = (bgImg as HTMLImageElement).width || 1024;
    const ih = (bgImg as HTMLImageElement).height || 576;
    const scaleFull = Math.max(width / iw, height / ih);
    const dwFull = iw * scaleFull;
    const dhFull = ih * scaleFull;
    const dxFull = (width - dwFull) * preset.cropX;
    const dyFull = Math.min(0, height - dhFull) * 0.25;
    ctx.drawImage(bgImg, dxFull, dyFull, dwFull, dhFull);

    // Smooth vertical vignette/darkening behind the tactical floor (keeps upper painting vibrant)
    const fadeStart = Math.max(0, m.gridTop - 48);
    const floorFade = ctx.createLinearGradient(0, fadeStart, 0, height);
    floorFade.addColorStop(0.0, 'rgba(14, 10, 8, 0)');
    floorFade.addColorStop(0.35, 'rgba(14, 10, 8, 0.26)');
    floorFade.addColorStop(1.0, 'rgba(10, 7, 5, 0.55)');
    ctx.fillStyle = floorFade;
    ctx.fillRect(0, fadeStart, width, height - fadeStart);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, state.tileset === 'hajohid' ? '#163845' : '#211A16');
    bg.addColorStop(1, '#120D0A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }

  // Encounter mood color grade
  ctx.fillStyle = preset.tint;
  ctx.fillRect(0, 0, width, height);

  // Soft horizon atmosphere mist band knitting painting and perspective ground together
  const seam = ctx.createLinearGradient(0, m.gridTop - 32, 0, m.gridTop + 28);
  seam.addColorStop(0, 'rgba(18, 18, 24, 0)');
  seam.addColorStop(0.5, preset.fog);
  seam.addColorStop(1, 'rgba(18, 18, 24, 0)');
  ctx.save();
  ctx.globalAlpha = 0.50;
  ctx.fillStyle = seam;
  ctx.fillRect(0, m.gridTop - 32, width, 60);
  ctx.restore();

  // Danube animated river-mist streaks drifting just above the Hajóhíd bridge horizon
  if (preset.hasMist) {
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const rx = ((i * 113 + timeSec * 18) % (width + 120)) - 60;
      const ry = m.gridTop - 24 + (i % 4) * 10;
      const rw = 52 + (i % 3) * 24;
      const mg = ctx.createLinearGradient(rx, ry, rx + rw, ry);
      mg.addColorStop(0, 'rgba(186, 226, 234, 0)');
      mg.addColorStop(0.5, 'rgba(186, 226, 234, 0.16)');
      mg.addColorStop(1, 'rgba(186, 226, 234, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(rx, ry, rw, 5);
    }
    ctx.restore();
  }

  // 2. Pre-baked 2.5D Perspective Floor (DPR-scaled)
  const floorCache = buildStageFloorCache(m, state, preset);
  if (floorCache) {
    ctx.drawImage(floorCache, 0, 0, m.width, m.height);
  }

  // 3. Floor surface effects (puddles, hazards, tactical overlays)
  const pulse = Math.sin(timeSec * 5) * 0.14 + 0.34;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 8; c++) {
      const tile = state.grid.tiles[r][c];
      const q = tileQuad(m, c, r);
      const tc = tileCenter(m, c, r);

      if (tile.type === 'mud') {
        const rip = (timeSec * 1.4 + c * 0.7 + r * 0.5) % 1;
        ctx.fillStyle = 'rgba(130, 178, 206, 0.28)';
        ctx.beginPath();
        ctx.ellipse(tc.x - tc.w * 0.1, tc.y, tc.w * 0.22, tc.h * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(220, 240, 255, ${(1 - rip) * 0.45})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(tc.x - tc.w * 0.1, tc.y, tc.w * 0.06 + rip * 9, tc.h * 0.05 + rip * 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (tile.type === 'hazard') {
        if (tile.tempDuration !== undefined) {
          // Temporary spawned smoke/sulfur cloud (e.g., Kénköd) — clearly translucent & dissipating
          const fadeScale = tile.tempDuration <= 1 ? 0.52 : 0.86;
          const driftX = Math.sin(timeSec * 2.1 + c * 1.3 + r) * 3.5;
          const driftY = Math.cos(timeSec * 1.6 + r * 1.1) * 2;
          ctx.save();
          ctx.globalAlpha = fadeScale;
          ctx.fillStyle = `rgba(218, 178, 72, ${0.26 + Math.sin(timeSec * 4 + c) * 0.06})`;
          ctx.beginPath();
          ctx.ellipse(tc.x + driftX, tc.y + driftY, tc.w * 0.34, tc.h * 0.26, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(245, 224, 138, ${0.22 + Math.cos(timeSec * 3.5 + r) * 0.06})`;
          ctx.beginPath();
          ctx.ellipse(tc.x - driftX * 0.8, tc.y - 4 + driftY * 0.5, tc.w * 0.22, tc.h * 0.16, 0, 0, Math.PI * 2);
          ctx.fill();
          // Soft dissipating wisps
          ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
          for (let i = 0; i < 2; i++) {
            const wy = tc.y - 4 - ((timeSec * 14 + r * 7 + i * 9) % 14);
            const wx = tc.x + Math.sin(timeSec * 3 + c + i * 2.5) * (tc.w * 0.14);
            ctx.beginPath();
            ctx.arc(wx, wy, 2.2 - i * 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
          // Subtle remaining-turn badge so players know it is temporary
          const badgeX = q.x11 - 9;
          const badgeY = q.y0 + 9;
          ctx.fillStyle = 'rgba(24, 16, 10, 0.72)';
          ctx.beginPath();
          ctx.arc(badgeX, badgeY, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '700 8px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#FDE68A';
          ctx.fillText(String(tile.tempDuration), badgeX, badgeY + 0.5);
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(245, 110, 20, ${pulse + 0.18})`;
          ctx.beginPath();
          ctx.ellipse(tc.x, tc.y, tc.w * 0.28, tc.h * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(tc.x + Math.sin(timeSec * 7 + c) * 4, tc.y - 4 - ((timeSec * 18 + r * 9) % 12), 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (tile.type === 'cover') {
        // 2-tier stacked burlap sandbag wall + crisp vector brass shield badge
        const wallW = tc.w * 0.72;
        const bagW = wallW / 2.65;
        const bagH = Math.max(5.5, tc.h * 0.145);
        const baseY = q.y1 - 5.5;

        // Ground contact shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(tc.x - tc.w * 0.04, q.y1 - 3.5, wallW * 0.56, Math.max(3.5, tc.h * 0.1), 0, 0, Math.PI * 2);
        ctx.fill();

        const drawBag = (cx: number, cy: number, fill: string) => {
          ctx.fillStyle = fill;
          ctx.strokeStyle = '#2B1D12';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.roundRect(cx - bagW / 2, cy - bagH / 2, bagW, bagH, bagH * 0.48);
          ctx.fill();
          ctx.stroke();
          // Top burlap highlight
          ctx.fillStyle = '#D7BC8C';
          ctx.beginPath();
          ctx.ellipse(cx, cy - bagH * 0.18, bagW * 0.33, Math.max(1.2, bagH * 0.16), 0, 0, Math.PI * 2);
          ctx.fill();
          // Stitched tie seam
          ctx.strokeStyle = 'rgba(43, 29, 18, 0.45)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(cx - bagW * 0.36, cy - bagH * 0.12);
          ctx.lineTo(cx - bagW * 0.36, cy + bagH * 0.14);
          ctx.moveTo(cx + bagW * 0.36, cy - bagH * 0.12);
          ctx.lineTo(cx + bagW * 0.36, cy + bagH * 0.14);
          ctx.stroke();
        };

        // Bottom row (3 bags) & top row (2 staggered bags)
        const offsetX = tc.x - tc.w * 0.05;
        drawBag(offsetX - bagW * 0.82, baseY - bagH * 0.35, '#9E7F50');
        drawBag(offsetX, baseY - bagH * 0.25, '#A98958');
        drawBag(offsetX + bagW * 0.82, baseY - bagH * 0.35, '#9E7F50');
        drawBag(offsetX - bagW * 0.42, baseY - bagH * 1.1, '#B89866');
        drawBag(offsetX + bagW * 0.42, baseY - bagH * 1.1, '#B89866');

        // Vector brass heater shield badge (bottom-right of tile)
        const sx = q.x11 - Math.max(8, tc.w * 0.16);
        const sy = q.y1 - Math.max(11, tc.h * 0.24);
        const sw = Math.max(8.5, Math.min(12, tc.w * 0.18));
        const sh = sw * 1.18;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sx, sy - sh * 0.48);
        ctx.lineTo(sx + sw * 0.5, sy - sh * 0.32);
        ctx.lineTo(sx + sw * 0.42, sy + sh * 0.12);
        ctx.quadraticCurveTo(sx + sw * 0.22, sy + sh * 0.42, sx, sy + sh * 0.54);
        ctx.quadraticCurveTo(sx - sw * 0.22, sy + sh * 0.42, sx - sw * 0.42, sy + sh * 0.12);
        ctx.lineTo(sx - sw * 0.5, sy - sh * 0.32);
        ctx.closePath();
        ctx.fillStyle = '#EAB308';
        ctx.fill();
        ctx.strokeStyle = '#231710';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        // Inner brass highlight bevel
        ctx.fillStyle = 'rgba(255, 248, 210, 0.55)';
        ctx.beginPath();
        ctx.moveTo(sx, sy - sh * 0.34);
        ctx.lineTo(sx + sw * 0.3, sy - sh * 0.22);
        ctx.lineTo(sx + sw * 0.25, sy + sh * 0.08);
        ctx.lineTo(sx, sy + sh * 0.32);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (moveTiles.some((t) => t.col === c && t.row === r)) {
        traceQuad(ctx, q, 1.5);
        ctx.fillStyle = 'rgba(67, 111, 77, 0.34)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(134, 239, 172, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      if (validTargets.some((t) => t.col === c && t.row === r)) {
        traceQuad(ctx, q, 2);
        ctx.strokeStyle = '#F0CA72';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  // Telegraphed enemy Art cast danger zones (colorblind-safe diagonal hatch!)
  for (const u of Object.values(state.units)) {
    if (!u.alive || !u.casting) continue;
    for (const tc of u.casting.affectedTiles) {
      const q = tileQuad(m, tc.col, tc.row);
      ctx.save();
      traceQuad(ctx, q, 2);
      ctx.fillStyle = u.faction === 'enemy' ? `rgba(205, 42, 62, ${pulse})` : `rgba(58, 124, 165, ${pulse})`;
      ctx.fill();
      ctx.clip();
      ctx.strokeStyle = u.faction === 'enemy' ? 'rgba(255, 195, 195, 0.55)' : 'rgba(180, 225, 255, 0.55)';
      ctx.lineWidth = 2;
      const minX = Math.min(q.x00, q.x01) - 20;
      const maxX = Math.max(q.x10, q.x11) + 20;
      for (let hx = minX; hx < maxX; hx += 10) {
        ctx.beginPath();
        ctx.moveTo(hx, q.y0);
        ctx.lineTo(hx + (q.y1 - q.y0), q.y1);
        ctx.stroke();
      }
      ctx.restore();
      traceQuad(ctx, q, 2.5);
      ctx.strokeStyle = u.faction === 'enemy' ? '#FCA5A5' : '#93C5FD';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Active Preview AoE Tiles & Move Path
  if (state.preview) {
    if (state.preview.movePath.length > 1) {
      ctx.strokeStyle = '#86EFAC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      state.preview.movePath.forEach((pt, idx) => {
        const c = tileCenter(m, pt.col, pt.row);
        if (idx === 0) ctx.moveTo(c.x, c.y);
        else ctx.lineTo(c.x, c.y);
      });
      ctx.stroke();
    }
    for (const tc of state.preview.affectedTiles) {
      const q = tileQuad(m, tc.col, tc.row);
      traceQuad(ctx, q, 1.5);
      ctx.fillStyle = `rgba(240, 202, 114, ${pulse + 0.12})`;
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // 4. Y-sorted Barricades & Combat Units (sprites first, then dedicated top overlay pass)
  const drawables: Array<{ sortY: number; draw: () => void }> = [];
  const unitOverlays: Array<() => void> = [];
  const previewSkill = state.preview?.skillId ? SKILLS[state.preview.skillId] : undefined;

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 8; c++) {
      if (state.grid.tiles[r][c].type !== 'barricade') continue;
      const q = tileQuad(m, c, r);
      const tc = tileCenter(m, c, r);
      drawables.push({
        sortY: q.y1 - 2,
        draw: () => {
          const crateW = tc.w * 0.62;
          const frontH = tc.h * 0.48;
          const topD = tc.h * 0.24;
          const cx = tc.x - tc.w * 0.1;
          const by = q.y1 - 5;
          const fx = cx - crateW / 2;
          const fy = by - frontH;
          const frame = Math.max(3, crateW * 0.12);

          // Soft elliptical contact shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
          ctx.beginPath();
          ctx.ellipse(tc.x + tc.w * 0.02, by + 1, tc.w * 0.45, Math.max(5, tc.h * 0.16), 0, 0, Math.PI * 2);
          ctx.fill();

          // 3D wooden cargo crate: angled top lid
          ctx.fillStyle = '#8E623C';
          ctx.strokeStyle = '#231710';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + crateW * 0.12, fy - topD);
          ctx.lineTo(fx + crateW * 1.08, fy - topD);
          ctx.lineTo(fx + crateW, fy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Top plank seams
          ctx.strokeStyle = 'rgba(35, 23, 16, 0.42)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(fx + crateW * 0.06, fy - topD * 0.5);
          ctx.lineTo(fx + crateW * 1.04, fy - topD * 0.5);
          ctx.stroke();

          // Crate right side bevel for depth
          ctx.fillStyle = '#4B2E1B';
          ctx.strokeStyle = '#231710';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(fx + crateW, fy);
          ctx.lineTo(fx + crateW * 1.08, fy - topD);
          ctx.lineTo(fx + crateW * 1.08, by - topD);
          ctx.lineTo(fx + crateW, by);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Crate front face + horizontal plank lines
          ctx.fillStyle = '#694328';
          ctx.strokeStyle = '#231710';
          ctx.lineWidth = 1.3;
          ctx.fillRect(fx, fy, crateW, frontH);
          ctx.strokeRect(fx, fy, crateW, frontH);
          ctx.strokeStyle = 'rgba(35, 23, 16, 0.45)';
          ctx.lineWidth = 0.9;
          for (let i = 1; i <= 2; i++) {
            const py = fy + (frontH * i) / 3;
            ctx.beginPath();
            ctx.moveTo(fx + 2, py);
            ctx.lineTo(fx + crateW - 2, py);
            ctx.stroke();
          }

          // Diagonal wooden reinforcement brace
          ctx.strokeStyle = '#7D5331';
          ctx.lineWidth = Math.max(3, frame * 0.85);
          ctx.beginPath();
          ctx.moveTo(fx + frame * 0.7, fy + frontH - frame * 0.7);
          ctx.lineTo(fx + crateW - frame * 0.7, fy + frame * 0.7);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(35, 23, 16, 0.55)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(fx + frame * 0.7, fy + frontH - frame * 0.7);
          ctx.lineTo(fx + crateW - frame * 0.7, fy + frame * 0.7);
          ctx.stroke();

          // Raised outer timber frame
          ctx.strokeStyle = '#7D5331';
          ctx.lineWidth = frame;
          ctx.strokeRect(fx + frame / 2, fy + frame / 2, crateW - frame, frontH - frame);
          ctx.strokeStyle = '#231710';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(fx, fy, crateW, frontH);
          ctx.strokeRect(fx + frame, fy + frame, crateW - frame * 2, frontH - frame * 2);

          // Dark iron corner brackets & rivets
          const bk = Math.max(3.5, frame * 1.15);
          ctx.fillStyle = '#272B33';
          const corners: Array<[number, number]> = [
            [fx, fy],
            [fx + crateW - bk, fy],
            [fx, fy + frontH - bk],
            [fx + crateW - bk, fy + frontH - bk],
          ];
          for (const [bx0, by0] of corners) {
            ctx.fillRect(bx0, by0, bk, bk);
            ctx.fillStyle = '#C8B08A';
            ctx.fillRect(bx0 + bk * 0.35, by0 + bk * 0.35, 1.4, 1.4);
            ctx.fillStyle = '#272B33';
          }

          // Companion oak barrel tucked at front-right corner
          const brW = tc.w * 0.32;
          const brH = tc.h * 0.44;
          const brCx = tc.x + tc.w * 0.25;
          const brTop = by - brH + 1;
          ctx.fillStyle = '#5B3A22';
          ctx.strokeStyle = '#231710';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(brCx - brW * 0.42, brTop + 2);
          ctx.quadraticCurveTo(brCx - brW * 0.56, brTop + brH * 0.5, brCx - brW * 0.4, by);
          ctx.lineTo(brCx + brW * 0.4, by);
          ctx.quadraticCurveTo(brCx + brW * 0.56, brTop + brH * 0.5, brCx + brW * 0.42, brTop + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Vertical stave shading
          ctx.strokeStyle = 'rgba(35, 23, 16, 0.45)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(brCx - brW * 0.14, brTop + 3);
          ctx.lineTo(brCx - brW * 0.14, by);
          ctx.moveTo(brCx + brW * 0.14, brTop + 3);
          ctx.lineTo(brCx + brW * 0.14, by);
          ctx.stroke();
          // Two dark iron hoops
          ctx.fillStyle = '#252A32';
          ctx.fillRect(brCx - brW * 0.47, brTop + brH * 0.28, brW * 0.94, 2.4);
          ctx.fillRect(brCx - brW * 0.46, brTop + brH * 0.68, brW * 0.92, 2.4);
          // Barrel top lid
          ctx.fillStyle = '#7A5132';
          ctx.strokeStyle = '#231710';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(brCx, brTop + 2, brW * 0.42, Math.max(2.6, brH * 0.14), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        },
      });
    }
  }

  const KO_ANIM_MS = 1100;
  const KO_FALL_MS = 340;
  for (const u of Object.values(state.units)) {
    const koAge = !u.alive && u.koAt !== undefined ? nowWallMs - u.koAt : null;
    if (!u.alive && (koAge === null || koAge < 0 || koAge >= KO_ANIM_MS)) continue;
    const isDying = !u.alive && koAge !== null;

    const isStaged = !isDying && state.preview?.actorId === u.id && state.preview.stagedMoveCoord;
    const drawCoord = isStaged ? state.preview!.stagedMoveCoord! : u.coord;
    const q = tileQuad(m, drawCoord.col, drawCoord.row);
    const tc = tileCenter(m, drawCoord.col, drawCoord.row);
    const isActive = !isDying && state.activeUnitId === u.id;
    const bob = Math.sin(timeSec * 3.8 + u.turnOrderSeed) * 1.4;
    const scale = 0.90 + (drawCoord.row / 5) * 0.16;
    const r = Math.max(9, tc.w * 0.22);
    const feetY = q.y1 - Math.max(5, tc.h * 0.14);

    drawables.push({
      sortY: isDying ? q.y1 - 1 : q.y1,
      draw: () => {
        if (isDying && koAge !== null) {
          const fallT = Math.min(1, koAge / KO_FALL_MS);
          const eased = 1 - (1 - fallT) * (1 - fallT);
          const blinkPhase = koAge >= KO_FALL_MS;
          const fade = blinkPhase ? Math.max(0, 1 - (koAge - KO_FALL_MS) / (KO_ANIM_MS - KO_FALL_MS)) : 1;
          const blinkVisible = !blinkPhase || Math.floor((koAge - KO_FALL_MS) / 85) % 2 === 0;
          const alpha = blinkVisible ? (blinkPhase ? 0.95 * fade : 1) : 0.12 * fade;
          const dirSign = u.faction === 'ally' ? -1 : 1;
          const angle = dirSign * (Math.PI / 2) * 0.96 * eased;
          const flash = koAge < 140;

          // Fading ground contact shadow
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.beginPath();
          ctx.ellipse(tc.x + dirSign * eased * 8, feetY, r * (1.0 + eased * 0.45), r * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Horizontal topple + blink/fade sprite
          ctx.save();
          ctx.translate(tc.x, feetY + 4 * eased);
          ctx.rotate(angle);
          const sprite = assetManager.getBattleSprite(u.spriteKey);
          const dir: SpriteDir = u.faction === 'ally' ? 'E' : 'W';
          if (sprite) {
            const frame = Math.min(2, Math.floor(fallT * 3));
            const spriteSize = Math.max(46, Math.min(92, tc.w * 0.98)) * scale;
            drawSprite(
              ctx,
              sprite,
              'hurt',
              dir,
              frame,
              0,
              2,
              spriteSize,
              flash ? { tint: '#FFFFFF', alpha } : { alpha }
            );
          } else {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = flash ? '#FFFFFF' : u.color;
            ctx.strokeStyle = u.faction === 'ally' ? '#F8F5EE' : '#111827';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect(-r * 0.72, -r * 1.45, r * 1.44, r * 1.15, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = flash ? '#FFFFFF' : '#F3D2B6';
            ctx.beginPath();
            ctx.arc(0, -r * 1.85, r * 0.52, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
          return;
        }

        // Active brass spotlight ring
        if (isActive) {
          ctx.strokeStyle = PALETTE.brassBright;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(tc.x, feetY, tc.w * 0.34, tc.h * 0.22, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Ground contact shadow
        ctx.fillStyle = 'rgba(0,0,0,0.44)';
        ctx.beginPath();
        ctx.ellipse(tc.x, feetY, r * 1.0, r * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();

        // Universal LPC combat sprite (fallback to crisp procedural token)
        const isActorAnim = isActionAnimActive && actionAnim!.actorId === u.id;
        const isHitTarget =
          isActionAnimActive &&
          actionAnim!.kind !== 'heal' &&
          (actionAnim!.targetIds?.includes(u.id) ?? false);
        const isFlashWindow = isHitTarget && actionAge < 180;
        const jitterX = isFlashWindow ? Math.sin(actionAge * 0.35) * 3 : 0;

        const sprite = assetManager.getBattleSprite(u.spriteKey);
        const dir: SpriteDir = u.faction === 'ally' ? 'E' : 'W';
        if (sprite) {
          let anim: 'idle' | 'cast' | 'attack' | 'hurt' = u.casting ? 'cast' : 'idle';
          let frame = u.casting ? Math.floor(timeSec * 7) % 7 : 0;
          if (isActorAnim) {
            anim = actionAnim!.kind === 'heal' || actionAnim!.kind === 'cast' ? 'cast' : 'attack';
            frame = Math.min(5, Math.floor((actionAge / 480) * 6));
          } else if (isHitTarget) {
            anim = 'hurt';
            frame = Math.min(5, Math.floor((actionAge / 480) * 6));
          }
          const spriteSize = Math.max(46, Math.min(92, tc.w * 0.98)) * scale;
          drawSprite(
            ctx,
            sprite,
            anim,
            dir,
            frame,
            tc.x + jitterX,
            feetY + 2,
            spriteSize,
            isFlashWindow ? { tint: '#FFFFFF' } : undefined
          );
        } else {
          ctx.fillStyle = isFlashWindow ? '#FFFFFF' : u.color;
          ctx.strokeStyle = u.faction === 'ally' ? '#F8F5EE' : '#111827';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(tc.x + jitterX - r * 0.72, feetY - r * 1.45 + bob, r * 1.44, r * 1.15, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isFlashWindow ? '#FFFFFF' : '#F3D2B6';
          ctx.beginPath();
          ctx.arc(tc.x + jitterX, feetY - r * 1.85 + bob, r * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Casting aura ring
        if (u.casting) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(tc.x, feetY, tc.w * 0.32 + Math.sin(timeSec * 9) * 3, tc.h * 0.18, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Preview ghost marker
        if (isStaged && !sameCoord(u.coord, drawCoord)) {
          const orig = tileCenter(m, u.coord.col, u.coord.row);
          ctx.fillStyle = 'rgba(248, 243, 230, 0.30)';
          ctx.beginPath();
          ctx.arc(orig.x, orig.y, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    });

    // Dedicated top overlay pass for living units (never occluded by foreground unit sprites)
    if (!isDying) {
      unitOverlays.push(() => {
        // HP micro bar
        const bw = Math.max(30, tc.w * 0.74);
        const bh = 5;
        const bx = tc.x - bw / 2;
        const by = feetY + 3;
        const pct = Math.max(0, Math.min(1, u.hp / u.baseStats.maxHp));
        ctx.fillStyle = 'rgba(0,0,0,0.84)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = u.faction === 'ally' ? (pct > 0.4 ? '#436F4D' : '#CD2A3E') : '#DC2626';
        ctx.fillRect(bx, by, bw * pct, bh);

        // Short nameplate on desktop / wide tiles
        if (tc.w >= 54) {
          ctx.font = `700 ${Math.max(9, Math.min(11, Math.round(tc.w * 0.13)))}px "Noto Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          const label = u.nameHu.replace('Von ', '');
          const lw = ctx.measureText(label).width + 6;
          ctx.fillStyle = 'rgba(18, 11, 8, 0.88)';
          ctx.fillRect(tc.x - lw / 2, by + bh + 1, lw, 12);
          ctx.fillStyle = u.faction === 'ally' ? '#F0CA72' : '#FCA5A5';
          ctx.fillText(label, tc.x, by + bh + 10);
        }

        // Preview estimate chip (suppresses -0 for utility/buff skills)
        const est = state.preview?.perTargetEstimates.find((e) => e.unitId === u.id);
        if (est) {
          const isZeroUtility = !est.isHeal && est.minAmount === 0 && est.maxAmount === 0;
          let txt: string;
          let color: string;
          if (isZeroUtility) {
            const parts: string[] = [];
            if (previewSkill?.epRestore) parts.push(`+${previewSkill.epRestore}EP`);
            if (previewSkill?.cpRestore) parts.push(`+${previewSkill.cpRestore}CP`);
            txt = parts.length > 0 ? parts.join('/') : 'BUFF';
            color = parts.length > 0 ? '#4ADE80' : '#60A5FA';
          } else if (est.isHeal) {
            txt = `+${est.minAmount}`;
            color = '#4ADE80';
          } else if (est.willImpede) {
            txt = `MEGSZAKÍT! -${est.minAmount}`;
            color = '#38BDF8';
          } else {
            txt = `-${est.minAmount}`;
            color = '#FACC15';
          }
          const chipH = 14;
          const chipCenterY = feetY - Math.round(tc.h * 0.38) - 3;
          const chipTop = chipCenterY - chipH / 2;
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const w = ctx.measureText(txt).width + 8;
          ctx.save();
          ctx.fillStyle = 'rgba(14, 9, 6, 0.94)';
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(tc.x - w / 2, chipTop, w, chipH, 4);
          ctx.fill();
          ctx.globalAlpha = 0.65;
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.fillStyle = color;
          ctx.fillText(txt, tc.x, chipCenterY + 0.5);
          ctx.restore();
        }
      });
    }
  }

  drawables.sort((a, b) => a.sortY - b.sortY);
  for (const d of drawables) d.draw();
  for (const drawOverlay of unitOverlays) drawOverlay();

  // 4b. Recent combat effect events (AoE flashes & floating popups)
  const effects = state.recentEffects ?? [];
  for (const eff of effects) {
    if (!eff.timestamp) continue;
    const age = nowWallMs - eff.timestamp;
    if (age < 0 || age >= 1150) continue;

    if (eff.kind === 'aoe') {
      if (age < 320 && eff.tiles?.length) {
        const flashAlpha = (1 - age / 320) * 0.45;
        ctx.save();
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = eff.color ?? '#FACC15';
        for (const t of eff.tiles) {
          if (t.row < 0 || t.row >= 6 || t.col < 0 || t.col >= 8) continue;
          const q = tileQuad(m, t.col, t.row);
          traceQuad(ctx, q, 1);
          ctx.fill();
        }
        ctx.restore();
      }
      continue;
    }

    const kindStr = eff.kind as string;
    const isTextKind =
      kindStr === 'damage' ||
      kindStr === 'crit' ||
      kindStr === 'heal' ||
      kindStr === 'miss' ||
      kindStr === 'impede' ||
      kindStr === 'delay' ||
      kindStr === 'status' ||
      kindStr === 'bonus';
    if (!isTextKind) continue;

    const text = eff.label ?? (kindStr === 'miss' ? 'MELLÉ!' : kindStr === 'impede' ? 'MEGSZAKÍT!' : '');
    if (!text) continue;

    const tc = tileCenter(m, eff.coord.col, eff.coord.row);
    const p = Math.min(1, age / 1150);
    const staggerY = kindStr === 'status' || kindStr === 'delay' ? 14 : 0;
    const fy = tc.y - tc.h * 0.65 - staggerY - p * 34;
    const alpha = age > 800 ? Math.max(0, 1 - (age - 800) / 350) : 1;
    const scalePop = kindStr === 'crit' && age < 180 ? 1 + 0.35 * (1 - age / 180) : 1;

    const defaultColor =
      kindStr === 'heal' ? '#4ADE80' :
      kindStr === 'crit' ? '#FDE047' :
      kindStr === 'miss' ? '#CBD5E1' :
      kindStr === 'impede' ? '#38BDF8' :
      kindStr === 'delay' ? '#60A5FA' :
      kindStr === 'status' ? '#FDBA74' :
      kindStr === 'bonus' ? '#F0CA72' :
      '#F8FAFC';

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(tc.x, fy);
    if (scalePop !== 1) ctx.scale(scalePop, scalePop);
    ctx.font =
      kindStr === 'crit'
        ? '900 17px "JetBrains Mono", "Noto Sans", sans-serif'
        : '800 13px "JetBrains Mono", "Noto Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(18, 10, 6, 0.94)';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = eff.color ?? defaultColor;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  // 5. Encounter-specific atmospheric polish
  if (preset.hasLeaflets) {
    for (let i = 0; i < 8; i++) {
      const lx = ((i * 173 + timeSec * 46) % (width + 60)) - 30;
      const ly = ((i * 97 + timeSec * 22 + Math.sin(timeSec * 2 + i) * 18) % height);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(Math.sin(timeSec * 2.5 + i) * 0.8);
      ctx.fillStyle = 'rgba(248, 243, 230, 0.72)';
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
  }
  if (preset.hasTorches) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [tx, ty] of [[width * 0.14, m.gridTop - 10], [width * 0.86, m.gridTop - 10]]) {
      const fl = 0.20 + Math.sin(timeSec * 8 + tx) * 0.05;
      const g = ctx.createRadialGradient(tx, ty, 6, tx, ty, 190);
      g.addColorStop(0, `rgba(242, 168, 75, ${fl})`);
      g.addColorStop(1, 'rgba(242, 168, 75, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(tx, ty, 190, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Rising embers
    for (let i = 0; i < 16; i++) {
      const ex = (i * 89 + Math.sin(timeSec + i) * 20) % width;
      const ey = height - ((timeSec * 38 + i * 57) % height);
      ctx.fillStyle = 'rgba(245, 160, 50, 0.65)';
      ctx.fillRect(ex, ey, 2.5, 2.5);
    }
  }

  // Soft corner vignette to unify stage framing
  const vig = ctx.createRadialGradient(width / 2, height * 0.45, Math.min(width, height) * 0.35, width / 2, height * 0.5, Math.max(width, height) * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(12, 8, 6, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  if (preset.isRainy) weather.drawRain(ctx);

  ctx.restore();
  return m;
}
