# M8.5 — Final release audit (reusable prompt)

Run this before every release, ideally in a **fresh session that did not write the code**
(manual TPL-09 / TST-12: an independent reviewer with the spec, the code and a sandbox).
Copy the block below as the prompt. Results go in `docs/audits/<date>.md`; fixes go through
the normal spec → test → code loop.

Sources for the standards used (fetched 2026-12-05):
[WCAG 2.2, W3C Recommendation 12 Dec 2024](https://www.w3.org/TR/WCAG22/) ·
[Game Accessibility Guidelines — Basic](https://gameaccessibilityguidelines.com/basic/) ·
[NN/g — 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) ·
operating manual `reports/Evidence based AI agent operating manual.md` §3.8 TST, §3.9 DOC,
§3.12 SEC, ALG-04, ALG-12, TPL-09.

```text
You are auditing Lanternfall, which you did not write. Inputs: docs/SPEC.md (source of truth),
docs/features.json, docs/progress.md, the code, and the test suites. Do not trust claims in
progress notes, comments or commit messages; re-establish each one with evidence you produce.
Report every item as VERIFIED / PARTIAL / UNVERIFIED / BLOCKED / FAILED (manual ALG-12) with the
command, its result, and the exact scope covered. Fix nothing silently: list findings first,
then fix through spec → failing test → code, and re-run the affected checks.

A. Baseline and flakiness (TST-07)
   1. npm run verify; npm run e2e. Then run unit and e2e suites 3× more; any result that
      differs between runs is a flaky test (FAILED until explained).
   2. npm run sim -- --runs 400 --seeds <an unused set> --class all, compare with SPEC §7/§4.8.

B. Test integrity (TST-04)
   1. Search tests for .skip, .only, .todo, xit, commented-out expectations, `expect(true)`,
      snapshot updates without a SPEC change, and tests with no assertion.
   2. For each spec-derived engine test, confirm the expected value comes from SPEC §4 text,
      not from running the implementation. Regression locks (e.g. RNG) must say so.
   3. Read every e2e test: does it fail if the feature it names is broken? Flag weak oracles.

C. Traceability (ALG-12)
   For every requirement R-xx in SPEC §3 and every decision D-xx in §4: name the test(s) that
   would fail if it were violated, or mark UNVERIFIED. Every passes:true in features.json must
   have matching evidence.

D. Game logic, independently (TST layers 2–3)
   1. Write an independent oracle from the SPEC wording only (not from src/engine), at least
      for the monster phase (§4.5 tiers, ordering, ties, blocking) and damage (§4.5.6), and
      compare it with the engine on thousands of random boards (differential test).
   2. Probe edge cases the spec names or implies: no reachable tile, all shot tiles occupied,
      monster next to hero, Speed 0, Range 0, hero at 1 HP with Flip, Ember on the last
      monster, Brace larger than damage, stat cap, last floor, save/resume mid-turn.

E. Test strength (TST-08)
   Apply ≥ 20 deliberate single-line bugs across engine, preview, undo and save code, one at
   a time; every one must make at least one test fail. Restore the code and prove it with
   git diff. Report surviving mutants as FAILED.

F. Human–computer interaction
   1. WCAG 2.2 A and AA, at least: 1.3.1, 1.4.1 (colour not the only means), 1.4.3 (4.5:1),
      1.4.10 (reflow at 320 CSS px; the game board may use two-dimensional layout),
      1.4.11 (3:1 non-text), 1.4.13, 2.1.1, 2.1.2, 2.2.2 (anything moving > 5 s must be
      pausable/stoppable/hideable), 2.4.3, 2.4.7, 2.4.11, 2.5.8 (targets ≥ 24×24 CSS px),
      3.3.1, 4.1.2, 4.1.3. Automated (axe) results are partial evidence; check each criterion
      by inspection or a targeted test.
   2. Game Accessibility Guidelines, Basic level: go through every item; mark met, partly met,
      not applicable, or gap (with a reason).
   3. Nielsen's 10 heuristics: walk through a full run (title → class → floor → reward →
      defeat/victory) and record concrete violations, especially error prevention (#5) for
      irreversible actions and user control (#3).
   4. Screenshots at 1200 px, 375 px and 320 px of every screen; look at them.

G. Documentation consistency (DOC-01, DOC-05)
   SPEC tables (monster stats, class numbers), the in-game How to play and the code must
   agree; prefer an executable check over reading.

H. Dependencies and data (SEC-09)
   npm audit; list licences of runtime dependencies; confirm only localStorage is used and
   nothing is sent over the network.

I. Report
   A table per section (item | status | evidence | follow-up), then the list of fixes made with
   their before/after evidence, then residual risks and what this audit did not cover.
```
