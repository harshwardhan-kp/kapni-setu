# KapniSetu Web Dashboard

Next.js (App Router, TypeScript, Tailwind CSS) dashboard for cane development officers and cooperative sugar factory field staff.

## Data loading

- Reads pipeline outputs from `/data/...` (`web/public/data/`).
- Falls back to bundled development fixtures in `web/fixtures/data/` only when `/data/predictions.json` is missing.
- User-entered refractometer readings and field registrations are persisted in browser `localStorage` and can be exported as GeoJSON.

## Commands

```bash
npm install
npm run dev
npm run lint
npm run build
```

## Routes

- `/` — Harvest board (MapLibre GL satellite map + ranked field table/cards + filters)
- `/field/[id]` — Field detail (Sentinel-1 VV/VH/ratio chart, Brix chart, prediction interval, local Brix entry, SMS preview)
- `/test-next` — Printable village-grouped refractometer plan for `test_now` fields with Google Maps links
- `/register` — Phone-first boundary capture (GPS corner walk or map tap, Turf area) and GeoJSON export
- `/sms` — Marathi and English farmer SMS composer and bulk preview (preview only)
- `/method` — Method explanation, data sources (Sentinel-1 now, NISAR next), backtest metrics, and real vs synthetic disclosure

## Design system

The UI follows the team's Folio design system (paper and ink, one spot colour, Instrument Serif / Instrument Sans / Geist Mono).

- `src/styles/folio-tokens.json` and `src/styles/folio-components.css` are copied unchanged from the design system. Do not edit them here.
- `src/styles/folio-tokens.css` is generated from the JSON: `node scripts/build-folio-tokens.mjs`.
- Fonts are self-hosted in `public/fonts/` (SIL Open Font License, `public/fonts/OFL.txt`).
- Tailwind spacing is set to 1px units so `p-24` means Folio's `space-24`. Colours are available as `bg-paper`, `bg-well`, `text-ink-soft`, `text-spot` and so on.
- Night edition is `data-theme="dark"` on `<html>`, set by the theme toggle.
