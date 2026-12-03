import { compareReadingOrder, inBounds, indexOf, posOf, tileAt } from './grid'
import type { Grid, Pos } from './types'

export const ORTHOGONAL_COST = 2
export const DIAGONAL_COST = 3

/** Cost of one step between neighbouring tiles (SPEC §4.4). */
export function stepCost(from: Pos, to: Pos): number {
  return from.x !== to.x && from.y !== to.y ? DIAGONAL_COST : ORTHOGONAL_COST
}

export interface PathOptions {
  /** May a mover step onto (or through) this tile? The start tile is never checked. */
  readonly canEnter: (p: Pos) => boolean
  /** D-04: allow a diagonal step between two diagonally touching walls. Default true. */
  readonly diagonalSqueeze?: boolean
  /** Stop exploring beyond this cost. */
  readonly maxCost?: number
}

export interface PathTree {
  /** Cheapest cost to reach `p`, or undefined if unreachable. */
  costTo(p: Pos): number | undefined
  /** Steps from start (exclusive) to `p` (inclusive); [] for the start; undefined if unreachable. */
  pathTo(p: Pos): Pos[] | undefined
}

const NEIGHBOUR_OFFSETS: readonly (readonly [number, number])[] = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
] // prettier-ignore

/**
 * Dijkstra over the 8-neighbour grid. Deterministic: nodes are settled by (cost, reading order)
 * and equal-cost predecessors are chosen by orthogonal entry first, then the predecessor
 * earliest in reading order (SPEC §4.4).
 */
export function shortestPaths(g: Grid, start: Pos, opts: PathOptions): PathTree {
  const n = g.width * g.height
  const cost = new Array<number>(n).fill(Infinity)
  const prev = new Array<number>(n).fill(-1)
  const enteredDiagonally = new Array<boolean>(n).fill(false)
  const settled = new Array<boolean>(n).fill(false)
  const squeeze = opts.diagonalSqueeze ?? true
  const maxCost = opts.maxCost ?? Infinity

  if (inBounds(g, start)) cost[indexOf(g, start)] = 0

  for (;;) {
    let u = -1
    for (let i = 0; i < n; i++)
      if (!settled[i] && cost[i]! < Infinity && (u === -1 || cost[i]! < cost[u]!)) u = i
    if (u === -1) break
    settled[u] = true
    const up = posOf(g, u)
    for (const [dx, dy] of NEIGHBOUR_OFFSETS) {
      const np = { x: up.x + dx, y: up.y + dy }
      if (!inBounds(g, np) || !opts.canEnter(np)) continue
      const diagonal = dx !== 0 && dy !== 0
      if (
        diagonal &&
        !squeeze &&
        tileAt(g, { x: up.x + dx, y: up.y }) === 'wall' &&
        tileAt(g, { x: up.x, y: up.y + dy }) === 'wall'
      )
        continue
      const v = indexOf(g, np)
      if (settled[v]) continue
      const nc = cost[u]! + (diagonal ? DIAGONAL_COST : ORTHOGONAL_COST)
      if (nc > maxCost) continue
      const better =
        nc < cost[v]! ||
        (nc === cost[v]! &&
          ((enteredDiagonally[v] && !diagonal) ||
            (enteredDiagonally[v] === diagonal && u < prev[v]!)))
      if (better) {
        cost[v] = nc
        prev[v] = u
        enteredDiagonally[v] = diagonal
      }
    }
  }

  const startIndex = inBounds(g, start) ? indexOf(g, start) : -1
  return {
    costTo(p) {
      if (!inBounds(g, p)) return undefined
      const c = cost[indexOf(g, p)]!
      return c === Infinity ? undefined : c
    },
    pathTo(p) {
      if (!inBounds(g, p)) return undefined
      let i = indexOf(g, p)
      if (cost[i] === Infinity) return undefined
      const steps: Pos[] = []
      while (i !== startIndex) {
        steps.push(posOf(g, i))
        i = prev[i]!
      }
      return steps.reverse()
    },
  }
}

export interface ReachableOptions extends PathOptions {
  /** May a mover finish its move on this tile? */
  readonly canEnd: (p: Pos) => boolean
}

export interface ReachableTile {
  readonly pos: Pos
  readonly cost: number
}

/** Tiles a mover can end on within `budget`, including the start when allowed, in reading order. */
export function reachable(
  g: Grid,
  start: Pos,
  budget: number,
  opts: ReachableOptions,
): ReachableTile[] {
  const tree = shortestPaths(g, start, { ...opts, maxCost: budget })
  const out: ReachableTile[] = []
  for (let y = 0; y < g.height; y++)
    for (let x = 0; x < g.width; x++) {
      const p = { x, y }
      const c = tree.costTo(p)
      if (c !== undefined && c <= budget && opts.canEnd(p)) out.push({ pos: p, cost: c })
    }
  return out.sort((a, b) => compareReadingOrder(a.pos, b.pos))
}
