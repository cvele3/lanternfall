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
