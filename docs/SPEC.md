# Lanternfall — Design Spec v0.8

Status: **approved by owner 2026-12-03** (plan checkpoint, manual HAC-07) · Date: 2026-12-03
Stack: React + Vite + TypeScript (strict), static single-page app, no backend.

## 0. Why this exists and how it was produced

The owner wants a browser game built from the mechanics described in `one-card-dungeon.md`.
That file documents *One Card Dungeon* (Barny Skinner / Little Rocket Games), a commercial game.
We do **not** recreate that product: no name, story (Sceptre of M'Guf-yn), monster roster, level
maps, class cards, art or look are copied. We build an **original solo dice-tactics roguelike in the
same genre**, reusing general mechanics (assign rolled dice to stats, grid movement with diagonal
cost, Defense-priced damage, combined monster attack, heal-or-upgrade between floors) with our own
theme, content, rulings and some deliberate rule changes (§4.6).

Method follows `reports/Evidence based AI agent operating manual.md` (v1.1):
- Task class: **Complex + Long-running** (§2.2): written plan, feature list with pass flags,
  progress log, one unit per session, end-to-end verification before a feature is marked done (MEM-01..10).
- Design note per ARC-01/ARC-07 and TPL-07: requirements in EARS form, out-of-scope list,
  options with trade-offs, decision log.
- Verification per TST/ALG-04: expectations derived from this spec (not from the implementation),
  property-based + differential tests for geometry, scenario tests, e2e on fixed seeds.
- Balance changes treated as experiments (EVL): headless simulator, fixed seed sets, paired comparison.

## 1. Problem and goals

| ID | Goal |
|---|---|
| G1 | A complete, winnable 12-floor solo campaign playable in the browser on desktop and mobile. |
| G2 | Rules are deterministic and fully specified: every edge case the reference text leaves open (§4.7) has one written ruling, implemented once, tested. |
| G3 | The interface makes the math visible: reachable tiles, path cost, range/line of sight, cost per hit, predicted incoming damage. |
| G4 | Runs are reproducible from a seed (debugging, sharing, daily challenge later). |
| G5 | Balance is measured, not guessed: a bot + simulator reports win rate and per-floor death distribution. |

## 2. Out of scope for v1

- Any content, names, art or level layouts from *One Card Dungeon* or its expansions.
- Expansion-style modules (items, chests, bosses with special dice, alternate campaigns) — candidates for v2.
- Accounts, server, leaderboards, multiplayer, monetization.
- Procedural map generation (v2 candidate; v1 uses hand-authored maps).
- Localization beyond English (strings kept in one module so it can be added later).
- Sound/music (v1.x candidate).

## 3. Requirements (EARS) — acceptance criteria

Each maps to a feature ID in `docs/features.json` and to a verification method.

**Turn structure**
- R-01 WHEN a turn starts THE SYSTEM SHALL roll three d6 from the run's seeded RNG and show them unassigned.
- R-02 WHEN the player has assigned each die to exactly one of Speed, Attack, Defense THE SYSTEM SHALL set turn totals = base + die for those three stats and Range total = base Range.
- R-03 WHILE in the hero phase THE SYSTEM SHALL let the player move and attack in any order until Speed and Attack budgets are spent or the player ends the turn.
- R-04 WHEN the player ends the turn THE SYSTEM SHALL resolve monster movement for every living monster, then one combined attack, then start the next turn or end the run.
- R-05 WHEN the last monster on a floor dies THE SYSTEM SHALL immediately end the floor (discarding unspent budgets) and offer the reward choice.

**Movement**
- R-06 THE SYSTEM SHALL charge 2 Speed per orthogonal step and 3 per diagonal step along the actual path.
- R-07 THE SYSTEM SHALL NOT let the hero enter or pass through walls or monster tiles.
- R-08 WHEN the player selects a reachable tile THE SYSTEM SHALL move the hero along a cheapest legal path and deduct its cost.

**Attacking**
- R-09 WHEN the player attacks a monster within Range and line of sight THE SYSTEM SHALL charge the monster's Defense per 1 HP removed and allow multiple hits on one or several targets while budget remains.
- R-10 IF a target is out of Range or line of sight THEN THE SYSTEM SHALL reject the attack and explain which condition failed.
- R-11 WHEN a monster reaches 0 HP THE SYSTEM SHALL remove it immediately so its tile no longer blocks movement or sight.

**Monsters**
- R-12 THE SYSTEM SHALL resolve monster movement one monster at a time in the order and with the targeting rules of §4.5, with fully deterministic tie-breaks.
- R-13 WHEN all monsters have moved THE SYSTEM SHALL compute damage = floor(sum of Attack of monsters with Range and sight ÷ hero's total Defense this turn).
- R-14 IF hero Health reaches 0 THEN THE SYSTEM SHALL end the run as a loss and show a run summary.

**Progression**
- R-15 WHEN a floor is cleared THE SYSTEM SHALL offer exactly one of: heal to max Health, or +1 to one base stat (subject to cap).
- R-16 WHEN floor 12 is cleared THE SYSTEM SHALL end the run as a win.
- R-17 THE SYSTEM SHALL offer one optional class chosen at run start, with its power usable per its frequency (§4.8).

**Interface aids**
- R-18 WHILE the hero phase is active THE SYSTEM SHALL highlight tiles reachable with remaining Speed and show the path cost on hover/focus.
- R-19 WHILE an attack is possible THE SYSTEM SHALL highlight valid targets and show cost per hit and max hits affordable.
- R-20 WHERE threat preview is enabled THE SYSTEM SHALL show, for the hero's current tile, each monster's predicted end tile, which monsters will attack, and the predicted damage, computed by the same engine code as the real monster phase; WHEN the player hovers or focuses a reachable tile THE SYSTEM SHALL show the predicted damage for ending the turn there.
- R-21 WHERE undo is enabled THE SYSTEM SHALL allow undoing any action taken this turn (dice assignment, Flip, moves, attacks, Brace, Ember), because no hidden information is revealed before the turn ends; undo history SHALL clear when the turn ends or the floor is cleared.

**Persistence and reproducibility**
- R-22 WHEN any action is committed THE SYSTEM SHALL autosave the full engine state (including RNG state, log and this turn's undo history) to localStorage; reloading SHALL resume the identical state (no reroll by reload). A `?seed=` deep link starts a new run and is then removed from the address bar so a reload resumes it. A finished run (won or lost) is not resumable.
- R-27 THE SYSTEM SHALL let the player switch undo, threat preview and motion on or off independently (all on by default) and remember the choice. With motion off, no animation runs (WCAG 2.2.2; v0.8).
- R-28 WHERE threat preview is enabled, IF ending the turn would reduce Health to 0 THEN the End turn control SHALL say so and require a second press to confirm (Nielsen #5; v0.8).
- R-29 WHEN the player starts a new run while a saved run exists THE SYSTEM SHALL state that the saved run will be replaced (v0.8).
- R-30 Information on the board SHALL NOT rely on colour alone (WCAG 1.4.1): monsters that will attack carry a "!" badge, the selected monster a full frame, attackable monsters corner brackets, the keyboard cursor white corner brackets; the cursor read-out names monsters that will hit you (v0.8).
- R-23 THE SYSTEM SHALL start a run from a displayed seed and produce identical outcomes for identical seed + action sequences.
- R-24 IF a save has an unknown schema version THEN THE SYSTEM SHALL refuse it with a message and offer a new run, never crash.

**Quality**
- R-25 THE SYSTEM SHALL be fully playable by keyboard and by touch, and respect `prefers-reduced-motion`. Keyboard (v0.7): Tab reaches dice, board and buttons; on the board, arrow keys move a cursor that drives the threat preview and is announced via a live region, Enter moves there or selects the monster there, Home returns to the hero, Escape hides the cursor; Ctrl/Cmd+Z undoes.
- R-26 THE SYSTEM SHALL build to static files deployable on any static host.

## 4. Rules specification (the oracle for engine tests)

### 4.1 Board
- Rectangular grid, default 7×7 (per-floor configurable). Coordinates `(x, y)`, origin top-left, reading order = by `y`, then `x`.
- Tile kinds: `floor`, `wall`, `stairs` (floor that is the hero spawn).
- Occupants: one hero, 0..N monsters; at most one occupant per tile.

### 4.2 Distance and Range
- D-01 `dist(a, b) = 2·max(dx, dy) + min(dx, dy)` with `dx = |ax − bx|`, `dy = |ay − by|` (open-grid movement cost). Obstacles do **not** change Range distance; walls only matter through line of sight. *(Reference text leaves obstacle detours open; we choose the simple, deterministic reading.)*
- In Range ⇔ `dist ≤ Range`. Spec-derived checks: offsets (1,0)→2, (1,1)→3, (2,0)→4, (2,1)→5, (2,2)→6, (3,0)→6.

### 4.3 Line of sight
- D-02 A shooter at tile S sees tile T iff at least one of the 16 segments joining a corner of S to a corner of T is not blocked by any blocking tile.
- Blocking tiles: walls, and any occupied tile other than S and T (monsters block shots, for both sides). Tiles outside the board do not block.
- D-03 (revised v0.2) A segment is blocked by a tile iff the segment and the tile's **closed** square overlap in more than a single point — i.e. it passes through the interior **or runs along an edge**. Touching only at a corner point does not block. Zero-length segments (shared corner) never block.
  - Consequence 1: a single wall directly between two tiles in a straight row blocks sight (every corner-to-corner segment overlaps the wall's square).
  - Consequence 2: diagonally adjacent tiles always see each other, even between two diagonally touching walls (consistent with D-04).
  - v0.1 said edge-running lines do not block; that let every straight-row shot slide along a wall's edge, so walls never blocked row shots. Found while deriving test cases, before implementation.
- Implemented with exact integer/rational arithmetic (corners are integer points); no floating point.

### 4.4 Movement
- Costs: orthogonal step 2, diagonal step 3.
- D-04 Diagonal steps past wall corners are allowed, including between two diagonally touching walls (consistent with D-03). Kept behind a config flag `diagonalSqueeze` so the simulator can test the alternative.
- Hero: cannot enter or pass walls or monsters.
- Monsters: cannot enter or pass walls or the hero; can pass through other monsters but cannot end on one.
- Pathfinding: Dijkstra over the 8-neighbour graph with costs 2/3. Among equal-cost predecessors of a tile, prefer the one entered by an orthogonal step, then the predecessor earliest in reading order. With `diagonalSqueeze: false`, a diagonal step is forbidden when both orthogonally adjacent tiles it cuts past are walls.

### 4.5 Monster phase (deliberately different from the reference; see 4.6)
1. Order: living monsters sorted by `dist` to hero ascending; ties by reading order of their tile. The order is fixed at the start of the monster phase (positions before anyone moves). Each monster then acts fully before the next, against the updated board. A monster's own previous tile never blocks its own shot.
2. Let *shot tiles* = free tiles (or the monster's own tile) from which `dist ≤ monster.Range` and line of sight to the hero exist (current positions as blockers).
3. **Tier 1** — if any shot tile is reachable this turn (path cost ≤ monster Speed): pick the one with the **largest** `dist` to the hero; ties → lowest path cost; ties → reading order. Move there.
4. **Tier 2** — else, if any shot tile is reachable at all: pick the target shot tile with the lowest path cost (ties: larger `dist`, then reading order). Then move to the tile, among tiles reachable this turn where it can end (including staying), with the lowest remaining path cost to that target; ties → lower cost this turn → reading order. *(v0.3: v0.1–0.2 said "advance along the cheapest path", which froze Speed-2 monsters whose cheapest path began with a diagonal step costing 3. Found by the simulator as 600-turn stalls.)*
5. **Tier 3** — else: among tiles reachable this turn, move to the one with smallest `dist` to the hero; ties → lowest cost → reading order. Staying put is a valid choice.
6. After all moves: attackers = monsters with `dist ≤ Range` and sight; `damage = floor(ΣAttack ÷ heroDefenseTotal)`; Defense total is always ≥ 2 so no division by zero (assert anyway).

### 4.6 Intentional differences from the reference rules (decision D-05)
- The reference has monsters prefer a maximum-Range tile even when it is unreachable this turn, and lets the player choose among tied paths. We use "best shot reachable now, else advance" (§4.5) and fully deterministic tie-breaks. Rationale: smarter, readable enemies; exact threat preview (R-20) requires zero player choice in the monster phase; and it makes the game our own design.
- The simulator implements the reference-style priority as `aiMode: 'classic'` for comparison only.

### 4.7 Remaining rulings for cases the reference leaves open
| ID | Case | Ruling |
|---|---|---|
| D-06 | Activation ties between equally close monsters | Reading order (§4.5.1). |
| D-07 | Stats above 6 | Base stats cap at `statCap` (default 9); Health max 6 unless a class says otherwise. |
| D-08 | Unspent budgets at floor clear | Discarded. |
| D-09 | Damage rounding | Floor once on the combined sum (never per monster). |
| D-10 | Undo | Allowed for every action of the current turn, cleared when the turn ends or the floor is cleared (R-21, v0.6). |
| D-11 | Save/resume | Full state incl. RNG autosaved; reload cannot reroll (R-22). |

### 4.8 Original content (initial values — all tunable via simulator)
**Hero, the Lampwright:** Health 6 (max 6); base Speed 1, Attack 1, Defense 1, Range 2.

**Monsters** (v1 stats, balanced with the simulator in M5 — see §7 results):
| Monster | HP | Speed | Attack | Defense | Range | Role |
|---|---:|---:|---:|---:|---:|---|
| Cinder Mite | 2 | 5 | 6 | 3 | 2 | melee swarm |
| Shade Bat | 1 | 7 | 6 | 3 | 3 | fast flanker |
| Gloomcap | 2 | 2 | 6 | 4 | 6 | slow artillery |
| Slateback | 4 | 4 | 11 | 5 | 2 | tank |
| Ashwyrm (floor 12) | 6 | 4 | 11 | 5 | 4 | boss |

**Floors:** 12 hand-authored maps in 4 zones (Upper Shafts, Fungal Galleries, Flooded Works, The Furnace), each zone 3 floors of escalating count/mix; floor 12 is the Ashwyrm with escorts. Maps authored as ASCII in `src/content/floors.ts`; monster mix per floor (v1): 2,3,3 / 3,4,4 / 4,4,3 / 5,5,3 (boss + 2 Shade Bats), validated at build/test time (every spawn on floor, stairs present, all tiles reachable).

**Classes** (one optional per run; originals; v0.4 revised before implementation):
| Class | Power | When | Action |
|---|---|---|---|
| Warden | **Brace:** this turn's combined monster damage is reduced by `BRACE` (1; min 0). | Once per floor, during your turn, before ending it | `USE_POWER brace` |
| Tinker | **Flip:** pay `FLIP_COST` Health (1; needs more Health than that) to turn one rolled Energy die to its opposite face (n → 7 − n). | Once per floor, before assigning dice | `USE_POWER flip die` |
| Skirmisher | **Hit and run:** the first time you destroy a monster each turn, gain `SKIRMISH` Speed (4). | Every turn, automatic | — |
| Emberwitch | **Ember:** deal 1 damage to a monster in Range and sight, ignoring Defense and costing no Attack. Can destroy it (and clear the floor). | Once per floor, during your turn | `USE_POWER ember target` |

- "Once per floor" resets when a floor starts. Brace lasts until the end of the current turn.
- The threat preview includes an active Brace.
- Balance target: every class beats no class, and the spread between classes is ≤ 10 percentage points (simulator, held-out seeds).
- v1 result (2026-12-03): first pass (Brace 2, Skirmish 3, free Flip) on set A/200: none 43.0%, Warden 80.0%, Tinker 83.0%, Skirmisher 57.5%, Emberwitch 57.5% — Warden and Tinker far too strong. Tuned to Brace 1, Skirmish 4, Flip costs 1 Health (the bot values that Health like damage taken). **Held-out set E, 400 runs each: none 38.5%, Warden 56.8%, Tinker 54.5%, Skirmisher 53.0%, Emberwitch 58.5% — spread 5.5 pp, all +14.5 to +20 pp over no class.**
- v0.4 changes: Skirmisher was "first diagonal step each turn costs 2" (needs a turn-state-dependent path cost, hard to read in play); Emberwitch was "one hit costs 2 less" (a hidden pending modifier). Warden reduction starts at 2 instead of 1, subject to tuning.

## 5. Architecture

### 5.1 Options considered
| Decision | Options | Choice and reason |
|---|---|---|
| Rules location | (a) logic inside React components (b) pure TS engine, UI dispatches actions | **(b)**. Testable headless, reused by simulator and threat preview, deterministic replay. |
| State management | Redux / Zustand / `useReducer` around engine | **`useReducer` + context.** The engine is already a reducer; no extra dependency (ARC-04 simplest design). |
| Board rendering | Canvas / DOM grid / SVG | **SVG** in React: crisp scaling, easy LOS lines and highlights, accessible focusable tiles. |
| Styling | Tailwind / CSS Modules | **CSS Modules** + CSS variables for theme. Fewer moving parts; revisit if styling velocity suffers. |
| Routing | react-router / screen state machine | **Screen state machine** (title → class → game → reward → end). No URLs needed in v1. |
| RNG | `Math.random` / seeded PRNG | **Seeded PRNG** (mulberry32 or sfc32), state stored in game state (R-22/23). |
| Animation | Framer Motion / CSS transitions | **CSS transitions** driven by the engine's event list; add a library only if needed. |

### 5.2 Engine contract
```ts
type Phase = 'assign' | 'hero' | 'reward' | 'won' | 'lost';
type Action =
  | { type: 'ASSIGN'; speed: 0|1|2; attack: 0|1|2; defense: 0|1|2 } // die indices, a permutation
  | { type: 'MOVE'; to: Pos }
  | { type: 'ATTACK'; target: MonsterId; hits: number }
  | { type: 'END_TURN' }
  | { type: 'CHOOSE_REWARD'; reward: { kind: 'heal' } | { kind: 'upgrade'; stat: StatName } }
  | { type: 'USE_POWER'; power: 'brace' }
  | { type: 'USE_POWER'; power: 'flip'; die: 0|1|2 }
  | { type: 'USE_POWER'; power: 'ember'; target: MonsterId };

function step(campaign: Campaign, state: GameState, action: Action):
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; error: RuleError };            // never throws on illegal input
```
- v0.2: dice are rolled automatically when a turn starts (event `rolled`); there is no ROLL action. The UI animates the roll from the event.
- `Campaign` (hero stats, stat cap, monster types, floors) is static content passed to `step`; monster instances copy their type's stats at spawn.
- `GameState` is plain JSON (serializable, versioned with `schemaVersion`).
- `GameEvent` (Rolled, Moved, Hit, Killed, MonsterMoved{path}, MonsterAttack{attackers, damage}, FloorCleared, …) drives animation and the log.
- Queries (pure): `reachable(state)`, `pathTo(state, pos)`, `inRange`, `hasLOS`, `validTargets`, `predictMonsterPhase(state)`.

### 5.3 Source layout
```
src/engine/   types, rng, geometry (dist), los, path, ai, rules (step), selectors — no React imports
src/content/  monsters, classes, floors/ (ASCII maps), content validation
src/sim/      bot (heuristic player), simulate (batch runs, stats)
src/ui/       App, screens/, board/, dice/, panels/, hooks/, styles/
src/persist/  save/load with schema versioning
scripts/      sim CLI (balance reports)
e2e/          Playwright specs (fixed seeds)
```
An ESLint import rule forbids `src/engine` from importing `react` or `src/ui` (enforced boundary, COD-14).

## 6. Verification strategy (ALG-04 tier V2 for the engine, V1 for UI)

| Layer | What | Oracle |
|---|---|---|
| Spec-derived unit tests | Range table (§4.2), damage examples, worked turn, reward rules, threshold formula `minDefense = floor(A/(h+1))+1` | This spec — written **before** engine code (COD-09) |
| Property tests (fast-check) | `dist` symmetry/triangle bounds; LOS symmetry; path cost ≥ `dist` on open grid and = `dist` with no walls; reachable set monotone in Speed | Mathematical properties |
| Differential tests | Dijkstra vs brute-force BFS-over-costs on random small grids; exact LOS vs high-resolution sampling | Independent reference implementations |
| Scenario tests | Hand-built boards for each AI tier and tie-break; floor clear mid-turn; death; class powers | §4.5–4.8 |
| Determinism | Same seed + action log ⇒ identical final state hash | R-23 |
| Content validation | Every floor map passes structural checks | §4.8 |
| E2E (Playwright) | Fixed-seed scripted run: roll → assign → move → attack → end turn → reward; reload resumes identical state | R-01..R-22 |
| Manual check | Read 10–20 bot game logs per balance change | EVL-08 |

Test integrity (TST-04): spec-derived test files are changed only with a matching spec change noted in the decision log.

## 7. Balance method (EVL applied to game design)
- Bot: greedy one-turn lookahead — enumerates die assignments × end tiles × kill options, scores with `predictMonsterPhase` (damage taken, kills, HP). Optional deeper search later.
- `npm run sim -- --runs 2000 --seed-set A` reports win rate with 95% Wilson interval, death-floor histogram, mean turns per floor, reward choices.
- Every content or rule change is compared **paired on the same seed set** against the previous build; a change is accepted only if the target metric moves outside noise.
- Target: competent bot wins 25–45%; no single floor accounts for > 30% of deaths.
- v1 result (2026-12-03): tuned on seed set A (150–200 runs); intermediate checks on B and C; **final held-out check on set D, 400 runs: win rate 40.0% (95% CI 35.3–44.9%), worst floor 21.3% of deaths (floor 12)**. Most dangerous floors: 12, 10, 9.
- Caveat: the bot sees the exact monster-phase prediction and searches every option each turn, so it approximates a careful player using threat preview. Human win rates without the preview are likely lower. Playtest feedback overrides simulator numbers.
- Bot behaviour added during tuning: aggression grows with turns without progress, so neither side can wait forever.

## 8. Milestones (vertical slices; one per session where possible)
| M | Deliverable | Exit evidence |
|---|---|---|
| M0 | Scaffold: Vite React TS strict, ESLint, Prettier, Vitest, fast-check, Playwright, `npm run verify`, CI workflow, AGENTS.md commands filled | `npm run verify` green on empty app |
| M1 | Engine geometry: rng, dist, LOS, pathfinding | Spec, property and differential tests pass |
| M2 | Engine rules: turn loop, attacks, monster AI, damage, floor clear, reward, win/loss | Scenario + determinism tests pass |
| M3 | Bot + simulator CLI | Sim report on 1 test floor; deterministic across runs |
| M4 | UI vertical slice: one floor fully playable (board, dice assign, move, attack, end turn, log) | E2E fixed-seed turn passes; manual play |
| M5 | Content: 12 floors, 5 monsters, rewards, win/loss screens; first balance pass | Content validation + sim report within target |
| M6 | Classes | Scenario tests per power; sim per class |
| M7 | Autosave, undo, threat preview, seed display | E2E reload test; preview == actual on test boards |
| M8 | Polish: animations, accessibility, responsive/mobile, how-to-play | Keyboard-only e2e; axe check; reduced motion |
| M9 | Deploy static build to GitHub Pages (Actions workflow, Vite `base` set to repo path) | Live URL smoke test |

## 9. Risks
| Risk | Mitigation |
|---|---|
| LOS/geometry edge-case bugs | Exact arithmetic; property + differential tests (M1) before UI exists |
| Ambiguous AI behavior → "unfair" feel | Fully specified tiers + threat preview showing exactly what will happen |
| Balance unknown (stats are guesses) | Simulator with paired seeds; content in data files |
| Rules logic leaking into components | Engine boundary enforced by lint rule; UI only dispatches actions |
| Scope creep (expansion-style modules) | Out-of-scope list; features.json is the source of truth |
| IP proximity to the reference game | Original name/theme/content/art; mechanics only; no assets or text copied |
| Node.js not installed on the dev machine | Install Node LTS (≥ 20) before M0 |

## 10. Decision log
| # | Decision | Rationale | Rejected |
|---|---|---|---|
| 1 | Original game in the same genre, not a recreation | Avoid reproducing a commercial product's identity and content | Faithful digital port |
| 2 | Pure TS engine + `useReducer` | Testable, deterministic, reused by sim and preview | Logic in components; Redux |
| 3 | Range = open-grid distance, sight handles walls (D-01) | Simple, deterministic | Path-based range |
| 4 | LOS blocked by interior or edge overlap, not by corner touch (D-03, revised v0.2) | Walls block straight-row shots; exact; symmetric; consistent with diagonal squeeze | v0.1 rule (edge-running lines clear) — walls failed to block row shots |
| 5 | "Best reachable shot" AI with deterministic ties (D-05) | Exact preview, readable enemies, own design | Reference priority + player-chosen ties |
| 6 | Autosave with RNG state (D-11) | No reroll-by-reload | Save only between floors |
| 7 | Title Lanternfall; assists toggleable; GitHub Pages hosting | Owner decision 2026-12-03 | — |
| 8 | Monster AI option B confirmed (D-05) | Owner decision 2026-12-03; keeps threat preview exact | Reference-style priority |
| 14 | Motion switch, shape-coded board markers, lethal End-turn confirmation, new-run warning (v0.8) | M8.5 audit: WCAG 2.2.2 and 1.4.1 failures, Nielsen #5 | Rely on the OS reduced-motion setting and colour |
| 13 | Input during an animation skips the rest of it; buttons are never disabled for animations (v0.7) | Disabled buttons dropped keyboard focus and inputs were silently ignored | Disable controls while animating |
| 12 | Board keyboard cursor instead of one tab stop per tile (v0.7) | ~30 tab stops per turn; cursor also drives the preview and screen-reader descriptions | Tab through every tile |
| 11 | Tinker's Flip costs 1 Health; Brace 1; Skirmish +4 (v0.5) | Simulator: free Flip and Brace 2 gave 80–83% vs 57% for the others | Weaker numbers only (Tinker had no numeric knob) |
| 10 | Skirmisher and Emberwitch redesigned before implementation (v0.4) | Simpler rules, visible effects, no path-cost state | Diagonal discount; pending hit discount |
| 9 | Tier 2 advances by remaining route cost, not along one fixed path (v0.3) | Slow monsters froze when the cheapest path began with an unaffordable diagonal | Follow the cheapest path prefix |

## 11. Owner decisions and open questions
Answered 2026-12-03:
1. Title: **Lanternfall** (mine-descent theme).
2. Assists: undo and threat preview available; **each can be switched on/off in settings** (both on by default).
3. Hosting: **GitHub Pages**.

4. Monster AI: **"best reachable shot" (§4.5)**; reference-style priority kept only as simulator `aiMode: 'classic'`.
