import { describe, expect, it } from 'vitest'
import { createGame, step } from './rules'
import { legalActions, predictMonsterPhase } from './selectors'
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
const attackEvent = (events: readonly GameEvent[]) => {
  const e = events.find((x) => x.type === 'monsterAttack')
  if (e?.type !== 'monsterAttack') throw new Error('no monsterAttack event')
  return e
}

describe('class selection (R-17)', () => {
  it('a run starts with the chosen class, or none', () => {
    expect(createGame(testCampaign, 1).state.heroClass).toBeNull()
    expect(createGame(testCampaign, 1, {}, 'warden').state.heroClass).toBe('warden')
  })

  it('powers are refused to other classes', () => {
    const s = buildState({
      rows: ['...'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(2, 0) }],
    })
    expect(errCode(run(s, { type: 'USE_POWER', power: 'brace' }))).toBe('no-power')
    const tinker = { ...s, heroClass: 'tinker' as const }
    expect(errCode(run(tinker, { type: 'USE_POWER', power: 'ember', target: 1 }))).toBe('no-power')
  })
})

describe('Warden — Brace', () => {
  // Two Attack-4 monsters adjacent, Defense 3 → floor(8/3) = 2 damage unbraced.
  const base = (extra = {}) =>
    buildState({
      rows: ['...', '...'],
      hero: { pos: pos(1, 0) },
      monsters: [
        { pos: pos(0, 0), stats: { speed: 0, range: 2 } },
        { pos: pos(2, 0), stats: { speed: 0, range: 2 } },
      ],
      totals: { defense: 3 },
      heroClass: 'warden',
      ...extra,
    })

  it('removes 2 damage from this turn, and the preview shows it', () => {
    const braced = ok(run(base(), { type: 'USE_POWER', power: 'brace' }))
    expect(types(braced.events)).toEqual(['braced'])
    expect(predictMonsterPhase(braced.state).damage).toBe(0)
    const end = ok(run(braced.state, { type: 'END_TURN' }))
    expect(attackEvent(end.events)).toMatchObject({ damage: 0, reduced: 2 })
    expect(end.state.hero.hp).toBe(6)
  })

  it('never reduces below zero and reports only the damage actually removed', () => {
    const s = { ...base(), totals: { ...base().totals!, defense: 5 } } // floor(8/5) = 1
    const end = ok(
      run(ok(run(s, { type: 'USE_POWER', power: 'brace' })).state, { type: 'END_TURN' }),
    )
    expect(attackEvent(end.events)).toMatchObject({ damage: 0, reduced: 1 })
  })

  it('lasts one turn and can be used once per floor', () => {
    const braced = ok(run(base(), { type: 'USE_POWER', power: 'brace' })).state
    expect(errCode(run(braced, { type: 'USE_POWER', power: 'brace' }))).toBe('power-used')
    const nextTurn = ok(run(braced, { type: 'END_TURN' })).state
    expect(nextTurn.braceReduction).toBe(0)
    const assigned = ok(run(nextTurn, { type: 'ASSIGN', speed: 0, attack: 1, defense: 2 })).state
    expect(errCode(run(assigned, { type: 'USE_POWER', power: 'brace' }))).toBe('power-used')
  })

  it('is only available during your turn', () => {
    const s = base({ phase: 'assign' })
    expect(errCode(run(s, { type: 'USE_POWER', power: 'brace' }))).toBe('wrong-phase')
  })

  it('recharges on the next floor', () => {
    const reward = buildState({
      rows: ['.'],
      hero: { pos: pos(0, 0) },
      phase: 'reward',
      heroClass: 'warden',
      powerUsedThisFloor: true,
    })
    const next = ok(run(reward, { type: 'CHOOSE_REWARD', reward: { kind: 'heal' } })).state
    expect(next.powerUsedThisFloor).toBe(false)
  })
})

describe('Tinker — Flip', () => {
  const s = buildState({
    rows: ['...'],
    hero: { pos: pos(0, 0) },
    monsters: [{ pos: pos(2, 0) }],
    phase: 'assign',
    dice: [2, 6, 3],
    heroClass: 'tinker',
  })

  it('turns a die to its opposite face before assignment', () => {
    const r = ok(run(s, { type: 'USE_POWER', power: 'flip', die: 0 }))
    expect(r.state.dice).toEqual([5, 6, 3])
    expect(r.events).toEqual([{ type: 'flipped', die: 0, from: 2, to: 5, healthCost: 1 }])
    expect(r.state.hero.hp).toBe(5)
    const assigned = ok(run(r.state, { type: 'ASSIGN', speed: 1, attack: 0, defense: 2 })).state
    expect(assigned.totals!.attack).toBe(1 + 5)
  })

  it('costs Health and cannot be used at 1 Health', () => {
    const weak = { ...s, hero: { ...s.hero, hp: 1 } }
    expect(errCode(run(weak, { type: 'USE_POWER', power: 'flip', die: 0 }))).toBe(
      'insufficient-health',
    )
    expect(legalActions(testCampaign, weak).some((a) => a.type === 'USE_POWER')).toBe(false)
  })

  it('once per floor, only before assigning, and only a real die', () => {
    const used = ok(run(s, { type: 'USE_POWER', power: 'flip', die: 1 })).state
    expect(errCode(run(used, { type: 'USE_POWER', power: 'flip', die: 2 }))).toBe('power-used')
    const hero = {
      ...s,
      phase: 'hero' as const,
      totals: { speed: 1, attack: 1, defense: 1, range: 2 },
    }
    expect(errCode(run(hero, { type: 'USE_POWER', power: 'flip', die: 0 }))).toBe('wrong-phase')
    const bad = { type: 'USE_POWER', power: 'flip', die: 3 } as unknown as Action
    expect(errCode(run(s, bad))).toBe('invalid-action')
  })
})

describe('Skirmisher — Hit and run', () => {
  const s = buildState({
    rows: ['.....'],
    hero: { pos: pos(1, 0) },
    monsters: [{ pos: pos(0, 0), hp: 1 }, { pos: pos(2, 0), hp: 1 }, { pos: pos(4, 0) }],
    totals: { attack: 8, speed: 1 },
    heroClass: 'skirmisher',
  })

  it('the first kill each turn grants +3 Speed; the second does not', () => {
    const first = ok(run(s, { type: 'ATTACK', target: 1, hits: 1 }))
    expect(types(first.events)).toEqual(['monsterHit', 'monsterKilled', 'skirmish'])
    expect(first.state.speedLeft).toBe(4)
    const second = ok(run(first.state, { type: 'ATTACK', target: 2, hits: 1 }))
    expect(types(second.events)).toEqual(['monsterHit', 'monsterKilled'])
    expect(second.state.speedLeft).toBe(4)
  })

  it('wounding without killing grants nothing', () => {
    const r = ok(
      run(
        { ...s, monsters: s.monsters.map((m) => ({ ...m, hp: 2 })) },
        { type: 'ATTACK', target: 1, hits: 1 },
      ),
    )
    expect(r.state.speedLeft).toBe(1)
  })

  it('resets each turn', () => {
    const first = ok(run(s, { type: 'ATTACK', target: 1, hits: 1 })).state
    const next = ok(run(first, { type: 'END_TURN' })).state
    expect(next.skirmishedThisTurn).toBe(false)
  })
})

describe('Emberwitch — Ember', () => {
  const s = buildState({
    rows: ['....', '.#..'],
    hero: { pos: pos(0, 0) },
    monsters: [{ pos: pos(1, 0), hp: 2 }, { pos: pos(3, 0) }, { pos: pos(2, 1) }],
    totals: { attack: 0, range: 3 },
    heroClass: 'emberwitch',
  })

  it('deals 1 damage ignoring Defense and costs no Attack', () => {
    const r = ok(run(s, { type: 'USE_POWER', power: 'ember', target: 1 }))
    expect(r.events).toEqual([{ type: 'ember', id: 1, damage: 1, hpLeft: 1 }])
    expect(r.state.attackLeft).toBe(0)
    expect(r.state.powerUsedThisFloor).toBe(true)
  })

  it('needs Range and line of sight like an attack', () => {
    expect(errCode(run(s, { type: 'USE_POWER', power: 'ember', target: 2 }))).toBe('out-of-range')
    const wide = { ...s, totals: { ...s.totals!, range: 9 } }
    expect(errCode(run(wide, { type: 'USE_POWER', power: 'ember', target: 2 }))).toBe(
      'no-line-of-sight',
    )
    expect(errCode(run(s, { type: 'USE_POWER', power: 'ember', target: 99 }))).toBe('no-target')
  })

  it('can destroy the last monster and clear the floor', () => {
    const last = buildState({
      rows: ['..'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(1, 0), hp: 1 }],
      heroClass: 'emberwitch',
    })
    const r = ok(run(last, { type: 'USE_POWER', power: 'ember', target: 1 }))
    expect(types(r.events)).toEqual(['ember', 'monsterKilled', 'floorCleared'])
    expect(r.state.phase).toBe('reward')
  })

  it('once per floor', () => {
    const used = ok(run(s, { type: 'USE_POWER', power: 'ember', target: 1 })).state
    expect(errCode(run(used, { type: 'USE_POWER', power: 'ember', target: 1 }))).toBe('power-used')
  })
})

describe('legal actions include available powers', () => {
  it('lists each power only when it can be used', () => {
    const assign = buildState({
      rows: ['...'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(1, 0) }],
      phase: 'assign',
      heroClass: 'tinker',
    })
    const powers = (s: GameState) =>
      legalActions(testCampaign, s).filter((a) => a.type === 'USE_POWER')
    expect(powers(assign)).toHaveLength(3)
    expect(powers({ ...assign, powerUsedThisFloor: true })).toHaveLength(0)
    const witch = buildState({
      rows: ['...'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(1, 0) }, { pos: pos(2, 0) }],
      heroClass: 'emberwitch',
    })
    expect(powers(witch)).toEqual([{ type: 'USE_POWER', power: 'ember', target: 1 }])
    expect(powers({ ...witch, heroClass: 'warden' })).toEqual([
      { type: 'USE_POWER', power: 'brace' },
    ])
    expect(powers({ ...witch, heroClass: 'skirmisher' })).toEqual([])
  })
})
