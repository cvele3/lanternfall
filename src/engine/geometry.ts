import type { Pos } from './types'

/**
 * Open-grid movement distance (SPEC §4.2, D-01): 2 per straight step, 3 per diagonal,
 * combining diagonals first. Used for Range checks; walls only matter via line of sight.
 */
export function dist(a: Pos, b: Pos): number {
  const dx = Math.abs(a.x - b.x)
  const dy = Math.abs(a.y - b.y)
  return 2 * Math.max(dx, dy) + Math.min(dx, dy)
}
