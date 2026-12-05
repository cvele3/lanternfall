import { describe, expect, it } from 'vitest'
import { step } from '../engine'
import { buildState, pos, testCampaign } from '../engine/testing'
import { buildFrames } from './frames'
import { describeEvents } from './log'

describe('log lines', () => {
  it('shows the combined damage math (R-04)', () => {
    const s = buildState({
      rows: ['...'],
      hero: { pos: pos(1, 0) },
      monsters: [
        { pos: pos(0, 0), stats: { speed: 0, range: 2, attack: 4 } },
        { pos: pos(2, 0), stats: { speed: 0, range: 2, attack: 4 } },
      ],
      totals: { defense: 5 },
    })
    const r = step(testCampaign, s, { type: 'END_TURN' })
    if (!r.ok) throw new Error(r.error.message)
    const lines = describeEvents(r.events, s, r.state)
    expect(lines[0]).toBe(
      'Test Mite, Test Mite attack: 4 + 4 = 8 Attack ÷ 5 Defense → 1 damage. Health 5.',
    )
  })

  it('shows what the Brace removed', () => {
    const s = buildState({
      rows: ['...'],
      hero: { pos: pos(1, 0) },
      monsters: [
        { pos: pos(0, 0), stats: { speed: 0, range: 2, attack: 4 } },
        { pos: pos(2, 0), stats: { speed: 0, range: 2, attack: 4 } },
      ],
      totals: { defense: 3 },
      heroClass: 'warden',
    })
    const braced = step(testCampaign, s, { type: 'USE_POWER', power: 'brace' })
    if (!braced.ok) throw new Error(braced.error.message)
    const r = step(testCampaign, braced.state, { type: 'END_TURN' })
    if (!r.ok) throw new Error(r.error.message)
    expect(describeEvents(r.events, braced.state, r.state)[0]).toBe(
      'Test Mite, Test Mite attack: 4 + 4 = 8 Attack ÷ 3 Defense → 2 − 2 braced = 0 damage. Health 6.',
    )
  })

  it('names monsters that died this action', () => {
    const s = buildState({
      rows: ['....'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(1, 0), hp: 1 }, { pos: pos(3, 0) }],
      totals: { attack: 4 },
    })
    const r = step(testCampaign, s, { type: 'ATTACK', target: 1, hits: 1 })
    if (!r.ok) throw new Error(r.error.message)
    expect(describeEvents(r.events, s, r.state)).toEqual([
      'You hit Test Mite 1× (−4 Attack).',
      'Test Mite is destroyed.',
    ])
  })

  it('reports when nobody can attack', () => {
    const s = buildState({
      rows: ['.....'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(4, 0), stats: { speed: 0, range: 2 } }],
    })
    const r = step(testCampaign, s, { type: 'END_TURN' })
    if (!r.ok) throw new Error(r.error.message)
    expect(describeEvents(r.events, s, r.state)[0]).toBe('No monster can reach you.')
  })
})

describe('animation frames', () => {
  it('steps the hero along its path, then monsters in activation order', () => {
    const s = buildState({
      rows: ['......'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(5, 0), stats: { range: 2, speed: 4 } }],
      totals: { speed: 4 },
    })
    const move = step(testCampaign, s, { type: 'MOVE', to: pos(2, 0) })
    if (!move.ok) throw new Error(move.error.message)
    expect(buildFrames(s, move.events).map((f) => f.hero)).toEqual([pos(1, 0), pos(2, 0)])

    const end = step(testCampaign, move.state, { type: 'END_TURN' })
    if (!end.ok) throw new Error(end.error.message)
    expect(buildFrames(move.state, end.events).map((f) => f.monsters[1])).toEqual([
      pos(4, 0),
      pos(3, 0),
    ])
  })
})
