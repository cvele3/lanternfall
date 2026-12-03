import { describe, expect, it } from 'vitest'
import { LANTERNFALL } from './campaign'
import { validateCampaign } from './validate'

describe('Lanternfall content', () => {
  it('passes structural validation', () => {
    expect(validateCampaign(LANTERNFALL)).toEqual([])
  })
})

describe('validateCampaign catches broken content', () => {
  const base = LANTERNFALL
  const floor = base.floors[0]!

  it.each([
    [
      'no stairs',
      { ...floor, rows: floor.rows.map((r) => r.replace('S', '.')) },
      'exactly one stairs',
    ],
    [
      'spawn on a wall',
      { ...floor, spawns: [{ type: 'mite', pos: { x: 2, y: 2 } }] },
      'not a floor tile',
    ],
    [
      'spawn on stairs',
      { ...floor, spawns: [{ type: 'mite', pos: { x: 3, y: 6 } }] },
      'not a floor tile',
    ],
    [
      'unknown monster',
      { ...floor, spawns: [{ type: 'dragon', pos: { x: 0, y: 0 } }] },
      'unknown monster',
    ],
    ['duplicate spawn', { ...floor, spawns: [floor.spawns[0]!, floor.spawns[0]!] }, 'share'],
    ['ragged rows', { ...floor, rows: [...floor.rows.slice(0, 6), '..S'] }, 'length'],
    [
      'unreachable pocket',
      { ...floor, rows: ['.#.....', '##.....', ...floor.rows.slice(2)] },
      'cannot be reached',
    ],
  ])('%s', (_label, badFloor, message) => {
    const problems = validateCampaign({ ...base, floors: [badFloor] })
    expect(problems.join('\n')).toContain(message)
  })
})
