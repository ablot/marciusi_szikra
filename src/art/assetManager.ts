import { useEffect, useState } from 'react';

export type SpriteFormat = 'lpc' | 'hd2d_strip';
export type SpriteAnim = 'idle' | 'walk' | 'attack' | 'cast' | 'hurt';
export type SpriteDir = 'N' | 'W' | 'S' | 'E';

export interface SpriteAnimRow {
  startRow: number;
  frames: number;
  directional: boolean;
}

export interface SpriteMeta {
  key: string;
  url: string;
  format: SpriteFormat;
  frameW: number;
  frameH: number;
  anchorX: number;
  anchorY: number;
  pixelated: boolean;
  rows?: Partial<Record<SpriteAnim, SpriteAnimRow>>;
  poses?: SpriteAnim[];
}

export interface AtlasRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OverworldAtlasEntry {
  url: string;
  width: number;
  height: number;
  pixelated?: boolean;
  tiles: Record<string, AtlasRect>;
}

export interface LoadedSprite {
  meta: SpriteMeta;
  image: ImageBitmap | HTMLImageElement;
}

export interface AssetManifest {
  version: number;
  overworldAtlases: Record<string, OverworldAtlasEntry>;
  battleBackdrops: Record<string, string>;
  battleTerrain: Record<string, string>;
  overworldSprites: Record<string, SpriteMeta>;
  battleSprites: Record<string, SpriteMeta>;
  portraits: Record<string, Record<string, string>>;
  sbreaks: Record<string, string>;
}

const EMPTY_MANIFEST: AssetManifest = {
  version: 0,
  overworldAtlases: {},
  battleBackdrops: {},
  battleTerrain: {},
  overworldSprites: {},
  battleSprites: {},
  portraits: {},
  sbreaks: {},
};

// LPC standard row order: N (0), W (1), S (2), E (3)
const LPC_DIR_OFFSET: Record<SpriteDir, number> = {
  N: 0,
  W: 1,
  S: 2,
  E: 3,
};

type CacheValue = ImageBitmap | HTMLImageElement | 'loading' | 'missing';

class AssetManagerImpl {
  private manifest: AssetManifest = EMPTY_MANIFEST;
  private manifestPromise: Promise<AssetManifest> | null = null;
  private manifestReady = false;
  private listeners = new Set<() => void>();
  private images = new Map<string, CacheValue>();

  init(): Promise<AssetManifest> {
    if (this.manifestPromise) return this.manifestPromise;
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return Promise.resolve(EMPTY_MANIFEST);
    }

    this.manifestPromise = fetch('./assets/manifest.json', { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) return EMPTY_MANIFEST;
        return res.json() as Promise<Partial<AssetManifest>>;
      })
      .then((raw) => {
        this.manifest = {
          version: raw.version ?? 1,
          overworldAtlases: raw.overworldAtlases ?? {},
          battleBackdrops: raw.battleBackdrops ?? {},
          battleTerrain: raw.battleTerrain ?? {},
          overworldSprites: raw.overworldSprites ?? {},
          battleSprites: raw.battleSprites ?? {},
          portraits: raw.portraits ?? {},
          sbreaks: raw.sbreaks ?? {},
        };
        this.manifestReady = true;
        this.emit();
        return this.manifest;
      })
      .catch(() => {
        this.manifest = EMPTY_MANIFEST;
        this.manifestReady = true;
        this.emit();
        return this.manifest;
      });

    return this.manifestPromise;
  }

  isReady(): boolean {
    return this.manifestReady;
  }

  getManifest(): AssetManifest {
    return this.manifest;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  getImage(url: string | undefined | null): ImageBitmap | HTMLImageElement | null {
    if (!url || typeof window === 'undefined') return null;
    const cached = this.images.get(url);
    if (cached && cached !== 'loading' && cached !== 'missing') {
      return cached;
    }
    if (cached === 'loading' || cached === 'missing') {
      return null;
    }
    this.loadImage(url);
    return null;
  }

  private loadImage(url: string) {
    this.images.set(url, 'loading');
    const fail = () => {
      this.images.set(url, 'missing');
    };

    const fallbackImg = () => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.images.set(url, img);
        this.emit();
      };
      img.onerror = fail;
      img.src = url;
    };

    if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
      fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error('404');
          return res.blob();
        })
        .then((blob) => createImageBitmap(blob))
        .then((bmp) => {
          this.images.set(url, bmp);
          this.emit();
        })
        .catch(() => {
          fallbackImg();
        });
    } else {
      fallbackImg();
    }
  }

  getAtlas(id: string): { entry: OverworldAtlasEntry; image: ImageBitmap | HTMLImageElement } | null {
    const entry = this.manifest.overworldAtlases[id];
    if (!entry) return null;
    const image = this.getImage(entry.url);
    if (!image) return null;
    return { entry, image };
  }

  getOverworldSprite(key: string): LoadedSprite | null {
    const meta = this.manifest.overworldSprites[key];
    if (!meta) return null;
    const image = this.getImage(meta.url);
    if (!image) return null;
    return { meta, image };
  }

  getBattleSprite(key: string): LoadedSprite | null {
    const battleMeta = this.manifest.battleSprites[key];
    if (battleMeta) {
      const image = this.getImage(battleMeta.url);
      if (image) return { meta: battleMeta, image };
    }
    return this.getOverworldSprite(key);
  }

  getBattleBackdrop(id: string): ImageBitmap | HTMLImageElement | null {
    const url = this.manifest.battleBackdrops[id];
    return this.getImage(url);
  }

  getBattleTerrain(id: string): ImageBitmap | HTMLImageElement | null {
    const url = this.manifest.battleTerrain[id];
    return this.getImage(url);
  }

  getPortraitEntry(characterId: string, emotion: string): string | null {
    const map = this.manifest.portraits[characterId];
    if (!map) return null;
    if (map[emotion]) return map[emotion];
    const fallbacks: Record<string, string[]> = {
      hurt: ['alarmed', 'sad', 'neutral'],
      angry: ['determined', 'alarmed', 'neutral'],
      sad: ['alarmed', 'neutral'],
      confident: ['happy', 'determined', 'neutral'],
      alarmed: ['hurt', 'determined', 'neutral'],
      determined: ['angry', 'confident', 'neutral'],
      happy: ['confident', 'neutral'],
      neutral: ['determined', 'happy'],
    };
    for (const fb of fallbacks[emotion] ?? ['neutral']) {
      if (map[fb]) return map[fb];
    }
    const first = Object.values(map)[0];
    return first ?? null;
  }

  getSCraftUrl(characterId: string): string | null {
    return this.manifest.sbreaks[characterId] ?? null;
  }

  preloadForKeys(keys: string[]) {
    for (const key of keys) {
      const ow = this.manifest.overworldSprites[key];
      if (ow) this.getImage(ow.url);
      const bt = this.manifest.battleSprites[key];
      if (bt) this.getImage(bt.url);
    }
  }
}

export const assetManager = new AssetManagerImpl();

if (typeof window !== 'undefined') {
  void assetManager.init();
}

export function useAssetManifestReady(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    void assetManager.init();
    return assetManager.subscribe(() => setTick((t) => t + 1));
  }, []);
  return tick;
}

let tintCanvas: HTMLCanvasElement | null = null;
let tintCtx: CanvasRenderingContext2D | null = null;

function getTintBuffer(
  w: number,
  h: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!tintCanvas) {
    tintCanvas = document.createElement('canvas');
    tintCtx = tintCanvas.getContext('2d');
  }
  if (!tintCtx) return null;
  if (tintCanvas.width !== w || tintCanvas.height !== h) {
    tintCanvas.width = w;
    tintCanvas.height = h;
  }
  return { canvas: tintCanvas, ctx: tintCtx };
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  loaded: LoadedSprite,
  anim: SpriteAnim,
  dir: SpriteDir,
  frameIdx: number,
  destX: number,
  destY: number,
  destSize: number,
  opts?: { flipX?: boolean; tint?: string; alpha?: number }
): void {
  const { meta, image } = loaded;
  let sx = 0;
  let sy = 0;

  if (meta.format === 'hd2d_strip') {
    const poses = meta.poses ?? ['idle', 'attack', 'cast', 'hurt'];
    let idx = poses.indexOf(anim);
    if (idx < 0) idx = 0;
    sx = idx * meta.frameW;
    sy = 0;
  } else {
    const rows = meta.rows ?? {};
    const animInfo =
      rows[anim] ??
      (anim === 'idle' ? rows.walk : undefined) ??
      rows.walk ??
      Object.values(rows)[0];
    if (!animInfo) return;
    const col = anim === 'idle' ? 0 : Math.max(0, Math.floor(frameIdx)) % Math.max(1, animInfo.frames);
    const dirRow = animInfo.directional ? LPC_DIR_OFFSET[dir] ?? 2 : 0;
    sx = col * meta.frameW;
    sy = (animInfo.startRow + dirRow) * meta.frameH;
  }

  let source: CanvasImageSource = image;
  let srcX = sx;
  let srcY = sy;

  if (opts?.tint) {
    const buf = getTintBuffer(meta.frameW, meta.frameH);
    if (buf) {
      const bc = buf.ctx;
      bc.clearRect(0, 0, meta.frameW, meta.frameH);
      bc.globalCompositeOperation = 'source-over';
      bc.globalAlpha = 1;
      bc.imageSmoothingEnabled = !meta.pixelated;
      bc.drawImage(image, sx, sy, meta.frameW, meta.frameH, 0, 0, meta.frameW, meta.frameH);
      bc.globalCompositeOperation = 'source-atop';
      bc.globalAlpha = 0.65;
      bc.fillStyle = opts.tint;
      bc.fillRect(0, 0, meta.frameW, meta.frameH);
      bc.globalCompositeOperation = 'source-over';
      bc.globalAlpha = 1;
      source = buf.canvas;
      srcX = 0;
      srcY = 0;
    }
  }

  ctx.save();
  ctx.imageSmoothingEnabled = !meta.pixelated;
  if (!meta.pixelated) {
    ctx.imageSmoothingQuality = 'high';
  }
  if (opts?.alpha !== undefined) {
    ctx.globalAlpha = opts.alpha;
  }

  const drawW = destSize;
  const drawH = destSize * (meta.frameH / meta.frameW);
  if (opts?.flipX) {
    ctx.translate(destX, destY);
    ctx.scale(-1, 1);
    ctx.drawImage(
      source,
      srcX,
      srcY,
      meta.frameW,
      meta.frameH,
      -drawW * meta.anchorX,
      -drawH * meta.anchorY,
      drawW,
      drawH
    );
  } else {
    ctx.drawImage(
      source,
      srcX,
      srcY,
      meta.frameW,
      meta.frameH,
      destX - drawW * meta.anchorX,
      destY - drawH * meta.anchorY,
      drawW,
      drawH
    );
  }
  ctx.restore();
}
