# Márciusi Szikra

An offline-installable **1848 Hungarian Revolution** tactical JRPG PWA built for learning Hungarian (`A1 → B2+`) on Android (Pixel 6) and desktop browsers.

## Highlights

- **Interactive Hungarian learning:** Long-press any word (desktop: right-click or `Shift+click`) for an instant contextual gloss, morpheme breakdown, and pronunciation, then tap **`Még`** for full sentence grammar analysis.
- **Szótár & SRS flashcards:** Save words encountered in dialogue, signs, skills, and combat logs, and review them offline with spaced repetition.
- **8 historically aligned Pest–Buda maps:** From *Pilvax Kávéház* across *Belváros*, *Egyetem tér*, *Landerer-nyomda*, *Nemzeti Múzeum*, *Hajóhíd*, and *Budai Vár* to *Nemzeti Színház*, paired with an interactive 1850 North-Up map (`Térkép`).
- **Tactical AT-bar combat:** *Trails*-inspired 8×6 grid combat with turn bonuses, casts/impedes, S-Breaks, past-actions timeline, 5 playable heroes (including hidden recruit **Laborfalvi Róza**), and boss encounters.
- **Offline-first PWA:** Bundled subsets of EB Garamond, Noto Sans, and JetBrains Mono (`latin` + `latin-ext`), compressed WebP art, and automatic service-worker precaching.

## Development

```bash
npm install
npm run dev        # Start local dev server (exposed on LAN via --host)
npm run typecheck  # TypeScript check
npm test           # Run Vitest unit & corpus validation tests
npm run build      # Typecheck + production PWA build into dist/
```

## Deploy to GitHub Pages

1. Push this repository to GitHub (e.g. `https://github.com/ablot/<repo-name>`).
2. In GitHub, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. The included workflow ([`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)) automatically typechecks, tests, builds, and publishes `dist/` on every push to `main` (or manual `workflow_dispatch`).
   - Because `vite.config.ts` uses `base: './'`, the built app works cleanly at `https://ablot.github.io/<repo-name>/` with no extra path config.

## Install on Pixel 6 (Offline PWA)

1. Open your GitHub Pages HTTPS URL (`https://ablot.github.io/<repo-name>/`) in **Chrome** on Pixel 6.
2. Open Chrome's `⋮` menu and tap **Install app** (or **Add to Home screen**).
3. Launch **Márciusi Szikra** from your home screen — once loaded online once, all maps, portraits, fonts, and audio work completely offline.

## Attribution & Licenses

- Original code, scripts, and Hungarian pedagogical corpus are released under the **MIT License** — see [`LICENSE`](LICENSE) for full details and third-party asset license boundaries (including **CC-BY-SA 3.0 / GPL 3.0** for modified LPC spritesheets).
- Detailed texture, spritesheet, portrait, and archival map credits are in [`public/CREDITS.md`](public/CREDITS.md).
- Universal LPC Spritesheet author attributions are in [`public/assets/licenses/LPC_CREDITS.csv`](public/assets/licenses/LPC_CREDITS.csv).
