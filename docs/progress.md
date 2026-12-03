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
