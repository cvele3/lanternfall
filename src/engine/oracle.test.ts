/**
 * Audit D (docs/AUDIT.md): an independent oracle for the monster phase, written from the
 * SPEC §4.2–4.5 wording only. It shares no code with src/engine except the state types and
 * the function under test: its own distance, its own line of sight (breakpoint sampling
 * instead of interval clipping), and brute-force relaxation instead of Dijkstra.
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { resolveMonsterPhase } from './monsters'
import { parseGrid } from './grid'
import { shortestPaths } from './path'
import type { GameState, Monster } from './state'
import { buildState } from './testing'
import type { Pos } from './types'

type Tile = 'floor' | 'wall' | 'stairs'
const key = (p: Pos) => `${p.x},${p.y}`
const same = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y

// §4.2 D-01
const d = (a: Pos, b: Pos) => {
  const dx = Math.abs(a.x - b.x)
  const dy = Math.abs(a.y - b.y)
  return 2 * Math.max(dx, dy) + Math.min(dx, dy)
}

// §4.3 D-02/D-03: a segment is blocked by a square iff they overlap in more than one point.
// Independent method: split the segment at every crossing of the square's boundary lines and
// test the midpoint of each positive-length piece for membership in the closed square.
function pieceInside(a: Pos, b: Pos, sq: Pos): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  if (dx === 0 && dy === 0) return false
  const ts: number[] = [0, 1]
  if (dx !== 0) ts.push((sq.x - a.x) / dx, (sq.x + 1 - a.x) / dx)
  if (dy !== 0) ts.push((sq.y - a.y) / dy, (sq.y + 1 - a.y) / dy)
  const sorted = ts.filter((t) => t >= 0 && t <= 1).sort((p, q) => p - q)
  for (let i = 0; i + 1 < sorted.length; i++) {
    if (sorted[i + 1]! - sorted[i]! < 1e-9) continue
    const t = (sorted[i]! + sorted[i + 1]!) / 2
    const x = a.x + t * dx
    const y = a.y + t * dy
    const eps = 1e-9
    if (x >= sq.x - eps && x <= sq.x + 1 + eps && y >= sq.y - eps && y <= sq.y + 1 + eps)
      return true
  }
  return false
}

function sees(from: Pos, to: Pos, blocked: (p: Pos) => boolean, w: number, h: number): boolean {
  const blockers: Pos[] = []
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = { x, y }
      if (!same(p, from) && !same(p, to) && blocked(p)) blockers.push(p)
    }
  for (const ax of [0, 1])
    for (const ay of [0, 1])
      for (const bx of [0, 1])
        for (const by of [0, 1]) {
          const a = { x: from.x + ax, y: from.y + ay }
          const b = { x: to.x + bx, y: to.y + by }
          if (!blockers.some((sq) => pieceInside(a, b, sq))) return true
        }
  return false
}

// §4.4: step costs 2 / 3, brute-force relaxation to a fixpoint.
function costsFrom(start: Pos, enter: (p: Pos) => boolean, w: number, h: number) {
  const cost = new Map<string, number>([[key(start), 0]])
  for (let changed = true; changed;) {
    changed = false
    for (const [k, c] of [...cost]) {
      const [x, y] = k.split(',').map(Number) as [number, number]
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue
          const n = { x: x + dx, y: y + dy }
          if (n.x < 0 || n.y < 0 || n.x >= w || n.y >= h || !enter(n)) continue
          const nc = c + (dx !== 0 && dy !== 0 ? 3 : 2)
          if (nc < (cost.get(key(n)) ?? Infinity)) {
            cost.set(key(n), nc)
            changed = true
          }
        }
    }
  }
  return cost
}

const reading = (a: Pos, b: Pos) => a.y - b.y || a.x - b.x

/** §4.5 option B, from the spec text. */
function oracle(s: GameState) {
  const { width: w, height: h, tiles } = s.grid
  const tile = (p: Pos): Tile | undefined =>
    p.x >= 0 && p.y >= 0 && p.x < w && p.y < h ? tiles[p.y * w + p.x] : undefined
  const hero = s.hero.pos
  const pos = new Map<number, Pos>(s.monsters.map((m) => [m.id, m.pos]))
  // 1. Order fixed at the start: distance to hero, then reading order.
  const order = [...s.monsters].sort(
    (a, b) => d(a.pos, hero) - d(b.pos, hero) || reading(a.pos, b.pos),
  )

  for (const m of order) {
    const here = pos.get(m.id)!
    const others = [...pos].filter(([id]) => id !== m.id).map(([, p]) => p)
    const occupied = (p: Pos) => others.some((o) => same(o, p))
    const enter = (p: Pos) => {
      const t = tile(p)
      return t !== undefined && t !== 'wall' && !same(p, hero)
    }
    const end = (p: Pos) => enter(p) && !occupied(p)
    const cost = costsFrom(here, enter, w, h)
    const cands: { p: Pos; c: number; hd: number }[] = []
    for (const [k, c] of cost) {
      const [x, y] = k.split(',').map(Number) as [number, number]
      const p = { x, y }
      if (end(p)) cands.push({ p, c, hd: d(p, hero) })
    }
    // 2. Shot tiles: in Range and with sight (walls and other monsters block).
    const shot = cands.filter(
      (q) => q.hd <= m.range && sees(q.p, hero, (b) => tile(b) === 'wall' || occupied(b), w, h),
    )
    let dest: Pos = here
    const t1 = shot.filter((q) => q.c <= m.speed)
    if (t1.length > 0) {
      // 3. Tier 1: largest distance, then lowest cost, then reading order.
      t1.sort((a, b) => b.hd - a.hd || a.c - b.c || reading(a.p, b.p))
      dest = t1[0]!.p
    } else if (shot.length > 0) {
      // 4. Tier 2: target = lowest cost, then larger distance, then reading order; move to the
      // reachable tile with the lowest remaining route cost, then lower cost, then reading.
      const target = [...shot].sort((a, b) => a.c - b.c || b.hd - a.hd || reading(a.p, b.p))[0]!
      const back = costsFrom(target.p, enter, w, h)
      const now = cands
        .filter((q) => q.c <= m.speed)
        .map((q) => ({ ...q, rem: back.get(key(q.p)) ?? Infinity }))
        .sort((a, b) => a.rem - b.rem || a.c - b.c || reading(a.p, b.p))
      if (now[0]) dest = now[0].p
    } else {
      // 5. Tier 3: smallest distance to the hero, then lowest cost, then reading order.
      const now = cands
        .filter((q) => q.c <= m.speed)
        .sort((a, b) => a.hd - b.hd || a.c - b.c || reading(a.p, b.p))
      if (now[0]) dest = now[0].p
    }
    pos.set(m.id, dest)
  }

  // 6. Combined attack after all moves, rounded down once, minus Brace (never below 0).
  const attackers = s.monsters
    .filter((m) => {
      const p = pos.get(m.id)!
      const others = [...pos].filter(([id]) => id !== m.id).map(([, q]) => q)
      return (
        d(p, hero) <= m.range &&
        sees(p, hero, (b) => tile(b) === 'wall' || others.some((o) => same(o, b)), w, h)
      )
    })
    .map((m) => m.id)
  const total = s.monsters.filter((m) => attackers.includes(m.id)).reduce((t, m) => t + m.attack, 0)
  const raw = Math.floor(total / s.totals!.defense)
  return { pos, attackers, damage: raw - Math.min(raw, s.braceReduction) }
}

// ---- Random boards ------------------------------------------------------------------------

const arbBoard = fc
  .record({ w: fc.integer({ min: 3, max: 7 }), h: fc.integer({ min: 3, max: 7 }) })
  .chain(({ w, h }) =>
    fc.record({
      rows: fc.array(
        fc.array(fc.constantFrom('.', '.', '.', '#'), { minLength: w, maxLength: w }),
        {
          minLength: h,
          maxLength: h,
        },
      ),
      cells: fc.shuffledSubarray(
        Array.from({ length: w * h }, (_, i) => i),
        { minLength: 2, maxLength: 5 },
      ),
      stats: fc.array(
        fc.record({
          speed: fc.integer({ min: 0, max: 9 }),
          range: fc.integer({ min: 0, max: 8 }),
          attack: fc.integer({ min: 0, max: 12 }),
        }),
        { minLength: 4, maxLength: 4 },
      ),
      defense: fc.integer({ min: 1, max: 10 }),
      brace: fc.integer({ min: 0, max: 2 }),
      w: fc.constant(w),
    }),
  )
  .map(({ rows, cells, stats, defense, brace, w }) => {
    const grid = rows.map((r) => r.join(''))
    // Units stand on floor.
    for (const c of cells) {
      const x = c % w
      const y = Math.floor(c / w)
      grid[y] = grid[y]!.slice(0, x) + '.' + grid[y]!.slice(x + 1)
    }
    const [heroCell, ...monsterCells] = cells
    const at = (c: number) => ({ x: c % w, y: Math.floor(c / w) })
    const s = buildState({
      rows: grid,
      hero: { pos: at(heroCell!) },
      monsters: monsterCells.map((c, i) => ({ pos: at(c), stats: stats[i]! })),
      totals: { defense },
    })
    return { ...s, braceReduction: brace }
  })

describe('audit D: monster phase vs an independent oracle written from SPEC §4.5', () => {
  it('agrees on every monster position, the attackers and the damage', () => {
    fc.assert(
      fc.property(arbBoard, (s) => {
        const engine = resolveMonsterPhase(s)
        const ref = oracle(s)
        const enginePos = Object.fromEntries(
          engine.monsters.map((m: Monster) => [m.id, key(m.pos)]),
        )
        const refPos = Object.fromEntries([...ref.pos].map(([id, p]) => [id, key(p)]))
        expect(enginePos).toEqual(refPos)
        expect([...engine.attackers].sort()).toEqual([...ref.attackers].sort())
        expect(engine.damage).toBe(ref.damage)
      }),
      { numRuns: 3000 },
    )
  })
})

/** §4.4 path tie-break, from the spec text: walk back from the target; among predecessors
 * whose cost + step equals the tile's cost, prefer an orthogonal entry, then the predecessor
 * earliest in reading order. */
function oraclePath(rows: string[], start: Pos, target: Pos): Pos[] | undefined {
  const w = rows[0]!.length
  const h = rows.length
  const enter = (p: Pos) => rows[p.y]?.[p.x] !== undefined && rows[p.y]![p.x] !== '#'
  const cost = costsFrom(start, enter, w, h)
  if (!cost.has(key(target))) return undefined
  const path: Pos[] = []
  let cur = target
  while (!same(cur, start)) {
    path.push(cur)
    const c = cost.get(key(cur))!
    const preds: { p: Pos; diagonal: boolean }[] = []
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue
        const p = { x: cur.x - dx, y: cur.y - dy }
        const pc = cost.get(key(p))
        const diagonal = dx !== 0 && dy !== 0
        if (pc !== undefined && pc + (diagonal ? 3 : 2) === c) preds.push({ p, diagonal })
      }
    preds.sort((a, b) => Number(a.diagonal) - Number(b.diagonal) || reading(a.p, b.p))
    cur = preds[0]!.p
  }
  return path.reverse()
}

describe('audit D: paths vs an independent oracle written from SPEC §4.4', () => {
  it('chooses the same path among equal-cost routes on random grids', () => {
    fc.assert(
      fc.property(arbBoard, (s) => {
        const rows = Array.from({ length: s.grid.height }, (_, y) =>
          s.grid.tiles
            .slice(y * s.grid.width, (y + 1) * s.grid.width)
            .map((t) => (t === 'wall' ? '#' : '.'))
            .join(''),
        )
        const g = parseGrid(rows)
        const start = s.hero.pos
        const tree = shortestPaths(g, start, { canEnter: (p) => rows[p.y]?.[p.x] === '.' })
        for (let y = 0; y < g.height; y++)
          for (let x = 0; x < g.width; x++)
            expect(tree.pathTo({ x, y })).toEqual(oraclePath(rows, start, { x, y }))
      }),
      { numRuns: 1500 },
    )
  })
})
