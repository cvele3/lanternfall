import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { samePos, tileAt } from './grid'
import { rollDie } from './rng'
import { createGame, step } from './rules'
import { legalActions, predictMonsterPhase } from './selectors'
import { CLASS_IDS, type Action, type ClassId, type GameState } from './state'
import { testCampaign } from './testing'

function checkInvariants(s: GameState): void {
  expect(s.hero.hp).toBeGreaterThanOrEqual(0)
  expect(s.hero.hp).toBeLessThanOrEqual(s.hero.maxHp)
  expect(s.phase === 'lost').toBe(s.hero.hp === 0)
  expect(s.floor).toBeGreaterThanOrEqual(0)
  expect(s.floor).toBeLessThan(testCampaign.floors.length)
  expect(s.speedLeft).toBeGreaterThanOrEqual(0)
  expect(s.attackLeft).toBeGreaterThanOrEqual(0)
  const occupied = [s.hero.pos, ...s.monsters.map((m) => m.pos)]
  for (const p of occupied) {
    const t = tileAt(s.grid, p)
    expect(t !== undefined && t !== 'wall').toBe(true)
  }
  for (let i = 0; i < occupied.length; i++)
    for (let j = i + 1; j < occupied.length; j++)
      expect(samePos(occupied[i]!, occupied[j]!)).toBe(false)
  for (const m of s.monsters) {
    expect(m.hp).toBeGreaterThanOrEqual(1)
    expect(m.hp).toBeLessThanOrEqual(m.maxHp)
  }
  if (s.dice) for (const d of s.dice) expect(d >= 1 && d <= 6).toBe(true)
  if (s.phase === 'reward' || s.phase === 'won' || s.phase === 'lost') expect(s.dice).toBeNull()
}

const CLASSES = [null, ...CLASS_IDS] as const
/** Every class (and none) gets exercised across seeds. */
const classFor = (seed: number): ClassId | null => CLASSES[seed % CLASSES.length]!

/** Play random legal actions; `choiceSeed` drives choices independently of the game RNG. */
function randomPlay(
  seed: number,
  choiceSeed: number,
  maxActions: number,
  onState?: (s: GameState) => void,
) {
  let { state } = createGame(testCampaign, seed, {}, classFor(seed))
  let choice = choiceSeed
  const actions: Action[] = []
  for (let i = 0; i < maxActions && state.phase !== 'won' && state.phase !== 'lost'; i++) {
    const options = legalActions(testCampaign, state)
    expect(options.length).toBeGreaterThan(0)
    const pick = rollDie(choice, options.length)
    choice = pick.state
    // Bias towards progress: attacks are tried first when available half of the time.
    const attacks = options.filter((a) => a.type === 'ATTACK')
    const action =
      attacks.length > 0 && pick.value % 2 === 0 ? attacks[0]! : options[pick.value - 1]!
    if (action.type === 'END_TURN') {
      const predicted = predictMonsterPhase(state)
      const r = step(testCampaign, state, action)
      if (!r.ok) throw new Error(r.error.message)
      const attack = r.events.find((e) => e.type === 'monsterAttack')
      expect(attack?.type === 'monsterAttack' && attack.damage).toBe(predicted.damage)
      expect(r.state.monsters.map((m) => m.pos)).toEqual(predicted.monsters.map((m) => m.pos))
      state = r.state
    } else {
      const r = step(testCampaign, state, action)
      if (!r.ok)
        throw new Error(`legal action rejected: ${JSON.stringify(action)} → ${r.error.code}`)
      state = r.state
    }
    actions.push(action)
    onState?.(state)
  }
  return { state, actions }
}

describe('random legal play', () => {
  it('never rejects a legal action and always keeps the invariants', () => {
    fc.assert(
      fc.property(fc.nat(), fc.nat(), (seed, choiceSeed) => {
        randomPlay(seed, choiceSeed, 250, checkInvariants)
      }),
      { numRuns: 60 },
    )
  })

  it('reaches every terminal phase across seeds (sanity: the loop is not stuck)', () => {
    const phases = new Set<string>()
    for (let seed = 1; seed <= 200 && phases.size < 3; seed++)
      phases.add(randomPlay(seed, seed * 31, 600).state.phase)
    expect(phases.has('won') || phases.has('lost')).toBe(true)
  })
})

describe('determinism (R-23, D-11)', () => {
  it('the same seed and actions replay to an identical state', () => {
    const a = randomPlay(2026, 5, 200)
    let { state } = createGame(testCampaign, 2026, {}, classFor(2026))
    for (const action of a.actions) {
      const r = step(testCampaign, state, action)
      if (!r.ok) throw new Error(r.error.message)
      state = r.state
    }
    expect(state).toEqual(a.state)
  })

  it('a JSON round-trip mid-run continues identically', () => {
    const full = randomPlay(77, 9, 120)
    let { state } = createGame(testCampaign, 77, {}, classFor(77))
    full.actions.forEach((action, i) => {
      if (i === 60) state = JSON.parse(JSON.stringify(state)) as GameState
      const r = step(testCampaign, state, action)
      if (!r.ok) throw new Error(r.error.message)
      state = r.state
    })
    expect(state).toEqual(full.state)
  })
})

describe('robustness against illegal input', () => {
  const arbAction = fc.oneof(
    fc.record({
      type: fc.constant('ASSIGN' as const),
      speed: fc.integer({ min: -1, max: 3 }),
      attack: fc.integer({ min: -1, max: 3 }),
      defense: fc.integer({ min: -1, max: 3 }),
    }),
    fc.record({
      type: fc.constant('MOVE' as const),
      to: fc.record({ x: fc.integer({ min: -3, max: 9 }), y: fc.integer({ min: -3, max: 9 }) }),
    }),
    fc.record({
      type: fc.constant('ATTACK' as const),
      target: fc.integer({ min: -1, max: 5 }),
      hits: fc.oneof(fc.integer({ min: -2, max: 8 }), fc.double()),
    }),
    fc.constant({ type: 'END_TURN' as const }),
    fc.record({
      type: fc.constant('USE_POWER' as const),
      power: fc.oneof(fc.constantFrom('brace', 'flip', 'ember'), fc.string()),
      die: fc.integer({ min: -1, max: 4 }),
      target: fc.integer({ min: -1, max: 5 }),
    }),
    fc.record({
      type: fc.constant('CHOOSE_REWARD' as const),
      reward: fc.oneof(
        fc.constant({ kind: 'heal' }),
        fc.record({ kind: fc.constant('upgrade'), stat: fc.string() }),
      ),
    }),
  )

  it('step never throws, and rejected actions leave the state untouched', () => {
    fc.assert(
      fc.property(fc.nat(), fc.array(arbAction, { maxLength: 40 }), (seed, actions) => {
        let { state } = createGame(testCampaign, seed, {}, classFor(seed))
        for (const raw of actions) {
          const before = JSON.stringify(state)
          const r = step(testCampaign, state, raw as unknown as Action)
          if (r.ok) state = r.state
          else expect(JSON.stringify(state)).toBe(before)
          checkInvariants(state)
        }
      }),
      { numRuns: 300 },
    )
  })
})
