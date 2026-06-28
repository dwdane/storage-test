# IndexedDB Durability Test

A disposable diagnostic. Its only purpose is to answer one question before
committing to (or ruling out) a PWA version of Bloom:

> **Does an installed iOS home-screen web app keep its IndexedDB data over days
> of non-use, or does iOS evict it?**

This is the single biggest risk for a pregnancy app as a PWA, because losing
logged data is unacceptable. This test makes persistence visible and
measurable. It is not Bloom; throw it away when you have your answer.

## What it shows

- **Persistent storage: Granted / Not granted** — whether the browser promised
  not to evict the data. This is the headline signal.
- **Total entries**, **first written**, **most recent**, and **survived for** —
  so a week later you can see at a glance whether the data is intact.
- **Estimated quota** used vs. available.
- Whether it is running installed (home screen) or in the browser.

## Deploy (GitHub Pages, no build step)

1. Create a new repo (e.g. `storage-test`).
2. Drop all of these files in at the root, preserving the folders
   (`css/`, `js/`, `icons/`).
3. Push, then in the repo: **Settings → Pages → Source: Deploy from a branch →
   `main` / root**.
4. Open the published `https://<you>.github.io/storage-test/` URL.

A service worker requires HTTPS; GitHub Pages provides it automatically.

## Run the actual test

1. Open the URL on your **iPhone in Safari**.
2. Share sheet → **Add to Home Screen**. (This step matters — only installed
   apps get the eviction exemption.)
3. Open it from the home screen icon.
4. Tap **Request persistent storage** and note whether it says *Granted*.
5. Tap **Add 500 entries** a few times to put real volume in.
6. Note the **first written** time and the **total entries** count.
7. **Close the app and do not open it for 7+ days.** Ideally use the phone
   normally (installing other apps, etc.) so there is some storage pressure.
8. Reopen from the home screen. If the count and **first written** are
   unchanged, iOS kept the data. If they reset, it was evicted.

## What a good result looks like

- Persistent storage reports **Granted**, and
- After a week of non-use, the count and first-written timestamp are unchanged.

If both hold, the storage foundation for a PWA Bloom is sound (photos remain a
separate, harder question and were intentionally left out of this test). If the
data is evicted, that's strong evidence to stay on the native Flutter path.

## Local preview (optional)

```
python -m http.server 8000
```

Then open `http://127.0.0.1:8000`. Note that persistent-storage behaviour on
desktop differs from iOS — the real test must be run on the iPhone.

## Files

All files sit in a single folder (no subfolders) so they are easy to upload
from a phone in one selection.

- `index.html` — UI
- `styles.css` — styles
- `db.js` — IndexedDB wrapper
- `app.js` — UI logic and Storage API calls
- `sw.js` — service worker (offline cache)
- `manifest.json` — PWA manifest
- `icon-180.png`, `icon-192.png`, `icon-512.png` — app icons
