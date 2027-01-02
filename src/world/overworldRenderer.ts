import { assetManager, drawSprite, type SpriteDir } from '@/art/assetManager';
import { PALETTE } from '@/art/palette';
import type { WeatherSystem } from '@/art/particles';
import { getFacingTarget } from '@/state/gameStore';
import type { MapDef } from './types';

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export interface OverworldMetrics {
  tileSize: number;
  ox: number;
  oy: number;
}

export interface PlayerRenderState {
  x: number;
  y: number;
  prevX?: number;
  prevY?: number;
  facing?: SpriteDir;
  lastMoveAt?: number;
}

function drawAtlasTile(
  ctx: CanvasRenderingContext2D,
  atlasId: 'terrain' | 'architecture' | 'props',
  tileKey: string,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  smooth = true
): boolean {
  const atlas = assetManager.getAtlas(atlasId);
  if (!atlas) return false;
  const r = atlas.entry.tiles[tileKey];
  if (!r) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = smooth;
  if (smooth) ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(atlas.image, r.x, r.y, r.w, r.h, dx, dy, dw, dh);
  ctx.restore();
  return true;
}

function getFloorKey(mapId: string, x: number, y: number, variant: number): string {
  if (mapId === 'pilvax') return `wood_mahogany_${variant}`;
  if (mapId === 'nyomda') return `wood_theater_${variant}`;
  if (mapId === 'szinhaz') {
    if (x >= 5 && x <= 8 && y >= 2 && y <= 8) return `carpet_crimson_${variant}`;
    return `wood_theater_${variant}`;
  }
  if (mapId === 'egyetem' || mapId === 'muzeum') return `flagstone_egy_${variant}`;
  if (mapId === 'buda_var') return `flagstone_buda_${variant}`;
  if (mapId === 'belvaros' && x >= 11 && y >= 8) return `cobble_alley_${variant}`;
  return `cobble_wet_${variant}`;
}

function getWallKey(mapId: string, x: number, y: number): string {
  const win = (x + y) % 3 === 1 && y < 3;
  if (mapId === 'pilvax') return win ? 'wall_pilvax_1' : 'wall_pilvax_0';
  if (mapId === 'szinhaz') return 'wall_theater';
  if (mapId === 'buda_var') {
    const isCellBar =
      (x % 4 === 2 && y === 0) ||
      (x === 0 && (y === 4 || y === 5 || y === 6)) ||
      (x === 8 && (y === 3 || y === 7));
    return isCellBar ? 'wall_buda_bars' : 'wall_buda_0';
  }
  if (mapId === 'nyomda') return win ? 'wall_nyomda_brick_1' : 'wall_nyomda_brick_0';
  if (mapId === 'muzeum') return (y <= 1 && x % 2 === 1) ? 'wall_museum_col' : (win ? 'wall_pest_cream_1' : 'wall_pest_cream_0');
  if (mapId === 'hajohid') return (y <= 1 && x % 2 === 1) ? 'wall_museum_col' : (win ? 'wall_pest_cream_1' : 'wall_pest_cream_0');
  if (mapId === 'egyetem') return win ? 'wall_pest_cream_1' : 'wall_pest_cream_0';
  return (x % 4 < 2) ? (win ? 'wall_pest_ochre_1' : 'wall_pest_ochre_0') : (win ? 'wall_pest_cream_1' : 'wall_pest_cream_0');
}

function getPropKey(mapId: string, x: number, y: number): string {
  if (mapId === 'pilvax') return 'cafe_table';
  if (mapId === 'belvaros') {
    if (y >= 8) return 'crates';
    return (x + y) % 2 === 0 ? 'market_red' : 'market_green';
  }
  if (mapId === 'egyetem') return 'iron_bench';
  if (mapId === 'nyomda') return 'crates';
  if (mapId === 'hajohid' || mapId === 'muzeum') return 'tree';
  if (mapId === 'buda_var') return (x + y) % 2 === 0 ? 'brazier' : 'crates';
  if (mapId === 'szinhaz') return 'theater_seat';
  return 'crates';
}

export function renderOverworld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  map: MapDef,
  player: PlayerRenderState,
  flags: Record<string, boolean>,
  timeSec: number,
  weather: WeatherSystem,
  tapTarget?: { x: number; y: number } | null
): OverworldMetrics {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = map.isInterior ? '#1A0F0A' : '#161C24';
  ctx.fillRect(0, 0, width, height);

  // Comfortable readable tile size snapped cleanly for Retina DPR=2
  const fitTile = Math.floor(Math.min(width / map.width, height / map.height));
  const tileSize = Math.max(40, Math.min(54, Math.max(fitTile, width < 520 ? 42 : 48)));
  const worldW = map.width * tileSize;
  const worldH = map.height * tileSize;

  const nowMs = typeof performance !== 'undefined' ? performance.now() : timeSec * 1000;
  let drawPlayerX = player.x;
  let drawPlayerY = player.y;
  if (
    player.prevX !== undefined &&
    player.prevY !== undefined &&
    player.lastMoveAt !== undefined
  ) {
    const tLinear = Math.min(1, Math.max(0, (nowMs - player.lastMoveAt) / 120));
    const t = 1 - (1 - tLinear) * (1 - tLinear); // ease-out quad
    drawPlayerX = player.prevX + (player.x - player.prevX) * t;
    drawPlayerY = player.prevY + (player.y - player.prevY) * t;
  }

  let ox: number;
  if (worldW <= width) {
    ox = Math.floor((width - worldW) / 2);
  } else {
    const targetOx = Math.floor(width / 2 - (drawPlayerX + 0.5) * tileSize);
    ox = Math.max(width - worldW, Math.min(0, targetOx));
  }

  let oy: number;
  if (worldH <= height) {
    oy = Math.floor((height - worldH) / 2);
  } else {
    const targetOy = Math.floor(height / 2 - (drawPlayerY + 0.5) * tileSize);
    oy = Math.max(height - worldH, Math.min(0, targetOy));
  }

  // Layer 1: Terrain & Walls
  for (let y = 0; y < map.height; y++) {
    const row = map.layout[y] ?? '';
    for (let x = 0; x < map.width; x++) {
      const ch = row[x] ?? '.';
      const px = ox + x * tileSize;
      const py = oy + y * tileSize;
      if (px + tileSize < 0 || px > width || py + tileSize < 0 || py > height) continue;
      const h = hash(x, y);
      const variant = Math.floor(h * 4) % 4;

      if (ch === '#') {
        const drew = drawAtlasTile(ctx, 'architecture', getWallKey(map.id, x, y), px, py, tileSize, tileSize, true);
        if (!drew) {
          ctx.fillStyle = map.isInterior
            ? h > 0.5 ? '#3C2217' : '#331C12'
            : h > 0.5 ? '#483D35' : '#3F352E';
          ctx.fillRect(px, py, tileSize, tileSize);
          ctx.fillStyle = map.isInterior ? '#5E3826' : '#6A5B4F';
          ctx.fillRect(px, py, tileSize, Math.max(3, tileSize * 0.14));
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(px, py + tileSize - 3, tileSize, 3);
        }
      } else if (ch === 'w') {
        const wave = Math.sin(timeSec * 2.2 + x * 0.9 + y * 0.5) * 0.5 + 0.5;
        ctx.fillStyle = wave > 0.55 ? PALETTE.danubeTeal : PALETTE.danubeDeep;
        ctx.fillRect(px, py, tileSize, tileSize);
        ctx.fillStyle = 'rgba(136, 186, 194, 0.32)';
        ctx.fillRect(px + 4 + wave * 6, py + tileSize * 0.35, tileSize * 0.45, 2);
        ctx.fillStyle = 'rgba(20, 48, 60, 0.38)';
        ctx.fillRect(px + 10 - wave * 4, py + tileSize * 0.72, tileSize * 0.38, 2);
      } else if (ch === 'p') {
        // Unfinished Chain Bridge (Lánchíd) cut-stone masonry river pier in Danube water
        const wave = Math.sin(timeSec * 2.2 + x * 0.9 + y * 0.5) * 0.5 + 0.5;
        ctx.fillStyle = wave > 0.55 ? PALETTE.danubeTeal : PALETTE.danubeDeep;
        ctx.fillRect(px, py, tileSize, tileSize);
        ctx.fillStyle = 'rgba(20, 48, 60, 0.48)';
        ctx.beginPath();
        ctx.ellipse(px + tileSize * 0.5, py + tileSize * 0.85, tileSize * 0.44, tileSize * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        // Cut-stone pier base + twin buttress cap
        const bx = px + tileSize * 0.16;
        const by = py + tileSize * 0.18;
        const bw = tileSize * 0.68;
        const bh = tileSize * 0.64;
        ctx.fillStyle = '#B8B0A0';
        ctx.strokeStyle = '#3B342C';
        ctx.lineWidth = 1.4;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx, by, bw, bh);
        // Horizontal limestone masonry courses
        ctx.strokeStyle = 'rgba(59, 52, 44, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx, by + bh * 0.34);
        ctx.lineTo(bx + bw, by + bh * 0.34);
        ctx.moveTo(bx, by + bh * 0.68);
        ctx.lineTo(bx + bw, by + bh * 0.68);
        ctx.stroke();
        // Raised twin top cap highlighting unfinished Chain Bridge tower base
        ctx.fillStyle = '#D5CEC0';
        ctx.fillRect(bx + 2, by + 2, bw - 4, bh * 0.28);
        ctx.fillStyle = '#8F8778';
        ctx.fillRect(bx + bw * 0.12, by + bh * 0.08, bw * 0.24, bh * 0.16);
        ctx.fillRect(bx + bw * 0.64, by + bh * 0.08, bw * 0.24, bh * 0.16);
      } else if (ch === 's') {
        // Buda Castle stone hill steps leading west up Várhegy
        const drewFloor = drawAtlasTile(ctx, 'terrain', `flagstone_buda_${variant}`, px, py, tileSize, tileSize, true);
        if (!drewFloor) {
          ctx.fillStyle = '#565D68';
          ctx.fillRect(px, py, tileSize, tileSize);
        }
        ctx.fillStyle = 'rgba(248, 243, 230, 0.18)';
        for (let sx = 4; sx < tileSize - 2; sx += 10) {
          ctx.fillRect(px + sx, py + 2, 3, tileSize - 4);
          ctx.fillStyle = 'rgba(12, 10, 8, 0.36)';
          ctx.fillRect(px + sx + 3, py + 2, 2, tileSize - 4);
          ctx.fillStyle = 'rgba(248, 243, 230, 0.18)';
        }
      } else if (ch === 'b') {
        const drew = drawAtlasTile(ctx, 'terrain', `bridge_oak_${variant}`, px, py, tileSize, tileSize, true);
        if (!drew) {
          ctx.fillStyle = h > 0.5 ? '#8C6643' : '#7C5838';
          ctx.fillRect(px, py, tileSize, tileSize);
        }
        // Timber railing edge along north/south border of bridge
        if (map.layout[y - 1]?.[x] === 'w') {
          ctx.fillStyle = '#3B2314';
          ctx.fillRect(px, py, tileSize, 4);
        }
        if (map.layout[y + 1]?.[x] === 'w') {
          ctx.fillStyle = '#3B2314';
          ctx.fillRect(px, py + tileSize - 4, tileSize, 4);
        }
      } else {
        const drewFloor = drawAtlasTile(ctx, 'terrain', getFloorKey(map.id, x, y, variant), px, py, tileSize, tileSize, true);
        if (!drewFloor) {
          ctx.fillStyle = map.isInterior
            ? (x + y) % 2 === 0 ? '#6A402B' : '#5E3826'
            : h > 0.65 ? PALETTE.cobbleLight : h > 0.3 ? PALETTE.cobbleMid : PALETTE.cobbleDark;
          ctx.fillRect(px, py, tileSize, tileSize);
        }
        // Subtle tile edge gridline
        ctx.strokeStyle = 'rgba(18, 12, 8, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, py, tileSize, tileSize);

        // Soft 8px south drop shadow beneath walls
        if (map.layout[y - 1]?.[x] === '#') {
          const sg = ctx.createLinearGradient(0, py, 0, py + 10);
          sg.addColorStop(0, 'rgba(12, 8, 6, 0.44)');
          sg.addColorStop(1, 'rgba(12, 8, 6, 0)');
          ctx.fillStyle = sg;
          ctx.fillRect(px, py, tileSize, 10);
        }

        // Rain puddle specular glint on wet exterior tiles
        if (map.isRainy && ch === '.' && h > 0.86) {
          const ripple = (timeSec * 1.6 + x + y) % 1;
          ctx.fillStyle = 'rgba(160, 200, 224, 0.16)';
          ctx.beginPath();
          ctx.ellipse(px + tileSize * 0.5, py + tileSize * 0.55, tileSize * 0.24, tileSize * 0.12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(220, 240, 255, ${(1 - ripple) * 0.28})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(px + tileSize * 0.5, py + tileSize * 0.55, tileSize * 0.08 + ripple * 8, tileSize * 0.04 + ripple * 4, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  // Hero Prop: 2x2 Stanhope Iron Printing Press in Landerer-nyomda
  if (map.id === 'nyomda') {
    drawAtlasTile(ctx, 'props', 'stanhope_press', ox + 6 * tileSize, oy + 2 * tileSize, tileSize * 2, tileSize * 2, true);
  }

  // Layer 2: Props ('t' tiles)
  for (let y = 0; y < map.height; y++) {
    const row = map.layout[y] ?? '';
    for (let x = 0; x < map.width; x++) {
      if (row[x] !== 't') continue;
      const px = ox + x * tileSize;
      const py = oy + y * tileSize;
      if (map.id === 'nyomda' && x === 7 && y === 3) continue; // covered by 2x2 Stanhope press
      const propKey = getPropKey(map.id, x, y);
      if (propKey === 'tree' && (map.id === 'muzeum' || map.id === 'hajohid')) {
        // Soft mossy garden/earth bed so trees sit naturally instead of bare stone
        ctx.save();
        ctx.fillStyle = '#3B5233';
        ctx.strokeStyle = '#5B4B39';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(px + 3, py + tileSize * 0.46, tileSize - 6, tileSize * 0.48, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#4F6E42';
        ctx.beginPath();
        ctx.ellipse(px + tileSize * 0.5, py + tileSize * 0.68, tileSize * 0.34, tileSize * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const drew = drawAtlasTile(ctx, 'props', propKey, px, py, tileSize, tileSize, true);
      if (!drew) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(px + tileSize * 0.5, py + tileSize * 0.72, tileSize * 0.36, tileSize * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = map.isInterior ? '#EFE5CD' : '#6B4E37';
        ctx.strokeStyle = '#2A1810';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px + tileSize * 0.5, py + tileSize * 0.48, tileSize * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Layer 2b: Warp indicators + directional destination signposts
  const pulse = Math.sin(timeSec * 4) * 0.2 + 0.65;
  const warpGroups = new Map<string, { sumX: number; sumY: number; count: number; edge: 'N' | 'S' | 'W' | 'E'; label: string; locked: boolean }>();
  for (const w of map.warps) {
    const px = ox + w.x * tileSize;
    const py = oy + w.y * tileSize;
    ctx.fillStyle = `rgba(240, 202, 114, ${pulse * 0.38})`;
    ctx.fillRect(px + 3, py + 3, tileSize - 6, tileSize - 6);
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 3, tileSize - 6, tileSize - 6);

    const edge: 'N' | 'S' | 'W' | 'E' =
      w.y === 0 ? 'N' :
      w.y === map.height - 1 ? 'S' :
      w.x === 0 ? 'W' : 'E';
    const gk = `${edge}:${w.targetMap}`;
    const shortLabel =
      w.targetMap === 'pilvax' ? 'Pilvax' :
      w.targetMap === 'belvaros' ? 'Belváros' :
      w.targetMap === 'egyetem' ? 'Egyetem tér' :
      w.targetMap === 'nyomda' ? 'Nyomda' :
      w.targetMap === 'muzeum' ? 'Múzeumkert' :
      w.targetMap === 'hajohid' ? 'Hajóhíd' :
      w.targetMap === 'buda_var' ? 'Budai Vár' :
      w.targetMap === 'szinhaz' ? 'Színház' : w.labelHu;
    const locked = Boolean(w.requiresFlag && !flags[w.requiresFlag]);
    const existing = warpGroups.get(gk);
    if (existing) {
      existing.sumX += w.x;
      existing.sumY += w.y;
      existing.count += 1;
      existing.locked = existing.locked && locked;
    } else {
      warpGroups.set(gk, { sumX: w.x, sumY: w.y, count: 1, edge, label: shortLabel, locked });
    }
  }

  // Decorative gas lamps along key corners
  const lampPositions: Array<[number, number]> = [
    [1, 2],
    [map.width - 2, 2],
  ];
  if (!map.isInterior) {
    for (const [lx, ly] of lampPositions) {
      const tileCh = map.layout[ly]?.[lx] ?? '#';
      if (tileCh === 'w' || tileCh === 'p') continue;
      drawAtlasTile(ctx, 'props', 'gas_lamp', ox + lx * tileSize, oy + ly * tileSize - tileSize * 0.15, tileSize, tileSize, true);
    }
  }

  // Hidden Interactables (chests, sparkles, notice boards, posters, brass key)
  for (const it of map.interactables) {
    if (it.visible && !it.visible(flags)) continue;
    const px = ox + it.x * tileSize;
    const py = oy + it.y * tileSize;
    const cx = px + tileSize * 0.5;
    const cy = py + tileSize * 0.5;
    const found = Boolean(it.alreadyFound?.(flags));
    const bob = Math.sin(timeSec * 4.5 + it.x * 2) * 2;

    if (it.kind === 'chest') {
      if (!drawAtlasTile(ctx, 'props', found ? 'chest_open' : 'chest_closed', px, py, tileSize, tileSize, true)) {
        ctx.fillStyle = found ? '#5C4A3A' : '#854D0E';
        ctx.strokeStyle = found ? '#3A2A1D' : PALETTE.brassBright;
        ctx.lineWidth = 2;
        ctx.fillRect(cx - 11, cy - 8, 22, 16);
        ctx.strokeRect(cx - 11, cy - 8, 22, 16);
      }
    } else if (it.kind === 'board' || it.kind === 'poster') {
      if (!drawAtlasTile(ctx, 'props', 'notice_board', px, py, tileSize, tileSize, true)) {
        ctx.fillStyle = '#EFE5CD';
        ctx.strokeStyle = found ? '#78716C' : '#C89A42';
        ctx.lineWidth = 2;
        ctx.fillRect(cx - 9, cy - 11, 18, 20);
        ctx.strokeRect(cx - 9, cy - 11, 18, 20);
      }
    } else if (it.kind === 'key') {
      if (!drawAtlasTile(ctx, 'props', 'brass_key', px, py + bob, tileSize, tileSize, true)) {
        ctx.fillStyle = PALETTE.brassBright;
        ctx.beginPath();
        ctx.arc(cx - 4, cy + bob, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Option C: Color-coded 4-point JRPG star sparkle
      // Gold = permanent hidden bonus (secret_*), Cyan = side-quest pickup
      if (found) continue;
      {
        const isSecret = it.id.startsWith('secret_');
        const mainCol = isSecret ? '#F0CA72' : '#38BDF8';
        const hiCol = isSecret ? '#FDE68A' : '#7DD3FC';
        const glowRgba = isSecret ? 'rgba(240, 202, 114, 0.45)' : 'rgba(56, 189, 248, 0.45)';
        const sy = cy + bob * 0.55;
        const outerR = 10 + Math.sin(timeSec * 5.2 + it.x) * 2.1;
        const innerR = outerR * 0.26;

        // Soft radial halo
        const hg = ctx.createRadialGradient(cx, sy, 1, cx, sy, outerR * 1.45);
        hg.addColorStop(0, glowRgba);
        hg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(cx, sy, outerR * 1.45, 0, Math.PI * 2);
        ctx.fill();

        const draw4Star = (x0: number, y0: number, rOut: number, rIn: number, fill: string, rot = 0) => {
          ctx.save();
          ctx.translate(x0, y0);
          ctx.rotate(rot);
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const ang = (k * Math.PI) / 4;
            const rad = k % 2 === 0 ? rOut : rIn;
            const vx = Math.cos(ang) * rad;
            const vy = Math.sin(ang) * rad;
            if (k === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.restore();
        };

        // Main 4-point concave diamond star + bright white core
        draw4Star(cx, sy, outerR, innerR, mainCol, Math.sin(timeSec * 1.6 + it.x) * 0.08);
        draw4Star(cx, sy, outerR * 0.58, innerR * 0.55, '#FFFFFF', 0);

        // Two tiny orbiting twinkling micro-stars
        for (let m = 0; m < 2; m++) {
          const ang = timeSec * (m === 0 ? 1.8 : -1.4) + m * Math.PI + it.x;
          const dist = outerR * 0.92;
          const twinkle = Math.max(0.2, Math.sin(timeSec * 7 + m * 2.5 + it.y) * 0.5 + 0.5);
          ctx.save();
          ctx.globalAlpha = twinkle;
          draw4Star(cx + Math.cos(ang) * dist, sy + Math.sin(ang) * dist * 0.72, 3.8, 1.0, hiCol, 0);
          ctx.restore();
        }
      }
    }
  }

  // Tap target ring
  if (tapTarget) {
    const px = ox + (tapTarget.x + 0.5) * tileSize;
    const py = oy + (tapTarget.y + 0.5) * tileSize;
    ctx.strokeStyle = 'rgba(240, 202, 114, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, tileSize * 0.28 + Math.sin(timeSec * 8) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Layer 3: Y-sorted characters (Universal LPC sprites w/ graceful procedural fallback!)
  // Nameplates and quest markers render in separate passes after sprites so
  // the player's "Petőfi" nameplate never obscures an adjacent NPC's !/? marker.
  const entities: Array<{
    cx: number;
    cy: number;
    spriteKey: string;
    color: string;
    label: string;
    isPlayer: boolean;
    marker: boolean;
    markerColor: 'gold' | 'cyan';
    dir: SpriteDir;
    walking: boolean;
  }> = [];
  const isWalking = player.lastMoveAt ? nowMs - player.lastMoveAt < 240 : false;

  const drawCharBody = (e: (typeof entities)[number]) => {
    const px = ox + (e.cx + 0.5) * tileSize;
    const py = oy + (e.cy + 0.5) * tileSize;
    const feetY = oy + (e.cy + 0.90) * tileSize;
    const bob = Math.sin(timeSec * 3.5 + e.cx) * 1.2;
    const r = Math.max(8, tileSize * 0.25);

    // Contact shadow
    ctx.fillStyle = 'rgba(15, 10, 6, 0.42)';
    ctx.beginPath();
    ctx.ellipse(px, feetY - 2, r * 0.95, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    const sprite = assetManager.getOverworldSprite(e.spriteKey);
    if (sprite) {
      const frame = e.walking ? Math.floor(timeSec * 10) % 9 : 0;
      const spriteSize = tileSize * 1.18;
      drawSprite(ctx, sprite, e.walking ? 'walk' : 'idle', e.dir, frame, px, feetY, spriteSize);
    } else {
      // Procedural fallback
      ctx.fillStyle = e.color;
      ctx.strokeStyle = '#1B110C';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(px - r * 0.72, py - r * 0.2 + bob, r * 1.44, r * 1.15, 4);
      ctx.fill();
      ctx.stroke();

      if (e.isPlayer) {
        ctx.fillStyle = PALETTE.tricolorRed;
        ctx.beginPath();
        ctx.arc(px - r * 0.22, py + r * 0.15 + bob, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.tricolorWhite;
        ctx.beginPath();
        ctx.arc(px - r * 0.22, py + r * 0.15 + bob, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#F3D2B6';
      ctx.beginPath();
      ctx.arc(px, py - r * 0.6 + bob, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2B1D14';
      ctx.beginPath();
      ctx.arc(px, py - r * 0.72 + bob, r * 0.54, Math.PI, 0);
      ctx.fill();
    }
  };

  const formatNpcPlate = (nameHu: string): string => {
    if (nameHu === 'Hauptmann von Krenn') return 'Von Krenn';
    if (nameHu === 'Öreg betűszedő') return 'Betűszedő';
    if (nameHu.length <= 14) return nameHu;
    return nameHu.split(' ')[0];
  };

  for (const npc of map.npcs) {
    if (npc.visible && !npc.visible(flags)) continue;
    entities.push({
      cx: npc.x,
      cy: npc.y,
      spriteKey: npc.spriteKey ?? npc.portraitId,
      color: npc.color,
      label: formatNpcPlate(npc.nameHu),
      isPlayer: false,
      marker: Boolean(npc.hasMarker?.(flags)),
      markerColor: npc.markerColor ?? 'gold',
      dir: 'S',
      walking: false,
    });
  }
  entities.push({
    cx: drawPlayerX,
    cy: drawPlayerY,
    spriteKey: 'petofi',
    color: PALETTE.tricolorRed,
    label: 'Petőfi',
    isPlayer: true,
    marker: false,
    markerColor: 'gold',
    dir: player.facing ?? 'S',
    walking: isWalking,
  });

  entities.sort((a, b) => a.cy - b.cy);
  for (const e of entities) drawCharBody(e);

  // Layer 3b: Crisp nameplates (player slightly smaller/cleaner, clear accent headroom)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const e of entities) {
    const px = ox + (e.cx + 0.5) * tileSize;
    const feetY = oy + (e.cy + 0.90) * tileSize;
    const fontSize = Math.max(8, Math.round(tileSize * (e.isPlayer ? 0.185 : 0.2)));
    const boxH = fontSize + 5;
    const boxY = e.isPlayer ? feetY : feetY + 1;
    ctx.font = `700 ${fontSize}px "Noto Sans", sans-serif`;
    const textW = ctx.measureText(e.label).width + (e.isPlayer ? 8 : 10);
    const boxX = Math.max(2, Math.min(width - textW - 2, px - textW / 2));
    ctx.fillStyle = e.isPlayer ? 'rgba(20, 12, 8, 0.84)' : 'rgba(20, 12, 8, 0.9)';
    ctx.strokeStyle = e.isPlayer ? 'rgba(240, 202, 114, 0.38)' : 'rgba(248, 243, 230, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, textW, boxH, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.isPlayer ? PALETTE.brassBright : '#F8F3E6';
    ctx.fillText(e.label, boxX + textW / 2, boxY + boxH / 2 + 0.5);
  }
  ctx.restore();

  // Layer 3c: Quest markers (! / ?) rendered on top of all nameplates
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const e of entities) {
    if (!e.marker) continue;
    const px = ox + (e.cx + 0.5) * tileSize;
    const py = oy + (e.cy + 0.5) * tileSize;
    const my = py - tileSize * 0.58 + Math.sin(timeSec * 5) * 2.5;
    ctx.fillStyle = e.markerColor === 'cyan' ? '#38BDF8' : PALETTE.brassBright;
    ctx.strokeStyle = '#231710';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, my, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.markerColor === 'cyan' ? '#0C4A6E' : '#A92622';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(e.markerColor === 'cyan' ? '?' : '!', px, my + 4);
  }
  ctx.restore();

  // Warm gas-lamp / torch / chandelier glow halos
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flicker = 0.92 + Math.sin(timeSec * 6.5) * 0.08;
  const lamps = map.isInterior
    ? [
        [2, 2],
        [map.width - 3, 2],
        [Math.floor(map.width / 2), Math.floor(map.height / 2)],
      ]
    : [
        [1, 2],
        [map.width - 2, 2],
        [Math.floor(map.width / 2), Math.floor(map.height / 2)],
      ];
  for (const [lx, ly] of lamps) {
    const gx = ox + (lx + 0.5) * tileSize;
    const gy = oy + (ly + 0.5) * tileSize;
    const gr = ctx.createRadialGradient(gx, gy, 2, gx, gy, tileSize * 2.6 * flicker);
    gr.addColorStop(
      0,
      map.id === 'szinhaz'
        ? 'rgba(240, 202, 114, 0.28)'
        : map.isInterior
        ? 'rgba(242, 168, 75, 0.26)'
        : map.id === 'buda_var'
        ? 'rgba(232, 122, 36, 0.22)'
        : 'rgba(242, 168, 75, 0.17)'
    );
    gr.addColorStop(1, 'rgba(242, 168, 75, 0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(gx, gy, tileSize * 2.6 * flicker, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (map.isRainy) weather.drawRain(ctx);

  // Layer 3d: Directional exit signposts (drawn above character nameplates so Petőfi never overlaps "← Egyetem tér")
  if (warpGroups.size > 0) {
    ctx.save();
    ctx.font = '700 10px "Noto Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const g of warpGroups.values()) {
      const arrow = g.edge === 'N' ? '↑' : g.edge === 'S' ? '↓' : g.edge === 'W' ? '←' : '→';
      const txt = `${g.locked ? '🔒 ' : ''}${arrow} ${g.label}`;
      const cx = ox + (g.sumX / g.count + 0.5) * tileSize;
      const cy = oy + (g.sumY / g.count + 0.5) * tileSize;
      const tw = ctx.measureText(txt).width + 12;
      const th = 18;
      const rawX = g.edge === 'W' ? cx + tileSize * 0.25 : g.edge === 'E' ? cx - tw - tileSize * 0.25 : cx - tw / 2;
      const rawY = g.edge === 'N' ? cy + tileSize * 0.3 : g.edge === 'S' ? cy - th - tileSize * 0.3 : cy - th / 2;
      const bx = Math.max(4, Math.min(width - tw - 4, rawX));
      const by = Math.max(36, Math.min(height - th - 4, rawY));
      ctx.fillStyle = g.locked ? 'rgba(42, 24, 24, 0.9)' : 'rgba(26, 16, 10, 0.9)';
      ctx.strokeStyle = g.locked ? 'rgba(205, 42, 62, 0.72)' : 'rgba(240, 202, 114, 0.78)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, th, 99);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = g.locked ? '#FCA5A5' : '#FDE68A';
      ctx.fillText(txt, bx + tw / 2, by + th / 2 + 0.5);
    }
    ctx.restore();
  }

  // Layer 4: Unified Facing Interaction Cue (floating prompt above NPC or interactable directly ahead)
  const facingTarget = getFacingTarget(map, player.x, player.y, player.facing ?? 'S', flags);
  if (facingTarget && (facingTarget.kind === 'npc' || facingTarget.kind === 'interactable')) {
    const tx = ox + facingTarget.x * tileSize;
    const ty = oy + facingTarget.y * tileSize;
    const bLen = Math.max(6, Math.round(tileSize * 0.2));
    const pad = 3;

    // Subtle golden corner brackets on the targeted tile
    ctx.save();
    ctx.strokeStyle = 'rgba(240, 202, 114, 0.88)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(tx + pad, ty + pad + bLen); ctx.lineTo(tx + pad, ty + pad); ctx.lineTo(tx + pad + bLen, ty + pad);
    // Top-right
    ctx.moveTo(tx + tileSize - pad - bLen, ty + pad); ctx.lineTo(tx + tileSize - pad, ty + pad); ctx.lineTo(tx + tileSize - pad, ty + pad + bLen);
    // Bottom-left
    ctx.moveTo(tx + pad, ty + tileSize - pad - bLen); ctx.lineTo(tx + pad, ty + tileSize - pad); ctx.lineTo(tx + pad + bLen, ty + tileSize - pad);
    // Bottom-right
    ctx.moveTo(tx + tileSize - pad - bLen, ty + tileSize - pad); ctx.lineTo(tx + tileSize - pad, ty + tileSize - pad); ctx.lineTo(tx + tileSize - pad, ty + tileSize - pad - bLen);
    ctx.stroke();

    const isCompact = width < 520;
    const actionLabel = facingTarget.kind === 'npc' ? 'Beszél' : 'Vizsgál';
    const promptText = isCompact ? `A · ${actionLabel}` : `␣ Space · ${actionLabel}`;
    ctx.font = '700 11px "Noto Sans", sans-serif';
    const tw = ctx.measureText(promptText).width;
    const pillW = tw + 16;
    const pillH = 22;
    const pillBob = Math.sin(timeSec * 5) * 1.6;
    const rawPillX = tx + tileSize * 0.5 - pillW * 0.5;
    const pillX = Math.max(6, Math.min(width - pillW - 6, rawPillX));
    const hasActiveMarker =
      facingTarget.kind === 'npc' && Boolean(facingTarget.npc.hasMarker?.(flags));
    const headOffset =
      facingTarget.kind === 'npc'
        ? tileSize * (hasActiveMarker ? 0.94 : 0.62)
        : tileSize * 0.36;
    const pillY = Math.max(8, ty - headOffset + pillBob);

    ctx.fillStyle = 'rgba(34, 19, 13, 0.94)';
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 99);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FDE68A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(promptText, pillX + pillW * 0.5, pillY + pillH * 0.5 + 0.5);
    ctx.restore();
  }

  return { tileSize, ox, oy };
}
