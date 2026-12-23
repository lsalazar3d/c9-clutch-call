# Devpost draft — C9 Clutch Call

Category: **Category 3 (Event Mini Game)**  
Hackathon: Cloud9 x JetBrains: Sky's The Limit Hackathon 2026  
Deadline: Jan 12, 2027, 2:00 PM ET

Fill the bracketed fields after the remaining submission steps. Do not invent traction, users, or awards.

## Name

C9 Clutch Call

## Tagline

A 60-second booth game: read the clutch, call the ending, climb the live board.

## Text description

C9 Clutch Call is a booth mini game for a live event. A fan gets 60 seconds. Each card shows a fictional clutch: one player left against two or more opponents, with arena, side, spike status, weapon, and health. The fan calls how the round ends — the clutcher wins, gets a kill and still loses, or loses with no kill.

Correct calls score 100 points times the current streak multiplier, plus a speed bonus of up to 50. The multiplier starts at x1 and rises by 1 every three correct calls in a row, up to x5. A miss resets the streak. After the clock hits zero, the game shows a summary card with tier, accuracy, best streak, top multiplier, average read time, and an instant replay of every round. The fan saves three initials and the score lands on a live booth leaderboard (`/board.html`) meant for a second screen.

The game is built for a phone in a fan's hands, a tablet at the booth, and a large display. It has an English/Spanish toggle, original Web Audio cues (no copyrighted music), and original arena art (no Cloud9, Riot, or other third-party logos). It runs as a small Node server for a booth, or as a fully static site for the public demo.

The public demo uses 24 clearly labelled PLACEHOLDER scenarios. Official GRID VALORANT data can be imported locally for booth or testing use. That data is licensed for the hackathon only and is never committed or published.

This is an unofficial fan project. It is not affiliated with Cloud9, JetBrains, GRID, or Riot Games.

### JetBrains tools used

**[PLACEHOLDER — fill after real JetBrains use. Do not invent this section.]**

Hackathon rules require at least one JetBrains tool (a JetBrains IDE such as WebStorm, IntelliJ IDEA, PyCharm, Rider, or DataGrip; JetBrains Air; or Junie). Record only tools that were actually used, and what each one did. Example shape after the work is real:

- **WebStorm:** [what you used it for]
- **Junie:** [what you asked it to change, and what landed]
- **JetBrains Air:** [if used]

Until that work is done, this entry is not ready to submit.

## Methodology

The category asks for a mini game that could run at a booth. The design goal was a short loop a stranger can learn in a few seconds: read a clutch card, tap one of three calls, see the result, and try to keep a streak alive before the 60-second clock ends.

Game rules live in a small pure module so scoring, the multiplier, the deck, and the summary can be unit-tested without a browser. The UI is static HTML, CSS, and JavaScript with no runtime dependencies. A Node server serves the same files, stores the booth leaderboard with atomic writes, and loads GRID-derived scenarios when a local generated file is present. If that file is missing, or if the page is hosted as a static demo, the game falls back to the bundled placeholder set and a browser-local board.

Placeholder scenarios are original fiction: invented arenas, players, and teams, labelled PLACEHOLDER in the UI and in the data file. The GRID importer streams official series feeds, detects the first 1vN with two or more enemies alive, and labels the outcome from what happened next. Generated GRID files stay in a git-ignored folder. The importer refuses a data directory inside the project, and the build fails if licensed data files are tracked.

Sound is synthesized in the browser with the Web Audio API. Arena pictures are original SVG. Spanish copy covers the UI and the placeholder scenarios; GRID imports also write Spanish reveal lines so a local booth can run in either language.

The live second screen polls the leaderboard so a crowd can watch ranks change while someone else plays.

## Links (fill at submit time)

- Repo: https://github.com/lsalazar3d/c9-clutch-call
- Demo: https://c9-clutch-call.lsalazar3d.workers.dev
- Video: **[YouTube URL — record after JetBrains use, under 3 minutes, public]**

## Still needed before submit

- Real JetBrains tool use, then complete the section above
- Public YouTube demo in your own voice
- Devpost registration and the submission form
- Keep the repo and demo public through judging
