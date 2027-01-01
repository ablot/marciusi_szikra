#!/usr/bin/env python3
"""Composite 19 authentic 1848 Universal LPC spritesheets (CC-BY-SA 3.0) into compact lossless WebPs.

Supports the modern LiberatedPixelCup repo layout (single base PNGs recolored cleanly by luminance ramp
+ per-color PNGs where present), keeps exact attributions in `public/assets/licenses/LPC_CREDITS.csv`,
and stamps a crisp 3x3 Hungarian tricolor kokárda onto patriot chests.
"""
from __future__ import annotations

import csv
import io
import json
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public"
OUT_DIR = PUBLIC / "assets" / "sprites" / "overworld"
CREDITS_MASTER = ROOT / "scripts" / "art" / "_tmp_build" / "lpc_credits_master.csv"
CREDITS_OUT = PUBLIC / "assets" / "licenses" / "LPC_CREDITS.csv"
CACHE_DIR = ROOT / "scripts" / "art" / "_tmp_build" / "lpc_layers"
MANIFEST_PATH = PUBLIC / "assets" / "manifest.json"
RAW_BASE = "https://raw.githubusercontent.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator/master/spritesheets"

FRAME = 64
MAX_COLS = 9


def load_credits_index() -> dict[str, dict]:
    idx: dict[str, dict] = {}
    if not CREDITS_MASTER.exists():
        return idx
    with CREDITS_MASTER.open("r", encoding="utf-8", errors="replace") as f:
        for row in csv.DictReader(f):
            fn = row.get("filename", "").strip()
            if fn:
                idx[fn] = row
    return idx


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def fetch_layer(rel_path: str, anim: str, color_file: str | None = None) -> tuple[Image.Image | None, str | None]:
    """Fetch `<rel_path>/<anim>.png` first (modern LPC base), else `<rel_path>/<anim>/<color_file>.png`."""
    candidates = [f"{rel_path}/{anim}.png"]
    if color_file:
        candidates.append(f"{rel_path}/{anim}/{color_file}.png")
    candidates.extend([
        f"{rel_path}/{anim}/black.png",
        f"{rel_path}/{anim}/white.png",
    ])
    seen = set()
    for c in candidates:
        if c in seen:
            continue
        seen.add(c)
        local = CACHE_DIR / c.replace("/", "__")
        if local.exists():
            try:
                return Image.open(local).convert("RGBA"), c
            except Exception:
                local.unlink(missing_ok=True)
        url = f"{RAW_BASE}/{c}"
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "marciusi-szikra/1.0"})
                with urllib.request.urlopen(req, timeout=20) as r:
                    raw = r.read()
                local.parent.mkdir(parents=True, exist_ok=True)
                local.write_bytes(raw)
                return Image.open(io.BytesIO(raw)).convert("RGBA"), c
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    break
                if attempt == 2:
                    print(f"  [WARN] HTTP {e.code} for {c}")
            except Exception as e:
                if attempt == 2:
                    print(f"  [WARN] error fetching {c}: {e}")
    return None, None


def recolor_ramp(img: Image.Image, target_hex: str) -> Image.Image:
    """Recolor a base/grayscale LPC layer to target_hex while preserving dark ink outlines and highlights."""
    tr, tg, tb = hex_to_rgb(target_hex)
    arr = np.array(img.convert("RGBA"), dtype=np.float32)
    alpha = arr[..., 3]
    lum = (0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]) / 255.0

    # Preserve near-black outlines (<0.14 lum) and gently lift midtones/highlights around target_hex
    mask = alpha > 10
    r_out = np.where(lum < 0.55, (lum / 0.55) * tr, tr + ((lum - 0.55) / 0.45) * (min(255, tr + 75) - tr))
    g_out = np.where(lum < 0.55, (lum / 0.55) * tg, tg + ((lum - 0.55) / 0.45) * (min(255, tg + 75) - tg))
    b_out = np.where(lum < 0.55, (lum / 0.55) * tb, tb + ((lum - 0.55) / 0.45) * (min(255, tb + 75) - tb))

    out = arr.copy()
    # Keep crisp dark ink untouched
    tint_mask = mask & (lum > 0.12)
    out[..., 0] = np.where(tint_mask, np.clip(r_out, 0, 255), arr[..., 0])
    out[..., 1] = np.where(tint_mask, np.clip(g_out, 0, 255), arr[..., 1])
    out[..., 2] = np.where(tint_mask, np.clip(b_out, 0, 255), arr[..., 2])
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def tint_image(img: Image.Image, sat: float = 0.94, warm: tuple[float, float, float] = (1.01, 0.98, 0.94)) -> Image.Image:
    rgb = img.convert("RGB")
    alpha = img.getchannel("A")
    rgb = ImageEnhance.Color(rgb).enhance(sat)
    arr = np.array(rgb, dtype=np.float32)
    arr[..., 0] = np.clip(arr[..., 0] * warm[0], 0, 255)
    arr[..., 1] = np.clip(arr[..., 1] * warm[1], 0, 255)
    arr[..., 2] = np.clip(arr[..., 2] * warm[2], 0, 255)
    out = Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")
    out.putalpha(alpha)
    return out


def stamp_kokarda(sheet: Image.Image, is_combat: bool) -> None:
    """Stamp a crisp 3x3 red-white-green Hungarian tricolor kokárda on patriot chests."""
    px = sheet.load()
    rows_to_stamp = [(2, 9, 34, 38), (3, 9, 33, 38)]
    if is_combat:
        rows_to_stamp.extend([(6, 7, 34, 38), (10, 6, 34, 38)])
    for row_idx, cols, dx, dy in rows_to_stamp:
        for col in range(cols):
            ox = col * FRAME + dx
            oy = row_idx * FRAME + dy
            if ox >= sheet.width - 2 or oy >= sheet.height - 2:
                continue
            if px[ox, oy][3] < 180:
                continue
            for ky in range(-1, 2):
                for kx in range(-1, 2):
                    if kx == 0 and ky == 0:
                        px[ox + kx, oy + ky] = (67, 111, 77, 255)
                    elif abs(kx) + abs(ky) == 1:
                        px[ox + kx, oy + ky] = (248, 245, 238, 255)
                    else:
                        px[ox + kx, oy + ky] = (205, 42, 62, 255)


# Layer tuple: (rel_path, color_file_hint_or_None, recolor_hex_or_None)
# None recolor keeps native LPC color (good for pre-colored skin/dress/coat files).
CHARACTERS: dict[str, dict] = {
    "petofi": {
        "combat": True, "kokarda": True,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#2E333E"),
            ("feet/boots/basic/male", None, "#241D18"),
            ("torso/clothes/longsleeve/formal/male", "white", "#F5F1E6"),
            ("torso/jacket/frock/male", "black", None),
            ("beards/mustache/french", None, "#2B1D14"),
            ("hair/messy1/adult", None, "#2B1D14"),
        ],
    },
    "julia": {
        "combat": True, "kokarda": True,
        "layers": [
            ("body/bodies/female", None, None),
            ("head/heads/human/female", None, None),
            ("hair/wavy/adult/bg", None, "#4A2E1E"),
            ("feet/shoes/basic/thin", None, "#241B18"),
            ("legs/skirts/plain/thin", "forest", "#3B5641"),
            ("torso/clothes/blouse_longsleeve/female", "white", "#F5F0E6"),
            ("dress/bodice/female", "forest", None),
            ("neck/cravat/thin", "maroon", "#A32234"),
            ("hair/wavy/adult/fg", None, "#4A2E1E"),
        ],
    },
    "jokai": {
        "combat": True, "kokarda": True,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/formal/male", None, "#2E3540"),
            ("feet/shoes/basic/male", None, "#241D18"),
            ("torso/clothes/longsleeve/formal/male", "white", "#F5F1E6"),
            ("neck/cravat/male", "black", "#26282E"),
            ("torso/jacket/frock/male", "navy", None),
            ("beards/mustache/french", None, "#6B4E34"),
            ("hair/parted_side_bangs/adult", None, "#6B4E34"),
        ],
    },
    "vasvari": {
        "combat": True, "kokarda": True,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#342E2A"),
            ("feet/boots/basic/male", None, "#3D2A1C"),
            ("torso/clothes/longsleeve/formal/male", "white", "#F5F1E6"),
            ("neck/cravat/male", "red", "#B42A36"),
            ("torso/jacket/frock/male", "brown", None),
            ("beards/beard/trimmed", None, "#4A2D1C"),
            ("beards/mustache/chevron", None, "#4A2D1C"),
            ("hair/loose/adult", None, "#4A2D1C"),
        ],
    },
    "krenn": {
        "combat": True, "kokarda": False,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/formal/male", None, "#565E6B"),
            ("feet/boots/basic/male", None, "#1F1D1B"),
            ("torso/clothes/longsleeve/formal/male", "white", "#F4F2EE"),
            ("torso/jacket/collared/male", "white", None),
            ("neck/cravat/male", "maroon", "#8F1E2A"),
            ("beards/mustache/french", None, "#8A7152"),
            ("hat/formal/tophat/adult", "black", None),
        ],
    },
    "lederer": {
        "combat": True, "kokarda": False,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/formal/male", None, "#E9E6DF"),
            ("feet/boots/basic/male", None, "#1E1B18"),
            ("torso/jacket/frock/male", "white", None),
            ("neck/cravat/male", "red", "#B42A36"),
            ("beards/mustache/chevron", None, "#7C7A76"),
            ("hair/plain/adult", None, "#D4D2CE"),
        ],
    },
    "spicli": {
        "combat": True, "kokarda": False,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#2A2D34"),
            ("feet/boots/basic/male", None, "#1D1B1A"),
            ("torso/clothes/longsleeve/formal/male", "gray", "#2C3038"),
            ("torso/jacket/frock/male", "charcoal", None),
            ("hat/cloth/hood/adult", "charcoal", "#2E323A"),
        ],
    },
    "censor": {
        "combat": True, "kokarda": False,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/formal/male", None, "#222428"),
            ("feet/shoes/basic/male", None, "#1C1A19"),
            ("torso/clothes/longsleeve/formal/male", "white", "#F4F2EE"),
            ("torso/jacket/frock/male", "black", None),
            ("neck/cravat/male", "maroon", "#7C2026"),
            ("facial/glasses/round/adult", "brass", None),
            ("hat/formal/tophat/adult", "black", None),
        ],
    },
    "grenadier": {
        "combat": True, "kokarda": False,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#2E405C"),
            ("feet/boots/basic/male", None, "#1E1C1A"),
            ("torso/jacket/collared/male", "white", None),
            ("beards/mustache/basic", None, "#523B2A"),
            ("hat/formal/tophat/adult", "black", None),
        ],
    },
    "irinyi": {
        "combat": False, "kokarda": True,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/formal/male", None, "#333942"),
            ("feet/shoes/basic/male", None, "#241D18"),
            ("torso/clothes/longsleeve/formal/male", "white", "#F5F1E6"),
            ("torso/jacket/frock/male", "slate", None),
            ("beards/beard/trimmed", None, "#3D2B1E"),
            ("hair/parted_side_bangs/adult", None, "#3D2B1E"),
        ],
    },
    "landerer": {
        "combat": False, "kokarda": False,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/formal/male", None, "#4A3A2E"),
            ("feet/shoes/basic/male", None, "#241D18"),
            ("torso/clothes/longsleeve/formal/male", "white", "#F5F1E6"),
            ("torso/jacket/frock/male", "walnut", None),
            ("facial/glasses/round/adult", "brass", None),
            ("hair/balding/adult", None, "#8A847D"),
        ],
    },
    "tancsics": {
        "combat": False, "kokarda": True,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#3A3D42"),
            ("feet/boots/basic/male", None, "#241D18"),
            ("torso/clothes/longsleeve/longsleeve/male", "gray", "#9A968E"),
            ("torso/jacket/collared/male", "charcoal", None),
            ("beards/beard/winter/male", None, "#8A857E"),
            ("hair/parted/adult", None, "#8A857E"),
        ],
    },
    "roza": {
        "combat": True, "kokarda": True,
        "layers": [
            ("body/bodies/female", None, None),
            ("head/heads/human/female", None, None),
            ("hair/braid/adult/bg", None, "#221814"),
            ("feet/shoes/basic/thin", None, "#1F1816"),
            ("legs/skirts/plain/thin", "maroon", "#7A2034"),
            ("torso/clothes/blouse_longsleeve/female", "white", "#F5F0E6"),
            ("dress/bodice/female", "maroon", None),
            ("hair/braid/adult/fg", None, "#221814"),
        ],
    },
    "waiter": {
        "combat": False, "kokarda": False,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#222020"),
            ("feet/shoes/basic/male", None, "#1D1B1A"),
            ("torso/clothes/longsleeve/formal/male", "white", "#F5F1E6"),
            ("torso/clothes/vest/male", "black", None),
            ("torso/aprons/apron/male", "white", "#F6F3EC"),
            ("beards/mustache/french", None, "#4E3624"),
            ("hair/parted_side_bangs/adult", None, "#4E3624"),
        ],
    },
    "student": {
        "combat": False, "kokarda": True,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#564432"),
            ("feet/boots/basic/male", None, "#3B281B"),
            ("torso/clothes/longsleeve/formal/male", "white", "#F5F1E6"),
            ("torso/jacket/collared/male", "forest", None),
            ("hair/messy1/adult", None, "#6E4D30"),
        ],
    },
    "citizen": {
        "combat": False, "kokarda": False,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#585652"),
            ("feet/shoes/basic/male", None, "#3B281B"),
            ("torso/clothes/longsleeve/longsleeve/male", "tan", "#D2C09E"),
            ("torso/clothes/vest/male", "brown", None),
            ("hair/plain/adult", None, "#59412E"),
        ],
    },
    "boatman": {
        "combat": False, "kokarda": False,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#283850"),
            ("feet/boots/basic/male", None, "#221D1A"),
            ("torso/clothes/longsleeve/longsleeve/male", "bluegray", "#5E7488"),
            ("beards/beard/trimmed", None, "#563D2A"),
            ("hat/pirate/bandana/adult", "navy", "#243850"),
        ],
    },
    "hungarian_guard": {
        "combat": False, "kokarda": True,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#38523E"),
            ("feet/boots/basic/male", None, "#201B18"),
            ("torso/jacket/collared/male", "forest", None),
            ("beards/mustache/chevron", None, "#3B281A"),
            ("hat/formal/bowler/adult", "black", "#262528"),
        ],
    },
    "irinyi_janos": {
        "combat": False, "kokarda": True,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/formal/male", None, "#243438"),
            ("feet/shoes/basic/male", None, "#241D18"),
            ("torso/clothes/longsleeve/formal/male", "white", "#F5F1E6"),
            ("torso/jacket/frock/male", "slate", "#1E4644"),
            ("facial/glasses/round/adult", "brass", None),
            ("hair/parted/adult", None, "#3C2B1E"),
        ],
    },
    "kofa": {
        "combat": False, "kokarda": False,
        "layers": [
            ("body/bodies/female", None, None),
            ("head/heads/human/female", None, None),
            ("hair/braid/adult/bg", None, "#4A3322"),
            ("feet/shoes/basic/thin", None, "#241B18"),
            ("legs/skirts/plain/thin", "maroon", "#6E2D2F"),
            ("torso/clothes/blouse_longsleeve/female", "white", "#F5F0E6"),
            ("dress/bodice/female", "maroon", None),
            ("torso/aprons/apron/female", "white", "#F6F3EC"),
            ("hair/braid/adult/fg", None, "#4A3322"),
        ],
    },
    "apprentice": {
        "combat": False, "kokarda": True,
        "layers": [
            ("body/bodies/male", None, None),
            ("head/heads/human/male", None, None),
            ("legs/pants/male", None, "#5A4430"),
            ("feet/shoes/basic/male", None, "#3B281B"),
            ("torso/clothes/longsleeve/longsleeve/male", "tan", "#D6C4A2"),
            ("torso/aprons/apron/male", "tan", "#9C7A52"),
            ("hair/messy1/adult", None, "#6A3E24"),
        ],
    },
}


def build_anim_block(layers: list[tuple[str, str | None, str | None]], anim: str, used_files: set[str]) -> Image.Image | None:
    base_img: Image.Image | None = None
    for rel_path, color_hint, recolor_hex in layers:
        layer_img, used = fetch_layer(rel_path, anim, color_hint)
        if layer_img is None:
            print(f"  [WARN] missing layer {rel_path}/{anim}")
            continue
        if used:
            used_files.add(used)
        if recolor_hex:
            layer_img = recolor_ramp(layer_img, recolor_hex)
        if base_img is None:
            base_img = Image.new("RGBA", layer_img.size, (0, 0, 0, 0))
        if layer_img.size != base_img.size:
            layer_img = layer_img.crop((0, 0, min(layer_img.width, base_img.width), min(layer_img.height, base_img.height)))
            padded = Image.new("RGBA", base_img.size, (0, 0, 0, 0))
            padded.paste(layer_img, (0, 0))
            layer_img = padded
        base_img.alpha_composite(layer_img)
    return base_img


def main() -> None:
    import sys
    only = None
    if "--only" in sys.argv:
        idx = sys.argv.index("--only")
        if idx + 1 < len(sys.argv):
            only = set(sys.argv[idx + 1].split(","))

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    CREDITS_OUT.parent.mkdir(parents=True, exist_ok=True)

    credits_index = load_credits_index()
    used_credit_keys: set[str] = set()
    manifest = json.loads(MANIFEST_PATH.read_text("utf-8")) if MANIFEST_PATH.exists() else {"version": 1}
    manifest.setdefault("overworldSprites", {})

    for key, cfg in CHARACTERS.items():
        if only is not None and key not in only:
            continue
        is_combat = bool(cfg["combat"])
        rows_total = 13 if is_combat else 4
        sheet = Image.new("RGBA", (MAX_COLS * FRAME, rows_total * FRAME), (0, 0, 0, 0))
        used_files: set[str] = set()

        walk = build_anim_block(cfg["layers"], "walk", used_files)
        if walk is None:
            print(f"  [ERROR] failed walk for {key}")
            continue
        sheet.paste(walk.crop((0, 0, min(walk.width, MAX_COLS * FRAME), min(walk.height, 4 * FRAME))), (0, 0))
        anim_rows = {"walk": {"startRow": 0, "frames": 9, "directional": True}}

        if is_combat:
            sc = build_anim_block(cfg["layers"], "spellcast", used_files)
            if sc is not None:
                sheet.paste(sc.crop((0, 0, min(sc.width, 7 * FRAME), min(sc.height, 4 * FRAME))), (0, 4 * FRAME))
                anim_rows["cast"] = {"startRow": 4, "frames": 7, "directional": True}
            sl = build_anim_block(cfg["layers"], "slash", used_files)
            if sl is not None:
                sheet.paste(sl.crop((0, 0, min(sl.width, 6 * FRAME), min(sl.height, 4 * FRAME))), (0, 8 * FRAME))
                anim_rows["attack"] = {"startRow": 8, "frames": 6, "directional": True}
            hu = build_anim_block(cfg["layers"], "hurt", used_files)
            if hu is not None:
                sheet.paste(hu.crop((0, 0, min(hu.width, 6 * FRAME), min(hu.height, 1 * FRAME))), (0, 12 * FRAME))
                anim_rows["hurt"] = {"startRow": 12, "frames": 6, "directional": False}

        sheet = tint_image(sheet, sat=0.94, warm=(1.01, 0.98, 0.94))
        if cfg.get("kokarda"):
            stamp_kokarda(sheet, is_combat)

        out = OUT_DIR / f"{key}.webp"
        sheet.save(out, "WEBP", lossless=True, method=6)
        meta = {
            "key": key,
            "url": f"./assets/sprites/overworld/{key}.webp",
            "format": "lpc",
            "frameW": FRAME,
            "frameH": FRAME,
            "anchorX": 0.5,
            "anchorY": 0.90,
            "pixelated": True,
            "rows": anim_rows,
        }
        manifest["overworldSprites"][key] = meta
        if key == "grenadier":
            manifest["overworldSprites"]["officer"] = dict(meta, key="officer")
        print(f"  sprite: {out.name} ({out.stat().st_size // 1024} KB, rows={rows_total})")

        for uf in used_files:
            used_credit_keys.add(uf)
            parts = uf.split("/")
            if len(parts) >= 2:
                used_credit_keys.add("/".join(parts[:-1]) + ".png")

    if only is None:
        matched_rows = []
        seen = set()
        for ck in sorted(used_credit_keys):
            if ck in credits_index and ck not in seen:
                seen.add(ck)
                matched_rows.append(credits_index[ck])
        with CREDITS_OUT.open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=["filename", "notes", "authors", "licenses", "urls"])
            writer.writeheader()
            for r in matched_rows:
                writer.writerow({k: r.get(k, "") for k in ["filename", "notes", "authors", "licenses", "urls"]})
        print(f"Wrote {len(matched_rows)} attribution rows to {CREDITS_OUT}")

    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", "utf-8")


if __name__ == "__main__":
    main()
