# C9 Clutch Call

A 60-second browser mini game for a booth: a teammate is alone against a squad. Fans **call how the round ends**
(win it / trade a kill and lose / lose with no kill), build a streak multiplier, get an instant-replay summary card, and
climb a live booth leaderboard.

Entry for **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026, Category 3 (Event Mini Game)**.
Unofficial fan project, not affiliated with Cloud9, JetBrains, GRID or Riot Games. All names, arenas, sounds and art are original.

The public static demo runs on clearly labelled **PLACEHOLDER** (fictional) scenarios. Real clutch rounds can be imported locally from official GRID VALORANT data.

## Run it

Needs Node 22.15+ (tested on Node 22 and 24). No npm dependencies.

    npm start            # http://localhost:8787  (PORT=xxxx to change)
                         # booth leaderboard screen: http://localhost:8787/board.html  (?scope=all for all-time)
    npm run build        # validates data, syntax-checks, runs tests
    npm test             # unit + server + importer + i18n tests
    npm run reset:board  # clear the booth leaderboard between events

Controls: tap the buttons or press 1 / 2 / 3 (Space or Enter starts). English / Spanish toggle and a mute switch sit in the header.
Works fully offline. The leaderboard is stored in `data/runtime/leaderboard.json` (atomic writes); if the server is unreachable the game still plays with browser-local scores.

## How it plays

- 60 s timer. Each card shows original arena art, side, "1vN", a short read, time into round, spike status, weapon, HP.
- Correct call = 100 x multiplier + up to 50 speed bonus. Multiplier x1, +1 every 3 correct in a row, max x5. A miss resets the streak.
- Original Web Audio cues for start, cards, hits, misses, streak-ups, the last 10 seconds, and the summary. No music samples.
- Summary card: tier, accuracy, best streak, top multiplier, avg read time, and an **instant replay** of every round (tap a row for the timeline).
- Initials can be typed or tapped on the on-screen pad. Returns to the attract screen after 30 s idle so each fan starts clean.
- Layout scales from a phone to a tablet to a large booth screen. `/board.html` is the second-screen leaderboard, with a podium for the top 3.

## Data layer (GRID-ready)

- `data/scenarios.sample.json`: 24 fictional placeholder clutches in English and Spanish (UI badge says PLACEHOLDER DATA).
- `tools/grid-import.mjs`: streams official GRID VALORANT series feeds (`.jsonl.zst`), finds real clutch situations and writes `data/generated/grid-scenarios.json` (git-ignored). The game uses it automatically when present (badge: OFFICIAL GRID DATA).
- A clutch starts the first time a team is down to its last player with 2+ enemies alive. Outcome: *win* (team won the round), *kills* (lost, but the clutcher killed an enemy afterwards), *none*.

    git clone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter   # NEXT TO the project, never inside
    npm run import:grid -- --data ../stl-hackathon-2026-grid-starter --team Cloud9 --limit-series 8 --max 40

### Data licence

GRID data is licensed for the hackathon only; it must not be redistributed or committed. This repo never contains it:
`.gitignore` blocks it, the importer refuses a data folder inside the project, and `npm run build` fails if git tracks data files.
The public static demo never loads GRID data.

## Static demo

`public/` is a fully static copy (falls back to `scenarios.sample.json` and local scores without the Node server). Deploy that folder to any free static host for the judges' demo link.

To update the existing Cloudflare Workers static demo, publish the `public/` folder as the site root (placeholder data only). Do not upload `data/generated/` or any GRID files.

MIT licensed (code only).

## Live demo

https://c9-clutch-call.lsalazar3d.workers.dev (static build of `public/`: bundled placeholder scenarios, scores saved in this browser's localStorage; no server or GRID data involved). Add `?static=1` to force this mode on any host.

## JetBrains tools

Hackathon rules require at least one JetBrains tool (WebStorm, IntelliJ, Rider, JetBrains Air, or Junie). That work still has to be done for real on a licensed JetBrains install. This repository does not include fabricated `.idea`, `.junie`, or `.air` proof.

## Devpost draft

See `DEVPOST.md` for name, tagline, description, and methodology. Fill the JetBrains-tools section after real JetBrains use.
