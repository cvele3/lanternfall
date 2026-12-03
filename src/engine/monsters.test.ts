import { describe, expect, it } from 'vitest'
import { resolveMonsterPhase } from './monsters'
import { buildState, pos, type MonsterInput } from './testing'
import type { Pos } from './types'

const where = (r: ReturnType<typeof resolveMonsterPhase>) =>
  Object.fromEntries(r.monsters.map((m) => [m.id, m.pos])) as Record<number, Pos>

const corridor = (len: number) => ['.'.repeat(len)]

describe('combined monster attack (R-13, D-09)', () => {
  // Hero in the middle of an open board; Speed-0 monsters stay on edge-adjacent tiles.
  const around = [pos(1, 2), pos(3, 2), pos(2, 1), pos(2, 3)]
  it.each([
    [1, 4, 1],
    [1, 5, 0],
    [2, 5, 1],
    [2, 9, 0],
    [3, 6, 2],
    [3, 7, 1],
    [4, 9, 1],
  ])('%i monsters of Attack 4 vs Defense %i → %i damage', (count, defense, expected) => {
    const s = buildState({
      rows: ['.....', '.....', '.....', '.....', '.....'],
      hero: { pos: pos(2, 2) },
      monsters: around.slice(0, count).map((p) => ({ pos: p, stats: { speed: 0, range: 2 } })),
      totals: { defense },
    })
    const r = resolveMonsterPhase(s)
    expect(r.totalAttack).toBe(4 * count)
    expect(r.damage).toBe(expected)
  })

  it('rounds down once on the combined sum, not per monster', () => {
    // each alone: floor(4/5) = 0; together floor(8/5) = 1
    const s = buildState({
      rows: ['...'],
      hero: { pos: pos(1, 0) },
      monsters: [
        { pos: pos(0, 0), stats: { speed: 0, range: 2 } },
        { pos: pos(2, 0), stats: { speed: 0, range: 2 } },
      ],
      totals: { defense: 5 },
    })
    expect(resolveMonsterPhase(s).damage).toBe(1)
  })
})

describe('monster movement — SPEC §4.5 option B', () => {
  const one = (rows: string[], hero: Pos, m: MonsterInput) =>
    resolveMonsterPhase(buildState({ rows, hero: { pos: hero }, monsters: [m] }))

  it('Tier 1: moves to the reachable shot tile farthest from the hero', () => {
    // H . . M . .   Range 4, Speed 4: shots from x=2 (dist 4) or x=1 (dist 2) → picks x=2
    const r = one(corridor(6), pos(0, 0), { pos: pos(3, 0), stats: { range: 4, speed: 4 } })
    expect(where(r)[1]).toEqual(pos(2, 0))
    expect(r.attackers).toEqual([1])
  })

  it('Tier 1: a monster that is too close backs off to its preferred distance', () => {
    const r = one(corridor(6), pos(0, 0), { pos: pos(1, 0), stats: { range: 4, speed: 4 } })
    expect(where(r)[1]).toEqual(pos(2, 0))
    expect(r.attackers).toEqual([1])
  })

  it('Tier 2: with no shot reachable this turn, advances along the path to the nearest shot tile', () => {
    // nearest shot tile is x=2 (cost 8); Speed 4 reaches x=4
    const r = one(corridor(7), pos(0, 0), { pos: pos(6, 0), stats: { range: 4, speed: 4 } })
    expect(where(r)[1]).toEqual(pos(4, 0))
    expect(r.moves).toEqual([{ id: 1, path: [pos(5, 0), pos(4, 0)] }])
    expect(r.attackers).toEqual([])
  })

  it('Tier 2: a slow monster still advances when its cheapest path starts with an unaffordable diagonal (v0.3)', () => {
    // Target shot tile (4,3) costs 11 via a first diagonal step (3 > Speed 2).
    // Reachable now: (1,0) leaves 9 to go, (0,1) leaves 10 → move to (1,0).
    const open5 = Array.from({ length: 5 }, () => '.....')
    const r = one(open5, pos(4, 4), { pos: pos(0, 0), stats: { range: 2, speed: 2 } })
    expect(where(r)[1]).toEqual(pos(1, 0))
  })

  it('ties on distance and cost are broken by reading order', () => {
    // shot tiles (3,2) and (2,3) both cost 8 from (0,0) and are both at distance 2
    const open7 = Array.from({ length: 7 }, () => '.......')
    const r = one(open7, pos(3, 3), { pos: pos(0, 0), stats: { range: 2, speed: 8 } })
    expect(where(r)[1]).toEqual(pos(3, 2))
  })

  it('Tier 3: with no shot tile anywhere, gets as close as possible this turn', () => {
    // hero walled in; Range 2 needs an edge-adjacent tile, all are walls
    const pocket = ['.....', '.###.', '.#.#.', '.###.', '.....']
    const r = one(pocket, pos(2, 2), { pos: pos(0, 0), stats: { range: 2, speed: 4 } })
    // (2,0) and (0,2) are both cost 4 and distance 4 → reading order picks (2,0)
    expect(where(r)[1]).toEqual(pos(2, 0))
    expect(r.attackers).toEqual([])
  })

  it('a monster with nothing better stays put and emits no move', () => {
    const r = one(corridor(5), pos(0, 0), { pos: pos(4, 0), stats: { range: 2, speed: 0 } })
    expect(where(r)[1]).toEqual(pos(4, 0))
    expect(r.moves).toEqual([])
  })
})

describe('monster ordering and interaction — SPEC §4.5', () => {
  it('the closest monster moves first and its new tile blocks the next monster', () => {
    // H . . A . B    A (dist 6) moves first to x=1; B's only shot tile x=2 is then blocked by A
    const s = buildState({
      rows: corridor(6),
      hero: { pos: pos(0, 0) },
      monsters: [
        { pos: pos(3, 0), stats: { range: 2, speed: 4 } },
        { pos: pos(5, 0), stats: { range: 4, speed: 4 } },
      ],
    })
    const r = resolveMonsterPhase(s)
    expect(where(r)).toEqual({ 1: pos(1, 0), 2: pos(3, 0) })
    expect(r.attackers).toEqual([1])
  })

  it('monsters pass through other monsters but not through the hero', () => {
    // H . A B .   A stays (already at its best shot); B passes through A to x=1 and then blocks A
    const s = buildState({
      rows: corridor(5),
      hero: { pos: pos(0, 0) },
      monsters: [
        { pos: pos(2, 0), stats: { range: 4, speed: 4, attack: 1 } },
        { pos: pos(3, 0), stats: { range: 2, speed: 6 } },
      ],
    })
    const r = resolveMonsterPhase(s)
    expect(where(r)).toEqual({ 1: pos(2, 0), 2: pos(1, 0) })
    expect(r.attackers).toEqual([2])
  })

  it('the hero blocks monster movement', () => {
    // M X H . .   X never moves; M's only free shot tile (3,0) lies beyond the hero → M stays
    const s = buildState({
      rows: corridor(5),
      hero: { pos: pos(2, 0) },
      monsters: [
        { pos: pos(0, 0), stats: { range: 2, speed: 8 } },
        { pos: pos(1, 0), stats: { range: 0, speed: 0, attack: 0 } },
      ],
    })
    const r = resolveMonsterPhase(s)
    expect(where(r)[1]).toEqual(pos(0, 0))
  })
})
