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
