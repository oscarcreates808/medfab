# MedFab

An installable Progressive Web App (PWA) for medical students that combines **Anki-style SM-2 spaced repetition** with an **Old School RuneScape mining → AI GPU fabrication** grind loop.

## Features

- **Grind (Study):** Animated HTML5 Canvas mining & cleanroom lithography scene, floating `+XP` and resource drops, toggleable Web Audio chimes, keyboard shortcuts (`Space` to reveal, `1–4` to grade), and mobile-first tap controls.
- **Honest SRS + Fair Rewards:** Built-in SM-2 scheduler (`Again`, `Hard`, `Good`, `Easy`). Missed cards grant small Calibration XP + Silica salvage. Maturing a card (`≥ 21d` interval) triggers a **High-Yield Vein** bonus (+2 Gold Ore, +1 Rare Earth). Repeat-grading the same card in one session reduces XP to prevent Easy-spamming.
- **OSRS-Style Skills (Lv. 1–99):** 6 organ-system skills (*Cardiology, Pharmacology, Microbiology, Neurology, Pathology, Biochemistry*) + *Fabcraft*. Strictly monotonic exponential curve where **Lv. 92 is halfway to Lv. 99**.
- **Fab Lab & AI Compute Rack:** Mine raw ores (*Silica Sand, Copper Ore, Gold Ore, Rare Earth*), refine ingots/wafers/dies/HBM memory, assemble AI GPUs, and slot them into an 8-bay diagnostics rack.
- **Collection Log:** Rare passive drops earned while clearing daily reviews.
- **Decks & Import:** Ships with 42 high-yield USMLE-style starter cards with clinical pearls, custom card creation, Anki TSV/CSV paste & file import, and JSON backup export.
- **Offline PWA:** Installable on iPhone via Safari → Share → *Add to Home Screen*.

## Run Locally

Serve the directory over HTTP (required for service worker registration):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Deploy

Host the static files directly on **GitHub Pages**, **Vercel**, **Netlify**, or **Cloudflare Pages** — no build step required.
