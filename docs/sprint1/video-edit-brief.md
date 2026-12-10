# Editing brief for the Antigravity agent — KapniSetu progress video

Give this file, `video-script.md`, the 10 audio files and the deck PDF to the agent.

## Inputs
- `audio/` — `B01_intro`, `B02_problem`, `B03_idea`, `A01_rules`, `A02_board`, `A03_field`,
  `A04_tools`, `A05_pipeline`, `B04_status`, `B05_close` (m4a or wav).
- `deck.pdf` — the submitted 15-page pitch deck (1 page = 1 slide).
- Prototype: https://kapni-setu.vercel.app (or `http://localhost:3000` from `web/` if not deployed).

## Output
- `kapnisetu_sprint1.mp4`: 1920×1080, 30 fps, H.264 + AAC 48 kHz, **total length ≤ 4:55**
  (hard limit 5:00). Check with `ffprobe` before finishing.

## Method (ffmpeg + Playwright; no paid tools)
1. **Clean audio:** trim leading/trailing silence to 0.3 s, remove long pauses (> 0.8 s) inside
   files, loudness-normalise every file to −16 LUFS (`loudnorm`), light noise reduction
   (`afftdn`). Keep the order in the table below; 0.4 s gap between segments.
2. **Deck slides:** render pages with `pdftoppm -r 200 -png`, letterbox to 1920×1080 on the
   deck's own background colour. Slow 3 % zoom over each still so it isn't static.
3. **Prototype footage:** record with Playwright (`recordVideo`, viewport 1920×1080, light theme)
   following the actions below. Move the mouse smoothly (`page.mouse.move` with steps), wait
   for maps and charts to finish loading before each action, no visible cursor jumps.
   Make each clip at least as long as its audio; trim to fit.
4. **Assemble:** each segment's video length = its cleaned audio length. 0.3 s crossfades between
   segments. Lower-third caption on the first appearance of each speaker
   ("Raj Karshnia · Team lead, spark" / "Harshwardhan · Team spark"), small, bottom-left, 4 s.
5. **Subtitles:** burn in English subtitles from `video-script.md`, timed to the audio
   (use Whisper word timestamps if available, otherwise split per sentence by duration). White
   text, dark translucent box, bottom centre, max 2 lines.
6. **End card (3 s):** "KapniSetu · eYIC 2026–27 · Team spark #1461",
   "kapni-setu.vercel.app · github.com/harshwardhan-kp/kapni-setu".
7. No background music, no stock footage, no AI-generated imagery of fields or people.

## Segment → visuals

| # | Audio | Visual |
|---|---|---|
| 1 | B01_intro | Deck p1 |
| 2 | B02_problem | Deck p2; switch to p3 at "And the crop grows most" |
| 3 | B03_idea | Deck p4; switch to p5 at "Radar satellites" |
| 4 | A01_rules | Prototype `/` full page, still for 2 s, then slow zoom on a "Synthetic" badge |
| 5 | A02_board | `/`: let the map fit all fields → hover 2–3 coloured fields → pan to the ranked list → hover the range bar of row 1 → open the Status filter, pick "Test now", then reset |
| 6 | A03_field | Click row 1 → field page loads → scroll to the Sentinel-1 chart and hold → scroll to the Brix chart, hover the shaded band and the cutting-level line → scroll back up to the "Why ranked here" sentence |
| 7 | A04_tools | `/test-next` (hold 6 s) → `/register` (show the corner-walk panel and map, 8 s) → `/sms` (show one field's Marathi and English preview, 10 s) |
| 8 | A05_pipeline | `/method`: scroll to the backtest table (model vs planting-date schedule) and the "What is real vs synthetic" box |
| 9 | B04_status | Deck p13 |
| 10 | B05_close | Deck p15, then the end card |

## Checks before you finish
- Total ≤ 4:55; no segment's visuals end before its audio.
- Every prototype shot is readable at 1080p (zoom the browser to 110–125 % if text is small).
- "Synthetic" badges are visible wherever synthetic data is on screen; don't crop them out.
- Export one still per segment (`frames/segNN.png`) so a person can check the cut quickly.
