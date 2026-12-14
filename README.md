# Authenta Check

A small offline-capable web game (PWA) that tests whether players can tell **real photos** from **AI-generated images**. Each round shows 10 images (3 real, 7 AI); the player tags each one as REAL or AI and gets a score compared against Authenta's accuracy.

It is a plain static site — no build step, no framework. Tailwind and Font Awesome are loaded from CDNs, with `tw-fallback.css` covering the basics when offline.

## Folder structure

```
authenta-check/
├── index.html              # Single page: splash, start, game and end screens
├── manifest.json           # PWA manifest (name, theme colour, icons)
├── sw.js                   # Service worker: pre-caches app files and every image for offline play
│                           # (must stay at the root so its scope covers the whole site)
│
├── assets/
│   ├── css/
│   │   ├── style.css       # Custom styles (splash, showcase grid, buttons, feedback overlay)
│   │   └── tw-fallback.css # Minimal Tailwind-style utilities used when the CDN is unreachable
│   ├── js/
│   │   ├── app.js          # Game logic (AuthentaGame class): loads sets, runs rounds, scoring
│   │   └── pwa.js          # Splash timing, service worker registration, "Install app" toast
│   └── icons/              # Logo, favicon and brand images
│
├── images/
│   ├── real/               # Real photographs      (image-N.jpg/png)
│   ├── ai/                 # AI-generated images   (image-N.png)
│   └── showcase/           # Collage shown behind the start screen
│
├── content/                # JSON that drives the game — the app reads these at runtime
│   ├── image-sets.json     # The rounds: each set = 3 real + 7 AI image paths
│   ├── real-images.json    # List of real images (used by the SW to pre-cache)
│   ├── ai-images.json      # List of AI images   (used by the SW to pre-cache)
│   └── showcase-images.json# Ordered list of showcase images for the start screen
│
└── tools/                  # Python helpers for maintaining images/content (not served to users)
    ├── generate-image-sets.py     # Rebuilds content/image-sets.json from images/real + images/ai
    ├── generate-showcase-list.py  # Rebuilds content/showcase-images.json from images/showcase
    ├── rename-showcase.py         # Renames showcase files to showcase-N.ext
    ├── compress-images.py         # Resizes/compresses showcase images (→ images/showcase-compressed)
    └── crop-watermark.py          # Crops the Gemini watermark off AI images (→ images/ai-cropped)
```

`data/` is git-ignored and holds local source material (raw real/fake image dumps); it is not part of the app.

## How it works

1. `index.html` shows a splash screen, then the start screen with the showcase collage (`content/showcase-images.json`).
2. `assets/js/app.js` loads `content/image-sets.json`, picks the current set (stored in `localStorage` as `currentSetIndex`), shuffles it and plays the round.
3. The correct answer comes from the image's folder: `images/real/…` → REAL, `images/ai/…` → AI.
4. After each game the next set is selected, cycling through all sets.
5. `sw.js` caches the app shell plus every image listed in `content/*.json`. Once caching finishes it messages the page, and `pwa.js` shows the install toast.

## Running locally

Service workers need HTTP (not `file://`), so serve the folder:

```bash
python -m http.server 8000
# open http://localhost:8000
```

## Common tasks

**Add new images to the game**
1. Drop real photos into `images/real/` and AI images into `images/ai/` named `image-N.ext`.
2. Run `python tools/generate-image-sets.py` to regenerate `content/image-sets.json`.
3. Add the new paths to `content/real-images.json` / `content/ai-images.json` so they are cached offline.
4. Bump `CACHE_NAME` in `sw.js` (e.g. `authenta-check-v8` → `v9`) so installed clients pick up the change.

**Update the showcase collage** — add files to `images/showcase/`, then run `python tools/rename-showcase.py` and `python tools/generate-showcase-list.py` (or edit `content/showcase-images.json` by hand to control order).

The Python tools need [Pillow](https://pypi.org/project/pillow/) for image processing (`pip install pillow`). They resolve paths relative to the repo root, so they can be run from any directory.

> Whenever you change any file the service worker caches, bump `CACHE_NAME` in `sw.js` — otherwise installed PWAs keep serving the old version.
