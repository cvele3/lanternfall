import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { heroMoveOptions, legalActions, step, type Action } from '../engine'
import { buildState, pos, testCampaign } from '../engine/testing'
import { applyAction, canUndo, initView, undoView, type GameView } from './gameView'
import { threatPreview } from './preview'

const act = (v: GameView, a: Action) => applyAction(testCampaign, v, a, false)

describe('undo within a turn (R-21, D-10)', () => {
  it('steps back through assignment, moves and attacks, restoring state and log', () => {
    const v0 = initView(testCampaign, 3, 'tinker')
    const v1 = act(v0, { type: 'USE_POWER', power: 'flip', die: 0 })
    const v2 = act(v1, { type: 'ASSIGN', speed: 0, attack: 1, defense: 2 })
    const move = heroMoveOptions(v2.state)[0]!
    const v3 = act(v2, { type: 'MOVE', to: move.pos })
    expect(v3.history).toHaveLength(3)

    const u1 = undoView(v3)
    expect(u1.state).toEqual(v2.state)
    expect(u1.log).toEqual(v2.log)
    const u3 = undoView(undoView(u1))
    expect(u3.state).toEqual(v0.state)
    expect(u3.log).toEqual(v0.log)
    expect(canUndo(u3)).toBe(false)
  })

  it('clears when the turn ends', () => {
    const v = act(
      act(initView(testCampaign, 4, null), { type: 'ASSIGN', speed: 0, attack: 1, defense: 2 }),
      {
        type: 'END_TURN',
      },
    )
    expect(v.history).toEqual([])
    expect(canUndo(v)).toBe(false)
  })

  it('clears when the floor is cleared (the reward reveals nothing yet, but the next floor will)', () => {
    const s = buildState({
      rows: ['...'],
      hero: { pos: pos(0, 0) },
      monsters: [{ pos: pos(1, 0), hp: 1 }],
      totals: { attack: 9 },
    })
    const view: GameView = {
      state: s,
      log: [],
      error: null,
      frames: [],
      history: [{ state: s, lastLogId: 0 }],
    }
    expect(act(view, { type: 'ATTACK', target: 1, hits: 1 }).history).toEqual([])
  })

  it('a rejected action keeps history and state, and reports the error', () => {
    const v = act(initView(testCampaign, 5, null), {
      type: 'ASSIGN',
      speed: 0,
      attack: 1,
      defense: 2,
    })
    const bad = act(v, { type: 'MOVE', to: pos(-1, -1) })
    expect(bad.state).toBe(v.state)
    expect(bad.history).toBe(v.history)
    expect(bad.error).not.toBeNull()
  })
})

describe('input during animation', () => {
  it('is applied immediately and replaces the remaining frames', () => {
    const v = act(initView(testCampaign, 6, null), {
      type: 'ASSIGN',
      speed: 0,
      attack: 1,
      defense: 2,
    })
    const animating: GameView = { ...v, frames: [{ hero: v.state.hero.pos, monsters: {} }] }
    const ended = applyAction(testCampaign, animating, { type: 'END_TURN' }, false)
    expect(ended.state.turn).toBe(v.state.turn + 1)
    expect(ended.frames).toEqual([])
  })
})

describe('threat preview is exact (R-20)', () => {
  it('predicts the same damage and monster tiles as actually ending the turn on any reachable tile', () => {
    fc.assert(
      fc.property(fc.nat(10_000), fc.nat(5), (seed, assignIndex) => {
        let v = initView(testCampaign, seed, seed % 2 === 0 ? 'warden' : null)
        const assign = legalActions(testCampaign, v.state).filter((a) => a.type === 'ASSIGN')[
          assignIndex
        ]!
        v = act(v, assign)
        if (v.state.heroClass === 'warden') v = act(v, { type: 'USE_POWER', power: 'brace' })
        for (const option of heroMoveOptions(v.state).slice(0, 6)) {
          const preview = threatPreview(v.state, option.pos)!
          const moved = step(testCampaign, v.state, { type: 'MOVE', to: option.pos })
          if (!moved.ok) throw new Error(moved.error.message)
          const ended = step(testCampaign, moved.state, { type: 'END_TURN' })
          if (!ended.ok) throw new Error(ended.error.message)
          const attack = ended.events.find((e) => e.type === 'monsterAttack')
          expect(attack?.type === 'monsterAttack' && attack.damage).toBe(preview.damage)
          expect(ended.state.monsters.map((m) => m.pos)).toEqual(preview.ghosts.map((g) => g.to))
        }
      }),
      { numRuns: 80 },
    )
  })

  it('is only available during your turn', () => {
    expect(threatPreview(initView(testCampaign, 1, null).state)).toBeNull()
  })
})
