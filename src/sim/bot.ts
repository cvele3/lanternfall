import {
  attackOptions,
  dist,
  heroMoveOptions,
  resolveMonsterPhase,
  step,
  type Action,
  type Campaign,
  type DieIndex,
  type GameState,
  type MonsterPhaseResult,
  type Pos,
  type Reward,
  type StatName,
} from '../engine'

/**
 * Heuristic one-turn-lookahead player (SPEC §7). For every die assignment it tries every
 * reachable end tile, in both orders (move→attack, attack→move), attacks greedily, and scores
 * the result with the exact monster-phase prediction. A proxy for a careful human player.
 */

export const WEIGHTS = {
  clear: 1_000_000,
  death: -1_000_000,
  damage: -100,
  kill: 80,
  hit: 15,
  threat: -6,
  distance: -2,
  health: 5,
} as const

const ASSIGNMENTS: readonly Extract<Action, { type: 'ASSIGN' }>[] = (
  [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ] as const
).map(([speed, attack, defense]) => ({
  type: 'ASSIGN',
  speed: speed as DieIndex,
  attack: attack as DieIndex,
  defense: defense as DieIndex,
}))

/** Spend Attack greedily: kill the most dangerous killable monster, else wound the most dangerous. */
function greedyAttacks(c: Campaign, s: GameState, actions: Action[]): GameState {
  let cur = s
  while (cur.phase === 'hero') {
    const opts = attackOptions(cur).filter((o) => o.maxHits > 0)
    if (opts.length === 0) break
    const killable = opts.filter((o) => o.maxHits >= o.target.hp)
    const pool = killable.length > 0 ? killable : opts
    const best = pool.reduce((b, o) =>
      o.target.attack > b.target.attack ||
      (o.target.attack === b.target.attack &&
        o.target.hp * o.costPerHit < b.target.hp * b.costPerHit)
        ? o
        : b,
    )
    const action: Action = {
      type: 'ATTACK',
      target: best.target.id,
      hits: killable.length > 0 ? best.target.hp : best.maxHits,
    }
    const r = step(c, cur, action)
    if (!r.ok) break
    actions.push(action)
    cur = r.state
  }
  return cur
}

type Cache = Map<string, MonsterPhaseResult>

function predict(s: GameState, cache: Cache): MonsterPhaseResult {
  // The monster AI depends only on the hero's tile and which monsters are alive.
  const key = `${s.hero.pos.x},${s.hero.pos.y}|${s.monsters.map((m) => m.id).join(',')}`
  let p = cache.get(key)
  if (!p) {
    p = resolveMonsterPhase(s)
    cache.set(key, p)
  }
  return p
}

const totalHp = (s: GameState) => s.monsters.reduce((sum, m) => sum + m.hp, 0)

function evaluate(s: GameState, start: GameState, cache: Cache, stuckTurns: number): number {
  if (s.phase === 'won' || s.phase === 'reward') return WEIGHTS.clear + s.hero.hp * 1000
  const p = predict(s, cache)
  const damage = Math.floor(p.totalAttack / s.totals!.defense)
  if (damage >= s.hero.hp) return WEIGHTS.death - damage
  const kills = start.monsters.length - s.monsters.length
  const hpRemoved = totalHp(start) - totalHp(s)
  const threat = s.monsters.reduce((sum, m) => sum + m.attack, 0)
  const nearest = Math.min(...p.monsters.map((m) => dist(s.hero.pos, m.pos)))
  return (
    WEIGHTS.damage * damage +
    WEIGHTS.kill * kills +
    WEIGHTS.hit * hpRemoved +
    WEIGHTS.threat * threat +
    // Grow bolder the longer nothing has been damaged, so the bot never waits forever.
    Math.max(-60, WEIGHTS.distance - 4 * stuckTurns) * nearest +
    WEIGHTS.health * (s.hero.hp - damage)
  )
}

/**
 * Full action sequence for the turn, starting in the assign phase.
 * `stuckTurns` = consecutive turns in which no monster lost Health (raises aggression).
 */
export function planTurn(c: Campaign, start: GameState, stuckTurns = 0): Action[] {
  if (start.phase !== 'assign')
    throw new Error(`planTurn needs the assign phase, got ${start.phase}`)
  const cache: Cache = new Map()
  let best: { actions: Action[]; score: number } | null = null
  const consider = (actions: Action[], s: GameState) => {
    const score = evaluate(s, start, cache, stuckTurns)
    if (best === null || score > best.score) best = { actions, score }
  }
  const tryMove = (s: GameState, to: Pos | null, actions: Action[]) => {
    if (to === null) return { state: s, actions }
    const move: Action = { type: 'MOVE', to }
    const r = step(c, s, move)
    return r.ok ? { state: r.state, actions: [...actions, move] } : null
  }

  for (const assign of ASSIGNMENTS) {
    const assigned = step(c, start, assign)
    if (!assigned.ok) continue
    const s1 = assigned.state
    const tiles: (Pos | null)[] = [null, ...heroMoveOptions(s1).map((o) => o.pos)]

    // Move first, then attack.
    for (const to of tiles) {
      const moved = tryMove(s1, to, [assign])
      if (!moved) continue
      const actions = [...moved.actions]
      consider(actions, greedyAttacks(c, moved.state, actions))
    }

    // Attack first, then move.
    const attackActions: Action[] = [assign]
    const s2 = greedyAttacks(c, s1, attackActions)
    if (s2 === s1 || s2.phase !== 'hero') {
      if (s2.phase !== 'hero') consider(attackActions, s2)
      continue
    }
    for (const to of [null, ...heroMoveOptions(s2).map((o) => o.pos)]) {
      const moved = tryMove(s2, to, attackActions)
      if (moved) consider(moved.actions, moved.state)
    }
  }

  const chosen = (best as { actions: Action[] } | null)?.actions ?? [ASSIGNMENTS[0]!]
  return [...chosen, { type: 'END_TURN' }]
}

/** Heal when badly hurt; otherwise reach Range 3, then raise the lower of Attack/Defense. */
export function chooseReward(c: Campaign, s: GameState): Reward {
  const { hp, maxHp, base } = s.hero
  const can = (stat: StatName) => base[stat] < c.statCap
  if (hp <= maxHp - 3) return { kind: 'heal' }
  if (base.range < 3 && can('range')) return { kind: 'upgrade', stat: 'range' }
  const preferred: StatName = base.attack <= base.defense ? 'attack' : 'defense'
  for (const stat of [preferred, 'attack', 'defense', 'speed', 'range'] as const)
    if (can(stat)) return { kind: 'upgrade', stat }
  return { kind: 'heal' }
}
