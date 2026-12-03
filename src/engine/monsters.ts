import { dist } from './geometry'
import { compareReadingOrder, samePos, tileAt } from './grid'
import { hasLineOfSight } from './los'
import { shortestPaths } from './path'
import type { GameState, Monster } from './state'
import type { Grid, Pos } from './types'

export interface MonsterMove {
  readonly id: number
  /** Steps taken, start exclusive. */
  readonly path: readonly Pos[]
}

export interface MonsterPhaseResult {
  /** Monsters after movement, in the same order as `state.monsters`. */
  readonly monsters: readonly Monster[]
  /** Moves in activation order; monsters that stayed put are omitted. */
  readonly moves: readonly MonsterMove[]
  /** Ids of monsters that attack (Range and sight after all movement). */
  readonly attackers: readonly number[]
  readonly totalAttack: number
  readonly defense: number
  /** Damage after the Warden's Brace. */
  readonly damage: number
  /** Damage removed by Brace (≤ the raw damage). */
  readonly reduced: number
}

const isWall = (g: Grid, p: Pos) => tileAt(g, p) === 'wall'

/** Can a shooter on `from` with `range` hit `target`? `occupied` = tiles of other units. */
export function canShoot(
  g: Grid,
  from: Pos,
  range: number,
  target: Pos,
  occupied: (p: Pos) => boolean,
): boolean {
  return (
    dist(from, target) <= range && hasLineOfSight(from, target, (p) => isWall(g, p) || occupied(p))
  )
}

interface Candidate {
  readonly pos: Pos
  readonly cost: number
  readonly heroDist: number
}

type Compare = (a: Candidate, b: Candidate) => number
const pick = (cs: readonly Candidate[], cmp: Compare) =>
  cs.reduce<Candidate | undefined>(
    (best, c) => (best === undefined || cmp(c, best) < 0 ? c : best),
    undefined,
  )

const tier1: Compare = (a, b) =>
  b.heroDist - a.heroDist || a.cost - b.cost || compareReadingOrder(a.pos, b.pos)
const tier2: Compare = (a, b) =>
  a.cost - b.cost || b.heroDist - a.heroDist || compareReadingOrder(a.pos, b.pos)
const tier3: Compare = (a, b) =>
  a.heroDist - b.heroDist || a.cost - b.cost || compareReadingOrder(a.pos, b.pos)

/** SPEC §4.5 option B: the path (start exclusive) one monster takes; [] = stays. */
export function chooseMonsterPath(
  g: Grid,
  hero: Pos,
  m: Monster,
  others: readonly Pos[],
  diagonalSqueeze: boolean,
): Pos[] {
  const occupiedByOther = (p: Pos) => others.some((o) => samePos(o, p))
  const canEnter = (p: Pos) => {
    const t = tileAt(g, p)
    return t !== undefined && t !== 'wall' && !samePos(p, hero)
  }
  const canEnd = (p: Pos) => canEnter(p) && !occupiedByOther(p)
  const tree = shortestPaths(g, m.pos, { canEnter, diagonalSqueeze })

  const endable: Candidate[] = []
  const shots: Candidate[] = []
  for (let y = 0; y < g.height; y++)
    for (let x = 0; x < g.width; x++) {
      const p = { x, y }
      const cost = tree.costTo(p)
      if (cost === undefined || !canEnd(p)) continue
      const c = { pos: p, cost, heroDist: dist(p, hero) }
      endable.push(c)
      if (canShoot(g, p, m.range, hero, occupiedByOther)) shots.push(c)
    }

  const pathTo = (p: Pos) => tree.pathTo(p) ?? []

  const best1 = pick(
    shots.filter((c) => c.cost <= m.speed),
    tier1,
  )
  if (best1) return pathTo(best1.pos)

  const best2 = pick(shots, tier2)
  if (best2) {
    // v0.3: move to the tile reachable now with the lowest remaining route cost to the target.
    const back = shortestPaths(g, best2.pos, { canEnter, diagonalSqueeze })
    let bestTile: Candidate | undefined
    let bestRemaining = Infinity
    for (const c of endable) {
      if (c.cost > m.speed) continue
      const remaining = back.costTo(c.pos) ?? Infinity
      if (
        remaining < bestRemaining ||
        (remaining === bestRemaining &&
          bestTile !== undefined &&
          (c.cost < bestTile.cost ||
            (c.cost === bestTile.cost && compareReadingOrder(c.pos, bestTile.pos) < 0)))
      ) {
        bestTile = c
        bestRemaining = remaining
      }
    }
    return bestTile ? pathTo(bestTile.pos) : []
  }

  const best3 = pick(
    endable.filter((c) => c.cost <= m.speed),
    tier3,
  )
  return best3 ? pathTo(best3.pos) : []
}

/** Resolve the whole monster phase without mutating `state` (SPEC §4.5). */
export function resolveMonsterPhase(state: GameState): MonsterPhaseResult {
  const hero = state.hero.pos
  const order = [...state.monsters].sort(
    (a, b) => dist(a.pos, hero) - dist(b.pos, hero) || compareReadingOrder(a.pos, b.pos),
  )
  const positions = new Map(state.monsters.map((m) => [m.id, m.pos]))
  const moves: MonsterMove[] = []

  for (const m of order) {
    const others = [...positions].filter(([id]) => id !== m.id).map(([, p]) => p)
    const current = { ...m, pos: positions.get(m.id)! }
    const path = chooseMonsterPath(state.grid, hero, current, others, state.options.diagonalSqueeze)
    if (path.length > 0) {
      positions.set(m.id, path[path.length - 1]!)
      moves.push({ id: m.id, path })
    }
  }

  const monsters = state.monsters.map((m) => ({ ...m, pos: positions.get(m.id)! }))
  const attackers = monsters
    .filter((m) => {
      const others = monsters.filter((o) => o.id !== m.id).map((o) => o.pos)
      return canShoot(state.grid, m.pos, m.range, hero, (p) => others.some((o) => samePos(o, p)))
    })
    .map((m) => m.id)
  const totalAttack = monsters
    .filter((m) => attackers.includes(m.id))
    .reduce((sum, m) => sum + m.attack, 0)
  const defense = state.totals?.defense ?? state.hero.base.defense
  if (defense < 1) throw new Error(`Hero Defense must be ≥ 1, got ${defense}`)
  const raw = Math.floor(totalAttack / defense)
  const reduced = Math.min(raw, state.braceReduction)
  return { monsters, moves, attackers, totalAttack, defense, damage: raw - reduced, reduced }
}
