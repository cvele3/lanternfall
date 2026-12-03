import type { RngState } from './rng'
import type { Grid, Pos } from './types'

export const SCHEMA_VERSION = 1

export type StatName = 'speed' | 'attack' | 'defense' | 'range'
export const STAT_NAMES: readonly StatName[] = ['speed', 'attack', 'defense', 'range']
export type Stats = Readonly<Record<StatName, number>>

// ---- Classes (SPEC §4.8) --------------------------------------------------------------

export type ClassId = 'warden' | 'tinker' | 'skirmisher' | 'emberwitch'
export const CLASS_IDS: readonly ClassId[] = ['warden', 'tinker', 'skirmisher', 'emberwitch']

export interface ClassRules {
  /** Warden: damage removed by Brace. */
  readonly brace: number
  /** Skirmisher: Speed gained on the first kill each turn. */
  readonly skirmishSpeed: number
  /** Emberwitch: damage dealt by Ember (ignores Defense). */
  readonly emberDamage: number
  /** Tinker: Health paid per Flip (Flip needs more Health than this). */
  readonly flipHealthCost: number
}

// ---- Static content -------------------------------------------------------------------

export interface MonsterType {
  readonly name: string
  readonly hp: number
  readonly speed: number
  readonly attack: number
  readonly defense: number
  readonly range: number
}

export interface SpawnDef {
  readonly type: string
  readonly pos: Pos
}

export interface FloorDef {
  readonly id: string
  /** ASCII map: `.` floor, `#` wall, `S` stairs (exactly one: the hero's spawn). */
  readonly rows: readonly string[]
  readonly spawns: readonly SpawnDef[]
}

export interface Campaign {
  readonly id: string
  readonly hero: { readonly maxHp: number; readonly base: Stats }
  /** D-07: maximum value of a base stat after upgrades. */
  readonly statCap: number
  readonly monsters: Readonly<Record<string, MonsterType>>
  readonly floors: readonly FloorDef[]
  readonly classRules: ClassRules
}

// ---- Dynamic state (plain JSON) -------------------------------------------------------

export interface Monster extends MonsterType {
  readonly id: number
  readonly type: string
  readonly pos: Pos
  readonly maxHp: number
}

export interface Hero {
  readonly pos: Pos
  readonly hp: number
  readonly maxHp: number
  readonly base: Stats
}

export type Phase = 'assign' | 'hero' | 'reward' | 'won' | 'lost'

export interface GameOptions {
  /** D-04 */
  readonly diagonalSqueeze: boolean
}

export const DEFAULT_OPTIONS: GameOptions = { diagonalSqueeze: true }

export interface GameState {
  readonly schemaVersion: typeof SCHEMA_VERSION
  readonly campaignId: string
  readonly seed: number
  readonly rng: RngState
  readonly options: GameOptions
  readonly phase: Phase
  /** 0-based floor index. */
  readonly floor: number
  /** 1-based turn counter for the whole run. */
  readonly turn: number
  readonly grid: Grid
  readonly hero: Hero
  readonly monsters: readonly Monster[]
  readonly nextMonsterId: number
  /** The three rolled Energy dice; null outside the assign and hero phases. */
  readonly dice: readonly number[] | null
  /** Turn totals after assignment (base + die; range = base); null until assigned. */
  readonly totals: Stats | null
  readonly speedLeft: number
  readonly attackLeft: number
  /** Chosen class, or null for none (R-17). */
  readonly heroClass: ClassId | null
  /** Once-per-floor power spent on this floor. */
  readonly powerUsedThisFloor: boolean
  /** Damage the Warden's Brace removes from this turn's monster phase (0 = none). */
  readonly braceReduction: number
  /** Skirmisher bonus already granted this turn. */
  readonly skirmishedThisTurn: boolean
}

// ---- Actions, events, errors ----------------------------------------------------------

export type DieIndex = 0 | 1 | 2

export type Reward =
  { readonly kind: 'heal' } | { readonly kind: 'upgrade'; readonly stat: StatName }

export type Action =
  | {
      readonly type: 'ASSIGN'
      readonly speed: DieIndex
      readonly attack: DieIndex
      readonly defense: DieIndex
    }
  | { readonly type: 'MOVE'; readonly to: Pos }
  | { readonly type: 'ATTACK'; readonly target: number; readonly hits: number }
  | { readonly type: 'END_TURN' }
  | { readonly type: 'CHOOSE_REWARD'; readonly reward: Reward }
  | { readonly type: 'USE_POWER'; readonly power: 'brace' }
  | { readonly type: 'USE_POWER'; readonly power: 'flip'; readonly die: DieIndex }
  | { readonly type: 'USE_POWER'; readonly power: 'ember'; readonly target: number }

export type PowerName = 'brace' | 'flip' | 'ember'

export type GameEvent =
  | { readonly type: 'floorStarted'; readonly floor: number }
  | { readonly type: 'rolled'; readonly dice: readonly number[] }
  | { readonly type: 'assigned'; readonly totals: Stats }
  | { readonly type: 'heroMoved'; readonly path: readonly Pos[]; readonly cost: number }
  | {
      readonly type: 'monsterHit'
      readonly id: number
      readonly hits: number
      readonly cost: number
      readonly hpLeft: number
    }
  | { readonly type: 'monsterKilled'; readonly id: number }
  | { readonly type: 'monsterMoved'; readonly id: number; readonly path: readonly Pos[] }
  | {
      readonly type: 'monsterAttack'
      readonly attackers: readonly number[]
      readonly totalAttack: number
      readonly defense: number
      readonly damage: number
      /** Damage removed by Brace. */
      readonly reduced: number
      readonly hpLeft: number
    }
  | { readonly type: 'braced'; readonly amount: number }
  | {
      readonly type: 'flipped'
      readonly die: number
      readonly from: number
      readonly to: number
      readonly healthCost: number
    }
  | {
      readonly type: 'ember'
      readonly id: number
      readonly damage: number
      readonly hpLeft: number
    }
  | { readonly type: 'skirmish'; readonly speed: number }
  | { readonly type: 'floorCleared'; readonly floor: number }
  | { readonly type: 'rewardChosen'; readonly reward: Reward }
  | { readonly type: 'heroDied' }
  | { readonly type: 'won' }

export type RuleErrorCode =
  | 'invalid-action'
  | 'wrong-phase'
  | 'invalid-assignment'
  | 'invalid-target-tile'
  | 'unreachable'
  | 'insufficient-speed'
  | 'no-target'
  | 'invalid-hits'
  | 'too-many-hits'
  | 'out-of-range'
  | 'no-line-of-sight'
  | 'insufficient-attack'
  | 'invalid-reward'
  | 'stat-capped'
  | 'no-power'
  | 'power-used'
  | 'insufficient-health'

export interface RuleError {
  readonly code: RuleErrorCode
  readonly message: string
}

export type StepResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly error: RuleError }
