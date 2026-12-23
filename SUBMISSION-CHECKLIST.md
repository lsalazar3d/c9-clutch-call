# Submission checklist: C9 Clutch Call (Cloud9 x JetBrains Hackathon, Category 3: Event Mini Game)

**Deadline: Tue Jan 12, 2027, 2:00 PM ET (11:00 AM PT).** Judging Jan 27 - Feb 3; winners ~Feb 8. Everything is free; no card anywhere.

## 1. Register on Devpost TODAY
- [ ] https://cloud9.devpost.com/ -> **Join Hackathon** (free Devpost account, luis@aimachinesolutions.com).
- [ ] JetBrains codes (1 All Products Pack + 1 AI Ultimate) are emailed **within 5 business days**; "while supplies last"; student licences invalid. Register now so they arrive by ~Dec 21.
- [ ] Join the Cloud9 Discord (Resources tab) for office hours.

## 2. Build with a JetBrains tool (required: at least one of WebStorm/IntelliJ/Rider/etc., JetBrains Air, or Junie)
- [x] IntelliJ IDEA 2025.3 was used to fix the English/Spanish toggle. Switching languages while the answer feedback is showing now re-renders the explanation, card tags, and call buttons in the chosen language.
- [x] Commit the `.idea/` folder as proof (no secrets inside). `workspace.xml` is not committed.
- [ ] Rules require a new or **significantly updated** project after Nov 17, 2026: make at least one visible upgrade of your own.

## 3. Swap in official GRID data (optional; public on GitHub, no Devpost registration needed)
- [ ] `git clone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter` (next to the project, ~1.4 GB).
- [ ] `npm run import:grid -- --data ../stl-hackathon-2026-grid-starter --team Cloud9 --limit-series 8 --max 40`, then `npm start`; the badge should read OFFICIAL GRID DATA.
- [ ] **Never commit or publish the data** (hackathon-only licence). Before every push, this must print nothing:
  `git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$|stl-hackathon-2026-grid-starter|data/generated'`. Do not use `git add -A` blindly.

## 4. Public repo + demo link
- [ ] Create a **public** GitHub repo (e.g. lsalazar3d/c9-clutch-call) and push. Keep `LICENSE` (MIT) at the root so it shows in the repo's About box (required).
- [ ] `npm run build` must pass first.
- [ ] Deploy the `public/` folder as a free static site (Vercel/Netlify/GitHub Pages). Must stay free and open, no login, through Feb 3, 2027. (It runs on placeholder data by design.)

## 5. Demo video, in your own voice
- [ ] **Under 3 minutes**, **public on YouTube**. Show: start screen, a 60 s run with streak multiplier, the instant-replay card, saving initials, the live `/board.html` on a second screen, and IntelliJ IDEA on screen briefly. Mention GRID data if used. A local demo video exists (92.7 seconds) but has not been uploaded.
- [ ] No copyrighted music, no third-party logos/trademarks (no Cloud9 or Riot logos).

## 6. Submit on Devpost (aim for Jan 8; hard stop Jan 12, 2:00 PM ET)
- [ ] Category: **Category 3 (Event Mini Game)**
- [ ] Name/tagline + **text description** incl. which JetBrains tools you used and what each did (draft: `/workspace/funding/drafts/35-cloud9-jetbrains-hackathon.md`)
- [ ] **Methodology write-up**; **repo URL**; **demo URL**; **YouTube URL**
- [ ] Optional bonus "Best AI-Powered Workflow Story": link a write-up or video (`AI_SHOWCASE.md` template included; fill with true details only)
- [ ] Accept the Official Rules (https://cloud9.devpost.com/rules). An LLC may enter via an authorised Representative. Do not mention your employer. Cloud9/Devpost/JetBrains/GRID employees and households are ineligible.

## 7. After
- [ ] Keep repo and demo public and working through Feb 3; watch email for judge contact; winners ~Feb 8.
