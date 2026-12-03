import type { Pos } from './types'

/** Exact rational n/d with d > 0. */
type Frac = readonly [n: number, d: number]

const frac = (n: number, d: number): Frac => (d < 0 ? [-n, -d] : [n, d])
const lessThan = (a: Frac, b: Frac) => a[0] * b[1] < b[0] * a[1]

/**
 * D-03: does the segment a→b overlap the closed unit square at `sq` in more than one point?
 * True when it passes through the interior or runs along an edge; false when it only
 * touches a corner, misses, or has zero length. Exact integer arithmetic, no floats.
 */
export function segmentBlockedBySquare(a: Pos, b: Pos, sq: Pos): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  if (dx === 0 && dy === 0) return false

  // Parameter t ∈ [0, 1]; collect lower and upper bounds of the closed interval inside the square.
  let lo: Frac = [0, 1]
  let hi: Frac = [1, 1]
  const clip = (start: number, delta: number, min: number): boolean => {
    if (delta === 0) return start >= min && start <= min + 1
    const t1 = frac(min - start, delta)
    const t2 = frac(min + 1 - start, delta)
    const [enter, exit] = lessThan(t1, t2) ? [t1, t2] : [t2, t1]
    if (lessThan(lo, enter)) lo = enter
    if (lessThan(exit, hi)) hi = exit
    return true
  }
  if (!clip(a.x, dx, sq.x) || !clip(a.y, dy, sq.y)) return false
  return lessThan(lo, hi) // strictly positive length
}

/**
 * D-02: S sees T iff some segment joining a corner of S to a corner of T is not blocked by
 * any blocking tile. The shooter's and target's own tiles never block.
 */
export function hasLineOfSight(from: Pos, to: Pos, isBlocking: (p: Pos) => boolean): boolean {
  const minX = Math.min(from.x, to.x) - 1
  const maxX = Math.max(from.x, to.x) + 1
  const minY = Math.min(from.y, to.y) - 1
  const maxY = Math.max(from.y, to.y) + 1
  const blockers: Pos[] = []
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      if ((x === from.x && y === from.y) || (x === to.x && y === to.y)) continue
      if (isBlocking({ x, y })) blockers.push({ x, y })
    }
  if (blockers.length === 0) return true

  for (let ay = 0; ay <= 1; ay++)
    for (let ax = 0; ax <= 1; ax++)
      for (let by = 0; by <= 1; by++)
        for (let bx = 0; bx <= 1; bx++) {
          const a = { x: from.x + ax, y: from.y + ay }
          const b = { x: to.x + bx, y: to.y + by }
          if (!blockers.some((sq) => segmentBlockedBySquare(a, b, sq))) return true
        }
  return false
}
