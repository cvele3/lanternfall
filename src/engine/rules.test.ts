import { describe, expect, it } from 'vitest'
import { createGame, step } from './rules'
import type { Action, GameEvent, GameState, StepResult } from './state'
import { buildState, pos, testCampaign } from './testing'

function ok(r: StepResult): { state: GameState; events: readonly GameEvent[] } {
  if (!r.ok) throw new Error(`expected ok, got ${r.error.code}: ${r.error.message}`)
  return r
}
function errCode(r: StepResult): string {
  if (r.ok) throw new Error('expected an error')
  return r.error.code
}
const run = (s: GameState, a: Action) => step(testCampaign, s, a)
const types = (events: readonly GameEvent[]) => events.map((e) => e.type)

describe('createGame — floor setup and first roll (R-01, SPEC §4.8 hero)', () => {
  const { state, events } = createGame(testCampaign, 42)

  it('places the hero on the stairs with full health and base stats', () => {
    expect(state.hero.pos).toEqual(pos(0, 0))
    expect(state.hero.hp).toBe(6)
    expect(state.hero.base).toEqual({ speed: 1, attack: 1, defense: 1, range: 2 })
  })

  it('spawns each floor monster with its type stats at full health', () => {
    expect(state.monsters.map((m) => [m.id, m.type, m.pos, m.hp])).toEqual([
      [1, 'mite', pos(4, 4), 2],
      [2, 'lump', pos(4, 0), 1],
    ])
    expect(state.monsters[0]).toMatchObject({ speed: 4, attack: 4, defense: 4, range: 3 })
  })

  it('rolls three d6 and waits for assignment', () => {
    expect(state.phase).toBe('assign')
    expect(state.turn).toBe(1)
    expect(state.dice).toHaveLength(3)
    for (const d of state.dice!) expect(d >= 1 && d <= 6).toBe(true)
    expect(types(events)).toEqual(['floorStarted', 'rolled'])
  })

  it('is reproducible from the seed (R-23)', () => {
    expect(createGame(testCampaign, 42).state).toEqual(state)
  })
})

describe('ASSIGN (R-02)', () => {
  const s = buildState({
    rows: ['...'],
    hero: { pos: pos(0, 0), base: { speed: 1, attack: 2, defense: 3, range: 3 } },
    monsters: [{ pos: pos(2, 0) }],
    phase: 'assign',
    dice: [5, 3, 2],
  })

  it('sets totals = base + die and Range = base Range', () => {
    const { state, events } = ok(run(s, { type: 'ASSIGN', speed: 2, attack: 0, defense: 1 }))
    expect(state.totals).toEqual({ speed: 3, attack: 7, defense: 6, range: 3 })
    expect(state.speedLeft).toBe(3)
    expect(state.attackLeft).toBe(7)
    expect(state.phase).toBe('hero')
    expect(types(events)).toEqual(['assigned'])
  })

  it('rejects an assignment that is not a permutation of the three dice', () => {
    expect(errCode(run(s, { type: 'ASSIGN', speed: 0, attack: 0, defense: 1 }))).toBe(
      'invalid-assignment',
    )
  })

  it('rejects assignment outside the assign phase', () => {
    const hero = buildState({ rows: ['..'], hero: { pos: pos(0, 0) } })
    expect(errCode(run(hero, { type: 'ASSIGN', speed: 0, attack: 1, defense: 2 }))).toBe(
      'wrong-phase',
    )
  })
})

describe('MOVE (R-06, R-07, R-08)', () => {
  it('charges 3 per diagonal and 2 per straight step from the Speed budget', () => {
    const s = buildState({
      rows: ['.....', '.....'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(4, 1) }],
      totals: { speed: 5 },
    })
    const a = ok(run(s, { type: 'MOVE', to: pos(1, 1) }))
    expect(a.state.hero.pos).toEqual(pos(1, 1))
    expect(a.state.speedLeft).toBe(2)
    expect(a.events).toEqual([{ type: 'heroMoved', path: [pos(1, 1)], cost: 3 }])
    const b = ok(run(a.state, { type: 'MOVE', to: pos(2, 1) }))
    expect(b.state.speedLeft).toBe(0)
  })

  it('charges the actual path around walls', () => {
    // S # .      straight distance (0,0)→(2,0) is 4, but the wall forces
    // . . .      diag to (1,1) + diag to (2,0) = 6
    // . . M
    const s = buildState({
      rows: ['.#.', '...', '...'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(2, 2) }],
      totals: { speed: 6 },
    })
    const r = ok(run(s, { type: 'MOVE', to: pos(2, 0) }))
    expect(r.events).toEqual([{ type: 'heroMoved', path: [pos(1, 1), pos(2, 0)], cost: 6 }])
    expect(r.state.speedLeft).toBe(0)
    expect(errCode(run({ ...s, speedLeft: 5 }, { type: 'MOVE', to: pos(2, 0) }))).toBe(
      'insufficient-speed',
    )
  })

  it('cannot end on or pass through a monster', () => {
    const s = buildState({
      rows: ['...'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(1, 0) }],
      totals: { speed: 9 },
    })
    expect(errCode(run(s, { type: 'MOVE', to: pos(2, 0) }))).toBe('unreachable')
    expect(errCode(run(s, { type: 'MOVE', to: pos(1, 0) }))).toBe('invalid-target-tile')
  })

  it('rejects walls, off-board tiles and the current tile', () => {
    const s = buildState({
      rows: ['.#.'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(2, 0) }],
      totals: { speed: 9 },
    })
    expect(errCode(run(s, { type: 'MOVE', to: pos(1, 0) }))).toBe('invalid-target-tile')
    expect(errCode(run(s, { type: 'MOVE', to: pos(5, 0) }))).toBe('invalid-target-tile')
    expect(errCode(run(s, { type: 'MOVE', to: pos(0, 0) }))).toBe('invalid-target-tile')
  })
})

describe('ATTACK (R-09, R-10, R-11)', () => {
  const adjacent = (attack: number) =>
    buildState({
      rows: ['...'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(1, 0) }], // mite: 2 HP, Defense 4
      totals: { attack },
    })

  it('pays the target Defense per 1 HP: 3 points buy nothing against Defense 4', () => {
    expect(errCode(run(adjacent(3), { type: 'ATTACK', target: 1, hits: 1 }))).toBe(
      'insufficient-attack',
    )
  })

  it('8 points buy two hits against Defense 4 and the kill removes the monster', () => {
    // A second monster keeps the floor going, so the leftover point stays (D-08 applies only on clear).
    const s = buildState({
      rows: ['....'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(1, 0) }, { pos: pos(3, 0) }],
      totals: { attack: 9 },
    })
    const { state, events } = ok(run(s, { type: 'ATTACK', target: 1, hits: 2 }))
    expect(state.attackLeft).toBe(1)
    expect(types(events)).toEqual(['monsterHit', 'monsterKilled'])
    expect(state.monsters.map((m) => m.id)).toEqual([2])
  })

  it('splits Attack across several hits and targets', () => {
    const s = buildState({
      rows: ['...', '...'],
      hero: { pos: pos(1, 0) },
      monsters: [
        { pos: pos(0, 0), stats: { defense: 2 } },
        { pos: pos(2, 0), stats: { defense: 2 } },
      ],
      totals: { attack: 6 },
    })
    const a = ok(run(s, { type: 'ATTACK', target: 1, hits: 2 }))
    expect(a.state.monsters.map((m) => m.id)).toEqual([2])
    const b = ok(run(a.state, { type: 'ATTACK', target: 2, hits: 1 }))
    expect(b.state.monsters[0]!.hp).toBe(1)
    expect(b.state.attackLeft).toBe(0)
  })

  it('rejects more hits than the target has Health, and non-positive or fractional hits', () => {
    const s = adjacent(20)
    expect(errCode(run(s, { type: 'ATTACK', target: 1, hits: 3 }))).toBe('too-many-hits')
    expect(errCode(run(s, { type: 'ATTACK', target: 1, hits: 0 }))).toBe('invalid-hits')
    expect(errCode(run(s, { type: 'ATTACK', target: 1, hits: 1.5 }))).toBe('invalid-hits')
    expect(errCode(run(s, { type: 'ATTACK', target: 99, hits: 1 }))).toBe('no-target')
  })

  it('starting Range 2 does not reach a diagonal neighbour; Range 3 does', () => {
    const s = buildState({
      rows: ['..', '..'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(1, 1) }],
      totals: { attack: 8 },
    })
    expect(errCode(run(s, { type: 'ATTACK', target: 1, hits: 1 }))).toBe('out-of-range')
    const r3 = { ...s, totals: { ...s.totals!, range: 3 } }
    expect(run(r3, { type: 'ATTACK', target: 1, hits: 1 }).ok).toBe(true)
  })

  it('needs line of sight: a wall between blocks the shot', () => {
    const s = buildState({
      rows: ['.#.'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(2, 0) }],
      totals: { attack: 8, range: 6 },
    })
    expect(errCode(run(s, { type: 'ATTACK', target: 1, hits: 1 }))).toBe('no-line-of-sight')
  })

  it('a monster blocks the shot at the one behind it until it dies (R-11)', () => {
    const s = buildState({
      rows: ['....'],
      hero: { pos: pos(0, 0) },
      monsters: [
        { pos: pos(1, 0), hp: 1 },
        { pos: pos(2, 0), hp: 1 },
      ],
      totals: { attack: 8, range: 6, speed: 2 },
    })
    expect(errCode(run(s, { type: 'ATTACK', target: 2, hits: 1 }))).toBe('no-line-of-sight')
    const afterKill = ok(run(s, { type: 'ATTACK', target: 1, hits: 1 })).state
    expect(run(afterKill, { type: 'ATTACK', target: 2, hits: 1 }).ok).toBe(true)
    expect(run(afterKill, { type: 'MOVE', to: pos(1, 0) }).ok).toBe(true)
  })
})

describe('floor clear (R-05, D-08, R-16)', () => {
  const lastKill = (floor: number) =>
    buildState({
      rows: ['...'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(1, 0), hp: 1 }],
      totals: { attack: 9, speed: 9 },
      floor,
    })

  it('ends the floor immediately and discards unspent budgets', () => {
    const { state, events } = ok(run(lastKill(0), { type: 'ATTACK', target: 1, hits: 1 }))
    expect(state.phase).toBe('reward')
    expect(types(events)).toEqual(['monsterHit', 'monsterKilled', 'floorCleared'])
    expect([state.dice, state.totals, state.speedLeft, state.attackLeft]).toEqual([
      null,
      null,
      0,
      0,
    ])
    expect(errCode(run(state, { type: 'MOVE', to: pos(2, 0) }))).toBe('wrong-phase')
  })

  it('clearing the last floor wins the run without a reward', () => {
    const last = testCampaign.floors.length - 1
    const { state, events } = ok(run(lastKill(last), { type: 'ATTACK', target: 1, hits: 1 }))
    expect(state.phase).toBe('won')
    expect(types(events)).toEqual(['monsterHit', 'monsterKilled', 'floorCleared', 'won'])
  })
})

describe('CHOOSE_REWARD (R-15, D-07)', () => {
  const reward = (hp: number, base = {}) =>
    buildState({ rows: ['.'], hero: { pos: pos(0, 0), hp, base }, phase: 'reward', floor: 0 })

  it('heal restores max Health and the next floor starts at its stairs', () => {
    const { state, events } = ok(
      run(reward(2), { type: 'CHOOSE_REWARD', reward: { kind: 'heal' } }),
    )
    expect(state.hero.hp).toBe(6)
    expect(state.floor).toBe(1)
    expect(state.hero.pos).toEqual(pos(2, 4))
    expect(state.monsters.map((m) => [m.type, m.pos])).toEqual([['lump', pos(2, 0)]])
    expect(state.phase).toBe('assign')
    expect(types(events)).toEqual(['rewardChosen', 'floorStarted', 'rolled'])
  })

  it('upgrade adds 1 to one base stat and keeps current Health', () => {
    const { state } = ok(
      run(reward(3), { type: 'CHOOSE_REWARD', reward: { kind: 'upgrade', stat: 'attack' } }),
    )
    expect(state.hero.base.attack).toBe(2)
    expect(state.hero.hp).toBe(3)
  })

  it('refuses to raise a stat past the cap', () => {
    const r = run(reward(3, { defense: 9 }), {
      type: 'CHOOSE_REWARD',
      reward: { kind: 'upgrade', stat: 'defense' },
    })
    expect(errCode(r)).toBe('stat-capped')
  })

  it('rejects unknown stats and the wrong phase', () => {
    const bad = {
      type: 'CHOOSE_REWARD',
      reward: { kind: 'upgrade', stat: 'luck' },
    } as unknown as Action
    expect(errCode(run(reward(3), bad))).toBe('invalid-reward')
    const hero = buildState({ rows: ['..'], hero: { pos: pos(0, 0) } })
    expect(errCode(run(hero, { type: 'CHOOSE_REWARD', reward: { kind: 'heal' } }))).toBe(
      'wrong-phase',
    )
  })
})

describe('END_TURN (R-04, R-14)', () => {
  it('starts the next turn with a fresh roll when the hero survives', () => {
    const s = buildState({
      rows: ['.....'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(4, 0), stats: { speed: 0, range: 2 } }],
      seed: 7,
    })
    const { state, events } = ok(run(s, { type: 'END_TURN' }))
    expect(state.phase).toBe('assign')
    expect(state.turn).toBe(2)
    expect(state.totals).toBeNull()
    expect(state.rng).not.toBe(s.rng)
    expect(types(events)).toEqual(['monsterAttack', 'rolled'])
  })

  it('ends the run when Health reaches 0', () => {
    const s = buildState({
      rows: ['..'],
      hero: { pos: pos(0, 0), hp: 1 },
      monsters: [{ pos: pos(1, 0), stats: { attack: 10, speed: 0 } }],
      totals: { defense: 2 },
    })
    const { state, events } = ok(run(s, { type: 'END_TURN' }))
    expect(state.hero.hp).toBe(0)
    expect(state.phase).toBe('lost')
    expect(types(events)).toEqual(['monsterAttack', 'heroDied'])
    expect(errCode(run(state, { type: 'END_TURN' }))).toBe('wrong-phase')
  })
})
