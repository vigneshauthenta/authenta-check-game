# Authenta Check

**Swipe fight: You vs AI** — a small offline-capable web game (PWA) that tests whether players can tell **real photos** from **AI-generated images**. Each round is a **10-image test with a 1 minute limit**: swipe right for REAL, left for AI. Finish all 10 in time and your accuracy is put against Authenta's accuracy (95%). If time runs out first, the test is not completed and gets no score.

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
│   │   ├── app.js          # Game logic (AuthentaGame class): 1 minute timer, swipe handling, scoring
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
    ├── generate-image-sets.py     # Rebuilds content/image-sets.json + real/ai image lists from images/real + images/ai
    ├── generate-showcase-list.py  # Rebuilds content/showcase-images.json from images/showcase
    ├── rename-showcase.py         # Renames showcase files to showcase-N.ext
    ├── compress-images.py         # Resizes (max 1024px), compresses and optionally renames images
    └── crop-watermark.py          # Crops the Gemini watermark off AI images (→ images/ai-cropped)
```

`data/` is git-ignored and holds the original, uncompressed images (`data/real`, `data/fake`, plus older `data/old-*` batches). It is not served; the game uses the compressed copies in `images/`.

## How it works

1. `index.html` shows a splash screen, then the start screen with the showcase collage (`content/showcase-images.json`), the **Swipe Fight: You vs AI** title and the **Play - 1 min** button.
2. Pressing Play starts the 1 minute countdown. `assets/js/app.js` takes the current set from `content/image-sets.json` (`localStorage` → `currentSetIndex`), which is 3 real + 7 AI images, and shuffles it. That's the 10-image test.
3. Each image is a swipeable card:
   - **Swipe right** / tap **REAL** / press **→** = real
   - **Swipe left** / tap **AI** / press **←** = AI-generated

   A drag shorter than `SWIPE_THRESHOLD` (90px) snaps back without answering.
4. The correct answer comes from the image's folder: `images/real/…` → REAL, `images/ai/…` → AI.
5. The round ends one of two ways:
   - **All 10 classified in time:** the clock stops and the end screen compares **You** (correct ÷ 10, plus the time taken) with **AI** (Authenta's accuracy, set in `index.html` → `#authentaScore`, currently 95%) and shows who won.
   - **Time runs out first:** the heading says **Failed! Try again**. There's no score, just how far you got (e.g. 4/10) and a prompt to finish all 10 next time.

   Either way, the next round uses the next set.

Authenta's accuracy is edited directly in `index.html` (`#authentaScore`); the game reads it from there. Other tunables are at the top of `assets/js/app.js`: `ROUND_SECONDS`, `IMAGES_PER_ROUND`, `FEEDBACK_MS` and `SWIPE_THRESHOLD`. If you change `ROUND_SECONDS`, update the "Play - 1 min" label and the start-screen text in `index.html` too.
6. `sw.js` caches the app shell plus every image listed in `content/*.json`. Once caching finishes it messages the page, and `pwa.js` shows the install toast.

## Running locally

Service workers need HTTP (not `file://`), so serve the folder:

```bash
python -m http.server 8000
# open http://localhost:8000
```

## Common tasks

**Replace / add game images** — originals live in the git-ignored `data/` folder (`data/real`, `data/fake`):
1. Compress and copy them into the game folders. This resizes to a max of 1024px, re-saves JPEGs at quality 60, optimizes PNGs, fixes phone-photo rotation and renames to `image-N.ext`:
   ```bash
   python tools/compress-images.py data/real images/real --rename image
   python tools/compress-images.py data/fake images/ai --rename image
   ```
   Empty `images/real` and `images/ai` first when replacing the whole set, so no stale files are left behind.
2. Run `python tools/generate-image-sets.py`. It rebuilds `content/image-sets.json` (rounds of 3 real + 7 AI) and the `content/real-images.json` / `content/ai-images.json` lists used for offline caching.
3. Bump `CACHE_NAME` in `sw.js` (e.g. `authenta-check-v16` → `v17`) so installed clients pick up the change.

**Update the showcase collage** — add files to `images/showcase/`, then run `python tools/rename-showcase.py` and `python tools/generate-showcase-list.py` (or edit `content/showcase-images.json` by hand to control order).

The Python tools need [Pillow](https://pypi.org/project/pillow/) for image processing (`pip install pillow`). They resolve paths relative to the repo root, so they can be run from any directory.

> Whenever you change any file the service worker caches, bump `CACHE_NAME` in `sw.js` — otherwise installed PWAs keep serving the old version.
