import { dist } from './geometry'
import { samePos, tileAt } from './grid'
import { canShoot, resolveMonsterPhase, type MonsterPhaseResult } from './monsters'
import { reachable, shortestPaths, type PathTree, type ReachableTile } from './path'
import {
  STAT_NAMES,
  type Action,
  type Campaign,
  type DieIndex,
  type GameState,
  type Monster,
} from './state'
import type { Pos } from './types'

export function monsterAt(state: GameState, p: Pos): Monster | undefined {
  return state.monsters.find((m) => samePos(m.pos, p))
}

/** Hero movement rule (R-07): not a wall, not off-board, not a monster. */
export function heroCanEnter(state: GameState): (p: Pos) => boolean {
  return (p) => {
    const t = tileAt(state.grid, p)
    return t !== undefined && t !== 'wall' && monsterAt(state, p) === undefined
  }
}

export function heroPathTree(state: GameState): PathTree {
  return shortestPaths(state.grid, state.hero.pos, {
    canEnter: heroCanEnter(state),
    diagonalSqueeze: state.options.diagonalSqueeze,
  })
}

/** Tiles the hero can move to with the remaining Speed (excluding the current tile). */
export function heroMoveOptions(state: GameState): ReachableTile[] {
  if (state.phase !== 'hero') return []
  const canEnter = heroCanEnter(state)
  return reachable(state.grid, state.hero.pos, state.speedLeft, {
    canEnter,
    canEnd: canEnter,
    diagonalSqueeze: state.options.diagonalSqueeze,
  }).filter((r) => !samePos(r.pos, state.hero.pos))
}

export interface AttackOption {
  readonly target: Monster
  readonly inRange: boolean
  readonly hasSight: boolean
  readonly costPerHit: number
  /** Hits affordable now (0 if out of range or sight). */
  readonly maxHits: number
}

/** Can the hero see monster `target` (other monsters block, the target does not)? */
export function heroHasSight(state: GameState, target: Monster): boolean {
  const others = state.monsters.filter((m) => m.id !== target.id)
  return canShoot(state.grid, state.hero.pos, Infinity, target.pos, (p) =>
    others.some((o) => samePos(o.pos, p)),
  )
}

export function attackOptions(state: GameState): AttackOption[] {
  if (state.phase !== 'hero' || state.totals === null) return []
  const range = state.totals.range
  return state.monsters.map((target) => {
    const inRange = dist(state.hero.pos, target.pos) <= range
    const hasSight = heroHasSight(state, target)
    const affordable = Math.floor(state.attackLeft / target.defense)
    return {
      target,
      inRange,
      hasSight,
      costPerHit: target.defense,
      maxHits: inRange && hasSight ? Math.min(target.hp, affordable) : 0,
    }
  })
}

const PERMUTATIONS: readonly (readonly [DieIndex, DieIndex, DieIndex])[] = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
]

/** Every action `step` accepts in this state (used by the bot, tests and UI hints). */
export function legalActions(campaign: Campaign, state: GameState): Action[] {
  switch (state.phase) {
    case 'assign': {
      const actions: Action[] = PERMUTATIONS.map(([speed, attack, defense]) => ({
        type: 'ASSIGN',
        speed,
        attack,
        defense,
      }))
      if (
        state.heroClass === 'tinker' &&
        !state.powerUsedThisFloor &&
        state.hero.hp > campaign.classRules.flipHealthCost
      )
        for (const die of [0, 1, 2] as const)
          actions.push({ type: 'USE_POWER', power: 'flip', die })
      return actions
    }
    case 'hero': {
      const actions: Action[] = [{ type: 'END_TURN' }]
      for (const r of heroMoveOptions(state)) actions.push({ type: 'MOVE', to: r.pos })
      for (const o of attackOptions(state))
        for (let hits = 1; hits <= o.maxHits; hits++)
          actions.push({ type: 'ATTACK', target: o.target.id, hits })
      if (!state.powerUsedThisFloor) {
        if (state.heroClass === 'warden') actions.push({ type: 'USE_POWER', power: 'brace' })
        if (state.heroClass === 'emberwitch')
          for (const o of attackOptions(state))
            if (o.inRange && o.hasSight)
              actions.push({ type: 'USE_POWER', power: 'ember', target: o.target.id })
      }
      return actions
    }
    case 'reward': {
      const actions: Action[] = [{ type: 'CHOOSE_REWARD', reward: { kind: 'heal' } }]
      for (const stat of STAT_NAMES)
        if (state.hero.base[stat] < campaign.statCap)
          actions.push({ type: 'CHOOSE_REWARD', reward: { kind: 'upgrade', stat } })
      return actions
    }
    case 'won':
    case 'lost':
      return []
  }
}

/** Exact preview of the monster phase if the hero ends the turn now (R-20). */
export function predictMonsterPhase(state: GameState): MonsterPhaseResult {
  return resolveMonsterPhase(state)
}
