# C9 Clutch Call

A 60-second browser mini game for a Cloud9 booth: a teammate is alone against a squad. Fans **call how the round ends**
(win it / trade a kill and lose / lose with no kill), build a streak multiplier, get an instant-replay summary card, and
climb a live booth leaderboard.

Entry for **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026, Category 3 (Event Mini Game)**.
Unofficial fan project, not affiliated with Cloud9, JetBrains, GRID or Riot Games. All names, arenas and art are original.

> **Status: starter prototype.** Runs on 10 clearly labelled **PLACEHOLDER** (fictional) scenarios. Real clutch rounds
> come from the official GRID VALORANT data via the importer below.

## Run it

Needs Node 22.15+ (tested on Node 24). No npm dependencies.

    npm start            # http://localhost:8787  (PORT=xxxx to change)
                         # booth leaderboard screen: http://localhost:8787/board.html  (?scope=all for all-time)
    npm run build        # validates data, syntax-checks, runs tests
    npm test             # unit + server + importer tests
    npm run reset:board  # clear the booth leaderboard between events

Controls: tap the buttons or press 1 / 2 / 3 (Space or Enter starts). Works fully offline. The leaderboard is stored in
`data/runtime/leaderboard.json` (atomic writes); if the server is unreachable the game still plays with browser-local scores.

## How it plays

- 60 s timer. Each card shows arena, side, "1vN", time into round, spike status, weapon, HP.
- Correct call = 100 x multiplier + up to 50 speed bonus. Multiplier x1, +1 every 3 correct in a row, max x5. A miss resets the streak.
- Summary card: tier, accuracy, best streak, top multiplier, avg read time, and an **instant replay** of every round (tap a row for the timeline).
- Returns to the attract screen after 30 s idle so each fan starts clean.

## Data layer (GRID-ready)

- `data/scenarios.sample.json`: 10 fictional placeholder clutches (UI badge says PLACEHOLDER DATA).
- `tools/grid-import.mjs`: streams official GRID VALORANT series feeds (`.jsonl.zst`), finds real clutch situations and writes `data/generated/grid-scenarios.json` (git-ignored). The game uses it automatically when present (badge: OFFICIAL GRID DATA).
- A clutch starts the first time a team is down to its last player with 2+ enemies alive. Outcome: *win* (team won the round), *kills* (lost, but the clutcher killed an enemy afterwards), *none*.

    git clone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter   # NEXT TO the project, never inside
    npm run import:grid -- --data ../stl-hackathon-2026-grid-starter --team Cloud9 --limit-series 8 --max 40

### Data licence

GRID data is licensed for the hackathon only; it must not be redistributed or committed. This repo never contains it:
`.gitignore` blocks it, the importer refuses a data folder inside the project, and `npm run build` fails if git tracks data files.

## Static demo

`public/` is a fully static copy (falls back to `scenarios.sample.json` and local scores without the Node server). Deploy that folder to any free static host for the judges' demo link.

MIT licensed (code only).

## Live demo

https://c9-clutch-call.lsalazar3d.workers.dev (static build of `public/`: bundled placeholder scenarios, scores saved in this browser's localStorage; no server or GRID data involved). Add `?static=1` to force this mode on any host.
