import { describe, expect, it } from 'vitest'
import { rollDie, rollDice, seedFromString, type RngState } from './rng'

describe('seeded RNG — R-23, D-11', () => {
  it('is deterministic for the same seed', () => {
    expect(rollDice(12345, 3, 6)).toEqual(rollDice(12345, 3, 6))
  })

  it('differs for different seeds (practically)', () => {
    const a = rollDice(1, 20, 6).values
    const b = rollDice(2, 20, 6).values
    expect(a).not.toEqual(b)
  })

  it('resumes mid-sequence from serialized state', () => {
    const first = rollDice(777, 5, 6)
    const restored = JSON.parse(JSON.stringify(first.state)) as RngState
    const continued = rollDice(restored, 5, 6)
    expect([...first.values, ...continued.values]).toEqual(rollDice(777, 10, 6).values)
  })

  it('produces only faces 1..6, roughly uniformly', () => {
    const n = 60_000
    const { values } = rollDice(2026, n, 6)
    const counts = [0, 0, 0, 0, 0, 0]
    for (const v of values) {
      expect(v).toBeGreaterThanOrEqual(1)
      expect(v).toBeLessThanOrEqual(6)
      counts[v - 1]!++
    }
    // chi-square with 5 degrees of freedom; 20.5 ≈ p = 0.001 critical value
    const expected = n / 6
    const chi2 = counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0)
    expect(chi2).toBeLessThan(20.5)
  })

  it('rollDie returns the same value and state as rollDice with count 1', () => {
    const single = rollDie(99, 6)
    const multi = rollDice(99, 1, 6)
    expect([single.value]).toEqual(multi.values)
    expect(single.state).toBe(multi.state)
  })

  it('hashes string seeds deterministically to uint32', () => {
    const s = seedFromString('lanternfall')
    expect(s).toBe(seedFromString('lanternfall'))
    expect(s).not.toBe(seedFromString('Lanternfall'))
    expect(Number.isInteger(s) && s >= 0 && s < 2 ** 32).toBe(true)
  })

  it('regression lock: first rolls for seed 1 (changing this breaks saved runs)', () => {
    // Recorded from the first implementation; update only with a save-schema version bump.
    expect(rollDice(1, 8, 6).values).toMatchInlineSnapshot(`
      [
        2,
        4,
        6,
        6,
        4,
        3,
        1,
        5,
      ]
    `)
  })
})
