import { dist } from './geometry'
import { inBounds, parseGrid, posOf, samePos } from './grid'
import { resolveMonsterPhase } from './monsters'
import { rollDice } from './rng'
import { heroCanEnter, heroHasSight, heroPathTree } from './selectors'
import {
  CLASS_IDS,
  DEFAULT_OPTIONS,
  SCHEMA_VERSION,
  STAT_NAMES,
  type Action,
  type Campaign,
  type ClassId,
  type GameEvent,
  type GameOptions,
  type GameState,
  type Monster,
  type PowerName,
  type Reward,
  type RuleErrorCode,
  type StepResult,
} from './state'
import type { Pos } from './types'

const fail = (code: RuleErrorCode, message: string): StepResult => ({
  ok: false,
  error: { code, message },
})
const done = (state: GameState, events: GameEvent[]): StepResult => ({ ok: true, state, events })

// ---- Setup ----------------------------------------------------------------------------

/** Build a floor's board and monsters. Throws on malformed content (validated in M5). */
function enterFloor(
  campaign: Campaign,
  state: GameState,
  floor: number,
): Pick<
  GameState,
  'floor' | 'grid' | 'hero' | 'monsters' | 'nextMonsterId' | 'powerUsedThisFloor'
> {
  const def = campaign.floors[floor]
  if (!def) throw new Error(`Campaign ${campaign.id} has no floor ${floor}`)
  const grid = parseGrid(def.rows)
  const stairs = grid.tiles.flatMap((t, i) => (t === 'stairs' ? [i] : []))
  if (stairs.length !== 1) throw new Error(`Floor ${def.id} needs exactly one stairs tile`)
  const monsters: Monster[] = def.spawns.map((spawn, i) => {
    const type = campaign.monsters[spawn.type]
    if (!type) throw new Error(`Floor ${def.id}: unknown monster type ${spawn.type}`)
    return {
      ...type,
      id: state.nextMonsterId + i,
      type: spawn.type,
      pos: spawn.pos,
      maxHp: type.hp,
    }
  })
  return {
    floor,
    grid,
    hero: { ...state.hero, pos: posOf(grid, stairs[0]!) },
    monsters,
    nextMonsterId: state.nextMonsterId + monsters.length,
    powerUsedThisFloor: false,
  }
}

function startTurn(state: GameState): { state: GameState; events: GameEvent[] } {
  const roll = rollDice(state.rng, 3, 6)
  return {
    state: {
      ...state,
      rng: roll.state,
      phase: 'assign',
      turn: state.turn + 1,
      dice: roll.values,
      totals: null,
      speedLeft: 0,
      attackLeft: 0,
      braceReduction: 0,
      skirmishedThisTurn: false,
    },
    events: [{ type: 'rolled', dice: roll.values }],
  }
}

/** Start a run on floor 0 and roll the first turn's dice. */
export function createGame(
  campaign: Campaign,
  seed: number,
  options: Partial<GameOptions> = {},
  heroClass: ClassId | null = null,
): { state: GameState; events: GameEvent[] } {
  if (heroClass !== null && !CLASS_IDS.includes(heroClass))
    throw new Error(`Unknown class ${String(heroClass)}`)
  const initial: GameState = {
    schemaVersion: SCHEMA_VERSION,
    campaignId: campaign.id,
    seed: seed >>> 0,
    rng: seed >>> 0,
    options: { ...DEFAULT_OPTIONS, ...options },
    phase: 'assign',
    floor: 0,
    turn: 0,
    grid: { width: 1, height: 1, tiles: ['floor'] },
    hero: {
      pos: { x: 0, y: 0 },
      hp: campaign.hero.maxHp,
      maxHp: campaign.hero.maxHp,
      base: campaign.hero.base,
    },
    monsters: [],
    nextMonsterId: 1,
    dice: null,
    totals: null,
    speedLeft: 0,
    attackLeft: 0,
    heroClass,
    powerUsedThisFloor: false,
    braceReduction: 0,
    skirmishedThisTurn: false,
  }
  const entered = { ...initial, ...enterFloor(campaign, initial, 0) }
  const turn = startTurn(entered)
  return { state: turn.state, events: [{ type: 'floorStarted', floor: 0 }, ...turn.events] }
}

// ---- Step -----------------------------------------------------------------------------

/** Apply one action. Never throws on illegal input; returns a typed RuleError instead. */
export function step(campaign: Campaign, state: GameState, action: Action): StepResult {
  if (typeof action !== 'object' || action === null) return fail('invalid-action', 'Not an action')
  switch (action.type) {
    case 'ASSIGN':
      return assign(state, action)
    case 'MOVE':
      return move(state, action.to)
    case 'ATTACK':
      return attack(campaign, state, action.target, action.hits)
    case 'END_TURN':
      return endTurn(state)
    case 'CHOOSE_REWARD':
      return chooseReward(campaign, state, action.reward)
    case 'USE_POWER':
      return applyPower(campaign, state, action)
    default:
      return fail('invalid-action', `Unknown action ${String((action as { type?: unknown }).type)}`)
  }
}

function assign(state: GameState, a: Extract<Action, { type: 'ASSIGN' }>): StepResult {
  if (state.phase !== 'assign' || state.dice === null)
    return fail('wrong-phase', 'Dice can only be assigned at the start of a turn')
  const picks = [a.speed, a.attack, a.defense]
  if (!picks.every((i) => i === 0 || i === 1 || i === 2) || new Set(picks).size !== 3)
    return fail('invalid-assignment', 'Assign each of the three dice to exactly one stat')
  const [speedDie, attackDie, defenseDie] = picks.map((i) => state.dice![i]!) as [
    number,
    number,
    number,
  ]
  const base = state.hero.base
  const totals = {
    speed: base.speed + speedDie,
    attack: base.attack + attackDie,
    defense: base.defense + defenseDie,
    range: base.range,
  }
  return done(
    { ...state, phase: 'hero', totals, speedLeft: totals.speed, attackLeft: totals.attack },
    [{ type: 'assigned', totals }],
  )
}

function move(state: GameState, to: Pos): StepResult {
  if (state.phase !== 'hero') return fail('wrong-phase', 'You can only move during your turn')
  if (
    typeof to !== 'object' ||
    to === null ||
    !Number.isInteger(to.x) ||
    !Number.isInteger(to.y) ||
    !inBounds(state.grid, to) ||
    !heroCanEnter(state)(to) ||
    samePos(to, state.hero.pos)
  )
    return fail('invalid-target-tile', 'That tile cannot be moved to')
  const tree = heroPathTree(state)
  const cost = tree.costTo(to)
  if (cost === undefined) return fail('unreachable', 'No path to that tile')
  if (cost > state.speedLeft)
    return fail('insufficient-speed', `Needs ${cost} Speed, ${state.speedLeft} left`)
  const path = tree.pathTo(to)!
  return done(
    {
      ...state,
      hero: { ...state.hero, pos: { x: to.x, y: to.y } },
      speedLeft: state.speedLeft - cost,
    },
    [{ type: 'heroMoved', path, cost }],
  )
}

/** Range and sight check shared by attacks and the Ember power. */
function targetError(state: GameState, target: Monster): StepResult | null {
  if (state.totals === null) return fail('wrong-phase', 'You can only act during your turn')
  if (dist(state.hero.pos, target.pos) > state.totals.range)
    return fail('out-of-range', `${target.name} is out of Range`)
  if (!heroHasSight(state, target))
    return fail('no-line-of-sight', `No line of sight to ${target.name}`)
  return null
}

/**
 * Set a monster's Health after damage; handle its death, the Skirmisher bonus and floor clear
 * (R-05, R-11, D-08). `next` already contains the action's own budget changes.
 */
function applyDamage(
  campaign: Campaign,
  next: GameState,
  targetId: number,
  hpLeft: number,
  events: GameEvent[],
): StepResult {
  const monsters =
    hpLeft > 0
      ? next.monsters.map((m) => (m.id === targetId ? { ...m, hp: hpLeft } : m))
      : next.monsters.filter((m) => m.id !== targetId)
  let after: GameState = { ...next, monsters }
  if (hpLeft > 0) return done(after, events)

  events.push({ type: 'monsterKilled', id: targetId })
  if (monsters.length > 0) {
    if (after.heroClass === 'skirmisher' && !after.skirmishedThisTurn) {
      const speed = campaign.classRules.skirmishSpeed
      after = { ...after, speedLeft: after.speedLeft + speed, skirmishedThisTurn: true }
      events.push({ type: 'skirmish', speed })
    }
    return done(after, events)
  }

  events.push({ type: 'floorCleared', floor: after.floor })
  const lastFloor = after.floor === campaign.floors.length - 1
  if (lastFloor) events.push({ type: 'won' })
  return done(
    {
      ...after,
      phase: lastFloor ? 'won' : 'reward',
      dice: null,
      totals: null,
      speedLeft: 0,
      attackLeft: 0,
      braceReduction: 0,
    },
    events,
  )
}

function attack(campaign: Campaign, state: GameState, targetId: number, hits: number): StepResult {
  if (state.phase !== 'hero' || state.totals === null)
    return fail('wrong-phase', 'You can only attack during your turn')
  const target = state.monsters.find((m) => m.id === targetId)
  if (!target) return fail('no-target', 'No such monster')
  if (!Number.isInteger(hits) || hits < 1)
    return fail('invalid-hits', 'Hits must be a whole number ≥ 1')
  if (hits > target.hp) return fail('too-many-hits', `${target.name} has only ${target.hp} Health`)
  const blocked = targetError(state, target)
  if (blocked) return blocked
  const cost = hits * target.defense
  if (cost > state.attackLeft)
    return fail('insufficient-attack', `Needs ${cost} Attack, ${state.attackLeft} left`)

  const hpLeft = target.hp - hits
  return applyDamage(
    campaign,
    { ...state, attackLeft: state.attackLeft - cost },
    target.id,
    hpLeft,
    [{ type: 'monsterHit', id: target.id, hits, cost, hpLeft }],
  )
}

function endTurn(state: GameState): StepResult {
  if (state.phase !== 'hero')
    return fail('wrong-phase', 'You can only end the turn during your turn')
  const r = resolveMonsterPhase(state)
  const hp = Math.max(0, state.hero.hp - r.damage)
  const events: GameEvent[] = [
    ...r.moves.map((m): GameEvent => ({ type: 'monsterMoved', id: m.id, path: m.path })),
    {
      type: 'monsterAttack',
      attackers: r.attackers,
      totalAttack: r.totalAttack,
      defense: r.defense,
      damage: r.damage,
      reduced: r.reduced,
      hpLeft: hp,
    },
  ]
  const after: GameState = { ...state, monsters: r.monsters, hero: { ...state.hero, hp } }
  if (hp === 0) {
    events.push({ type: 'heroDied' })
    return done(
      {
        ...after,
        phase: 'lost',
        dice: null,
        totals: null,
        speedLeft: 0,
        attackLeft: 0,
        braceReduction: 0,
      },
      events,
    )
  }
  const next = startTurn(after)
  return done(next.state, [...events, ...next.events])
}

function chooseReward(campaign: Campaign, state: GameState, reward: Reward): StepResult {
  if (state.phase !== 'reward') return fail('wrong-phase', 'No reward to choose now')
  if (typeof reward !== 'object' || reward === null)
    return fail('invalid-reward', 'Choose heal or an upgrade')
  let hero = state.hero
  if (reward.kind === 'heal') {
    hero = { ...hero, hp: hero.maxHp }
  } else if (reward.kind === 'upgrade' && STAT_NAMES.includes(reward.stat)) {
    if (hero.base[reward.stat] >= campaign.statCap)
      return fail('stat-capped', `${reward.stat} is already at its maximum of ${campaign.statCap}`)
    hero = { ...hero, base: { ...hero.base, [reward.stat]: hero.base[reward.stat] + 1 } }
  } else {
    return fail('invalid-reward', 'Choose heal or an upgrade of speed, attack, defense or range')
  }
  const nextFloor = state.floor + 1
  const withHero = { ...state, hero }
  const entered = { ...withHero, ...enterFloor(campaign, withHero, nextFloor) }
  const turn = startTurn(entered)
  return done(turn.state, [
    { type: 'rewardChosen', reward },
    { type: 'floorStarted', floor: nextFloor },
    ...turn.events,
  ])
}

// ---- Class powers (SPEC §4.8) ---------------------------------------------------------

const POWER_OWNER: Readonly<Record<PowerName, ClassId>> = {
  brace: 'warden',
  flip: 'tinker',
  ember: 'emberwitch',
}

function applyPower(
  campaign: Campaign,
  state: GameState,
  action: Extract<Action, { type: 'USE_POWER' }>,
): StepResult {
  const owner = POWER_OWNER[action.power as PowerName] as ClassId | undefined
  if (owner === undefined) return fail('invalid-action', 'Unknown power')
  if (state.heroClass !== owner) return fail('no-power', `Only the ${owner} has that power`)
  const phaseNeeded = action.power === 'flip' ? 'assign' : 'hero'
  if (state.phase !== phaseNeeded)
    return fail(
      'wrong-phase',
      action.power === 'flip' ? 'Flip a die before assigning' : 'Use this during your turn',
    )
  if (state.powerUsedThisFloor) return fail('power-used', 'Already used on this floor')

  switch (action.power) {
    case 'flip': {
      const i = action.die
      if (!(i === 0 || i === 1 || i === 2) || state.dice === null)
        return fail('invalid-action', 'Choose one of the three dice')
      const healthCost = campaign.classRules.flipHealthCost
      if (state.hero.hp <= healthCost)
        return fail('insufficient-health', `Flipping costs ${healthCost} Health`)
      const from = state.dice[i]!
      const dice = state.dice.map((d, j) => (j === i ? 7 - d : d))
      return done(
        {
          ...state,
          dice,
          powerUsedThisFloor: true,
          hero: { ...state.hero, hp: state.hero.hp - healthCost },
        },
        [{ type: 'flipped', die: i, from, to: 7 - from, healthCost }],
      )
    }
    case 'brace': {
      const amount = campaign.classRules.brace
      return done({ ...state, braceReduction: amount, powerUsedThisFloor: true }, [
        { type: 'braced', amount },
      ])
    }
    case 'ember': {
      const target = state.monsters.find((m) => m.id === action.target)
      if (!target) return fail('no-target', 'No such monster')
      const blocked = targetError(state, target)
      if (blocked) return blocked
      const damage = Math.min(target.hp, campaign.classRules.emberDamage)
      const hpLeft = target.hp - damage
      return applyDamage(campaign, { ...state, powerUsedThisFloor: true }, target.id, hpLeft, [
        { type: 'ember', id: target.id, damage, hpLeft },
      ])
    }
  }
}
