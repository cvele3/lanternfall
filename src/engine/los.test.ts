import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { hasLineOfSight, segmentBlockedBySquare } from './los'
import type { Pos } from './types'

const pos = (x: number, y: number): Pos => ({ x, y })
const key = (p: Pos) => `${p.x},${p.y}`
const blockers = (...ps: Pos[]) => {
  const set = new Set(ps.map(key))
  return (p: Pos) => set.has(key(p))
}
const none = () => false

describe('line of sight — SPEC §4.3 (D-02, D-03 v0.2)', () => {
  it('is clear on an empty board', () => {
    expect(hasLineOfSight(pos(0, 0), pos(5, 3), none)).toBe(true)
  })

  it('a wall directly between two tiles in a row blocks (D-03 consequence 1)', () => {
    expect(hasLineOfSight(pos(0, 0), pos(2, 0), blockers(pos(1, 0)))).toBe(false)
    expect(hasLineOfSight(pos(4, 1), pos(4, 3), blockers(pos(4, 2)))).toBe(false)
  })

  it('a wall beside the row does not block', () => {
    expect(hasLineOfSight(pos(0, 0), pos(3, 0), blockers(pos(1, 1), pos(2, 1)))).toBe(true)
  })

  it('diagonal neighbours always see each other, even between two walls (D-03 consequence 2)', () => {
    expect(hasLineOfSight(pos(0, 0), pos(1, 1), blockers(pos(1, 0), pos(0, 1)))).toBe(true)
  })

  it('an intervening occupied tile blocks; one off the line does not', () => {
    expect(hasLineOfSight(pos(0, 0), pos(2, 0), blockers(pos(1, 0)))).toBe(false)
    expect(hasLineOfSight(pos(0, 0), pos(0, 4), blockers(pos(0, 2)))).toBe(false)
    expect(hasLineOfSight(pos(0, 0), pos(0, 4), blockers(pos(2, 2)))).toBe(true)
  })

  it("ignores the shooter's and the target's own tiles", () => {
    expect(hasLineOfSight(pos(0, 0), pos(3, 2), blockers(pos(0, 0), pos(3, 2)))).toBe(true)
  })

  it('a full wall line between the tiles blocks', () => {
    const wallColumn = blockers(pos(2, 0), pos(2, 1), pos(2, 2), pos(2, 3), pos(2, 4))
    expect(hasLineOfSight(pos(0, 2), pos(4, 1), wallColumn)).toBe(false)
  })
})

describe('segmentBlockedBySquare — overlap of more than one point with the closed square', () => {
  it('blocks a segment through the interior', () => {
    expect(segmentBlockedBySquare(pos(0, 0), pos(2, 2), pos(1, 1))).toBe(true)
  })
  it('blocks a segment running along an edge', () => {
    expect(segmentBlockedBySquare(pos(0, 1), pos(3, 1), pos(1, 1))).toBe(true)
    expect(segmentBlockedBySquare(pos(1, 0), pos(1, 3), pos(1, 1))).toBe(true)
  })
  it('does not block a segment touching only a corner', () => {
    expect(segmentBlockedBySquare(pos(0, 0), pos(2, 2), pos(1, 0))).toBe(false)
    expect(segmentBlockedBySquare(pos(0, 2), pos(1, 1), pos(1, 1))).toBe(false)
  })
  it('does not block a zero-length segment', () => {
    expect(segmentBlockedBySquare(pos(1, 1), pos(1, 1), pos(1, 1))).toBe(false)
  })
  it('does not block a segment that misses the square', () => {
    expect(segmentBlockedBySquare(pos(0, 0), pos(5, 0), pos(2, 2))).toBe(false)
  })
})

/**
 * Independent oracle: split the segment at every parameter t where it crosses one of the
 * square's boundary lines, and test the midpoint of each sub-interval for being inside the
 * closed square. Positive-length overlap exists iff some sub-interval of positive length
 * has its midpoint inside. Exact: t values are rationals compared by cross-multiplication.
 */
function oracleBlocked(a: Pos, b: Pos, sq: Pos): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  if (dx === 0 && dy === 0) return false
  type Q = [number, number] // n/d, d > 0
  const q = (n: number, d: number): Q => (d < 0 ? [-n, -d] : [n, d])
  const ts: Q[] = [q(0, 1), q(1, 1)]
  for (const line of [sq.x, sq.x + 1]) if (dx !== 0) ts.push(q(line - a.x, dx))
  for (const line of [sq.y, sq.y + 1]) if (dy !== 0) ts.push(q(line - a.y, dy))
  const inRange = ts.filter(([n, d]) => n >= 0 && n <= d)
  inRange.sort((u, v) => u[0] * v[1] - v[0] * u[1])
  for (let i = 0; i + 1 < inRange.length; i++) {
    const [n1, d1] = inRange[i]!
    const [n2, d2] = inRange[i + 1]!
    if (n1 * d2 === n2 * d1) continue // zero-length sub-interval
    // midpoint t = (n1/d1 + n2/d2) / 2 = (n1*d2 + n2*d1) / (2*d1*d2); point = a + t*(dx,dy)
    const tn = n1 * d2 + n2 * d1
    const td = 2 * d1 * d2
    // inside closed square: sq.x*td <= a.x*td + tn*dx <= (sq.x+1)*td, same for y
    const px = a.x * td + tn * dx
    const py = a.y * td + tn * dy
    if (px >= sq.x * td && px <= (sq.x + 1) * td && py >= sq.y * td && py <= (sq.y + 1) * td) {
      return true
    }
  }
  return false
}

const arbPt = fc.record({ x: fc.integer({ min: 0, max: 8 }), y: fc.integer({ min: 0, max: 8 }) })
const arbTile = fc.record({ x: fc.integer({ min: 0, max: 7 }), y: fc.integer({ min: 0, max: 7 }) })

describe('line of sight — properties and differential check', () => {
  it('segmentBlockedBySquare agrees with the independent oracle', () => {
    fc.assert(
      fc.property(arbPt, arbPt, arbTile, (a, b, sq) => {
        expect(segmentBlockedBySquare(a, b, sq)).toBe(oracleBlocked(a, b, sq))
      }),
      { numRuns: 5000 },
    )
  })

  it('is symmetric', () => {
    fc.assert(
      fc.property(arbTile, arbTile, fc.array(arbTile, { maxLength: 12 }), (s, t, walls) => {
        const isBlocking = blockers(...walls)
        expect(hasLineOfSight(s, t, isBlocking)).toBe(hasLineOfSight(t, s, isBlocking))
      }),
      { numRuns: 2000 },
    )
  })

  it('adding a blocker never creates sight', () => {
    fc.assert(
      fc.property(
        arbTile,
        arbTile,
        fc.array(arbTile, { maxLength: 10 }),
        arbTile,
        (s, t, walls, extra) => {
          const before = hasLineOfSight(s, t, blockers(...walls))
          const after = hasLineOfSight(s, t, blockers(...walls, extra))
          expect(before || !after).toBe(true)
        },
      ),
      { numRuns: 2000 },
    )
  })
})
