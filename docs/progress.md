# Progress log

Append one entry per session. Record evidence (commands + results) for anything marked passing in features.json.

## 2026-12-03 — Session 1: planning
- Read: one-card-dungeon.md (reference mechanics), reports/ operating manual v1.1 + v1.0, research_notes/ (12 notes).
- Produced: docs/SPEC.md (design spec v0.1), docs/features.json (29 features, none passing), AGENTS.md, CLAUDE.md.
- Environment: Node.js/npm not installed; git present. Directory is not a git repository yet.
- Verification: none run (no code yet). Status of all features: UNVERIFIED.
- Next step: owner answers SPEC §11 open questions → install Node LTS → `git init` → M0 scaffold.

## 2026-12-03 — Session 1 (cont.): M0 scaffold
- Owner decisions: title Lanternfall; assists toggleable; GitHub Pages; monster AI option B. Recorded in SPEC §10–11.
- Scaffolded from create-vite 9.4.0 `react-ts` template (generated in scratchpad, config copied in). Template now ships oxlint, not ESLint; kept oxlint.
- Added: strict TS (+ noUncheckedIndexedAccess, exactOptionalPropertyTypes), Vitest, fast-check, Playwright, Prettier, CI workflow `.github/workflows/ci.yml`, lint boundary for engine/content/sim.
- Evidence:
  - `npm run verify` → exit 0 (typecheck, lint, format check, vitest with no tests yet, vite build 219 kB JS).
  - Lint boundary probe: temp file in src/engine importing `react` and `../ui/App` → 2 × `no-restricted-imports` errors, exit 1; probe deleted.
  - `npm run e2e` → 1 passed (title screen renders).
- Status: M0-01 VERIFIED, M0-02 VERIFIED, M0-03 PARTIAL (e2e passes locally; CI not yet run, no GitHub remote).
- Blocked: first commit needs git user.name / user.email (not configured).
- Next: commit M0 → M1 engine geometry (tests first from SPEC §4.2–4.4).

## 2026-12-03 — Session 1 (cont.): M1 engine geometry
- Git: identity set per-project (GitHub noreply email); global email removed at owner's request. reports/, research_notes/, one-card-dungeon.md git-ignored. Commit 6ab88b9 = M0.
- SPEC v0.2: D-03 revised. v0.1 let sight lines run along a wall's edge, so a wall between two tiles in a straight row never blocked. Now: blocked if the segment overlaps a blocker's closed square in more than one point (interior or edge); corner touch does not block. Path tie-break made precise (§4.4).
- Tests written first (all 4 files failed at import before implementation): geometry, los, path, rng.
- Implemented src/engine/{types,grid,geometry,los,path,rng}.ts.
- Evidence:
  - `npx vitest run` → 4 files, 49 tests passed (incl. 5000-case LOS differential vs independent breakpoint oracle; 500-grid Dijkstra differential vs relaxation oracle; path validity; budget monotonicity; RNG chi-square < 20.5 over 60k rolls).
  - Mutation check (deliberate bugs, then restored): corner-touch blocks → 2 failures; swapped step costs → 9 failures; tie-break removed → 1 failure. All three caught.
  - `npm run verify` → exit 0.
- RNG regression lock recorded (seed 1 → 2,4,6,6,4,3,1,5); change only with a save-schema version bump.
- Status: M1-01..M1-04 VERIFIED. M0-03 still PARTIAL (no GitHub remote yet).
- Next: M2 engine rules (turn loop, attacks, monster AI tiers, damage, floor clear, rewards), tests first from SPEC §3–4.

## 2026-12-03 — Session 1 (cont.): M2 engine rules
- Owner approved continuing to M2. Commit 70c192a = M1.
- SPEC §4.5 / §5.2 clarified before coding: dice roll automatically at turn start (no ROLL action); monster activation order fixed at phase start; a monster's old tile never blocks its own shot; off-board tiles never block sight; added `invalid-action` error.
- Tests first: rules.test.ts (setup, assign, move, attack, floor clear, rewards, end turn, death), monsters.test.ts (damage table, AI tiers 1–3, tie-break, ordering, pass-through, hero blocks), invariants.test.ts (random legal play, determinism, JSON resume, illegal-input fuzz, preview == actual).
- Implemented src/engine/{state,monsters,selectors,rules,index,testing}.ts.
- One test was wrong, not the engine: it expected leftover Attack after the floor-clearing kill, contradicting D-08. Rewritten with a second monster so the floor stays open.
- Evidence:
  - `npx vitest run` → 7 files, 97 tests passed.
  - Mutation check (6 deliberate bugs, each restored): tier-1 nearest instead of farthest → 3 fail; damage rounds up → 6 fail; farthest monster first → 1 fail; monsters walk through hero → 1 fail; last floor never wins → 3 fail; stat cap off by one → 1 fail. All caught.
  - `npm run verify` → exit 0.
- Engine-side R-20 check: predictMonsterPhase equals the actual END_TURN result in every random-play end turn (UI preview is M7-03).
- Status: M2-01..M2-06 VERIFIED.
- Next: M3 bot + simulator (needs a first draft of real content to be meaningful; uses test campaign until M5).

## 2026-12-03 — Session 1 (cont.): M4 UI vertical slice (done before M3, owner-approved reorder)
- Reason for reorder: the simulator (M3) is only meaningful with real content (M5); a playable slice gives earlier feel feedback.
- Content draft: src/content/{monsters,floors,campaign,validate}.ts — SPEC §4.8 monsters, 3 draft floors (Upper Shafts). validateCampaign checks stairs, spawns, types, connectivity; 7 broken-content cases each detected.
- UI: src/ui/{useGame,frames,log,Board,DiceTray,Panels,GameScreen,seed}.ts(x) + game.module.css. `?seed=N` starts a reproducible run.
- Bug found by e2e: app crashed on entering the hero phase. Cause: a concise-arrow useEffect returned the value of scrollIntoView(), which is a Promise in Chromium 159; React then called it as a cleanup function. Fixed with a block body + comment. Diagnosed via a development build (readable stack: `destroy_ is not a function`).
- Evidence:
  - `npm run verify` → exit 0 (9 files, 109 unit tests).
  - `npm run e2e` → 4 passed: title; assign (swap + confirm gating) → move → end turn → damage log; monster becomes attackable and is hit (seed 1); out-of-reach monster explains why.
  - Screenshots (desktop 1200px, mobile 390px) inspected: layout, reachable tiles, sight line, target panel, log. Fixed a doubled focus outline.
- Not covered yet: animation verified only via frame unit test (not visually in motion); keyboard-only play not e2e-tested (M8-01).
- Balance note for M5: Cinder Mite Speed 4 buys one diagonal (3) per turn, so mites advance one tile a turn on floor 1 — slow pacing.
- Status: M4-01..M4-04 VERIFIED (with the caveats above).
- Next: M5 content (12 floors) together with M3 simulator for balancing.

## 2026-12-03 — Session 1 (cont.): M3 simulator + M5 content and balance
- Bot (src/sim/bot.ts): per turn, all 6 assignments × every reachable end tile × (move→attack, attack→move), greedy attacks, scored with the exact monster-phase prediction (cached by hero tile + alive set). Reward heuristic: heal at ≤ 3 HP, else Range to 3, then lower of Attack/Defense.
- Simulator (src/sim/simulate.ts, scripts/sim.ts via tsx): win rate with Wilson 95% CI, deaths by floor, turns/damage by floor, reward counts; fixed seed sets A–E; refuses invalid content.
- Content: 12 floors in 4 zones, 5 monsters (SPEC §4.8 table updated to v1 stats).
- Findings during tuning:
  1. SPEC v0.3 monster rule fix: Tier 2 "advance along the cheapest path" froze Speed-2 Gloomcaps whose cheapest path began with a 3-cost diagonal → 600-turn stalls (seeds 59, 103, floor 4). New rule: move to the reachable tile with the lowest remaining route cost. Regression test written first and seen failing.
  2. Bot hid forever behind walls → aggression now grows with turns without progress.
  3. Validation caught a Slateback spawned on a wall; sim CLI now refuses invalid content.
- Tuning log (win rate on 150–200 runs, set A unless noted): 100% (draft) → 6.7% (boss wall) → 82% → 64% → 71% → 85% → 63% → 42% → 46% → 60% → 45% → 55% → 39% → B/400: 38.8% (floor 9 31.8% of deaths) → C/400: 50.2%, 50.5% → A/200: 45.0%, 43.0%.
- Evidence (final):
  - Held-out `npm run sim -- --runs 400 --seeds D` → win 40.0% (95% CI 35.3–44.9%), worst floor 12 at 21.3% of deaths, 0 stalls. Targets met (25–45%, no floor > 30%).
  - `npm run verify` → exit 0 (10 files, 114 tests incl. sim tests: no illegal bot actions, deterministic reports, Wilson reference values).
  - `npm run e2e` → 5 passed, incl. new: clear floor 1 on seed 1 → reward → Floor 2 of 12.
- Status: M3-01, M3-02, M5-01, M5-03 VERIFIED. M5-02 PARTIAL: reward/defeat/victory panels exist; victory screen not exercised end-to-end (needs a 12-floor e2e run).
- Caveat: bot = careful player with perfect preview; human difficulty may differ — needs owner playtest.
- Next: M6 classes, or owner playtest feedback first.

## 2026-12-03 — Session 1 (cont.): pixel-art visual pass (owner request: "looks really bad")
- Original 16×16 pixel art as text grids (src/ui/art/sprites.ts): hero with lantern, 5 monsters + fallback, stone wall, stairwell, procedural floor variants, 3×5 digit font (HP badges, move costs), 5×7 title lettering, pixel dice, flame Health icons. Rendered to cached SVG data URLs with crispEdges (src/ui/art/render.ts).
- Board: sprite tiles, corner-bracket target/selection markers, dotted path preview, lantern lighting (radial darkness + warm flicker), idle bob; all motion off under prefers-reduced-motion.
- UI: stepped pixel borders on panels/buttons, pixel title screen. Fonts: Pixelify Sans (headings) + VT323 (body/numbers), Latin subsets only, OFL-1.1, credited in docs/CREDITS.md.
- Found while reviewing screenshots: Pixelify Sans digits are ambiguous at UI sizes ("5"≈"S", "2"≈"8": the stats panel read "Range 8" for Range 2) and "Confirm" rendered oddly (ligature) → body/number/button font switched to VT323. Selected dice were indistinguishable → dim unselected, framed selected.
- Evidence: sprite sheet and in-game screenshots reviewed at 1200px and 390px; `npm run verify` → exit 0 (11 files, 129 tests incl. 15 sprite checks: 16×16, palette-only, every campaign monster has art); `npm run e2e` → 5 passed.

## 2026-12-03 — Session 1 (cont.): M6 classes
- SPEC v0.4 (before code): Skirmisher redesigned to "first kill each turn: +Speed" (the diagonal-discount version needed turn-state-dependent path costs); Emberwitch to "once per floor: 1 damage ignoring Defense" (was a hidden pending hit discount). New USE_POWER action.
- Tests first: classes.test.ts (17 cases) failed 15/17 before implementation. Engine: class state (heroClass, powerUsedThisFloor, braceReduction, skirmishedThisTurn), applyDamage helper shared by attacks and Ember, Brace applied inside resolveMonsterPhase so the preview matches. Random-play and illegal-input fuzzing now cover every class and garbage USE_POWER actions.
- Bot: Ember on kills, Brace when it beats a 120-point power cost, Tinker tries each Flip (cost 80 + Health valued like damage).
- Balance (SPEC v0.5): first pass A/200 — none 43.0, Warden 80.0, Tinker 83.0, Skirmisher 57.5, Emberwitch 57.5. Brace 2→1, Skirmish 3→4: Warden 63.5. Tinker still 83 → Flip now costs 1 Health (new knob `flipHealthCost`, new error `insufficient-health`); first measured 37% because the bot under-valued Health, then 57.5% with Health valued like damage.
- Evidence:
  - Held-out `classes.sh 400 E` (parallel, identical seeds): none 38.5%, Warden 56.8%, Tinker 54.5%, Skirmisher 53.0%, Emberwitch 58.5% → spread 5.5 pp ≤ 10, all beat no class. Target met.
  - Mutation check: Skirmisher bonus on every kill → 1 fail; Brace below zero → 2 fail; free Flip → 1 fail.
  - `npm run verify` → exit 0 (147 tests). `npm run e2e` → 9 passed incl. class select, Tinker flip, Warden brace, Emberwitch ember.
  - Screenshots reviewed: class select, Warden turn panel, Tinker flip row. Fixed: class title font ("C" read as "O"), flip label wrap.
- UI: title → class select (class-coloured hero sprites, rules text generated from campaign numbers) → game. `?seed=N&class=warden` deep link. Lint gotcha: an engine function named `usePower` was flagged as a React hook → renamed `applyPower`.
- Status: M6-01 VERIFIED.
- Next: M7 (autosave, undo, threat preview) or owner playtest.

## 2026-12-03 — Session 1 (cont.): M7 autosave, undo, threat preview, assist settings
- SPEC v0.6: R-20 adds hover preview; R-21/D-10 undo covers the whole turn (assign, Flip, moves, attacks, powers), cleared at turn end or floor clear; R-22 details deep-link behaviour; new R-27 assist switches (feature M7-04 added).
- src/persist/save.ts: versioned save (state + log + this turn's undo stack) behind a KeyValueStore interface; structural validation; refuses other save/schema/campaign versions and finished runs; never throws (500-case junk fuzz). Settings with safe defaults. Tests and code written together for this module.
- src/ui/gameView.ts (pure turn/undo logic) and src/ui/preview.ts (threat preview from resolveMonsterPhase). Preview exactness property test: 80 random situations × up to 6 tiles, predicted damage and monster tiles == actual END_TURN.
- UI: autosave effect; resume on load; title "Continue"/"New run"/incompatible-save message with Discard; Title button in game; Undo button + Ctrl/Cmd+Z; toggles for Undo and Threat preview (persisted); ghosts, red attacker brackets, hover damage on board; panel line follows the hovered tile.
- Bugs found: (1) React StrictMode runs state initializers twice in dev; the first stripped ?seed from the URL, so dev deep links would have fallen to the title → URL now read once at module load; verified against `vite` dev server. (2) A reload test compared innerText with textContent (line break between label and value) — test fixed, app was correct.
- Evidence: `npm run verify` → exit 0 (14 files, 162 tests). `npm run e2e` → 16 passed incl. 7 new: reload resumes identical state and strips ?seed; Continue from title; unreadable save refused + discard; undo through moves and assignment (button and Ctrl/Cmd+Z); undo cleared at turn end, switch persists; preview == damage actually taken over 8 turns; hover preview + switch persists. Screenshot of preview reviewed.
- Status: M7-01..M7-04 VERIFIED. M0-03 still PARTIAL (no CI run; no GitHub remote yet). M5-02 still PARTIAL (victory screen not e2e-exercised).
- Next: M8 polish/accessibility/how-to-play, M9 GitHub Pages.

## 2026-12-05 — Session 2: M8 accessibility, keyboard, phone layout, how to play; M5-02 closed
- Session start: working tree clean at 75d3377; `npm run verify` → exit 0 (162 tests).
- Added @axe-core/playwright (dev, MPL-2.0). Exploratory audit found: monster `<g>` with aria-label but no role (non-interactive phase); Flip buttons' accessible name did not contain their visible text. Both fixed. Later audit found low-contrast class flavour text on hover → uses --muted.
- Keyboard: board is one tab stop with an arrow-key cursor (SPEC v0.7, R-25), cursor shown only for keyboard focus, drives the threat preview, announced via live region; tiles/monsters no longer individual tab stops.
- Bugs found by the new tests/screenshots:
  1. Keyboard focus could not reach End turn after a move: action buttons were disabled during animations (disabled buttons drop focus) and input during animation was silently ignored → buttons stay enabled; an action mid-animation now skips the remaining frames (unit test added).
  2. On phones the page jumped to the log after every action: LogPanel used scrollIntoView (scrolls the page too) → scroll the log box only. Regression test verified to fail on the old code (scrollY 571) and pass on the new.
  3. Help dialog inherited the title screen's centring and 34ch paragraph width; phone header toggles wrapped mid-label.
- How to play: native <dialog> from title and game header (Escape closes, focus returns), range diagram generated from dist(), class rules generated from campaign numbers.
- M5-02: `npm run fixtures` (scripts/make-fixtures.ts) writes e2e/fixtures/victory-save.json — final floor, Ashwyrm at 1 HP; e2e loads it as a save, wins, checks Victory screen, axe, and that the save is cleared.
- Evidence: `npm run verify` → exit 0 (163 tests). `npm run e2e` → 24 passed incl. 8 in m8.spec.ts: axe on title/help/class select/assign/hero turn/victory (no serious or critical), keyboard-only turn (Tab + arrows + Enter), keyboard monster selection, no horizontal overflow at 375px on 5 screens, no page scroll from log on phone, how-to-play content + Escape/focus return, reduced motion (animation none, transition 0s), victory. Screenshots reviewed (help dialog, 375px assign and hero turn).
- Not covered: real screen-reader testing (VoiceOver/NVDA) was not done; axe is automated and partial.
- Status: M8-01, M8-02, M5-02 VERIFIED. Remaining: M0-03 (CI) and M9-01 (Pages) — both need the GitHub repository.

## 2026-12-05 — Session 2 (cont.): M8.5 final audit (owner request)
- Wrote docs/AUDIT.md: reusable audit prompt built on the operating manual (TPL-09, TST layers, TST-04/07/08, ALG-04/12, DOC-05, SEC-09) plus WCAG 2.2, Game Accessibility Guidelines (basic) and Nielsen heuristics. Standards read from primary pages (W3C WCAG 2.2 Rec dated 12 Dec 2024; GAG basic list); snippets alone not relied on.
- Ran it; report docs/audits/2026-12-05.md. Highlights:
  - Independent oracles (src/engine/oracle.test.ts): monster phase 3,000 boards and paths 1,500 grids, 0 disagreements; oracle caught 6/6 planted bugs and 4 tie-break mutants the old suite missed.
  - 25 mutants: 22 caught, 3 equivalent (reasons in report); 3 real gaps found and closed.
  - tests/docs.test.ts: SPEC §4.8 numbers vs content (shown to fail on drift).
  - HCI failures found and fixed (SPEC v0.8): WCAG 2.2.2 (Motion switch), WCAG 1.4.1 (shape-coded markers + read-out), Nielsen #5 (fatal End turn confirmation; new-run replace warning); How to play gains an Accessibility section.
  - Settings now load per field (adding Motion kept existing choices); shared settings store.
  - Existing preview e2e updated for R-28 (it now asserts the warning appears exactly when predicted damage ≥ Health).
- Evidence: `npm run verify` → exit 0 (16 files, 172 tests); `npm run e2e` → 30 passed on 3 consecutive runs; npm audit 0 vulnerabilities.
- Not covered: independent (fresh-session) audit, real screen reader, non-Chromium browsers, human playtest.
- Status: M8.5-01, M8.5-02 VERIFIED. Next: M9 (owner to confirm repo name and public visibility).

## 2026-12-05 — Session 2 (cont.): M9 GitHub Pages
- Owner approved: repository name `lanternfall`, public.
- Pre-publish checks: reference material never in git history; all commits authored with the GitHub noreply address; no personal data in tracked files; npm audit 0.
- Workflows: ci.yml (reusable; verify + Playwright; uploads report on failure), deploy.yml (push to main → CI → build with VITE_BASE=/<repo>/ → deploy-pages). Actions pinned to current majors (checkout v7, setup-node v7, upload-artifact v7, configure-pages v6, upload-pages-artifact v5, deploy-pages v5).
- Found before deploying: e2e used absolute `page.goto('/…')`, which drops the /lanternfall/ base path → made relative; whole suite verified against a local base-path build (30 passed).
- README (play link, accessibility, development, credits with an inspiration/non-affiliation note); feedback link to GitHub issues in How to play (closes the GAG "solicit feedback" gap).
- Repo created (public, homepage + topics); Pages build_type=workflow; pushed 8c1d6a4.
- Evidence: GitHub run 47514077430 → success (checks/verify incl. 30 e2e on ubuntu, build, deploy). `curl` live URL → HTTP 200. `BASE_URL=https://cvele3.github.io/lanternfall/ npx playwright test` → 30 passed against the live site. Live screenshot reviewed.
- Status: M9-01 VERIFIED, M0-03 VERIFIED (CI ran on GitHub). All features in docs/features.json now pass.
- Open: no licence chosen (code is all-rights-reserved by default until the owner picks one); independent fresh-session audit, real screen reader, non-Chromium browsers and human playtests remain recommended.
- Follow-up: the evidence commit (second deploy run 47514298436) failed CI on `prettier --check` for docs/features.json, which I had rewritten with a script and committed without running `npm run verify`. The gate worked: deploy was skipped and the site kept serving the verified build. Fixed formatting; added `.githooks/pre-commit` (format check on staged files, enabled via core.hooksPath) and an AGENTS.md rule.
- Correction: the line above originally claimed the hook had been shown to refuse the bad file. That was wrong. My probe commit (`03a5ceb "probe"`, pushed by mistake) staged nothing unformatted, because features.json was already committed. A real test afterwards: staging a deliberately unformatted file → hook exit 1 with the file named; a formatted file → exit 0. The stray probe commit holds only the hook file and was left in history rather than force-pushing.
- CI run 47514411866 then failed on a timeout: src/sim/sim.test.ts determinism test took 5.9 s on the GitHub runner (default limit 5 s; ~1–2 s locally, so the local 3× flakiness check could not see it). Deploy was skipped again. The simulator tests now use a 60 s timeout.
