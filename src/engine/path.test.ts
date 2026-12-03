import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { dist } from './geometry'
import { parseGrid, tileAt } from './grid'
import { reachable, shortestPaths, stepCost } from './path'
import type { Grid, Pos } from './types'

const pos = (x: number, y: number): Pos => ({ x, y })
const key = (p: Pos) => `${p.x},${p.y}`
const notWall = (g: Grid) => (p: Pos) => tileAt(g, p) !== 'wall'

describe('step costs — SPEC §4.4', () => {
  it('orthogonal step costs 2, diagonal 3', () => {
    expect(stepCost(pos(0, 0), pos(1, 0))).toBe(2)
    expect(stepCost(pos(0, 0), pos(0, 1))).toBe(2)
    expect(stepCost(pos(0, 0), pos(1, 1))).toBe(3)
  })
})

describe('shortestPaths — SPEC §4.4', () => {
  it('equals open-grid distance on a board without walls', () => {
    const g = parseGrid(['.......', '.......', '.......', '.......', '.......'])
    const tree = shortestPaths(g, pos(2, 1), { canEnter: notWall(g) })
    for (let y = 0; y < g.height; y++)
      for (let x = 0; x < g.width; x++)
        expect(tree.costTo(pos(x, y))).toBe(dist(pos(2, 1), pos(x, y)))
  })

  it('routes around walls and charges the actual path', () => {
    // S . #  .      start (0,0) → (3,0) must detour below the wall column
    // . . #  .
    // . . .  .
    const g = parseGrid(['..#.', '..#.', '....'])
    const tree = shortestPaths(g, pos(0, 0), { canEnter: notWall(g) })
    // cheapest: (1,1) diag 3, (2,2) diag 3, (3,1) diag 3, (3,0) orth 2 = 11
    expect(tree.costTo(pos(3, 0))).toBe(11)
    expect(tree.pathTo(pos(3, 0))).toEqual([pos(1, 1), pos(2, 2), pos(3, 1), pos(3, 0)])
  })

  it('the hero cannot pass through monsters (R-07)', () => {
    const g = parseGrid(['...', '###'])
    const monster = pos(1, 0)
    const tree = shortestPaths(g, pos(0, 0), {
      canEnter: (p) => notWall(g)(p) && key(p) !== key(monster),
    })
    expect(tree.costTo(pos(2, 0))).toBeUndefined()
  })

  it('allows diagonal squeeze between two walls by default (D-04)', () => {
    const g = parseGrid(['.#', '#.'])
    expect(shortestPaths(g, pos(0, 0), { canEnter: notWall(g) }).costTo(pos(1, 1))).toBe(3)
  })

  it('forbids the squeeze when diagonalSqueeze is false', () => {
    const g = parseGrid(['.#', '#.'])
    const tree = shortestPaths(g, pos(0, 0), { canEnter: notWall(g), diagonalSqueeze: false })
    expect(tree.costTo(pos(1, 1))).toBeUndefined()
  })

  it('still allows a diagonal past a single wall corner when diagonalSqueeze is false', () => {
    const g = parseGrid(['.#', '..'])
    const tree = shortestPaths(g, pos(0, 0), { canEnter: notWall(g), diagonalSqueeze: false })
    expect(tree.costTo(pos(1, 1))).toBe(3)
  })

  it('breaks equal-cost ties: orthogonal entry first, then reading order of predecessor', () => {
    const g = parseGrid(['....', '....', '....'])
    const tree = shortestPaths(g, pos(0, 0), { canEnter: notWall(g) })
    // (2,1) costs 5 via (1,0)+diag or via (1,1)+orth → prefer orthogonal entry from (1,1)
    expect(tree.pathTo(pos(2, 1))).toEqual([pos(1, 1), pos(2, 1)])
    // (2,0) costs 4 only via (1,0) orth; (1,1) is 3+3=6 → path through (1,0)
    expect(tree.pathTo(pos(2, 0))).toEqual([pos(1, 0), pos(2, 0)])
  })

  it('returns an empty path to the start and undefined for unreachable tiles', () => {
    const g = parseGrid(['.#.'])
    const tree = shortestPaths(g, pos(0, 0), { canEnter: notWall(g) })
    expect(tree.pathTo(pos(0, 0))).toEqual([])
    expect(tree.pathTo(pos(2, 0))).toBeUndefined()
  })
})

describe('reachable — hero and monster movement rules (SPEC §4.4)', () => {
  it('lists every tile within the Speed budget on open ground', () => {
    const g = parseGrid([
      '.......',
      '.......',
      '.......',
      '.......',
      '.......',
      '.......',
      '.......',
    ])
    const start = pos(3, 3)
    const got = reachable(g, start, 5, { canEnter: notWall(g), canEnd: () => true })
    const expected: string[] = []
    for (let y = 0; y < 7; y++)
      for (let x = 0; x < 7; x++) if (dist(start, pos(x, y)) <= 5) expected.push(key(pos(x, y)))
    expect(got.map((r) => key(r.pos)).sort()).toEqual(expected.sort())
  })

  it('monsters pass through other monsters but cannot end on them', () => {
    const g = parseGrid(['....'])
    const other = pos(1, 0)
    const got = reachable(g, pos(0, 0), 4, {
      canEnter: notWall(g),
      canEnd: (p) => key(p) !== key(other),
    })
    expect(got.map((r) => key(r.pos))).toEqual(['0,0', '2,0'])
  })

  it('returns results in reading order', () => {
    const g = parseGrid(['...', '...'])
    const got = reachable(g, pos(1, 1), 3, { canEnter: notWall(g), canEnd: () => true })
    expect(got.map((r) => key(r.pos))).toEqual(['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'])
  })
})

// ---- Differential and property checks -------------------------------------------------

/** Independent oracle: Bellman-Ford style relaxation until fixpoint (no priority queue). */
function oracleCosts(g: Grid, start: Pos, canEnter: (p: Pos) => boolean): Map<string, number> {
  const cost = new Map<string, number>([[key(start), 0]])
  let changed = true
  while (changed) {
    changed = false
    for (let y = 0; y < g.height; y++)
      for (let x = 0; x < g.width; x++) {
        const c = cost.get(key(pos(x, y)))
        if (c === undefined) continue
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue
            const n = pos(x + dx, y + dy)
            if (n.x < 0 || n.y < 0 || n.x >= g.width || n.y >= g.height || !canEnter(n)) continue
            const nc = c + (dx !== 0 && dy !== 0 ? 3 : 2)
            const old = cost.get(key(n))
            if (old === undefined || nc < old) {
              cost.set(key(n), nc)
              changed = true
            }
          }
      }
  }
  return cost
}

const arbGrid = fc
  .record({ w: fc.integer({ min: 1, max: 8 }), h: fc.integer({ min: 1, max: 8 }) })
  .chain(({ w, h }) =>
    fc.record({
      rows: fc.array(
        fc.array(fc.constantFrom('.', '.', '.', '#'), { minLength: w, maxLength: w }),
        {
          minLength: h,
          maxLength: h,
        },
      ),
      sx: fc.integer({ min: 0, max: w - 1 }),
      sy: fc.integer({ min: 0, max: h - 1 }),
    }),
  )
  .map(({ rows, sx, sy }) => {
    const ascii = rows.map((r) => r.join(''))
    const row = ascii[sy]!
    ascii[sy] = row.slice(0, sx) + '.' + row.slice(sx + 1) // start is always floor
    return { g: parseGrid(ascii), start: pos(sx, sy) }
  })

describe('shortestPaths — differential and properties', () => {
  it('matches the relaxation oracle on random grids', () => {
    fc.assert(
      fc.property(arbGrid, ({ g, start }) => {
        const tree = shortestPaths(g, start, { canEnter: notWall(g) })
        const oracle = oracleCosts(g, start, notWall(g))
        for (let y = 0; y < g.height; y++)
          for (let x = 0; x < g.width; x++)
            expect(tree.costTo(pos(x, y))).toBe(oracle.get(key(pos(x, y))))
      }),
      { numRuns: 500 },
    )
  })

  it('every returned path is a legal chain of steps whose cost sums to costTo', () => {
    fc.assert(
      fc.property(arbGrid, ({ g, start }) => {
        const tree = shortestPaths(g, start, { canEnter: notWall(g) })
        for (let y = 0; y < g.height; y++)
          for (let x = 0; x < g.width; x++) {
            const target = pos(x, y)
            const path = tree.pathTo(target)
            if (path === undefined) continue
            let prev = start
            let total = 0
            for (const step of path) {
              expect(Math.max(Math.abs(step.x - prev.x), Math.abs(step.y - prev.y))).toBe(1)
              expect(tileAt(g, step)).not.toBe('wall')
              total += stepCost(prev, step)
              prev = step
            }
            expect(prev).toEqual(target)
            expect(total).toBe(tree.costTo(target))
          }
      }),
      { numRuns: 300 },
    )
  })

  it('a larger budget never reaches fewer tiles', () => {
    fc.assert(
      fc.property(arbGrid, fc.nat(12), fc.nat(12), ({ g, start }, a, b) => {
        const opts = { canEnter: notWall(g), canEnd: () => true }
        const small = reachable(g, start, Math.min(a, b), opts).map((r) => key(r.pos))
        const big = new Set(reachable(g, start, Math.max(a, b), opts).map((r) => key(r.pos)))
        for (const k of small) expect(big.has(k)).toBe(true)
      }),
      { numRuns: 300 },
    )
  })
})
