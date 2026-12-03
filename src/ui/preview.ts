import { resolveMonsterPhase, samePos, type GameState, type Pos } from '../engine'

export interface Ghost {
  readonly id: number
  readonly from: Pos
  readonly to: Pos
  readonly attacks: boolean
}

export interface ThreatPreview {
  readonly damage: number
  readonly reduced: number
  readonly totalAttack: number
  readonly defense: number
  readonly attackers: readonly number[]
  /** Every monster with its current and predicted tile. */
  readonly ghosts: readonly Ghost[]
}

/**
 * R-20: exactly what the monster phase would do if the turn ended now, optionally with the
 * hero standing on `heroAt` instead. Uses the same engine code as the real monster phase.
 */
export function threatPreview(state: GameState, heroAt?: Pos): ThreatPreview | null {
  if (state.phase !== 'hero') return null
  const s = heroAt ? { ...state, hero: { ...state.hero, pos: heroAt } } : state
  const r = resolveMonsterPhase(s)
  const after = new Map(r.monsters.map((m) => [m.id, m.pos]))
  return {
    damage: r.damage,
    reduced: r.reduced,
    totalAttack: r.totalAttack,
    defense: r.defense,
    attackers: r.attackers,
    ghosts: state.monsters.map((m) => ({
      id: m.id,
      from: m.pos,
      to: after.get(m.id) ?? m.pos,
      attacks: r.attackers.includes(m.id),
    })),
  }
}

export const moves = (g: Ghost) => !samePos(g.from, g.to)
