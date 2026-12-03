import {
  createGame,
  step,
  type Action,
  type Campaign,
  type ClassId,
  type GameState,
} from '../engine'
import { chooseReward, planTurn } from './bot'

export interface RunResult {
  readonly seed: number
  readonly won: boolean
  /** True if the run hit the turn limit (should never happen; counted as a loss). */
  readonly stalled: boolean
  readonly floorsCleared: number
  /** 0-based floor of death, or null. */
  readonly deathFloor: number | null
  readonly turns: number
  readonly turnsPerFloor: readonly number[]
  readonly damagePerFloor: readonly number[]
  readonly rewards: readonly string[]
  readonly finalHp: number
}

export const MAX_TURNS = 600

function apply(c: Campaign, s: GameState, a: Action): GameState {
  const r = step(c, s, a)
  if (!r.ok) throw new Error(`Bot chose an illegal action ${JSON.stringify(a)}: ${r.error.code}`)
  return r.state
}

/** Play one full run with the heuristic bot. Throws if the bot ever acts illegally. */
export function playRun(c: Campaign, seed: number, heroClass: ClassId | null = null): RunResult {
  let s = createGame(c, seed, {}, heroClass).state
  const turnsPerFloor = c.floors.map(() => 0)
  const damagePerFloor = c.floors.map(() => 0)
  const rewards: string[] = []
  let stuckTurns = 0

  while (s.phase !== 'won' && s.phase !== 'lost' && s.turn <= MAX_TURNS) {
    if (s.phase === 'reward') {
      const reward = chooseReward(c, s)
      rewards.push(reward.kind === 'heal' ? 'heal' : reward.stat)
      s = apply(c, s, { type: 'CHOOSE_REWARD', reward })
      continue
    }
    const floor = s.floor
    const hpBefore = s.hero.hp
    const monsterHpBefore = s.monsters.reduce((sum, m) => sum + m.hp, 0)
    turnsPerFloor[floor]!++
    for (const action of planTurn(c, s, stuckTurns)) {
      if (s.phase !== 'assign' && s.phase !== 'hero') break
      s = apply(c, s, action)
    }
    damagePerFloor[floor]! += Math.max(0, hpBefore - s.hero.hp)
    const progressed =
      s.floor !== floor || s.monsters.reduce((sum, m) => sum + m.hp, 0) < monsterHpBefore
    stuckTurns = progressed ? 0 : stuckTurns + 1
  }

  const won = s.phase === 'won'
  return {
    seed,
    won,
    stalled: s.phase !== 'won' && s.phase !== 'lost',
    floorsCleared: won ? c.floors.length : s.floor,
    deathFloor: s.phase === 'lost' ? s.floor : null,
    turns: s.turn,
    turnsPerFloor,
    damagePerFloor,
    rewards,
    finalHp: s.hero.hp,
  }
}

/** Wilson score interval for a binomial proportion. */
export function wilson(successes: number, n: number, z = 1.96): [number, number] {
  if (n === 0) return [0, 1]
  const p = successes / n
  const denom = 1 + (z * z) / n
  const centre = (p + (z * z) / (2 * n)) / denom
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom
  return [Math.max(0, centre - half), Math.min(1, centre + half)]
}

export interface BatchReport {
  readonly campaign: string
  readonly runs: number
  readonly wins: number
  readonly stalls: number
  readonly winRate: number
  readonly winRateCi: readonly [number, number]
  /** Fraction of all runs that died on each floor. */
  readonly deathShareByFloor: readonly number[]
  /** Fraction of deaths that happened on each floor (SPEC §7: no floor > 30%). */
  readonly deathsByFloorOfDeaths: readonly number[]
  /** Mean turns and damage on each floor, among runs that reached it. */
  readonly meanTurnsByFloor: readonly number[]
  readonly meanDamageByFloor: readonly number[]
  readonly reachedByFloor: readonly number[]
  readonly rewardCounts: Readonly<Record<string, number>>
}

export function summarize(c: Campaign, results: readonly RunResult[]): BatchReport {
  const n = results.length
  const wins = results.filter((r) => r.won).length
  const floors = c.floors.length
  const deaths = results.filter((r) => r.deathFloor !== null)
  const reached = c.floors.map((_, f) => results.filter((r) => r.floorsCleared >= f).length)
  const meanOver = (f: number, pick: (r: RunResult) => number) => {
    const rs = results.filter((r) => r.floorsCleared >= f)
    return rs.length === 0 ? 0 : rs.reduce((s, r) => s + pick(r), 0) / rs.length
  }
  const rewardCounts: Record<string, number> = {}
  for (const r of results) for (const w of r.rewards) rewardCounts[w] = (rewardCounts[w] ?? 0) + 1
  const diedOn = (f: number) => deaths.filter((r) => r.deathFloor === f).length
  return {
    campaign: c.id,
    runs: n,
    wins,
    stalls: results.filter((r) => r.stalled).length,
    winRate: n === 0 ? 0 : wins / n,
    winRateCi: wilson(wins, n),
    deathShareByFloor: Array.from({ length: floors }, (_, f) => (n === 0 ? 0 : diedOn(f) / n)),
    deathsByFloorOfDeaths: Array.from({ length: floors }, (_, f) =>
      deaths.length === 0 ? 0 : diedOn(f) / deaths.length,
    ),
    meanTurnsByFloor: c.floors.map((_, f) => meanOver(f, (r) => r.turnsPerFloor[f] ?? 0)),
    meanDamageByFloor: c.floors.map((_, f) => meanOver(f, (r) => r.damagePerFloor[f] ?? 0)),
    reachedByFloor: reached,
    rewardCounts,
  }
}

export function simulate(
  c: Campaign,
  seeds: readonly number[],
  heroClass: ClassId | null = null,
): BatchReport {
  return summarize(
    c,
    seeds.map((seed) => playRun(c, seed, heroClass)),
  )
}

/** Named, fixed seed sets so balance changes are compared on identical runs (paired). */
export function seedSet(name: string, count: number): number[] {
  const offset = { A: 1, B: 100_001, C: 200_001, D: 300_001, E: 400_001 }[name]
  if (offset === undefined) throw new Error(`Unknown seed set ${name}; use A–E`)
  return Array.from({ length: count }, (_, i) => offset + i)
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`

export function formatReport(r: BatchReport): string {
  const lines = [
    `Campaign ${r.campaign} · ${r.runs} runs`,
    `Win rate ${pct(r.winRate)} (95% CI ${pct(r.winRateCi[0])}–${pct(r.winRateCi[1])})${r.stalls ? ` · ${r.stalls} STALLED` : ''}`,
    '',
    'Floor  reached  died(of runs)  died(of deaths)  turns  damage',
    ...r.deathShareByFloor.map(
      (d, f) =>
        `${String(f + 1).padStart(5)}  ${String(r.reachedByFloor[f]).padStart(7)}  ${pct(d).padStart(13)}  ${pct(r.deathsByFloorOfDeaths[f]!).padStart(15)}  ${r.meanTurnsByFloor[f]!.toFixed(1).padStart(5)}  ${r.meanDamageByFloor[f]!.toFixed(2).padStart(6)}`,
    ),
    '',
    `Rewards: ${Object.entries(r.rewardCounts)
      .map(([k, v]) => `${k} ${v}`)
      .join(' · ')}`,
  ]
  return lines.join('\n')
}
