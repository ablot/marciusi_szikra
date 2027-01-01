#!/usr/bin/env python3
"""Download CC0 PBR textures (Poly Haven), bake directional relief, grade to 1848 Pest-Buda palette,
and build crisp WebP overworld atlases + 256x256 battle terrain textures."""
from __future__ import annotations

import io
import json
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public"
OW_DIR = PUBLIC / "assets" / "overworld"
BT_DIR = PUBLIC / "assets" / "battle" / "terrain"
CACHE_DIR = ROOT / "scripts" / "art" / "_tmp_build" / "pbr"
MANIFEST_PATH = PUBLIC / "assets" / "manifest.json"

POLYHAVEN_TEXTURES = {
    "cobble": "cobblestone_floor_09",
    "flagstone": "rock_tile_floor",
    "planks": "brown_planks_03",
    "mud": "red_dirt_mud_01",
    "brick": "red_brick",
    "stone_wall": "castle_brick_02_red",
    "plaster": "plastered_wall_02",
    "wood_floor": "wood_floor_deck",
}

FALLBACK_SLUGS = {
    "flagstone": ["stone_tiles_02", "cobblestone_05", "paving_stones_02"],
    "stone_wall": ["medieval_blocks_03", "stone_wall_04", "brick_wall_001"],
    "wood_floor": ["wood_planks_grey", "dark_wooden_planks", "brown_planks_03"],
    "brick": ["brick_wall_001", "red_brick_03"],
    "plaster": ["white_plaster_02", "painted_plaster_wall"],
}


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "marciusi-szikra-art-builder/1.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "marciusi-szikra-art-builder/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def download_polyhaven_maps(key: str, slug: str) -> dict[str, Image.Image]:
    """Download 1K Diffuse (+ AO + nor_gl when available) from Poly Haven CC0 API."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    candidates = [slug] + FALLBACK_SLUGS.get(key, [])
    data = None
    used_slug = None
    for s in candidates:
        try:
            d = fetch_json(f"https://api.polyhaven.com/files/{s}")
            if "Diffuse" in d:
                data = d
                used_slug = s
                break
        except Exception as e:
            print(f"  [skip] {s}: {e}")
    if not data or not used_slug:
        print(f"  [fallback] synthesizing {key}")
        return {"Diffuse": synth_texture(key, 512)}

    maps: dict[str, Image.Image] = {}
    for ch in ("Diffuse", "AO", "nor_gl"):
        if ch not in data:
            continue
        res_block = data[ch].get("1k") or data[ch].get("2k")
        if not res_block:
            continue
        fmt_info = res_block.get("jpg") or res_block.get("png")
        if not fmt_info or "url" not in fmt_info:
            continue
        local_p = CACHE_DIR / f"{used_slug}_{ch}.jpg"
        if not local_p.exists():
            try:
                raw = fetch_bytes(fmt_info["url"])
                local_p.write_bytes(raw)
            except Exception as e:
                print(f"  [warn] {used_slug} {ch}: {e}")
                continue
        maps[ch] = Image.open(local_p).convert("RGB")
    print(f"  [OK] {key} <- Poly Haven '{used_slug}' ({list(maps.keys())})")
    return maps


def synth_texture(key: str, size: int = 512) -> Image.Image:
    """Clean procedural fallback tile if a specific Poly Haven slug is unreachable."""
    rng = np.random.default_rng(abs(hash(key)) % 99999)
    base_colors = {
        "cobble": (90, 96, 108),
        "flagstone": (118, 114, 106),
        "planks": (122, 92, 62),
        "mud": (84, 68, 50),
        "brick": (126, 78, 58),
        "stone_wall": (82, 84, 92),
        "plaster": (214, 198, 165),
        "wood_floor": (108, 68, 44),
    }
    bc = np.array(base_colors.get(key, (110, 100, 90)), dtype=np.float32)
    noise = rng.normal(0, 11, (size, size, 1))
    arr = np.clip(bc + noise, 0, 255).astype(np.uint8)
    img = Image.fromarray(arr, "RGB")
    d = ImageDraw.Draw(img)
    if key in ("cobble", "flagstone", "brick", "stone_wall"):
        step_y = 64 if key in ("flagstone", "stone_wall") else 48
        step_x = 96 if key in ("flagstone", "stone_wall") else 64
        for y in range(0, size, step_y):
            off = (step_x // 2) if (y // step_y) % 2 else 0
            d.line([(0, y), (size, y)], fill=(38, 30, 24), width=3)
            for x in range(-off, size, step_x):
                d.line([(x, y), (x, y + step_y)], fill=(38, 30, 24), width=3)
    elif key in ("planks", "wood_floor"):
        for y in range(0, size, 48):
            d.line([(0, y), (size, y)], fill=(42, 26, 16), width=3)
    return img


def bake_pbr_relief(maps: dict[str, Image.Image]) -> Image.Image:
    """Multiply Albedo by AO^0.75 and directional top-left Normal lighting."""
    diff = np.array(maps["Diffuse"].resize((512, 512), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    if "AO" in maps:
        ao = np.array(maps["AO"].resize((512, 512), Image.Resampling.LANCZOS).convert("L"), dtype=np.float32) / 255.0
        diff *= np.power(np.clip(ao, 0.15, 1.0), 0.72)[..., None]
    if "nor_gl" in maps:
        nor = np.array(maps["nor_gl"].resize((512, 512), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
        nx, ny, nz = nor[..., 0] * 2 - 1, nor[..., 1] * 2 - 1, nor[..., 2] * 2 - 1
        lx, ly, lz = -0.35, -0.68, 0.64
        norm = np.sqrt(lx * lx + ly * ly + lz * lz)
        dot = np.clip((nx * lx + ny * ly + nz * lz) / norm, 0.0, 1.0)
        shade = 0.72 + 0.44 * dot
        diff *= shade[..., None]
    return Image.fromarray(np.clip(diff * 255.0, 0, 255).astype(np.uint8), "RGB")


def grade_1848(img: Image.Image, sat: float = 0.78, contrast: float = 1.08, tint: tuple[float, float, float] = (1.0, 0.98, 0.94), bias: tuple[float, float, float] = (0, 0, 0)) -> Image.Image:
    """Stylize photographic PBR into warm painted Trails-in-the-Sky 1848 tones."""
    im = ImageEnhance.Color(img).enhance(sat)
    im = ImageEnhance.Contrast(im).enhance(contrast)
    arr = np.array(im, dtype=np.float32)
    arr[..., 0] = arr[..., 0] * tint[0] + bias[0]
    arr[..., 1] = arr[..., 1] * tint[1] + bias[1]
    arr[..., 2] = arr[..., 2] * tint[2] + bias[2]
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")


def make_variants(baked: Image.Image, tile_px: int = 48) -> list[Image.Image]:
    """Extract 4 non-repeating painterly 48x48 variants from a 512x512 baked surface."""
    smooth = baked.resize((192, 192), Image.Resampling.LANCZOS).filter(ImageFilter.MedianFilter(3))
    coords = [(0, 0), (96, 0), (0, 96), (96, 96)]
    variants = []
    for cx, cy in coords:
        crop = smooth.crop((cx, cy, cx + 96, cy + 96)).resize((tile_px, tile_px), Image.Resampling.LANCZOS)
        crop = crop.filter(ImageFilter.UnsharpMask(radius=0.8, percent=70, threshold=3))
        variants.append(crop)
    return variants


def paste_extruded(atlas: Image.Image, tile: Image.Image, gx: int, gy: int, size: int = 48) -> dict:
    """Paste tile at grid slot (gx, gy) with 1px extruded gutter (50px stride)."""
    stride = size + 2
    ox = gx * stride + 1
    oy = gy * stride + 1
    t = tile.convert("RGBA")
    atlas.paste(t, (ox, oy))
    # Extrude 4 edges to eliminate seam bleed on fractional DPR/scroll
    top = t.crop((0, 0, size, 1))
    bot = t.crop((0, size - 1, size, size))
    left = t.crop((0, 0, 1, size))
    right = t.crop((size - 1, 0, size, size))
    atlas.paste(top, (ox, oy - 1))
    atlas.paste(bot, (ox, oy + size))
    atlas.paste(left, (ox - 1, oy))
    atlas.paste(right, (ox + size, oy))
    return {"x": ox, "y": oy, "w": size, "h": size}


def draw_cafe_table() -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Contact shadow
    d.ellipse((6, 28, 42, 44), fill=(20, 12, 8, 95))
    # Pedestal & legs
    d.rectangle((21, 24, 27, 36), fill="#2A1810", outline="#160C08")
    d.line((15, 37, 33, 37), fill="#2A1810", width=3)
    # Brass rim + cream marble top
    d.ellipse((7, 11, 41, 31), fill="#8B6B38", outline="#231710", width=2)
    d.ellipse((9, 13, 39, 29), fill="#EFE6D2", outline="#C8B99B", width=1)
    # Porcelain coffee cup & saucer
    d.ellipse((18, 17, 26, 22), fill="#D4C7B0")
    d.ellipse((19, 16, 25, 20), fill="#FFFFFF", outline="#6E5A44")
    d.ellipse((20, 17, 24, 19), fill="#3B2314")
    # Small folded newspaper
    d.polygon([(27, 19), (35, 17), (36, 22), (28, 24)], fill="#F8F3E6", outline="#5C4838")
    return im


def draw_market_stall(color_main: str = "#CD2A3E") -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((4, 34, 44, 46), fill=(18, 12, 8, 100))
    # Wooden counter
    d.rectangle((6, 24, 42, 39), fill="#6E462A", outline="#231710", width=2)
    d.rectangle((8, 22, 40, 27), fill="#A07248", outline="#231710", width=1)
    # Goods baskets (bread/apples)
    d.ellipse((10, 20, 18, 25), fill="#D9A35B", outline="#4A3220")
    d.ellipse((20, 20, 28, 25), fill="#C94B43", outline="#4A1A16")
    d.ellipse((30, 20, 38, 25), fill="#5C8A5E", outline="#243825")
    # Poles
    d.rectangle((7, 8, 9, 25), fill="#3D2618")
    d.rectangle((39, 8, 41, 25), fill="#3D2618")
    # Striped canvas awning
    for i in range(6):
        c = color_main if i % 2 == 0 else "#F8F3E6"
        x0 = 4 + i * 7
        d.polygon([(x0, 6), (x0 + 7, 6), (x0 + 6, 17), (x0 - 1, 17)], fill=c)
        d.chord((x0 - 1, 14, x0 + 6, 20), 0, 180, fill=c, outline="#231710")
    d.rectangle((3, 5, 45, 7), fill="#231710")
    return im


def draw_iron_bench() -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((5, 31, 43, 42), fill=(18, 12, 8, 85))
    # Back slats
    d.rectangle((7, 16, 41, 20), fill="#7A4F30", outline="#231710", width=1)
    d.rectangle((7, 21, 41, 25), fill="#6A4328", outline="#231710", width=1)
    # Seat
    d.rectangle((5, 27, 43, 32), fill="#8B5E3A", outline="#231710", width=1)
    # Wrought-iron legs
    for lx in (9, 37):
        d.rectangle((lx, 15, lx + 3, 38), fill="#262C34")
    return im


def draw_crate_cluster() -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((5, 31, 43, 44), fill=(16, 10, 6, 95))
    # Back crate
    d.rectangle((10, 12, 34, 34), fill="#7C5332", outline="#231710", width=2)
    d.line((10, 12, 34, 34), fill="#4E311A", width=2)
    d.line((34, 12, 10, 34), fill="#4E311A", width=2)
    # Front barrel/bundle
    d.rectangle((24, 21, 42, 38), fill="#5C3B24", outline="#231710", width=2)
    d.line((24, 26, 42, 26), fill="#2A2E34", width=2)
    d.line((24, 33, 42, 33), fill="#2A2E34", width=2)
    # Cream broadsheet stack
    d.rectangle((12, 25, 26, 36), fill="#EFE6D2", outline="#5C4838", width=1)
    return im


def draw_tree_hedge() -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((8, 34, 40, 45), fill=(15, 10, 6, 85))
    d.rectangle((21, 26, 27, 40), fill="#4E3320", outline="#231710")
    for cx, cy, r, col in [
        (24, 20, 14, "#2F4A36"),
        (16, 23, 10, "#3A5A40"),
        (32, 22, 10, "#38563E"),
        (24, 14, 11, "#4E7352"),
        (20, 15, 6, "#668A62"),
    ]:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col)
    return im


def draw_gas_lamp() -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((15, 36, 33, 44), fill=(15, 10, 6, 90))
    d.rectangle((22, 17, 26, 40), fill="#242930", outline="#101318")
    d.rectangle((19, 36, 29, 41), fill="#2E343C", outline="#101318")
    d.polygon([(18, 17), (30, 17), (28, 8), (20, 8)], fill="#F8D27A", outline="#242930")
    d.ellipse((20, 10, 28, 16), fill="#FFF6D2")
    d.polygon([(17, 8), (31, 8), (24, 3)], fill="#242930")
    return im


def draw_brazier() -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((12, 33, 36, 43), fill=(15, 8, 5, 105))
    d.rectangle((21, 24, 27, 38), fill="#2A282B", outline="#111")
    d.polygon([(13, 18), (35, 18), (30, 28), (18, 28)], fill="#353238", outline="#111")
    # Flames
    d.polygon([(16, 18), (20, 8), (24, 15), (27, 5), (32, 18)], fill="#E05A1E")
    d.polygon([(19, 18), (23, 10), (26, 16), (29, 10), (30, 18)], fill="#F8C44F")
    return im


def draw_theater_curtain_seat() -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((7, 32, 41, 43), fill=(18, 8, 8, 95))
    d.rectangle((8, 12, 40, 36), fill="#7A1D2E", outline="#231010", width=2)
    d.rectangle((10, 14, 38, 20), fill="#9E2A3D")
    d.rectangle((6, 23, 12, 36), fill="#C89A42", outline="#3A2510")
    d.rectangle((36, 23, 42, 36), fill="#C89A42", outline="#3A2510")
    d.rectangle((12, 26, 36, 34), fill="#B52B40", outline="#F0CA72")
    return im


def draw_stanhope_press() -> Image.Image:
    """2x2 (96x96) hero prop composite of a 19th-century Stanhope iron printing press."""
    im = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Shadow
    d.ellipse((8, 66, 88, 90), fill=(16, 10, 6, 110))
    # Heavy stone/oak plinth base
    d.rectangle((14, 62, 82, 82), fill="#4E3320", outline="#1B110C", width=2)
    d.rectangle((16, 56, 80, 66), fill="#6B472D", outline="#1B110C", width=2)
    # Iron frame uprights & sweeping Stanhope arch
    d.rectangle((20, 20, 30, 62), fill="#2E323A", outline="#14161A", width=2)
    d.rectangle((66, 20, 76, 62), fill="#2E323A", outline="#14161A", width=2)
    d.pieslice((16, 6, 80, 48), 180, 360, fill="#383D47", outline="#14161A", width=2)
    d.rectangle((20, 22, 76, 30), fill="#484E5A", outline="#14161A", width=2)
    # Brass screw & lever handle
    d.rectangle((44, 18, 52, 44), fill="#C89A42", outline="#2A1E0A", width=2)
    d.line((52, 34, 84, 24), fill="#1E2026", width=5)
    d.ellipse((80, 20, 90, 30), fill="#C89A42", outline="#1B110C", width=2)
    # Printing bed & fresh cream broadsheet ("Nemzeti dal")
    d.rectangle((26, 44, 70, 58), fill="#525864", outline="#1B110C", width=2)
    d.rectangle((32, 46, 64, 55), fill="#F8F3E6", outline="#5C4838", width=1)
    for ly in (48, 50, 52):
        d.line((35, ly, 60, ly), fill="#231710", width=1)
    # Stack of finished broadsheets at front-right
    d.rectangle((62, 66, 86, 80), fill="#EFE5CD", outline="#4A3828", width=1)
    d.rectangle((64, 62, 84, 68), fill="#FFFFFF", outline="#4A3828", width=1)
    return im


def draw_chest(open_state: bool = False) -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((8, 32, 40, 42), fill=(15, 10, 6, 100))
    d.rectangle((10, 20, 38, 37), fill="#7A4C22" if not open_state else "#56381C", outline="#231710", width=2)
    if open_state:
        d.rectangle((10, 11, 38, 20), fill="#4E3118", outline="#231710", width=2)
        d.rectangle((13, 21, 35, 25), fill="#26170D")
    else:
        d.rectangle((10, 15, 38, 22), fill="#9A622E", outline="#231710", width=2)
        d.rectangle((16, 15, 20, 37), fill="#C89A42")
        d.rectangle((28, 15, 32, 37), fill="#C89A42")
        d.rectangle((21, 22, 27, 29), fill="#F0CA72", outline="#231710", width=1)
    return im


def draw_notice_board() -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((10, 35, 38, 43), fill=(15, 10, 6, 85))
    d.rectangle((13, 28, 17, 40), fill="#4E311C")
    d.rectangle((31, 28, 35, 40), fill="#4E311C")
    d.rectangle((8, 9, 40, 31), fill="#6A4224", outline="#231710", width=2)
    d.rectangle((12, 12, 26, 27), fill="#F8F3E6", outline="#5C4838")
    d.rectangle((28, 14, 37, 25), fill="#EFE5CD", outline="#5C4838")
    for ly in (15, 18, 21, 24):
        d.line((14, ly, 24, ly), fill="#231710", width=1)
    # Red wax seal / tricolor corner
    d.ellipse((21, 22, 25, 26), fill="#CD2A3E")
    return im


def draw_brass_key() -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((10, 16, 24, 30), fill="#F0CA72", outline="#231710", width=2)
    d.ellipse((14, 20, 20, 26), fill=(0, 0, 0, 0), outline="#231710", width=2)
    d.rectangle((23, 21, 39, 25), fill="#F0CA72", outline="#231710", width=2)
    d.rectangle((32, 25, 35, 30), fill="#F0CA72", outline="#231710", width=1)
    d.rectangle((36, 25, 39, 29), fill="#F0CA72", outline="#231710", width=1)
    return im


def draw_wall_tile(base: Image.Image, trim_color: str, accent: str | None = None, window: bool = False, bars: bool = False, column: bool = False, velvet: bool = False) -> Image.Image:
    """Create a rich 48x48 2.5D top-down RPG wall facade tile from a graded CC0 base."""
    im = base.resize((48, 48), Image.Resampling.LANCZOS).convert("RGBA")
    d = ImageDraw.Draw(im)
    # Cornice / top cap
    d.rectangle((0, 0, 47, 8), fill=trim_color)
    d.rectangle((0, 8, 47, 10), fill=(24, 16, 12, 175))
    # Lower shadow plinth
    d.rectangle((0, 41, 47, 47), fill=(18, 12, 10, 130))
    if velvet:
        d.rectangle((0, 0, 47, 47), fill=(122, 24, 42, 175))
        for x in range(4, 48, 8):
            d.line((x, 10, x, 46), fill=(80, 12, 24, 160), width=2)
        d.rectangle((0, 0, 47, 6), fill="#C89A42")
        d.rectangle((0, 6, 47, 9), fill="#8B6826")
    if window:
        d.rectangle((14, 15, 33, 35), fill="#263140", outline="#231710", width=2)
        # Subtle warm interior light glow
        d.rectangle((16, 17, 31, 33), fill="#52657A")
        d.rectangle((17, 18, 22, 24), fill="#B89152")
        d.line((23, 15, 23, 35), fill="#231710", width=2)
        d.line((14, 25, 33, 25), fill="#231710", width=2)
        d.rectangle((12, 35, 35, 38), fill=trim_color, outline="#231710", width=1)
    if bars:
        d.rectangle((12, 14, 35, 36), fill="#121418", outline="#231710", width=2)
        for bx in range(16, 34, 4):
            d.line((bx, 14, bx, 36), fill="#6B7280", width=2)
        d.line((12, 24, 35, 24), fill="#4B5563", width=2)
    if column:
        d.rectangle((16, 4, 31, 44), fill="#EAE0CA", outline="#5C5346", width=1)
        for cx in (19, 23, 27):
            d.line((cx, 6, cx, 42), fill="#C7BCA4", width=1)
        d.rectangle((13, 4, 34, 10), fill="#F2EAD8", outline="#5C5346")
        d.rectangle((13, 39, 34, 45), fill="#CFC4AE", outline="#5C5346")
    if accent:
        d.rectangle((0, 0, 47, 2), fill=accent)
    return im


def main() -> None:
    OW_DIR.mkdir(parents=True, exist_ok=True)
    BT_DIR.mkdir(parents=True, exist_ok=True)

    print("Downloading & baking CC0 Poly Haven PBR textures...")
    raw: dict[str, dict[str, Image.Image]] = {}
    baked: dict[str, Image.Image] = {}
    for key, slug in POLYHAVEN_TEXTURES.items():
        maps = download_polyhaven_maps(key, slug)
        raw[key] = maps
        baked[key] = bake_pbr_relief(maps)

    # 1. Export 4 battle ground textures (256x256 WebP)
    battle_grades = {
        "cobble": grade_1848(baked["cobble"], sat=0.58, contrast=1.08, tint=(0.86, 0.90, 0.98)),
        "flagstone": grade_1848(baked["flagstone"], sat=0.65, contrast=1.05, tint=(0.98, 0.94, 0.86)),
        "planks": grade_1848(baked["planks"], sat=0.78, contrast=1.08, tint=(0.96, 0.84, 0.72)),
        "mud": grade_1848(baked["mud"], sat=0.68, contrast=1.10, tint=(0.88, 0.80, 0.68)),
    }
    manifest = json.loads(MANIFEST_PATH.read_text("utf-8")) if MANIFEST_PATH.exists() else {"version": 1}
    manifest.setdefault("battleTerrain", {})
    manifest.setdefault("overworldAtlases", {})

    for name, img in battle_grades.items():
        out = BT_DIR / f"{name}.webp"
        img.resize((256, 256), Image.Resampling.LANCZOS).save(out, "WEBP", quality=82, method=6)
        manifest["battleTerrain"][name] = f"./assets/battle/terrain/{name}.webp"
        print(f"  battle terrain: {out.name} ({out.stat().st_size // 1024} KB)")

    # 2. Build CC0 terrain atlas (512x512, 48x48 tiles w/ 1px gutters = 50px stride -> 10x10 slots)
    atlas_t = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    t_rects: dict[str, dict] = {}
    terrain_defs = {
        "cobble_wet": grade_1848(baked["cobble"], sat=0.62, contrast=1.16, tint=(0.84, 0.90, 1.0), bias=(-10, -8, -4)),
        "cobble_alley": grade_1848(baked["cobble"], sat=0.55, contrast=1.14, tint=(0.66, 0.70, 0.78)),
        "flagstone_egy": grade_1848(baked["flagstone"], sat=0.62, contrast=1.08, tint=(0.96, 0.94, 0.88)),
        "flagstone_buda": grade_1848(baked["flagstone"], sat=0.52, contrast=1.14, tint=(0.72, 0.76, 0.84), bias=(-8, -6, -2)),
        "wood_mahogany": grade_1848(baked["wood_floor"], sat=0.88, contrast=1.10, tint=(0.98, 0.68, 0.48), bias=(-8, -14, -14)),
        "wood_theater": grade_1848(baked["wood_floor"], sat=0.90, contrast=1.08, tint=(1.08, 0.82, 0.56)),
        "bridge_oak": grade_1848(baked["planks"], sat=0.82, contrast=1.14, tint=(0.96, 0.80, 0.62)),
        "carpet_crimson": grade_1848(baked["plaster"], sat=0.90, contrast=1.04, tint=(0.62, 0.14, 0.18)),
    }
    row_idx = 0
    for name, img in terrain_defs.items():
        for vi, var_tile in enumerate(make_variants(img, 48)):
            t_rects[f"{name}_{vi}"] = paste_extruded(atlas_t, var_tile, vi, row_idx, 48)
        row_idx += 1

    out_t = OW_DIR / "atlas_terrain_cc0.webp"
    atlas_t.save(out_t, "WEBP", quality=86, alpha_quality=95, method=6)
    manifest["overworldAtlases"]["terrain"] = {
        "url": "./assets/overworld/atlas_terrain_cc0.webp",
        "width": 512,
        "height": 512,
        "pixelated": False,
        "tiles": t_rects,
    }
    print(f"  atlas: {out_t.name} ({out_t.stat().st_size // 1024} KB)")

    # 3. Build architecture atlas (512x512)
    atlas_a = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    a_rects: dict[str, dict] = {}
    ochre = grade_1848(baked["plaster"], sat=0.85, contrast=1.05, tint=(0.95, 0.80, 0.54))
    cream = grade_1848(baked["plaster"], sat=0.62, contrast=1.04, tint=(1.02, 0.94, 0.78))
    brick = grade_1848(baked["brick"], sat=0.72, contrast=1.12, tint=(0.82, 0.66, 0.56))
    ashlar = grade_1848(baked["stone_wall"], sat=0.45, contrast=1.16, tint=(0.70, 0.74, 0.82))
    mahog = grade_1848(baked["wood_floor"], sat=0.85, contrast=1.10, tint=(0.56, 0.34, 0.24))

    walls = [
        ("wall_pilvax_0", draw_wall_tile(mahog, "#70422D", "#C89A42")),
        ("wall_pilvax_1", draw_wall_tile(mahog, "#70422D", "#C89A42", window=True)),
        ("wall_pest_ochre_0", draw_wall_tile(ochre, "#B89558", "#EFE5CD")),
        ("wall_pest_ochre_1", draw_wall_tile(ochre, "#B89558", "#EFE5CD", window=True)),
        ("wall_pest_cream_0", draw_wall_tile(cream, "#C7B694", "#F8F3E6")),
        ("wall_pest_cream_1", draw_wall_tile(cream, "#C7B694", "#F8F3E6", window=True)),
        ("wall_museum_col", draw_wall_tile(cream, "#CFC3AB", "#F8F3E6", column=True)),
        ("wall_nyomda_brick_0", draw_wall_tile(brick, "#5C4434", "#8F7159")),
        ("wall_nyomda_brick_1", draw_wall_tile(brick, "#5C4434", "#8F7159", window=True)),
        ("wall_buda_0", draw_wall_tile(ashlar, "#626873", "#9BA3B0")),
        ("wall_buda_bars", draw_wall_tile(ashlar, "#626873", "#9BA3B0", bars=True)),
        ("wall_theater", draw_wall_tile(mahog, "#C89A42", "#F0CA72", velvet=True)),
    ]
    for idx, (wname, wt) in enumerate(walls):
        a_rects[wname] = paste_extruded(atlas_a, wt, idx % 8, idx // 8, 48)

    out_a = OW_DIR / "atlas_architecture.webp"
    atlas_a.save(out_a, "WEBP", quality=86, alpha_quality=95, method=6)
    manifest["overworldAtlases"]["architecture"] = {
        "url": "./assets/overworld/atlas_architecture.webp",
        "width": 512,
        "height": 512,
        "pixelated": False,
        "tiles": a_rects,
    }
    print(f"  atlas: {out_a.name} ({out_a.stat().st_size // 1024} KB)")

    # 4. Build props atlas (512x512, crisp pixel-art / hand-tuned 1848 props + 2x2 Stanhope press)
    atlas_p = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    p_rects: dict[str, dict] = {}
    props = [
        ("cafe_table", draw_cafe_table()),
        ("market_red", draw_market_stall("#CD2A3E")),
        ("market_green", draw_market_stall("#436F4D")),
        ("iron_bench", draw_iron_bench()),
        ("crates", draw_crate_cluster()),
        ("tree", draw_tree_hedge()),
        ("gas_lamp", draw_gas_lamp()),
        ("brazier", draw_brazier()),
        ("theater_seat", draw_theater_curtain_seat()),
        ("chest_closed", draw_chest(False)),
        ("chest_open", draw_chest(True)),
        ("notice_board", draw_notice_board()),
        ("brass_key", draw_brass_key()),
    ]
    for idx, (pname, pt) in enumerate(props):
        p_rects[pname] = paste_extruded(atlas_p, pt, idx % 8, idx // 8, 48)

    # 2x2 Stanhope Press at (0, 152) -> 96x96
    press = draw_stanhope_press()
    atlas_p.paste(press, (2, 152))
    p_rects["stanhope_press"] = {"x": 2, "y": 152, "w": 96, "h": 96}

    out_p = OW_DIR / "atlas_props.webp"
    atlas_p.save(out_p, "WEBP", lossless=True, method=6)
    manifest["overworldAtlases"]["props"] = {
        "url": "./assets/overworld/atlas_props.webp",
        "width": 512,
        "height": 512,
        "pixelated": False,
        "tiles": p_rects,
    }
    print(f"  atlas: {out_p.name} ({out_p.stat().st_size // 1024} KB)")

    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", "utf-8")
    print("Overworld & battle terrain atlases registered in", MANIFEST_PATH)


if __name__ == "__main__":
    main()
