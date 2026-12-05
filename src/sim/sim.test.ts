import { describe, expect, it } from 'vitest'
import { LANTERNFALL } from '../content/campaign'
import { testCampaign } from '../engine/testing'
import { playRun, seedSet, simulate, wilson } from './simulate'

// These tests play complete 12-floor runs; shared CI runners are several times slower than a
// laptop, so the 5 s default is too tight (a CI run hit 5.9 s).
describe('simulator (M3)', { timeout: 60_000 }, () => {
  it('the bot finishes runs without illegal actions or stalls', () => {
    // playRun throws on any illegal bot action.
    for (const seed of seedSet('A', 12)) {
      const r = playRun(LANTERNFALL, seed)
      expect(r.stalled).toBe(false)
      expect(r.won || r.deathFloor !== null).toBe(true)
    }
  })

  it('identical arguments give identical reports (deterministic, paired seeds)', () => {
    const seeds = seedSet('B', 6)
    expect(simulate(LANTERNFALL, seeds)).toEqual(simulate(LANTERNFALL, seeds))
  })

  it('works on any campaign, including the tiny test campaign', () => {
    const r = simulate(testCampaign, seedSet('C', 5))
    expect(r.runs).toBe(5)
    expect(r.stalls).toBe(0)
  })

  it('wilson interval matches reference values', () => {
    const [lo0, hi0] = wilson(0, 10)
    expect(lo0).toBe(0)
    expect(hi0).toBeCloseTo(0.2775, 3)
    const [lo, hi] = wilson(5, 10)
    expect(lo).toBeCloseTo(0.2366, 3)
    expect(hi).toBeCloseTo(0.7634, 3)
  })
})
