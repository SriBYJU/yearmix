# Yearmix

Yearmix turns official digital-service exports into accurate, animated recap stories. The first release is local-first: supported files are parsed in a browser worker, metrics are deterministic, and raw activity is not uploaded.

## What works

- ChatGPT ZIP/JSON imports with active-branch message counting
- YouTube Takeout JSON/HTML imports
- Netflix viewing-activity CSV imports
- Spotify extended-history JSON imports with measured duration
- GitHub CSV fallback and generic CSV/JSON matching
- ZIP path, expanded-size, file-count and compressed-size guards
- Deduplication, coverage, active-day, streak, top-item, peak-month and measured-duration metrics
- Combined Life Wrapped stories with five visual themes
- Keyboard-operable story player, reduced-motion support and responsive layouts
- Share-safe 1080×1920 and 1080×1080 PNG export
- Optional local persistence and one-action deletion
- Clearly labeled fictional demo mode

## Run locally

```bash
npm install
npm run dev
```

Open the URL printed by Vite. The app needs no runtime secrets.

## Verify and build

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The production output is written to `dist/`.

## Privacy model

The default flow makes no request containing imported source data. Files are read in a module worker and are not retained after the session. Local persistence is off by default and stores normalized derived events only when the user enables it. PNG exports are rendered in-browser from a safe aggregate card.

## Known limits

- GitHub uses a transparent CSV fallback; OAuth is not presented as active.
- YouTube and Netflix standard history exports do not provide reliable viewing duration.
- Topic classification, cloud vaults, friend comparison, narration and public share links remain disabled.
- Browser memory limits still apply to large archives even within the explicit safety caps.

## Deployment

`npm run build` creates a static Vite application. `.openai/hosting.json` targets the `dist` directory for ChatGPT Sites. The included GitHub Pages workflow can publish the same output from `main` after repository Pages is enabled for GitHub Actions.
