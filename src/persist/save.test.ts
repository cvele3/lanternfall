import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { createGame, legalActions, step, type GameState } from '../engine'
import { testCampaign } from '../engine/testing'
import {
  clearRun,
  DEFAULT_SETTINGS,
  loadRun,
  loadSettings,
  saveRun,
  saveSettings,
  SAVE_KEY,
  type KeyValueStore,
} from './save'

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  }
}

function playSome(seed: number, n: number): GameState {
  let { state } = createGame(testCampaign, seed, {}, 'warden')
  for (let i = 0; i < n; i++) {
    const a = legalActions(testCampaign, state)[i % 3]
    if (!a) break
    const r = step(testCampaign, state, a)
    if (r.ok) state = r.state
  }
  return state
}

describe('autosave (R-22, R-24)', () => {
  it('round-trips the state, log and undo history', () => {
    const store = memoryStore()
    const state = playSome(5, 7)
    const log = [{ id: 1, text: 'hello' }]
    const history = [{ state: playSome(5, 6), lastLogId: 1 }]
    expect(saveRun(store, { state, log, history })).toBe(true)
    const loaded = loadRun(store, testCampaign)
    expect(loaded.kind).toBe('ok')
    if (loaded.kind !== 'ok') return
    expect(loaded.run.state).toEqual(state)
    expect(loaded.run.log).toEqual(log)
    expect(loaded.run.history).toEqual(history)
  })

  it('a resumed run continues exactly as if it had never been saved', () => {
    const store = memoryStore()
    const mid = playSome(9, 10)
    saveRun(store, { state: mid, log: [], history: [] })
    const loaded = loadRun(store, testCampaign)
    if (loaded.kind !== 'ok') throw new Error(loaded.kind)
    let a = mid
    let b = loaded.run.state
    for (let i = 0; i < 40 && a.phase !== 'won' && a.phase !== 'lost'; i++) {
      const action = legalActions(testCampaign, a)[0]!
      const ra = step(testCampaign, a, action)
      const rb = step(testCampaign, b, action)
      if (!ra.ok || !rb.ok) throw new Error('rejected')
      a = ra.state
      b = rb.state
    }
    expect(b).toEqual(a)
  })

  it('reports no save when the slot is empty or cleared', () => {
    const store = memoryStore()
    expect(loadRun(store, testCampaign).kind).toBe('none')
    saveRun(store, { state: playSome(1, 1), log: [], history: [] })
    clearRun(store)
    expect(loadRun(store, testCampaign).kind).toBe('none')
  })

  it('refuses saves from another version, schema or campaign without throwing', () => {
    const store = memoryStore()
    const state = playSome(2, 3)
    saveRun(store, { state, log: [], history: [] })
    const raw = JSON.parse(store.data.get(SAVE_KEY)!)

    store.setItem(SAVE_KEY, JSON.stringify({ ...raw, version: 99 }))
    expect(loadRun(store, testCampaign)).toMatchObject({ kind: 'incompatible' })

    store.setItem(SAVE_KEY, JSON.stringify({ ...raw, state: { ...raw.state, schemaVersion: 2 } }))
    expect(loadRun(store, testCampaign)).toMatchObject({ kind: 'incompatible' })

    store.setItem(
      SAVE_KEY,
      JSON.stringify({ ...raw, state: { ...raw.state, campaignId: 'other' } }),
    )
    expect(loadRun(store, testCampaign)).toMatchObject({ kind: 'incompatible' })

    store.setItem(SAVE_KEY, '{not json')
    expect(loadRun(store, testCampaign)).toMatchObject({ kind: 'incompatible' })
  })

  it('never throws on arbitrary stored data', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json()), (junk) => {
        const store = memoryStore()
        store.setItem(SAVE_KEY, junk)
        const r = loadRun(store, testCampaign)
        expect(['none', 'ok', 'incompatible']).toContain(r.kind)
        if (r.kind === 'ok') throw new Error(`accepted junk: ${junk.slice(0, 80)}`)
      }),
      { numRuns: 500 },
    )
  })

  it('refuses a stored run that is already over, even if it got into storage', () => {
    const store = memoryStore()
    saveRun(store, { state: playSome(3, 2), log: [], history: [] })
    const raw = JSON.parse(store.data.get(SAVE_KEY)!)
    for (const phase of ['won', 'lost']) {
      store.setItem(SAVE_KEY, JSON.stringify({ ...raw, state: { ...raw.state, phase } }))
      expect(loadRun(store, testCampaign)).toMatchObject({ kind: 'incompatible' })
    }
  })

  it('does not save finished runs', () => {
    const store = memoryStore()
    const lost = { ...playSome(3, 2), phase: 'lost' as const }
    expect(saveRun(store, { state: lost, log: [], history: [] })).toBe(false)
    expect(loadRun(store, testCampaign).kind).toBe('none')
  })

  it('survives a storage failure (e.g. quota exceeded)', () => {
    const store = memoryStore()
    store.setItem = () => {
      throw new Error('QuotaExceededError')
    }
    expect(saveRun(store, { state: playSome(4, 2), log: [], history: [] })).toBe(false)
  })
})

describe('assist settings (R-27)', () => {
  it('default to all on', () => {
    expect(loadSettings(memoryStore())).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS).toEqual({ undo: true, preview: true, motion: true })
  })

  it('round-trip and tolerate garbage field by field', () => {
    const store = memoryStore()
    saveSettings(store, { undo: false, preview: true, motion: false })
    expect(loadSettings(store)).toEqual({ undo: false, preview: true, motion: false })
    store.setItem('lanternfall.settings', '{"undo":"yes","preview":false}')
    expect(loadSettings(store)).toEqual({ undo: true, preview: false, motion: true })
    store.setItem('lanternfall.settings', '{not json')
    expect(loadSettings(store)).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps earlier choices when a newer setting is missing', () => {
    const store = memoryStore()
    store.setItem('lanternfall.settings', '{"undo":false,"preview":true}')
    expect(loadSettings(store)).toEqual({ undo: false, preview: true, motion: true })
  })
})
