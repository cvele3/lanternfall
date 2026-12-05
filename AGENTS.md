# Project facts

Original solo dice-tactics browser game named Lanternfall. React + Vite + TypeScript strict, static SPA.

- Spec (source of truth for rules): docs/SPEC.md. Feature list with pass flags: docs/features.json. Session log: docs/progress.md.
- `one-card-dungeon.md` describes a commercial game used only as a mechanics reference. Never copy its name, story, monsters, maps, classes, text or art.
- Rules live only in `src/engine/` (pure TS, no React imports). UI dispatches engine actions; it never re-implements rules.
- Engine tests derive expectations from docs/SPEC.md §4. Change a spec-derived test only together with a SPEC change and a decision-log entry.
- Node >= 20 via fnm (`fnm` is set up in ~/.zshrc). Stack: Vite 8, React 19, TypeScript 7 (strict), Vitest 5, fast-check, Playwright (Chromium), oxlint, Prettier.
- Commands: dev server `npm run dev` · all checks `npm run verify` (typecheck, lint, format check, unit tests, build) · one test file `npx vitest run <path>` · browser tests `npm run e2e` · fix formatting `npm run format` · regenerate e2e save fixtures after save/schema changes `npm run fixtures` · balance report `npm run sim -- --runs 400 --seeds D` (add `--class warden|tinker|skirmisher|emberwitch|all`) (~55 s; seed sets A–E; A is the tuning set, use an untouched set to confirm).
- Balance changes: compare paired on the same seed set, then confirm on a held-out set (SPEC §7). Monster stats: src/content/monsters.ts; floors: src/content/floors.ts.
- Lint (`.oxlintrc.json`) forbids `src/engine`, `src/content`, `src/sim` from importing react, react-dom, `ui/` or `persist/`.
- Run `npm run verify` before every commit. A pre-commit hook in `.githooks/` checks formatting of staged files; enable it in a fresh clone with `git config core.hooksPath .githooks`.
- Prettier ignores all `*.md` files and `e2e/fixtures` on purpose; keep docs hand-formatted.
- Before a release run the audit prompt in `docs/AUDIT.md` (ideally in a fresh session) and file the report under `docs/audits/`.
- Accessibility: `e2e/m8.spec.ts` runs axe on every screen and fails on serious/critical issues; keep it green when changing UI.

- Repository: https://github.com/cvele3/lanternfall (public). Live: https://cvele3.github.io/lanternfall/. Every push to main runs CI (verify + e2e) and deploys to Pages only if it passes (.github/workflows/deploy.yml). Test the live site with `BASE_URL=https://cvele3.github.io/lanternfall/ npm run e2e`. e2e URLs must stay relative (`page.goto('./…')`) so they work under the /lanternfall/ base path.

# Session routine
1. Read docs/progress.md and docs/features.json; pick the highest-priority failing feature of the current milestone.
2. Run `npm run verify` before changing anything.
3. Work on one feature; mark `passes: true` only with evidence logged in docs/progress.md.

# Modules (read only when the trigger applies)
Operating manual: reports/Evidence based AI agent operating manual.md
- Code change → §3.4 COD, §3.8 TST · Bug → §3.5 DBG · Refactor → §3.6 REF
- Balance or rule-change experiments → §3.17 EVL · Multi-session handover → §3.14 MEM, ALG-10
