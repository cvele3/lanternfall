/**
 * Test-only helpers: a tiny campaign and a direct state builder for scenario tests.
 * Not imported by game code.
 */
import { parseGrid } from './grid'
import {
  DEFAULT_OPTIONS,
  SCHEMA_VERSION,
  type Campaign,
  type ClassId,
  type GameOptions,
  type GameState,
  type Monster,
  type MonsterType,
  type Phase,
  type Stats,
} from './state'
import type { Pos } from './types'

export const TEST_MONSTER: MonsterType = {
  name: 'Test Mite',
  hp: 2,
  speed: 4,
  attack: 4,
  defense: 4,
  range: 3,
}

export const testCampaign: Campaign = {
  id: 'test',
  hero: { maxHp: 6, base: { speed: 1, attack: 1, defense: 1, range: 2 } },
  statCap: 9,
  classRules: { brace: 2, skirmishSpeed: 3, emberDamage: 1, flipHealthCost: 1 },
  monsters: {
    mite: TEST_MONSTER,
    lump: { name: 'Test Lump', hp: 1, speed: 2, attack: 1, defense: 1, range: 2 },
  },
  floors: [
    {
      id: 'f1',
      rows: ['S....', '.....', '..#..', '.....', '.....'],
      spawns: [
        { type: 'mite', pos: { x: 4, y: 4 } },
        { type: 'lump', pos: { x: 4, y: 0 } },
      ],
    },
    {
      id: 'f2',
      rows: ['.....', '.#.#.', '.....', '.#.#.', '..S..'],
      spawns: [{ type: 'lump', pos: { x: 2, y: 0 } }],
    },
    {
      id: 'f3',
      rows: ['S...', '....', '....'],
      spawns: [
        { type: 'lump', pos: { x: 3, y: 2 } },
        { type: 'lump', pos: { x: 3, y: 0 } },
      ],
    },
  ],
}

export interface MonsterInput {
  readonly pos: Pos
  readonly type?: string
  readonly hp?: number
  readonly stats?: Partial<MonsterType>
}

export interface BuildInput {
  readonly rows: readonly string[]
  readonly hero: { readonly pos: Pos; readonly hp?: number; readonly base?: Partial<Stats> }
  readonly monsters?: readonly MonsterInput[]
  readonly phase?: Phase
  /** Turn totals; default = base stats. Budgets default to the totals. */
  readonly totals?: Partial<Stats>
  readonly speedLeft?: number
  readonly attackLeft?: number
  readonly dice?: readonly number[]
  readonly floor?: number
  readonly seed?: number
  readonly options?: Partial<GameOptions>
  readonly heroClass?: ClassId | null
  readonly powerUsedThisFloor?: boolean
}

/** Build a consistent state directly, bypassing setup, for scenario tests. */
export function buildState(input: BuildInput, campaign: Campaign = testCampaign): GameState {
  const base: Stats = { ...campaign.hero.base, ...input.hero.base }
  const phase = input.phase ?? 'hero'
  const totals: Stats | null = phase === 'hero' ? { ...base, ...input.totals } : null
  const monsters: Monster[] = (input.monsters ?? []).map((m, i) => {
    const type = m.type ?? 'mite'
    const t = { ...(campaign.monsters[type] ?? TEST_MONSTER), ...m.stats }
    return { ...t, id: i + 1, type, pos: m.pos, hp: m.hp ?? t.hp, maxHp: t.hp }
  })
  return {
    schemaVersion: SCHEMA_VERSION,
    campaignId: campaign.id,
    seed: input.seed ?? 1,
    rng: input.seed ?? 1,
    options: { ...DEFAULT_OPTIONS, ...input.options },
    phase,
    floor: input.floor ?? 0,
    turn: 1,
    grid: parseGrid(input.rows),
    hero: {
      pos: input.hero.pos,
      hp: input.hero.hp ?? campaign.hero.maxHp,
      maxHp: campaign.hero.maxHp,
      base,
    },
    monsters,
    nextMonsterId: monsters.length + 1,
    dice: phase === 'assign' || phase === 'hero' ? (input.dice ?? [1, 1, 1]) : null,
    totals,
    speedLeft: input.speedLeft ?? totals?.speed ?? 0,
    attackLeft: input.attackLeft ?? totals?.attack ?? 0,
    heroClass: input.heroClass ?? null,
    powerUsedThisFloor: input.powerUsedThisFloor ?? false,
    braceReduction: 0,
    skirmishedThisTurn: false,
  }
}

export const pos = (x: number, y: number): Pos => ({ x, y })
